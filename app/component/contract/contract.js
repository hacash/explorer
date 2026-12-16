

// the model's detail() preloads the first updates page into the
// server-rendered page; page counting here starts at 1 and "show more"
// requests page 2, 3, ... with the same page size
const UPS_PAGE_LIMIT = 20;
// fallback for pages served by an older model whose detail() response
// carries no updates.limit field (must match the model's UPDATES_FIRST_LIMIT,
// hascan pages by offset=(page-1)*limit, so a smaller "load more" page only
// lines up when the first page uses the same size)
const UPS_FIRST_LIMIT_FALLBACK = 20;

// browser-side decompile cache (B2): sessionStorage with an in-memory
// fallback; keyed by edition_hash + function identity + code_type + offset,
// so a contract update naturally invalidates old entries. Only successful
// vmCode results are stored (never bridge/sdk failures).
const DECOMP_CACHE_PREFIX = 'hacash.contract.decomp.v1:';
const DECOMP_CACHE_MAX_ENTRIES = 60;
const DECOMP_CACHE_MAX_CHARS = 600000;
const DECOMP_CACHE_SESSION_MAX_CHARS = 2000000;

// first-screen row threshold: the limit the model actually used when
// preloading the first updates page (exposed by contract.html as
// ups_first_limit, sourced from the detail response's updates.limit)
function upsFirstLimit() {
    return (typeof ups_first_limit == 'number' && ups_first_limit > 0)
        ? ups_first_limit : UPS_FIRST_LIMIT_FALLBACK
}

// hascan update txid ("0x"-prefixed 64-hex body hash) -> bare hash for the
// /tx/ link, or null when absent / not exactly that form (dirty data). Same
// guard as the server viewer's txHash() so the preloaded first page and the
// "load more" pages render links under exactly one rule.
function upsTxid(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    if(!/^0x[0-9a-fA-F]{64}$/.test(s)) {
        return null
    }
    return s.substr(2)
}

// normalize an updates table row: keep the existing display fields and add
// the per-row update-details UI state (hide/load/error/degraded/not-found)
function normUpsRow(one) {
    one = (one && typeof one == 'object') ? one : {}
    let x = (one.x === undefined || one.x === null) ? '' : (one.x + '')
    if(!/^[0-9a-fA-F]{64}$/.test(x)) {
        x = ''
    }
    return {
        h: (one.h !== undefined && one.h !== null) ? one.h : '',
        u: (one.u !== undefined && one.u !== null) ? one.u : '',
        e: (one.e !== undefined && one.e !== null) ? one.e : '',
        c: (one.c !== undefined && one.c !== null) ? one.c : '',
        x: x || null,
        _open: false,
        // 0 idle | 1 loading | 2 found | 3 error | 4 degraded | 5 not found
        ud_st: 0,
        ud_data: null,
    }
}

// map one hascan contract_update row into its display form (x = validated
// update tx link hash, or null = no link; mirrors the viewer's upsRow)
function upsRow(addrs, one) {
    one = (one && typeof one == 'object') ? one : {}
    let aid = one.updater_aid
    return normUpsRow({
        h: one.height,
        u: (addrs && aid !== undefined && aid !== null) ? (addrs[aid + ''] || '') : '',
        e: one.edit_size,
        c: one.protocol_cost !== undefined ? one.protocol_cost : '',
        x: upsTxid(one.txid),
    })
}

// normalize /api/contract/update changes into escaped-by-Vue display forms;
// missing or malformed entries are dropped and never become undefined/NaN
function updScalar(v) {
    return (typeof v == 'string' || typeof v == 'number') ? (v + '') : ''
}
function updChangesView(ch) {
    ch = (ch && typeof ch == 'object') ? ch : {}
    let arr = function(v) { return Array.isArray(v) ? v : [] }
    let addrs = function(v) {
        let out = []
        arr(v).forEach(function(a) {
            let s = updScalar(a)
            if(s) out.push(s)
        })
        return out
    }
    let repl = function(v) {
        let out = []
        arr(v).forEach(function(x) {
            if(!x || typeof x != 'object') return
            let idx = updScalar(x.idx)
            let a = updScalar(x.addr)
            out.push({ idx: idx === '' ? '-' : idx, a: a })
        })
        return out
    }
    let funcs = function(v) {
        let out = []
        arr(v).forEach(function(x) {
            if(!x || typeof x != 'object') return
            out.push({ sign: updScalar(x.sign), external: !!x.external })
        })
        return out
    }
    return {
        revision: updScalar(ch.revision),
        library_add: addrs(ch.library_add),
        library_replace_at: repl(ch.library_replace_at),
        inherit_add: addrs(ch.inherit_add),
        inherit_replace_at: repl(ch.inherit_replace_at),
        abstcalls: funcs(ch.abstcalls),
        userfuncs: funcs(ch.userfuncs),
        calcfuncs: funcs(ch.calcfuncs),
    }
}

// client i18n helper: strings are injected by contract.html as contract_i18n
// (server language data). fallback keeps rendering safe if a key is missing.
function ci(key, fallback) {
    try {
        if(typeof contract_i18n == 'object' && contract_i18n
            && contract_i18n[key] !== undefined && contract_i18n[key] !== null) {
            return contract_i18n[key] + ''
        }
    }catch(e) {}
    return fallback || key
}

/////////////////////////////////////////////////////////////
// B2: decompile cache (sessionStorage + in-memory fallback)
/////////////////////////////////////////////////////////////

let decompCacheMem = {};
let decompCacheOrder = [];
let decompCacheChars = 0;

function getSessionStore() {
    try {
        if(typeof window != 'undefined' && window.sessionStorage) {
            return window.sessionStorage
        }
    }catch(e) {}
    return null
}

