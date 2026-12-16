

;(function () {

    // Lazy decompile areas (details.cexp) inside the tx page action details:
    // MainCall codes, P2SH lockbox and each deploy/update function. Code hex
    // + code type are injected server-side as one JSON payload (#txcodes);
    // the browser sdk bridge is loaded lazily via loadSdkBridge()
    // (app/component/html/html.js) only when the user first expands an area —
    // never on page open. Anything that fails degrades to raw hex + a note,
    // with a retry link when loading the SDK/decompiler fails.

    var CACHE = null;

    function payload() {
        if (CACHE) return CACHE;
        var el = document.getElementById('txcodes');
        var out = {};
        try {
            out = JSON.parse(el.textContent || '{}') || {};
        } catch (e) {
            out = {};
        }
        CACHE = out;
        return out;
    }

    function setNote(foot, txt, cls) {
        if (!foot) return;
        foot.textContent = txt || '';
        foot.className = 'cfoot' + (cls ? ' ' + cls : '');
    }

    function hexFallback(pre, hex) {
        if (pre) {
            pre.textContent = hex || '';
        }
    }

    function fmtBytes(n) {
        n = Number(n) || 0;
        if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
        if (n >= 1024) return Math.round(n / 1024) + ' KB';
        return Math.round(n) + ' B';
    }

    function progressText(strs, evt) {
        if (!evt || !evt.stage) return null;
        var st = evt.stage;
        var src = evt.source ? String(evt.source) : '';
        if (st === 'downloading-wasm') {
            if (src && src !== 'network') {
                return strs.loading_cache || 'Loading decompiler from cache…';
            }
            var loaded = Number(evt.loaded) || 0;
            var total = Number(evt.total) || 0;
            var pct = (typeof evt.percent === 'number' && !isNaN(evt.percent))
                ? evt.percent : null;
            if (!loaded && !total) {
                return strs.bridge_loading || 'Loading decompiler…';
            }
            if (total > 0 && pct !== null) {
                return String(strs.downloading || 'Loading decompiler {pct}% ({loaded} / {total})')
                    .replace('{pct}', String(Math.round(pct)))
                    .replace('{loaded}', fmtBytes(loaded))
                    .replace('{total}', fmtBytes(total));
            }
            return String(strs.downloading_nopct || 'Loading decompiler ({loaded})')
                .replace('{loaded}', fmtBytes(loaded || total));
        }
        if (st === 'loading-sdk-wrapper') {
            if (src === 'cache' || src === 'idb') {
                return strs.loading_cache || 'Loading decompiler from cache…';
            }
            return strs.bridge_loading || 'Loading decompiler…';
        }
        if (st === 'initializing-wasm') {
            return strs.initializing || 'Initializing decompiler…';
        }
        if (st === 'decompiling') {
            return strs.loading || 'Decompiling…';
        }
        return null;
    }

    function showRetry(foot, txt, strs, cb) {
        if (!foot) return;
        foot.textContent = '';
        foot.className = 'cfoot cdegr';
        if (txt) foot.appendChild(document.createTextNode(txt));
        var retry = document.createElement('a');
        retry.href = 'javascript:;';
        retry.className = 'cretry';
        retry.textContent = strs.retry || 'Retry';
        retry.onclick = function (ev) {
            if (ev && ev.preventDefault) ev.preventDefault();
            cb();
        };
        if (txt) foot.appendChild(document.createTextNode(' '));
        foot.appendChild(retry);
    }

    function start(d) {
        if (!d || d.__cxStarted) return;
        var P = payload();
        var strs = P.i || {};
        var ent = (P.m || {})[d.getAttribute('data-ckey')];
        var pre = d.querySelector('.cpre');
        var foot = d.querySelector('.cfoot');
        if (!pre || !foot) return;
        if (!ent || !ent.hex) {
            d.__cxStarted = true;
            d.__cxDone = true;
            hexFallback(pre, ent && ent.hex);
            setNote(foot, strs.degrade, 'cdegr');
            return;
        }
        d.__cxStarted = true;
        d.__cxDone = false;
        pre.textContent = '';
        setNote(foot, strs.bridge_loading || strs.loading, 'cload');

        var phase = 'load';
        var acc = '';
        var offset = 0;

        function fail(err) {
            d.__cxStarted = false;
            d.__cxDone = true;
            hexFallback(pre, ent.hex);
            var isLoad = phase === 'load' || (err && err.sdkLoad);
            showRetry(foot,
                isLoad ? (strs.load_failed || strs.degrade) : (strs.degrade || strs.load_failed),
                strs,
                function () { start(d); });
        }

        function begin(br) {
            if (!br || typeof br.vmCode !== 'function') {
                var e = new Error('sdk bridge missing vmCode');
                e.sdkLoad = true;
                throw e;
            }
            phase = 'decompile';
            var pull = function () {
                var opts = offset ? { offset: offset } : {};
                opts.onProgress = function (evt) {
                    if (!d.__cxStarted || d.__cxDone) return;
                    var txt = progressText(strs, evt);
                    if (txt) setNote(foot, txt, 'cload');
                };
                var p;
                try {
                    p = br.vmCode(ent.hex, String(ent.ct), opts);
                } catch (err) {
                    fail(err);
                    return Promise.resolve();
                }
                return p.then(function (pg) {
                    if (d.__cxDone) return;
                    acc += pg.text || '';
                    pre.textContent = acc;
                    if (pg.truncated && pg.next_offset) {
                        offset = Number(pg.next_offset);
                        var more = document.createElement('a');
                        more.href = 'javascript:;';
                        more.className = 'cmore';
                        more.textContent = strs.more;
                        more.onclick = function (ev) {
                            ev.preventDefault();
                            if (!d.__cxStarted || d.__cxDone) return;
                            setNote(foot, strs.loading, 'cload');
                            pull().catch(function (err) { fail(err); });
                        };
                        foot.textContent = '';
                        foot.className = 'cfoot';
                        foot.appendChild(more);
                    } else {
                        // done: rv64im raw hex gets an explicit notice, others clean
                        d.__cxDone = true;
                        setNote(foot, String(ent.ct) === '2' ? strs.rv64 : '',
                            String(ent.ct) === '2' ? 'cdegr' : '');
                    }
                }, function (err) {
                    fail(err);
                });
            };
            return pull();
        }

        var loader;
        if (typeof loadSdkBridge === 'function') {
            loader = loadSdkBridge();
        } else {
            loader = Promise.reject(new Error('sdk bridge loader unavailable'));
        }
        loader.then(begin).catch(function (err) { fail(err); });
    }

    // toggle does not bubble: catch it in the capture phase at document level
    document.addEventListener('toggle', function (e) {
        var t = e.target;
        if (t && t.tagName === 'DETAILS' && t.className.indexOf('cexp') >= 0 && t.open) {
            start(t);
        }
    }, true);

})();

;VueCreateAppCommon('trs', {
    
},{
    toThousands,
    formatDate,
});
