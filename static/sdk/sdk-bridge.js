/**
 * Hacash WASM SDK browser bridge (explorer phase 1, sdk-opt v2).
 *
 * Thin, dependency-free loader around two split artifacts (both versioned):
 *   - `/sdk/hacash_sdk.js?v=2`   wasm-bindgen JS wrapper (external wasm input)
 *   - `/sdk/hacash_sdk.wasm?v=2` raw WebAssembly module
 *
 * Nothing is requested until the first SDK operation (`init`, `preload`,
 * `vmCode`, `describe`, `version`, `transportVersion`). The wrapper source and
 * the wasm bytes are verified against the pinned SHA-256 hashes below, then
 * persisted with Cache Storage (primary) and IndexedDB (fallback) and reused
 * on later loads. Corrupted cache entries are deleted and refetched once;
 * storage/quota/security failures degrade silently to network-only.
 *
 * Exposes `window.HacSdkBridge` with:
 *
 *   init(opts)              -> Promise<exports>   idempotent wasm-bindgen exports
 *   preload(onProgress)     -> Promise<exports>   alias for init
 *   onProgress(cb)          -> unsubscribe()      global progress event listener
 *   vmCode(codes, type, o)  -> Promise<body>      op 25  vm.code
 *   describe(action, facet) -> Promise<body>      op 24  action.describe
 *   version()               -> Promise<body>      op 1   system.sdk_version
 *   transportVersion()      -> Promise<number>    raw sdk_transport_version()
 *
 * Progress events are objects shaped like
 *   {stage, loaded, total, percent, source}  (stage names:
 *    'loading-sdk-wrapper', 'downloading-wasm', 'initializing-wasm',
 *    'ready', 'decompiling', 'error')
 * and are delivered to `init({onProgress})`, `preload(cb)`, vmCode's
 * `opts.onProgress`, and every listener registered with `onProgress(cb)`.
 * Concurrent callers share one load/init promise and all receive events.
 *
 * Requests are JSON-stringified, UTF-8 encoded and passed to
 * `sdk_invoke_json(operation_id, Uint8Array)`; the returned envelope is
 * `{ok:1, body}` or `{ok:0, code, msg, detail}`.
 *
 * NOTE: `version()` resolves the op-1 body object
 * (`{schema, package_version, abi:{major,minor}}`), not a number — op 1 has
 * no numeric return. Use `transportVersion()` for the numeric transport id.
 */