function decompCacheNorm(o) {
    if(!o || typeof o != 'object') return null
    if(typeof o.text != 'string') return null
    let truncated = (o.truncated === true || o.truncated === 'true')
    let next = null
    if(o.next_offset !== undefined && o.next_offset !== null && o.next_offset !== '') {
        let n = parseInt(o.next_offset, 10)
        if(!isNaN(n) && n >= 0) next = n
    }
    return { text: o.text, truncated: truncated, next_offset: next }
}

function memCachePut(key, val) {
    if(Object.prototype.hasOwnProperty.call(decompCacheMem, key)) {
        decompCacheChars -= decompCacheMem[key].text.length
        let idx = decompCacheOrder.indexOf(key)
        if(idx >= 0) decompCacheOrder.splice(idx, 1)
    }
    decompCacheMem[key] = val
    decompCacheOrder.push(key)
    decompCacheChars += val.text.length
    while(decompCacheOrder.length > DECOMP_CACHE_MAX_ENTRIES
        || (decompCacheChars > DECOMP_CACHE_MAX_CHARS && decompCacheOrder.length > 1)) {
        let old = decompCacheOrder.shift()
        if(old === undefined) break
        if(Object.prototype.hasOwnProperty.call(decompCacheMem, old)) {
            decompCacheChars -= decompCacheMem[old].text.length
            delete decompCacheMem[old]
        }
    }
}

function pruneSessionCache(store, newChars) {
    try {
        let keys = []
        let total = 0
        for(let i = 0; i < store.length; i++) {
            let k = store.key(i)
            if(k && k.indexOf(DECOMP_CACHE_PREFIX) === 0) {
                let v = ''
                try { v = store.getItem(k) || '' } catch(e) { v = '' }
                keys.push({ k: k, size: v.length })
                total += v.length
            }
        }
        while(keys.length && (keys.length >= DECOMP_CACHE_MAX_ENTRIES
            || total + newChars > DECOMP_CACHE_SESSION_MAX_CHARS)) {
            let old = keys.shift()
            try { store.removeItem(old.k) } catch(e) {}
            total -= old.size
        }
    }catch(e) {}
}

function clearSessionCache(store) {
    try {
        let keys = []
        for(let i = 0; i < store.length; i++) {
            let k = store.key(i)
            if(k && k.indexOf(DECOMP_CACHE_PREFIX) === 0) keys.push(k)
        }
        for(let i = 0; i < keys.length; i++) {
            try { store.removeItem(keys[i]) } catch(e) {}
        }
    }catch(e) {}
}

function decompCacheGet(key) {
    if(Object.prototype.hasOwnProperty.call(decompCacheMem, key)) {
        let v = decompCacheMem[key]
        let idx = decompCacheOrder.indexOf(key)
        if(idx >= 0) {
            decompCacheOrder.splice(idx, 1)
            decompCacheOrder.push(key)
        }
        return v
    }
    let store = getSessionStore()
    if(!store) return null
    try {
        let raw = store.getItem(DECOMP_CACHE_PREFIX + key)
        if(!raw) return null
        let norm = decompCacheNorm(JSON.parse(raw))
        if(!norm) return null
        memCachePut(key, norm)
        return norm
    }catch(e) {
        return null
    }
}

function decompCacheSet(key, val) {
    let norm = decompCacheNorm(val)
    if(!norm) return
    memCachePut(key, norm)
    let store = getSessionStore()
    if(!store) return
    let skey = DECOMP_CACHE_PREFIX + key
    try {
        pruneSessionCache(store, norm.text.length)
        try {
            store.setItem(skey, JSON.stringify(norm))
        }catch(e) {
            // quota / private-mode failure: drop only our own entries and
            // retry once; the in-memory cache above still works
            clearSessionCache(store)
            try { store.setItem(skey, JSON.stringify(norm)) }catch(e2) {}
        }
    }catch(e) {}
}

/////////////////////////////////////////////////////////////
// B3: lazy contract code loading (/api/contract/sto)
/////////////////////////////////////////////////////////////

// SSR light metadata (set in mounted from the sto_client inline global)
let stoLocalMeta = null;
// raw code hex array aligned with the SSR fns order. NON-reactive module
// variable by design: big hex strings must never enter Vue reactive state.
let stoCodeHex = null;
// in-flight /api/contract/sto fetch shared by concurrent callers
let stoCodeFetchPromise = null;
// sticky mismatch marker: the fetched state no longer matches SSR
let stoCodeMismatch = false;

function stoNormFns(raw) {
    let out = []
    if(!Array.isArray(raw)) return out
    for(let i = 0; i < raw.length; i++) {
        let f = raw[i]
        if(!f || typeof f != 'object') continue
        let t = (f.t === 'a' || f.t === 'u' || f.t === 'c') ? f.t : 'u'
        let ct = (f.ct === '0' || f.ct === '1' || f.ct === '2') ? f.ct : null
        let params = []
        if(Array.isArray(f.params)) {
            for(let j = 0; j < f.params.length; j++) {
                let p = f.params[j]
                params.push((p === undefined || p === null) ? '' : (p + ''))
            }
        }
        let name = (f.name === undefined || f.name === null || f.name === '') ? null : (f.name + '')
        let output = (f.output === undefined || f.output === null) ? null : (f.output + '')
        let size = (f.size === undefined || f.size === null) ? '' : f.size
        let tn = f.tn ? (f.tn + '')
            : (ct === '0' ? 'bytecode' : (ct === '1' ? 'irnode' : (ct === '2' ? 'rv64im' : 'unknown')))
        out.push({
            t: t,
            sign: (f.sign === undefined || f.sign === null) ? '' : (f.sign + ''),
            name: name,
            external: !!f.external,
            params: params,
            output: output,
            ct: ct,
            tn: tn,
            size: size,
            _ci: out.length,
        })
    }
    return out
}

function buildStoLocalMeta() {
    let s = null
    try {
        s = (typeof sto_client == 'object' && sto_client) ? sto_client : null
    }catch(e) {
        s = null
    }
    if(!s) return { edition_hash: '', exists: false, fns: [] }
    if(Array.isArray(s)) {
        // defensive legacy shape (server now emits the object form)
        return { edition_hash: '', exists: s.length > 0, fns: stoNormFns(s) }
    }
    return {
        edition_hash: (s.edition_hash === undefined || s.edition_hash === null)
            ? '' : (s.edition_hash + ''),
        exists: !!s.exists,
        fns: stoNormFns(s.fns),
    }
}

function stoFnView(f) {
    return {
        t: f.t,
        sign: f.sign || '',
        name: f.name || null,
        external: !!f.external,
        params: Array.isArray(f.params) ? f.params.slice() : [],
        output: (f.output === undefined || f.output === null) ? null : f.output,
        ct: f.ct,
        tn: f.tn || 'unknown',
        size: f.size,
        _ci: f._ci,
        _key: (f.t || 'u') + '_' + f._ci,
        // v_st states: 0 idle | 1 decompiling | 2 text (+ optional more) |
        // 3 decompile failed -> hex fallback + retry | 4 rv64/unknown -> hex
        // only | 5 loading code | 6 code fetch degraded/failed + retry |
        // 7 state changed on chain -> reload page
        v_st: 0,
        v_text: '',
        v_next: null,
        v_err: '',
        v_code_err: '',
        v_show_hex: false,
        v_more_busy: false,
        v_fb: { sig: '', dec: '', hex: '' },
        // staged decompiler/SDK progress while v_st==1 (shared bridge load
        // events delivered per function, each function tracks its own stage)
        v_stage: '',
        v_dl_loaded: 0,
        v_dl_total: 0,
        v_dl_pct: null,
        v_dl_src: '',
    }
}

function stoFnHex(f) {
    if(!stoCodeHex || !f) return ''
    let i = f._ci
    if(i === undefined || i === null || i < 0 || i >= stoCodeHex.length) return ''
    let h = stoCodeHex[i]
    return typeof h === 'string' ? h : ''
}

// the sdk returns booleans as real booleans but numeric fields as decimal
// strings (PH1-sdk notes); accept both shapes
function stoTruncated(body) {
    return !!(body && (body.truncated === true || body.truncated === 'true'))
}

function stoNextOffset(body) {
    let n = parseInt(body && body.next_offset != undefined ? body.next_offset : NaN, 10)
    return isNaN(n) ? null : n
}

function stoCodeTypeNum(t) {
    return t === 'bytecode' ? '0' : (t === 'irnode' ? '1' : (t === 'rv64im' ? '2' : null))
}

// flatten fetched sto lists in card order: abstcalls, userfuncs, calcfuncs
function flattenFetchedStoFns(sto) {
    let out = []
    let push = function(t, list) {
        if(!Array.isArray(list)) return
        for(let i = 0; i < list.length; i++) {
            let f = list[i]
            if(!f || typeof f != 'object') continue
            let code = (f.code && typeof f.code == 'object') ? f.code : {}
            let data = (typeof code.data == 'string') ? code.data : ''
            out.push({
                t: t,
                sign: (f.sign === undefined || f.sign === null) ? '' : (f.sign + ''),
                ct: stoCodeTypeNum(code.type),
                data: data,
            })
        }
    }
    push('a', sto && sto.abstcalls)
    push('u', sto && sto.userfuncs)
    push('c', sto && sto.calcfuncs)
    return out
}

// verify the fetched state is usable and still matches the SSR light list;
// mismatch => caller shows "state changed, reload" instead of wrong code
function classifyStoData(data) {
    if(!data || typeof data != 'object') return { ok: false, kind: 'error' }
    if(data.ret !== undefined && data.ret !== 0) return { ok: false, kind: 'error' }
    if(data.degraded) return { ok: false, kind: 'degraded' }
    let sto = data.sto
    if(!sto || typeof sto != 'object') {
        return { ok: false, kind: data.degraded ? 'degraded' : 'error' }
    }
    if(sto.ret !== undefined && sto.ret !== 0) return { ok: false, kind: 'error' }
    if(sto.exists !== true) return { ok: false, kind: 'mismatch' }
    let local = stoLocalMeta
    if(!local) return { ok: false, kind: 'mismatch' }
    let fetched = flattenFetchedStoFns(sto)
    let lfns = local.fns || []
    if(fetched.length !== lfns.length) return { ok: false, kind: 'mismatch' }
    for(let i = 0; i < lfns.length; i++) {
        let a = lfns[i]
        let b = fetched[i]
        if(!a || !b) return { ok: false, kind: 'mismatch' }
        if((a.t || '') !== (b.t || '')) return { ok: false, kind: 'mismatch' }
        if((a.sign || '') !== (b.sign || '')) return { ok: false, kind: 'mismatch' }
        if((a.ct === undefined ? null : a.ct) !== (b.ct === undefined ? null : b.ct)) {
            return { ok: false, kind: 'mismatch' }
        }
    }
    // edition_hash comparison applies when both sides carry a value
    let le = local.edition_hash || ''
    let fe = (sto.edition_hash === undefined || sto.edition_hash === null)
        ? '' : (sto.edition_hash + '')
    if(le && fe && le !== fe) return { ok: false, kind: 'mismatch' }
    let hex = []
    for(let i = 0; i < fetched.length; i++) {
        hex.push(fetched[i].data || '')
    }
    return { ok: true, hex: hex }
}