(function (root) {
    'use strict';

    // Keep SDK_VERSION in sync with the lazy bridge loader in
    // app/component/html/html.js (HAC_SDK_BRIDGE_VERSION), the wrapper's
    // default wasm path, and the pinned hashes below.
    var SDK_VERSION = '2';
    var WRAPPER_PATH = '/sdk/hacash_sdk.js';
    var WASM_PATH = '/sdk/hacash_sdk.wasm';
    var WRAPPER_URL = WRAPPER_PATH + '?v=' + SDK_VERSION;
    var WASM_URL = WASM_PATH + '?v=' + SDK_VERSION;
    // SHA-256 of the exact static/sdk/hacash_sdk.js wrapper bytes (3932 bytes)
    // and static/sdk/hacash_sdk.wasm bytes (1012118 bytes, extracted verbatim
    // from the original base64-embedded wasm).
    var WRAPPER_SHA256 = 'e064b10745e93371f1bce963fb87f703005f1a06f196d1bb45064e4d3e25778e';
    var WASM_SHA256 = '999d00f25d97b0fd2e5da1e446084a06b33e049fd9001ad9847a65013c38d4ca';

    var CACHE_NAME = 'hacash-sdk-' + SDK_VERSION;
    var IDB_NAME = 'hacash-sdk-store';
    var IDB_STORE = 'sdk';
    var IDB_WRAPPER_KEY = 'v' + SDK_VERSION + ':wrapper';
    var IDB_WASM_KEY = 'v' + SDK_VERSION + ':wasm';

    var OP_SDK_VERSION = 1;
    var OP_ACTION_DESCRIBE = 24;
    var OP_VM_CODE = 25;
    // Server-side defaults anyway; pinned here so callers always get a format.
    var DEFAULT_FORMAT = { 0: 'assembly', 1: 'fitsh', 2: 'raw' };

    var _exports = null;   // cached wasm-bindgen exports after init
    var _pending = null;   // shared in-flight init promise (no retry storm)
    var _listeners = [];   // [{cb}]
    var _snapshot = null;  // last load-stage progress (for late joiners)
    var _warned = {};
    var _idbPromise = null;

    function warnOnce(key, msg) {
        if (_warned[key]) return;
        _warned[key] = true;
        try {
            if (root.console && typeof root.console.warn === 'function') {
                root.console.warn(msg);
            }
        } catch (e) { /* ignore */ }
    }

    function loadError(code, msg) {
        var err = new Error(msg || 'sdk: load failed');
        err.code = code || 'SDK_LOAD';
        err.sdkLoad = true;
        return err;
    }

    ///////////////////////////////////////////////////////////////////////
    // Progress events / listeners
    ///////////////////////////////////////////////////////////////////////

    function isLoadStage(stage) {
        return stage === 'loading-sdk-wrapper'
            || stage === 'downloading-wasm'
            || stage === 'initializing-wasm';
    }

    function emitProgress(evt) {
        if (!evt || typeof evt !== 'object') return;
        if (isLoadStage(evt.stage)) {
            _snapshot = evt;
        } else if (evt.stage === 'ready' || evt.stage === 'error') {
            _snapshot = null;
        }
        var entries = _listeners.slice();
        for (var i = 0; i < entries.length; i++) {
            try {
                entries[i].cb(evt);
            } catch (e) {
                warnOnce('progress-listener', '[sdk] progress listener failed: ' + (e && e.message || e));
            }
        }
    }

    function onProgress(cb) {
        if (typeof cb !== 'function') {
            return function () {};
        }
        var entry = { cb: cb };
        _listeners.push(entry);
        if (_snapshot) {
            try { cb(_snapshot); } catch (e) {
                warnOnce('progress-listener', '[sdk] progress listener failed: ' + (e && e.message || e));
            }
        }
        return function off() {
            var i = _listeners.indexOf(entry);
            if (i >= 0) _listeners.splice(i, 1);
        };
    }

    function progressCallback(opts) {
        if (typeof opts === 'function') return opts;
        if (opts && typeof opts === 'object' && typeof opts.onProgress === 'function') {
            return opts.onProgress;
        }
        return null;
    }

    function withProgress(promise, cb) {
        if (typeof cb !== 'function') return promise;
        var off = onProgress(cb);
        return promise.then(function (val) {
            off();
            return val;
        }, function (err) {
            off();
            throw err;
        });
    }

    ///////////////////////////////////////////////////////////////////////
    // SHA-256 verification (crypto.subtle when available; warns + proceeds
    // without verification when unavailable, never throws)
    ///////////////////////////////////////////////////////////////////////

    function toHex(bytes) {
        var out = '';
        for (var i = 0; i < bytes.length; i++) {
            var b = bytes[i];
            out += (b < 16 ? '0' : '') + b.toString(16);
        }
        return out;
    }

    function sha256Hex(data) {
        try {
            var subtle = root.crypto && root.crypto.subtle;
            if (!subtle || typeof subtle.digest !== 'function') {
                return Promise.resolve(null);
            }
            var bytes = data;
            if (typeof data === 'string') {
                if (typeof root.TextEncoder !== 'function') {
                    return Promise.resolve(null);
                }
                bytes = new root.TextEncoder().encode(data);
            }
            return Promise.resolve(subtle.digest('SHA-256', bytes)).then(
                function (digest) { return toHex(new Uint8Array(digest)); },
                function (e) {
                    warnOnce('subtle-error', '[sdk] SHA-256 verification unavailable: ' + (e && e.message || e));
                    return null;
                }
            );
        } catch (e) {
            warnOnce('subtle-error', '[sdk] SHA-256 verification unavailable: ' + (e && e.message || e));
            return Promise.resolve(null);
        }
    }

    function verifySha(label, data, expected) {
        return sha256Hex(data).then(function (got) {
            if (got === null) {
                warnOnce('noverify-' + label, '[sdk] crypto.subtle unavailable; skipping SHA-256 check for ' + label);
                return true;
            }
            if (got === expected) return true;
            try {
                if (root.console && typeof root.console.warn === 'function') {
                    root.console.warn('[sdk] ' + label + ' SHA-256 mismatch: got ' + got + ', expected ' + expected);
                }
            } catch (e) { /* ignore */ }
            return false;
        });
    }

    ///////////////////////////////////////////////////////////////////////
    // Cache Storage (primary) / IndexedDB (fallback)
    ///////////////////////////////////////////////////////////////////////

    function cacheAvailable() {
        try {
            return !!(root.caches && typeof root.caches.open === 'function'
                && typeof root.Response === 'function');
        } catch (e) {
            return false;
        }
    }

    function cacheOpen() {
        return Promise.resolve().then(function () {
            if (!cacheAvailable()) return null;
            return root.caches.open(CACHE_NAME);
        }).catch(function (e) {
            warnOnce('cache-open', '[sdk] Cache Storage unavailable: ' + (e && e.message || e));
            return null;
        });
    }

    function cacheReadBytes(url) {
        return cacheOpen().then(function (cache) {
            if (!cache) return null;
            return cache.match(url).then(function (resp) {
                if (!resp) return null;
                return resp.arrayBuffer().catch(function () {
                    // unreadable/corrupted cached body: drop it so the next
                    // read refetches from the network
                    return cache.delete(url).catch(function () { return false; }).then(function () {
                        return null;
                    });
                });
            });
        }).catch(function (e) {
            warnOnce('cache-read', '[sdk] Cache Storage read failed: ' + (e && e.message || e));
            return null;
        });
    }

    function cacheWriteBytes(url, buffer, contentType) {
        return cacheOpen().then(function (cache) {
            if (!cache) return false;
            var resp = new root.Response(buffer, {
                status: 200,
                headers: { 'Content-Type': contentType || 'application/octet-stream' }
            });
            return cache.put(url, resp).then(function () { return true; });
        }).catch(function (e) {
            warnOnce('cache-write', '[sdk] Cache Storage write failed: ' + (e && e.message || e));
            return false;
        });
    }

    function cacheDelete(url) {
        return cacheOpen().then(function (cache) {
            if (!cache) return false;
            return cache.delete(url).then(function () { return true; });
        }).catch(function () { return false; });
    }

    function idbOpen() {
        if (_idbPromise) return _idbPromise;
        var available = false;
        try {
            available = !!(root.indexedDB && typeof root.indexedDB.open === 'function');
        } catch (e) {
            available = false;
        }
        if (!available) return Promise.resolve(null);
        _idbPromise = new Promise(function (resolve) {
            var settled = false;
            function done(db) {
                if (settled) return;
                settled = true;
                resolve(db);
            }
            try {
                var req = root.indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = function () {
                    try {
                        var db = req.result;
                        if (!db.objectStoreNames.contains(IDB_STORE)) {
                            db.createObjectStore(IDB_STORE);
                        }
                    } catch (e) { /* ignore */ }
                };
                req.onsuccess = function () {
                    var db = req.result;
                    try {
                        db.onversionchange = function () {
                            try { db.close(); } catch (e) { /* ignore */ }
                            _idbPromise = null;
                        };
                    } catch (e) { /* ignore */ }
                    done(db);
                };
                req.onerror = function () {
                    _idbPromise = null;
                    warnOnce('idb-open', '[sdk] IndexedDB unavailable: ' + (req.error && req.error.message || 'open failed'));
                    done(null);
                };
                req.onblocked = function () {
                    _idbPromise = null;
                    warnOnce('idb-blocked', '[sdk] IndexedDB open blocked (degrading to network)');
                    done(null);
                };
            } catch (e) {
                _idbPromise = null;
                warnOnce('idb-open', '[sdk] IndexedDB unavailable: ' + (e && e.message || e));
                done(null);
            }
        });
        return _idbPromise;
    }

    function idbGet(key) {
        return idbOpen().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, 'readonly');
                    var req = tx.objectStore(IDB_STORE).get(key);
                    req.onsuccess = function () {
                        resolve(req.result === undefined ? null : req.result);
                    };
                    req.onerror = function () { resolve(null); };
                    tx.onerror = function () { resolve(null); };
                    tx.onabort = function () { resolve(null); };
                } catch (e) {
                    resolve(null);
                }
            });
        }).catch(function () { return null; });
    }

    function idbPut(key, value) {
        return idbOpen().then(function (db) {
            if (!db) return false;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, 'readwrite');
                    tx.objectStore(IDB_STORE).put(value, key);
                    tx.oncomplete = function () { resolve(true); };
                    tx.onerror = function () {
                        warnOnce('idb-write', '[sdk] IndexedDB write failed (quota/private mode?); continuing without local cache');
                        resolve(false);
                    };
                    tx.onabort = function () {
                        warnOnce('idb-write', '[sdk] IndexedDB write aborted (quota/private mode?); continuing without local cache');
                        resolve(false);
                    };
                } catch (e) {
                    warnOnce('idb-write', '[sdk] IndexedDB write failed: ' + (e && e.message || e));
                    resolve(false);
                }
            });
        }).catch(function () { return false; });
    }

    function idbDelete(key) {
        return idbOpen().then(function (db) {
            if (!db) return false;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, 'readwrite');
                    tx.objectStore(IDB_STORE).delete(key);
                    tx.oncomplete = function () { resolve(true); };
                    tx.onerror = function () { resolve(false); };
                    tx.onabort = function () { resolve(false); };
                } catch (e) {
                    resolve(false);
                }
            });
        }).catch(function () { return false; });
    }

    function persistArtifact(kind, buffer, text) {
        // Cache Storage is primary; if it is unavailable/unusable (or the
        // write fails), fall back to IndexedDB. Never rejects.
        var url = kind === 'wrapper' ? WRAPPER_URL : WASM_URL;
        var ctype = kind === 'wrapper'
            ? 'application/javascript; charset=utf-8'
            : 'application/wasm';
        return cacheWriteBytes(url, buffer, ctype).then(function (cached) {
            if (cached) return true;
            var key = kind === 'wrapper' ? IDB_WRAPPER_KEY : IDB_WASM_KEY;
            var value = kind === 'wrapper'
                ? { v: SDK_VERSION, kind: 'wrapper', text: text }
                : { v: SDK_VERSION, kind: 'wasm', buffer: buffer };
            return idbPut(key, value);
        });
    }

    function asArrayBuffer(v) {
        if (!v || typeof v !== 'object') return null;
        var tag = Object.prototype.toString.call(v);
        if (tag === '[object ArrayBuffer]') return v;
        if (typeof v.byteLength === 'number' && typeof v.byteOffset === 'number'
                && typeof v.buffer === 'object') {
            try {
                return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
            } catch (e) { return null; }
        }
        return null;
    }

    function decodeUtf8(buffer) {
        try {
            if (typeof root.TextDecoder === 'function') {
                return new root.TextDecoder('utf-8').decode(new Uint8Array(buffer));
            }
        } catch (e) { /* fall through */ }
        var bytes = new Uint8Array(buffer);
        var out = '';
        for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
        return out;
    }

    function fetchBytes(url) {
        if (typeof root.fetch !== 'function') {
            return Promise.reject(loadError('SDK_NO_FETCH', 'sdk: fetch is not available'));
        }
        return root.fetch(url, { credentials: 'same-origin' });
    }

    ///////////////////////////////////////////////////////////////////////
    // Wrapper: cache -> IDB -> network (SHA-256 verified), then execute
    ///////////////////////////////////////////////////////////////////////

    function loadWrapperArtifact() {
        function fromCache() {
            return cacheReadBytes(WRAPPER_URL).then(function (buf) {
                buf = asArrayBuffer(buf);
                if (!buf) return null;
                return verifySha('wrapper', buf, WRAPPER_SHA256).then(function (ok) {
                    if (!ok) {
                        return cacheDelete(WRAPPER_URL).then(function () { return null; });
                    }
                    return { text: decodeUtf8(buf), bytes: buf.byteLength, source: 'cache' };
                });
            });
        }
        function fromIdb() {
            return idbGet(IDB_WRAPPER_KEY).then(function (rec) {
                if (!rec || typeof rec.text !== 'string') return null;
                return verifySha('wrapper', rec.text, WRAPPER_SHA256).then(function (ok) {
                    if (!ok) {
                        return idbDelete(IDB_WRAPPER_KEY).then(function () { return null; });
                    }
                    return { text: rec.text, bytes: rec.text.length, source: 'idb' };
                });
            });
        }
        function fromNetwork() {
            emitProgress({
                stage: 'loading-sdk-wrapper', source: 'network',
                loaded: 0, total: 0, percent: 0
            });
            return fetchBytes(WRAPPER_URL).then(function (resp) {
                if (!resp || !resp.ok) {
                    throw loadError('SDK_WRAPPER_HTTP', 'sdk: failed to load SDK wrapper (HTTP '
                        + (resp ? resp.status : '?') + ')');
                }
                return resp.arrayBuffer();
            }).then(function (buf) {
                buf = asArrayBuffer(buf) || buf;
                return verifySha('wrapper', buf, WRAPPER_SHA256).then(function (ok) {
                    if (!ok) {
                        throw loadError('SDK_WRAPPER_HASH', 'sdk: SDK wrapper failed SHA-256 verification');
                    }
                    var text = decodeUtf8(buf);
                    emitProgress({
                        stage: 'loading-sdk-wrapper', source: 'network',
                        loaded: buf.byteLength, total: buf.byteLength, percent: 100
                    });
                    return persistArtifact('wrapper', buf, text).then(function () {
                        return { text: text, bytes: buf.byteLength, source: 'network' };
                    });
                });
            });
        }
        return fromCache().then(function (res) {
            if (res) {
                emitProgress({
                    stage: 'loading-sdk-wrapper', source: res.source,
                    loaded: res.bytes, total: res.bytes, percent: 100
                });
                return res;
            }
            return fromIdb().then(function (res2) {
                if (res2) {
                    emitProgress({
                        stage: 'loading-sdk-wrapper', source: res2.source,
                        loaded: res2.bytes, total: res2.bytes, percent: 100
                    });
                    return res2;
                }
                return fromNetwork();
            });
        });
    }

    function hasUsableGlobalWrapper() {
        try {
            return typeof root.hacash_sdk === 'function'
                && root.hacash_sdk.acceptsExternalWasm === true;
        } catch (e) {
            return false;
        }
    }

    function executeWrapper(text) {
        return new Promise(function (resolve, reject) {
            var doc = root.document;
            var done = false;
            var timer = null;
            var url = null;
            var el = null;

            function cleanup() {
                if (timer) {
                    try { clearTimeout(timer); } catch (e) { /* ignore */ }
                    timer = null;
                }
                if (url) {
                    var u = root.URL || root.webkitURL;
                    if (u && typeof u.revokeObjectURL === 'function') {
                        try { setTimeout(function () { u.revokeObjectURL(url); }, 1000); } catch (e) { /* ignore */ }
                    }
                    url = null;
                }
                if (el && el.parentNode) {
                    try { el.parentNode.removeChild(el); } catch (e) { /* ignore */ }
                }
                el = null;
            }

            function finish(err) {
                if (done) return;
                done = true;
                cleanup();
                if (err) reject(err);
                else resolve();
            }

            function tryFunction() {
                try {
                    // Function body gives top-level `let` declarations a
                    // private scope while `globalThis.hacash_sdk` lands on the
                    // real global; works on plain HTTP and HTTPS (no CSP).
                    (new Function(text))();
                    if (!hasUsableGlobalWrapper()) {
                        throw new Error('SDK wrapper did not define external-wasm hacash_sdk');
                    }
                    finish(null);
                } catch (e) {
                    finish(loadError('SDK_WRAPPER_EXEC',
                        'sdk: failed to execute SDK wrapper: ' + (e && e.message || e)));
                }
            }

            try {
                var BlobCtor = root.Blob;
                var URLobj = root.URL || root.webkitURL;
                if (BlobCtor && URLobj && typeof URLobj.createObjectURL === 'function'
                        && doc && typeof doc.createElement === 'function') {
                    var blob = new BlobCtor([text], { type: 'application/javascript' });
                    url = URLobj.createObjectURL(blob);
                    el = doc.createElement('script');
                    el.src = url;
                    el.async = true;
                    el.setAttribute('data-hac-sdk-wrapper', '1');
                    el.onload = function () {
                        if (!hasUsableGlobalWrapper()) {
                            finish(loadError('SDK_WRAPPER_EXEC',
                                'sdk: SDK wrapper did not define external-wasm hacash_sdk'));
                        } else {
                            finish(null);
                        }
                    };
                    // Blob script blocked/failed: fall back to a function body
                    el.onerror = function () { tryFunction(); };
                    timer = setTimeout(function () {
                        finish(loadError('SDK_WRAPPER_TIMEOUT', 'sdk: SDK wrapper execution timed out'));
                    }, 15000);
                    (doc.head || doc.documentElement || doc.body).appendChild(el);
                } else {
                    tryFunction();
                }
            } catch (e) {
                if (!done) tryFunction();
            }
        });
    }

    function ensureWrapper() {
        if (hasUsableGlobalWrapper()) {
            emitProgress({
                stage: 'loading-sdk-wrapper', source: 'global',
                loaded: 0, total: 0, percent: 100
            });
            return Promise.resolve();
        }
        return loadWrapperArtifact().then(function (art) {
            return executeWrapper(art.text).then(function () {
                if (!hasUsableGlobalWrapper()) {
                    throw loadError('SDK_WRAPPER_EXEC',
                        'sdk: SDK wrapper did not define external-wasm hacash_sdk');
                }
            });
        });
    }

    ///////////////////////////////////////////////////////////////////////
    // WASM: cache -> IDB -> streaming network fetch (progress + SHA-256)
    ///////////////////////////////////////////////////////////////////////

    function readStreamResponse(resp, total) {
        return new Promise(function (resolve, reject) {
            var reader;
            try {
                reader = resp.body.getReader();
            } catch (e) {
                reject(loadError('SDK_WASM_STREAM', 'sdk: cannot read wasm download stream: '
                    + (e && e.message || e)));
                return;
            }
            var chunks = [];
            var loaded = 0;
            function finish() {
                var out = new Uint8Array(loaded);
                var off = 0;
                for (var i = 0; i < chunks.length; i++) {
                    out.set(chunks[i], off);
                    off += chunks[i].byteLength;
                }
                resolve(out.buffer);
            }
            function pump() {
                reader.read().then(function (r) {
                    if (r.done) {
                        emitProgress({
                            stage: 'downloading-wasm', source: 'network',
                            loaded: loaded, total: total || loaded, percent: 100
                        });
                        finish();
                        return;
                    }
                    if (r.value && r.value.byteLength) {
                        chunks.push(r.value);
                        loaded += r.value.byteLength;
                        emitProgress({
                            stage: 'downloading-wasm', source: 'network',
                            loaded: loaded,
                            total: total,
                            percent: total > 0
                                ? Math.min(100, Math.floor(loaded * 100 / total))
                                : null
                        });
                    }
                    pump();
                }, function (err) {
                    reject(loadError('SDK_WASM_NETWORK',
                        'sdk: wasm download failed: ' + (err && err.message || err)));
                });
            }
            pump();
        });
    }

    function loadWasmArtifact() {
        function fromCache() {
            return cacheReadBytes(WASM_URL).then(function (buf) {
                buf = asArrayBuffer(buf);
                if (!buf) return null;
                return verifySha('wasm', buf, WASM_SHA256).then(function (ok) {
                    if (!ok) {
                        return cacheDelete(WASM_URL).then(function () { return null; });
                    }
                    return { buffer: buf, bytes: buf.byteLength, source: 'cache' };
                });
            });
        }
        function fromIdb() {
            return idbGet(IDB_WASM_KEY).then(function (rec) {
                var buf = rec ? asArrayBuffer(rec.buffer) : null;
                if (!buf) return null;
                return verifySha('wasm', buf, WASM_SHA256).then(function (ok) {
                    if (!ok) {
                        return idbDelete(IDB_WASM_KEY).then(function () { return null; });
                    }
                    return { buffer: buf, bytes: buf.byteLength, source: 'idb' };
                });
            });
        }
        function fromNetwork() {
            emitProgress({
                stage: 'downloading-wasm', source: 'network',
                loaded: 0, total: 0, percent: 0
            });
            return fetchBytes(WASM_URL).then(function (resp) {
                if (!resp || !resp.ok) {
                    throw loadError('SDK_WASM_HTTP', 'sdk: failed to download wasm (HTTP '
                        + (resp ? resp.status : '?') + ')');
                }
                var total = 0;
                try {
                    var cl = resp.headers && typeof resp.headers.get === 'function'
                        ? resp.headers.get('Content-Length') : '';
                    if (cl) {
                        var n = parseInt(cl, 10);
                        if (n > 0) total = n;
                    }
                    // With Content-Encoding the header length is the compressed
                    // size while the stream yields decoded bytes; avoid a bogus
                    // percentage (fall back to loaded-only progress).
                    var enc = resp.headers && typeof resp.headers.get === 'function'
                        ? (resp.headers.get('Content-Encoding') || '') : '';
                    if (enc && enc.toLowerCase() !== 'identity') total = 0;
                } catch (e) { total = 0; }
                if (resp.body && typeof resp.body.getReader === 'function') {
                    return readStreamResponse(resp, total);
                }
                return resp.arrayBuffer().then(function (buf) {
                    buf = asArrayBuffer(buf) || buf;
                    emitProgress({
                        stage: 'downloading-wasm', source: 'network',
                        loaded: buf.byteLength, total: total || buf.byteLength, percent: 100
                    });
                    return buf;
                });
            }).then(function (buf) {
                return verifySha('wasm', buf, WASM_SHA256).then(function (ok) {
                    if (!ok) {
                        throw loadError('SDK_WASM_HASH', 'sdk: wasm failed SHA-256 verification');
                    }
                    return persistArtifact('wasm', buf, null).then(function () {
                        return buf;
                    });
                });
            });
        }
        return fromCache().then(function (res) {
            if (res) {
                emitProgress({
                    stage: 'downloading-wasm', source: res.source,
                    loaded: res.bytes, total: res.bytes, percent: 100
                });
                return res.buffer;
            }
            return fromIdb().then(function (res2) {
                if (res2) {
                    emitProgress({
                        stage: 'downloading-wasm', source: res2.source,
                        loaded: res2.bytes, total: res2.bytes, percent: 100
                    });
                    return res2.buffer;
                }
                return fromNetwork();
            });
        });
    }

    ///////////////////////////////////////////////////////////////////////
    // Init / invoke
    ///////////////////////////////////////////////////////////////////////

    function callLoader(wasmBuffer) {
        var result;
        try {
            result = root.hacash_sdk(wasmBuffer);
        } catch (e) {
            return Promise.reject(loadError('SDK_INIT',
                'sdk: hacash_sdk init failed: ' + (e && e.message || e)));
        }
        if (!result || typeof result.then !== 'function') {
            return Promise.reject(loadError('SDK_INIT', 'sdk: hacash_sdk() did not return a promise'));
        }
        return result.then(function (exports) {
            if (!exports || typeof exports.sdk_invoke_json !== 'function'
                    || typeof exports.sdk_transport_version !== 'function') {
                throw loadError('SDK_INIT', 'sdk: wasm exports missing sdk_invoke_json');
            }
            return exports;
        }, function (e) {
            throw loadError('SDK_INIT', 'sdk: wasm init failed: ' + (e && e.message || e));
        });
    }

    function doInit() {
        return Promise.resolve().then(function () {
            if (typeof root.WebAssembly === 'undefined' || root.WebAssembly === null
                    || typeof root.WebAssembly.instantiate !== 'function') {
                throw loadError('SDK_NO_WASM', 'sdk: WebAssembly is not available in this browser');
            }
            if (typeof root.TextDecoder !== 'function') {
                throw loadError('SDK_NO_TEXTDECODER', 'sdk: TextDecoder is not available in this browser');
            }
            return ensureWrapper();
        }).then(function () {
            return loadWasmArtifact();
        }).then(function (wasmBuffer) {
            emitProgress({
                stage: 'initializing-wasm', source: null,
                loaded: wasmBuffer.byteLength, total: wasmBuffer.byteLength, percent: 100
            });
            return callLoader(wasmBuffer);
        });
    }

    function ensureInitPromise() {
        if (_exports) {
            return Promise.resolve(_exports);
        }
        if (_pending) {
            return _pending;
        }
        _pending = doInit().then(function (exports) {
            _exports = exports;
            _pending = null;
            emitProgress({ stage: 'ready' });
            return exports;
        }, function (err) {
            // Reset internal state so a later init() can retry; never poison cache.
            _exports = null;
            _pending = null;
            var loadErr = (err && err.sdkLoad)
                ? err
                : loadError('SDK_LOAD', (err && err.message) || String(err));
            emitProgress({ stage: 'error', code: loadErr.code, error: loadErr.message });
            throw loadErr;
        });
        return _pending;
    }

    function init(opts) {
        var cb = progressCallback(opts);
        var off = cb ? onProgress(cb) : null;
        var p = ensureInitPromise();
        if (!off) return p;
        return p.then(function (exports) {
            off();
            return exports;
        }, function (err) {
            off();
            throw err;
        });
    }

    function preload(onProgressCb) {
        return init({ onProgress: onProgressCb });
    }

    // One JSON-envelope round trip; rejects with `sdk: <msg> (<code>)`.
    function invoke(opId, payload) {
        return init().then(function (exports) {
            if (opId === OP_VM_CODE) {
                emitProgress({
                    stage: 'decompiling', source: null,
                    loaded: null, total: null, percent: null
                });
            }
            if (typeof root.TextEncoder !== 'function') {
                throw new Error('sdk: TextEncoder is not available');
            }
            var request = (payload === undefined || payload === null) ? {} : payload;
            var requestBytes = new root.TextEncoder().encode(JSON.stringify(request));
            var raw = exports.sdk_invoke_json(opId, requestBytes);
            var envelope;
            try {
                envelope = JSON.parse(raw);
            } catch (e) {
                throw new Error('sdk: invalid JSON envelope from wasm');
            }
            if (envelope && envelope.ok === 1) {
                return envelope.body;
            }
            var msg = (envelope && envelope.msg) || 'unknown error';
            var code = (envelope && typeof envelope.code !== 'undefined') ? envelope.code : 0;
            throw new Error('sdk: ' + msg + ' (' + code + ')');
        });
    }

    // op 25 vm.code. codes: hex (0x prefix tolerated by the sdk); codeType:
    // '0' bytecode | '1' irnode/fitsh | '2' rv64im (raw format only).
    // opts: {format?, limit?, offset?, onProgress?} — limit/offset are bytes.
    function vmCode(codesHex, codeType, opts) {
        if (typeof codesHex !== 'string' || codesHex.length === 0) {
            return Promise.reject(new Error('sdk: vmCode requires a codes hex string'));
        }
        var ct = String(codeType);
        if (ct !== '0' && ct !== '1' && ct !== '2') {
            return Promise.reject(new Error('sdk: vmCode code_type must be 0, 1 or 2'));
        }
        var request = { codes: codesHex, code_type: ct };
        opts = opts || {};
        var format = (opts.format === undefined || opts.format === null || opts.format === '')
            ? DEFAULT_FORMAT[ct]
            : opts.format;
        request.format = String(format);
        if (opts.limit !== undefined && opts.limit !== null) {
            request.limit = opts.limit;
        }
        if (opts.offset !== undefined && opts.offset !== null) {
            request.offset = opts.offset;
        }
        return withProgress(invoke(OP_VM_CODE, request), opts.onProgress);
    }

    // op 24 action.describe; facets: optional {description, json, code}.
    function describe(actionHex, facets, opts) {
        if (typeof actionHex !== 'string' || actionHex.length === 0) {
            return Promise.reject(new Error('sdk: describe requires an action wire hex string'));
        }
        var request = { action: actionHex };
        if (facets && typeof facets === 'object') {
            request.describe = facets;
        }
        var cb = progressCallback(opts);
        var off = cb ? onProgress(cb) : null;
        var p = invoke(OP_ACTION_DESCRIBE, request);
        if (!off) return p;
        return p.then(function (body) { off(); return body; },
            function (err) { off(); throw err; });
    }

    // op 1 system.sdk_version -> {schema, package_version, abi:{major,minor}}.
    function version(opts) {
        return withProgress(invoke(OP_SDK_VERSION, {}), progressCallback(opts));
    }

    function transportVersion() {
        return init().then(function (exports) {
            return exports.sdk_transport_version();
        });
    }

    root.HacSdkBridge = {
        init: init,
        preload: preload,
        onProgress: onProgress,
        vmCode: vmCode,
        describe: describe,
        version: version,
        transportVersion: transportVersion
    };

    // expose constants for diagnostics/tests without changing the public API
    try {
        root.HacSdkBridge.sdkVersion = SDK_VERSION;
        root.HacSdkBridge.wrapperUrl = WRAPPER_URL;
        root.HacSdkBridge.wasmUrl = WASM_URL;
        root.HacSdkBridge.cacheName = CACHE_NAME;
    } catch (e) { /* ignore */ }

}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this)));