// fetch /api/contract/sto once; concurrent callers share the same promise.
// Always resolves (never rejects): {ok:true} or {ok:false, kind}.
function fetchStoCodeOnce(address) {
    if(stoCodeHex) return Promise.resolve({ ok: true })
    if(stoCodeMismatch) return Promise.resolve({ ok: false, kind: 'mismatch' })
    if(stoCodeFetchPromise) return stoCodeFetchPromise
    stoCodeFetchPromise = new Promise(function(resolve) {
        let settled = false
        let finish = function(res) {
            if(settled) return
            settled = true
            resolve(res)
        }
        let onOk = function(data) {
            let res
            try {
                res = classifyStoData(data)
            }catch(e) {
                res = { ok: false, kind: 'error' }
            }
            if(res.ok) {
                stoCodeHex = res.hex
                stoCodeMismatch = false
                finish({ ok: true })
            }else{
                if(res.kind === 'mismatch') stoCodeMismatch = true
                finish({ ok: false, kind: res.kind || 'error' })
            }
        }
        let onErr = function(err) {
            console.log('[contract] sto code fetch failed:', err && err.message || err)
            finish({ ok: false, kind: 'error' })
        }
        try {
            apiget('/api/contract/sto', { address: address }, onOk, onErr)
        }catch(e) {
            console.log('[contract] sto code fetch exception:', e && e.message || e)
            finish({ ok: false, kind: 'error' })
        }
    }).then(function(res) {
        stoCodeFetchPromise = null
        return res
    })
    return stoCodeFetchPromise
}

function decompCacheKey(f, offset) {
    let ed = (stoLocalMeta && stoLocalMeta.edition_hash) || ''
    let off = parseInt(offset, 10)
    if(isNaN(off) || off < 0) off = 0
    let size = (f.size === undefined || f.size === null) ? '' : (f.size + '')
    return JSON.stringify([ed, f.t || '', f.sign || '', size, f._ci, f.ct || '', off])
}

function safeFileNamePart(s) {
    return ((s === undefined || s === null) ? '' : (s + ''))
        .replace(/[^A-Za-z0-9._-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .substr(0, 60)
}

function fnDownloadName(f, ext) {
    let addr = ''
    try {
        addr = (typeof ctaddr == 'string') ? safeFileNamePart(ctaddr) : ''
    }catch(e) {}
    let id = safeFileNamePart(f.sign || f.name || ('fn' + f._ci)) || ('fn' + f._ci)
    return (addr ? addr + '-' : '') + (f.t || 'fn') + '-' + id + '.' + ext
}

function downloadTextFile(name, text, mime) {
    try {
        if(typeof Blob != 'function') return false
        let blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' })
        let u = (typeof window != 'undefined') ? (window.URL || window.webkitURL) : null
        if(!u || typeof u.createObjectURL != 'function') return false
        let url = u.createObjectURL(blob)
        let a = document.createElement('a')
        a.href = url
        a.download = name
        a.style.display = 'none'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setTimeout(function() {
            try { u.revokeObjectURL(url) }catch(e) {}
        }, 1000)
        return true
    }catch(e) {
        console.log('[contract] download failed:', e && e.message || e)
        return false
    }
}


;VueCreateAppCommon('contract', {
    address: '',
    ups: [],
    upsifmore: false,
    upspage: 1,
    // HIP-20 holdings (server-annotated; self-issued rows carry issuer_self)
    // plus the issuer-note text map injected by the template
    assets: [],
    issuer_note: {},
    // on-chain contract function lists (light views; raw hex stays in the
    // non-reactive stoCodeHex module variable)
    sto_abs: [],
    sto_usf: [],
    sto_cal: [],
    // function list filter / code display controls
    sto_filter: '',
    sto_type: 'all',
    sto_ext_only: false,
    sto_wrap: false,
    // shared code-fetch state: 0 idle | 1 loading | 2 ready | 3 error |
    // 4 state changed/mismatch
    sto_code_st: 0,
    sto_code_err: '',
}, {
    toThousands,
    // shared client helper from html.js — unified raw-unit combo form
    // "ㄜ<m>:<u> (<dec>)" for the updates table's protocol_cost (handles
    // wire "mantissa:unit" strings and raw mantissa ints); exposed so the
    // v-for rows can call it. The template falls back to '-' for
    // empty/unparseable values.
    hacComboHtml,
    // update tx link display form: head + ellipsis + tail (the full hash
    // lives in the link tooltip; same convention as the /p2sh first-proof
    // column)
    shortTxid(s) {
        return s ? s.substr(0, 8) + '…' + s.substr(-6) : ''
    },

    // Format a HIP-20 balance (same string math as the address page's
    // fmtAssetAmt): amount / 10^decimal with trailing zeros trimmed and
    // thousands separated; decimal 0/null keeps the raw integer.
    fmtAssetAmt: function(amount, decimal) {
        let n = (amount === undefined || amount === null) ? '' : (amount + '').replace(/[^0-9]/g, '')
        if(n === '') {
            return (amount === undefined || amount === null) ? '' : toThousands(amount)
        }
        let d = parseInt(decimal)
        if(!(d > 0)) {
            return toThousands(n)
        }
        if(n.length <= d) {
            n = new Array(d + 2 - n.length).join('0') + n // left pad, keep one int digit
        }
        let intp = n.substring(0, n.length - d)
        , decp = n.substring(n.length - d).replace(/0+$/, '')
        return toThousands(intp) + (decp ? '.' + decp : '')
    },

    // Muted explanation html under the balance of a self-issued HIP-20
    // holding (same rule as the address page). Texts come from the
    // server-injected ct_issuer_note map; in the contract variant {link}
    // becomes the contract-code anchor (t.address is the server-escaped
    // page address and the label is i18n, so the v-html output stays safe).
    issuerNoteHtml: function(one) {
        let t = this
        , m = t.issuer_note || {}
        , k = one && one.issuer_self
        if(k != 'contract' && k != 'script' && k != 'normal') {
            return ''
        }
        let txt = typeof m[k] == 'string' ? m[k] : ''
        if(txt === '') {
            return ''
        }
        if(k == 'contract') {
            let lbl = typeof m.view_code == 'string' && m.view_code ? m.view_code : 'View contract code'
            txt = txt.replace('{link}', '<a class="ilnk" target="_blank" href="/contract/' + t.address + '">' + lbl + '</a>')
        }
        return txt
    },

    loadupdates() {
        let t = this
        t.upspage++
        apiget("/api/contract/updates", {
            address: t.address,
            page: t.upspage,
            limit: UPS_PAGE_LIMIT,
        }, function(data){
            let list = (data && Array.isArray(data.list))
                ? data.list.filter(function(one) { return one && typeof one == 'object' })
                : []
            let rows = list.map(function(one){
                return upsRow(data && data.addrs, one)
            })
            t.ups = t.ups.concat(rows)
            // fewer rows than requested -> index has no more updates
            t.upsifmore = list.length == UPS_PAGE_LIMIT
        }, function(){
            // request failed (e.g. indexer down): nothing more to show
            t.upsifmore = false
        })
    },

    ///////////////////////////////////////////////////////////
    // B5-client: expandable per-row update changes
    ///////////////////////////////////////////////////////////

    updToggle(one, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!one || !one.x) return
        one._open = !one._open
        if(one._open && one.ud_st === 0) {
            this.fetchUpdateDetail(one)
        }
    },

    updRetry(one, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!one || !one.x) return
        one.ud_st = 0
        this.fetchUpdateDetail(one)
    },

    fetchUpdateDetail(one) {
        if(!one || !one.x || one.ud_st === 1) return
        one.ud_st = 1
        one.ud_data = null
        apiget('/api/contract/update', { txid: one.x }, function(data) {
            if(data && data.degraded) {
                one.ud_st = 4
                return
            }
            if(!data || data.found !== true) {
                one.ud_st = 5
                return
            }
            one.ud_data = updChangesView(data.changes)
            one.ud_st = 2
        }, function(err) {
            console.log('[contract] update detail failed:', err && err.message || err)
            one.ud_st = 3
        })
    },

    hasUpdChanges(one) {
        let d = one && one.ud_data
        if(!d) return false
        return !!(d.library_add.length || d.library_replace_at.length
            || d.inherit_add.length || d.inherit_replace_at.length
            || d.abstcalls.length || d.userfuncs.length || d.calcfuncs.length)
    },

    ctAddrLink(a) {
        let s = (a === undefined || a === null) ? '' : (a + '')
        return '/contract/' + encodeURIComponent(s)
    },

    ///////////////////////////////////////////////////////////
    // B1: client-side function list filter / batch controls
    ///////////////////////////////////////////////////////////

    fnFilterActive() {
        let q = (this.sto_filter === undefined || this.sto_filter === null)
            ? '' : (this.sto_filter + '')
        return !!(q.trim() || (this.sto_type && this.sto_type != 'all') || this.sto_ext_only)
    },

    fnTypeTitle(t) {
        if(t == 'a') return ci('abstcalls_title', 'Abstract Calls')
        if(t == 'c') return ci('calcfuncs_title', 'Calc Functions')
        return ci('userfuncs_title', 'User Functions')
    },

    fnHaystack(f) {
        let parts = [
            f.t || '', f.tn || '', f.ct || '', f.sign || '', f.name || '',
            (f.params || []).join(' '), f.output || '', this.fnTypeTitle(f.t),
        ]
        return parts.join(' ').toLowerCase()
    },

    fnFilterMatch(f) {
        if(this.sto_type && this.sto_type != 'all' && f.t != this.sto_type) return false
        if(this.sto_ext_only && !f.external) return false
        let q = (this.sto_filter === undefined || this.sto_filter === null)
            ? '' : (this.sto_filter + '')
        q = q.trim().toLowerCase()
        if(q && this.fnHaystack(f).indexOf(q) < 0) return false
        return true
    },

    fnTypeList(t) {
        if(t == 'a') return this.sto_abs
        if(t == 'c') return this.sto_cal
        return this.sto_usf
    },

    visibleFns(t) {
        let list = this.fnTypeList(t) || []
        let self = this
        return list.filter(function(f) { return self.fnFilterMatch(f) })
    },

    fnVisibleCount(t) {
        return this.visibleFns(t).length
    },

    fnTotalCount(t) {
        let list = this.fnTypeList(t) || []
        return list.length
    },

    fnCountLabel(t) {
        let total = this.fnTotalCount(t)
        if(!this.fnFilterActive()) return total + ''
        return this.fnVisibleCount(t) + ' / ' + total
    },

    fnVisibleTotal() {
        return this.fnVisibleCount('a') + this.fnVisibleCount('u') + this.fnVisibleCount('c')
    },

    fnExpandAll() {
        let t = this
        t.$nextTick(function() {
            if(!t.$el || !t.$el.querySelectorAll) return
            let els = t.$el.querySelectorAll('.code details.cfn')
            for(let i = 0; i < els.length; i++) {
                if(!els[i].open) els[i].open = true
            }
        })
    },

    fnCollapseAll() {
        if(!this.$el || !this.$el.querySelectorAll) return
        let els = this.$el.querySelectorAll('.code details.cfn')
        for(let i = 0; i < els.length; i++) {
            if(els[i].open) els[i].open = false
        }
    },

    ///////////////////////////////////////////////////////////
    // B3/A3/A7: lazy code fetch + decompile + code UI
    ///////////////////////////////////////////////////////////

    fnHex(f) {
        return stoFnHex(f)
    },

    fnViewText(f) {
        if(!f) return ''
        return f.v_show_hex ? stoFnHex(f) : (f.v_text || '')
    },

    fnSigText(f) {
        if(!f) return ''
        let s = ((f.sign || f.name || '') + '')
        if(!s) return ''
        if(f.t != 'a' && s.indexOf('(') < 0) {
            let ps = Array.isArray(f.params) ? f.params.join(', ') : ''
            s = s + '(' + ps + ')' + (f.output ? ' -> ' + f.output : '')
        }
        return s
    },

    fnErrNote(f) {
        let k = f && f.v_err
        if(k === 'bridge') return ci('sto_bridge_missing', 'Decompiler bridge unavailable; showing raw bytecode')
        if(k === 'load') return ci('sto_sdk_load_failed', 'Failed to load decompiler; showing raw bytecode')
        if(k === 'empty') return ci('sto_empty_code', 'No code data returned by the node')
        if(k === 'more') return ci('sto_more_failed', 'Failed to load more code; partial result shown')
        return ci('sto_sdk_error', 'Decompiler failed; showing raw bytecode')
    },

    ///////////////////////////////////////////////////////////
    // staged SDK load/decompile progress (per function)
    ///////////////////////////////////////////////////////////

    fnResetProgress(f) {
        if(!f) return
        f.v_stage = ''
        f.v_dl_loaded = 0
        f.v_dl_total = 0
        f.v_dl_pct = null
        f.v_dl_src = ''
    },

    fnFmtBytes(n) {
        n = Number(n) || 0
        if(n >= 1048576) return (n / 1048576).toFixed(1) + ' MB'
        if(n >= 1024) return Math.round(n / 1024) + ' KB'
        return Math.round(n) + ' B'
    },

    fnStageText(f) {
        let stage = (f && f.v_stage) ? (f.v_stage + '') : ''
        let src = (f && f.v_dl_src) ? (f.v_dl_src + '') : ''
        if(stage === 'downloading-wasm') {
            if(src && src !== 'network') {
                return ci('sdk_loading_cache', 'Loading decompiler from cache…')
            }
            let loaded = Number(f.v_dl_loaded) || 0
            let total = Number(f.v_dl_total) || 0
            let pct = (f.v_dl_pct === null || f.v_dl_pct === undefined)
                ? null : Number(f.v_dl_pct)
            if(pct === null || isNaN(pct)) pct = null
            if(!loaded && !total) {
                return ci('sdk_loading', 'Loading decompiler…')
            }
            if(total > 0 && pct !== null) {
                return ci('sdk_downloading', 'Loading decompiler {pct}% ({loaded} / {total})')
                    .replace('{pct}', '' + Math.round(pct))
                    .replace('{loaded}', this.fnFmtBytes(loaded))
                    .replace('{total}', this.fnFmtBytes(total))
            }
            return ci('sdk_downloading_nopct', 'Loading decompiler ({loaded})')
                .replace('{loaded}', this.fnFmtBytes(loaded || total))
        }
        if(stage === 'loading-sdk-wrapper') {
            if(src === 'cache' || src === 'idb') {
                return ci('sdk_loading_cache', 'Loading decompiler from cache…')
            }
            return ci('sdk_loading', 'Loading decompiler…')
        }
        if(stage === 'initializing-wasm') {
            return ci('sdk_initializing', 'Initializing decompiler…')
        }
        if(stage === 'decompiling') {
            return ci('decompiling', 'Decompiling…')
        }
        return ci('sdk_loading', 'Loading decompiler…')
    },

    applyFnProgress(f, evt) {
        if(!f || f.v_st !== 1 || !evt) return
        let st = evt.stage
        if(st === 'loading-sdk-wrapper' || st === 'downloading-wasm'
            || st === 'initializing-wasm' || st === 'decompiling') {
            f.v_stage = st
            if(st === 'downloading-wasm') {
                f.v_dl_loaded = Number(evt.loaded) || 0
                f.v_dl_total = Number(evt.total) || 0
                f.v_dl_pct = (typeof evt.percent === 'number' && !isNaN(evt.percent))
                    ? evt.percent : null
                f.v_dl_src = evt.source ? (evt.source + '') : ''
            }else if(st === 'loading-sdk-wrapper') {
                f.v_dl_src = evt.source ? (evt.source + '') : ''
            }
        }
    },

    copyLabel(f, kind) {
        let st = (f && f.v_fb) ? f.v_fb[kind] : ''
        if(st === 'ok') return ci('copied', 'Copied')
        if(st === 'fail') return ci('copy_failed', 'Copy failed')
        if(kind === 'sig') return ci('copy_signature', 'Copy signature')
        if(kind === 'dec') return ci('copy_decompiled', 'Copy decompiled')
        return ci('copy_hex', 'Copy raw hex')
    },

    setCopyFeedback(f, kind, ok) {
        if(!f) return
        if(!f.v_fb || typeof f.v_fb != 'object') {
            f.v_fb = { sig: '', dec: '', hex: '' }
        }
        let val = ok ? 'ok' : 'fail'
        f.v_fb[kind] = val
        setTimeout(function() {
            if(f.v_fb && f.v_fb[kind] === val) {
                f.v_fb[kind] = ''
            }
        }, 1500)
    },

    doCopy(f, kind, text) {
        let t = this
        if(!text || typeof copyText != 'function') {
            t.setCopyFeedback(f, kind, false)
            return
        }
        copyText(text, function(ok) {
            t.setCopyFeedback(f, kind, !!ok)
        })
    },

    copyFnSig(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        let s = this.fnSigText(f)
        if(!s) return
        this.doCopy(f, 'sig', s)
    },

    copyFnDecompiled(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f || !f.v_text) return
        this.doCopy(f, 'dec', f.v_text)
    },

    copyFnHex(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f) return
        let t = this
        let go = function() { t.doCopy(f, 'hex', stoFnHex(f)) }
        if(stoCodeHex) {
            go()
            return
        }
        t.ensureStoCode().then(function(res) {
            if(!res.ok) {
                t.applyFnCodeFail(f, res.kind)
                return
            }
            go()
        })
    },

    downloadFnDecompiled(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f || !f.v_text) return
        downloadTextFile(fnDownloadName(f, 'txt'), f.v_text, 'text/plain;charset=utf-8')
    },

    downloadFnHex(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f) return
        let t = this
        let go = function() {
            downloadTextFile(fnDownloadName(f, 'hex'), stoFnHex(f), 'text/plain;charset=utf-8')
        }
        if(stoCodeHex) {
            go()
            return
        }
        t.ensureStoCode().then(function(res) {
            if(!res.ok) {
                t.applyFnCodeFail(f, res.kind)
                return
            }
            go()
        })
    },

    fnReloadPage(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        try { window.location.reload() }catch(e) {}
    },

    ensureStoCode() {
        let t = this
        if(stoCodeHex) {
            t.sto_code_st = 2
            return Promise.resolve({ ok: true })
        }
        if(stoCodeMismatch) {
            t.sto_code_st = 4
            t.sto_code_err = 'mismatch'
            t.markCodeMismatch()
            return Promise.resolve({ ok: false, kind: 'mismatch' })
        }
        t.sto_code_st = 1
        return fetchStoCodeOnce(t.address).then(function(res) {
            if(res.ok) {
                t.sto_code_st = 2
                t.sto_code_err = ''
            }else if(res.kind === 'mismatch') {
                t.sto_code_st = 4
                t.sto_code_err = 'mismatch'
                t.markCodeMismatch()
            }else{
                t.sto_code_st = 3
                t.sto_code_err = res.kind || 'error'
            }
            return res
        })
    },

    markCodeMismatch() {
        stoCodeMismatch = true
        stoCodeHex = null
        let lists = [this.sto_abs, this.sto_usf, this.sto_cal]
        for(let i = 0; i < lists.length; i++) {
            let list = lists[i] || []
            for(let j = 0; j < list.length; j++) {
                let f = list[j]
                if(!f) continue
                f.v_st = 7
                f.v_text = ''
                f.v_next = null
                f.v_err = ''
                f.v_code_err = 'mismatch'
                f.v_show_hex = false
                f.v_more_busy = false
            }
        }
    },

    applyFnCodeFail(f, kind) {
        if(!f) return
        if(kind === 'mismatch') {
            this.markCodeMismatch()
            return
        }
        f.v_st = 6
        f.v_code_err = (kind === 'degraded') ? 'degraded' : 'error'
        f.v_text = ''
        f.v_next = null
        f.v_err = ''
        f.v_show_hex = false
        f.v_more_busy = false
    },

    applyHexOnly(f) {
        if(!f) return
        if(!stoFnHex(f)) {
            f.v_st = 3
            f.v_err = 'empty'
            f.v_show_hex = false
            return
        }
        f.v_st = 4
        f.v_err = ''
        f.v_code_err = ''
        f.v_show_hex = false
    },

    applyDecodeResult(f, res) {
        if(!f) return
        this.fnResetProgress(f)
        f.v_text = (res && typeof res.text == 'string') ? res.text : ''
        let next = null
        if(res && res.truncated) {
            let n = (res.next_offset === undefined || res.next_offset === null)
                ? NaN : parseInt(res.next_offset, 10)
            if(!isNaN(n) && n >= 0) next = n
        }
        f.v_next = next
        f.v_err = ''
        f.v_code_err = ''
        f.v_show_hex = false
        f.v_more_busy = false
        f.v_st = 2
    },

    applyMoreResult(f, res) {
        if(!f) return
        let text = (res && typeof res.text == 'string') ? res.text : ''
        f.v_text += (f.v_text ? "\n" : "") + text
        let next = null
        if(res && res.truncated) {
            let n = (res.next_offset === undefined || res.next_offset === null)
                ? NaN : parseInt(res.next_offset, 10)
            if(!isNaN(n) && n >= 0) next = n
        }
        f.v_next = next
        f.v_err = ''
        f.v_more_busy = false
    },

    // first expand of a function <details>: load code on demand, then
    // decompile once (or show hex only for rv64/unknown)
    fnToggle(f, ev) {
        if(!ev || !ev.target || !ev.target.open || f.v_st !== 0) {
            return
        }
        this.fnLoad(f)
    },

    fnLoad(f) {
        let t = this
        if(!f || f.v_st !== 0) return
        // rv64im and unknown/null code types are hex-only by design
        if(!f.ct || f.ct == '2') {
            if(stoCodeHex) {
                t.applyHexOnly(f)
                return
            }
            f.v_st = 5
            t.ensureStoCode().then(function(res) {
                if(!res.ok) {
                    t.applyFnCodeFail(f, res.kind)
                    return
                }
                t.applyHexOnly(f)
            })
            return
        }
        // B2: cache hit renders decompiled text immediately; the code fetch
        // still runs once (for raw hex toggle / copy / download) and a
        // failure/mismatch is reflected in the state.
        let cached = decompCacheGet(decompCacheKey(f, 0))
        if(cached) {
            t.applyDecodeResult(f, cached)
            if(!stoCodeHex && !stoCodeMismatch) {
                t.ensureStoCode().then(function(res) {
                    if(!res.ok) {
                        t.applyFnCodeFail(f, res.kind)
                    }
                })
            }
            return
        }
        if(stoCodeHex) {
            t.startFnDecompile(f)
            return
        }
        f.v_st = 5
        t.ensureStoCode().then(function(res) {
            if(!res.ok) {
                t.applyFnCodeFail(f, res.kind)
                return
            }
            if(f.v_st !== 5) return
            t.startFnDecompile(f)
        })
    },

    startFnDecompile(f) {
        if(!f || f.v_st === 7) return
        if(!f.ct || f.ct == '2') {
            this.applyHexOnly(f)
            return
        }
        let cached = decompCacheGet(decompCacheKey(f, 0))
        if(cached) {
            this.applyDecodeResult(f, cached)
            return
        }
        let data = stoFnHex(f)
        if(!data) {
            f.v_st = 3
            f.v_err = 'empty'
            f.v_show_hex = false
            return
        }
        f.v_st = 1
        f.v_err = ''
        f.v_show_hex = false
        this.fnResetProgress(f)
        f.v_stage = 'loading-sdk-bridge'
        let t = this
        let phase = 'load'
        let loader
        if(typeof loadSdkBridge == 'function') {
            loader = loadSdkBridge()
        }else{
            loader = Promise.reject(new Error('sdk bridge loader unavailable'))
        }
        loader.then(function(br) {
            if(!br || typeof br.vmCode != 'function') {
                let e = new Error('sdk bridge missing vmCode')
                e.sdkLoad = true
                throw e
            }
            phase = 'decompile'
            return br.vmCode(data, f.ct, {
                onProgress: function(evt) { t.applyFnProgress(f, evt) }
            })
        }).then(function(body) {
            let text = (body && body.text !== undefined && body.text !== null)
                ? (body.text + '') : ''
            let truncated = stoTruncated(body)
            let next = truncated ? stoNextOffset(body) : null
            decompCacheSet(decompCacheKey(f, 0), {
                text: text,
                truncated: truncated,
                next_offset: next,
            })
            if(f.v_st !== 1) return // stale response (state changed meanwhile)
            t.fnResetProgress(f)
            f.v_text = text
            f.v_next = next
            f.v_err = ''
            f.v_show_hex = false
            f.v_st = 2
        }).catch(function(err) {
            console.log('[contract] sdk decompile failed:', err && err.message || err)
            if(f.v_st !== 1) return
            t.fnResetProgress(f)
            f.v_st = 3
            f.v_err = (phase === 'load' || (err && err.sdkLoad)) ? 'load' : 'sdk'
            f.v_show_hex = false
        })
    },

    fnRetryDecompile(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f) return
        f.v_st = 0
        f.v_text = ''
        f.v_next = null
        f.v_err = ''
        f.v_code_err = ''
        f.v_show_hex = false
        f.v_more_busy = false
        this.fnResetProgress(f)
        this.fnLoad(f)
    },

    fnRetryCode(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f) return
        f.v_st = 0
        f.v_text = ''
        f.v_next = null
        f.v_err = ''
        f.v_code_err = ''
        f.v_show_hex = false
        f.v_more_busy = false
        this.fnResetProgress(f)
        this.fnLoad(f)
    },

    fnSetHex(f, val) {
        if(!f) return
        if(!val) {
            f.v_show_hex = false
            return
        }
        if(stoCodeHex) {
            if(f.v_st === 1 || f.v_st === 2) f.v_show_hex = true
            return
        }
        let t = this
        t.ensureStoCode().then(function(res) {
            if(!res.ok) {
                t.applyFnCodeFail(f, res.kind)
                return
            }
            if(f.v_st === 1 || f.v_st === 2) f.v_show_hex = true
        })
    },

    // "load more" on a truncated decompile: byte paging via next_offset
    fnMore(f, ev) {
        if(ev && ev.stopPropagation) ev.stopPropagation()
        if(ev && ev.preventDefault) ev.preventDefault()
        if(!f || f.v_next === null || f.v_next === undefined || f.v_more_busy) return
        let offset = parseInt(f.v_next, 10)
        if(isNaN(offset) || offset < 0) return
        let key = decompCacheKey(f, offset)
        let cached = decompCacheGet(key)
        if(cached) {
            this.applyMoreResult(f, cached)
            return
        }
        let data = stoFnHex(f)
        if(!data) {
            f.v_err = 'empty'
            return
        }
        let t = this
        f.v_more_busy = true
        let loader
        if(typeof loadSdkBridge == 'function') {
            loader = loadSdkBridge()
        }else{
            f.v_more_busy = false
            f.v_err = 'bridge'
            return
        }
        loader.then(function(br) {
            if(!br || typeof br.vmCode != 'function') {
                throw new Error('sdk bridge missing vmCode')
            }
            return br.vmCode(data, f.ct, { offset: offset })
        }).then(function(body) {
            let text = (body && body.text !== undefined && body.text !== null)
                ? (body.text + '') : ''
            let truncated = stoTruncated(body)
            let next = truncated ? stoNextOffset(body) : null
            decompCacheSet(key, {
                text: text,
                truncated: truncated,
                next_offset: next,
            })
            f.v_more_busy = false
            if(f.v_st !== 2) return
            t.applyMoreResult(f, { text: text, truncated: truncated, next_offset: next })
        }).catch(function(err) {
            console.log('[contract] sdk decompile page failed:', err && err.message || err)
            f.v_more_busy = false
            if(f.v_st === 2) {
                f.v_err = 'more'
            }
        })
    },

}, function(){
    this.address = ctaddr
    // HIP-20 holdings + issuer-note texts injected by the template
    this.assets = Array.isArray(window.ct_assets) ? window.ct_assets : []
    this.issuer_note = (window.ct_issuer_note && typeof window.ct_issuer_note == 'object')
        ? window.ct_issuer_note : {}
    let initRows = Array.isArray(ups_init) ? ups_init : []
    this.ups = initRows.map(function(one) { return normUpsRow(one) })
    // a full first page (per the limit the model actually used) means there
    // may be more updates behind it
    this.upsifmore = this.ups.length >= upsFirstLimit()
    // B3: build light function lists from the SSR light metadata; raw code
    // hex is never embedded here (fetched lazily into module variable)
    let meta = buildStoLocalMeta()
    stoLocalMeta = meta
    stoCodeHex = null
    stoCodeFetchPromise = null
    stoCodeMismatch = false
    this.sto_abs = []
    this.sto_usf = []
    this.sto_cal = []
    for(let i = 0; i < meta.fns.length; i++) {
        let f = meta.fns[i]
        let v = stoFnView(f)
        if(f.t === 'a') {
            this.sto_abs.push(v)
        }else if(f.t === 'c') {
            this.sto_cal.push(v)
        }else{
            this.sto_usf.push(v)
        }
    }
});
