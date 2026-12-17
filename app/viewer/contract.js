
const fullnode = koappx.model('fullnode');
const contractsto = koappx.model('contractsto');
const hascan = koappx.model('hascan');

const number = koappx.util('number');
const amount = koappx.util('amount');
const upcache = koappx.util('upcache');
const crypto = require('crypto');

// PH1-25: muted "(12.5) / (≈0.32) / (<0.01)" annotation html for HAC values
// shown in raw units (protocol_cost is a wire "mantissa:unit" string from
// hascan; fullnode balance.hacash is wire here, a raw mantissa int on older
// nodes). Dispatch on the shape; client twin is hacNoteHtml().
function amtNote(v) {
    return /^\d+:\d+$/.test((v === undefined || v === null ? '' : v + '').trim())
        ? amount.wireNote(v) : amount.mantissaNote(v)
}


function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// JSON literal safe for embedding inside a <script> block (no `</script>`,
// `<`, `>` or `&` breakouts possible from arbitrary upstream values)
function jsonForScript(v) {
    return JSON.stringify(v === undefined ? null : v)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
}

// base58check decode (bitcoin alphabet + double-sha256 checksum, the scheme
// field/src/types/address.rs uses for readable addresses); returns the
// payload bytes (version + body) as an array, or null
function b58checkDecode(s) {
    const ALPH = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
    if(!s || /[^1-9A-HJ-NP-Za-km-z]/.test(s)) {
        return null // empty or not pure base58 (0 O I l and the rest excluded)
    }
    let n = [] // big-endian byte array
    for(let i = 0; i < s.length; i++) {
        let carry = ALPH.indexOf(s[i])
        for(let j = n.length - 1; j >= 0; j--) {
            let v = n[j] * 58 + carry
            n[j] = v & 0xff
            carry = v >> 8
        }
        while(carry > 0) {
            n.unshift(carry & 0xff)
            carry >>= 8
        }
    }
    // each leading '1' is a leading zero byte
    let z = 0
    while(z < s.length && s[z] == '1') z++
    while(z-- > 0) {
        n.unshift(0)
    }
    if(n.length < 5) {
        return null // version + body + 4-byte checksum at minimum
    }
    let payload = n.slice(0, n.length - 4)
    let sum = n.slice(n.length - 4)
    let h = crypto.createHash('sha256').update(
        crypto.createHash('sha256').update(Buffer.from(payload)).digest()
    ).digest()
    for(let i = 0; i < 4; i++) {
        if(h[i] !== sum[i]) return null
    }
    return payload
}

// link target for a contract-relation address (libraries / inherits):
// version-1 addresses are contract addresses (VERSION_CONTRACT in
// field/src/types/address.rs) and link to the contract page, everything
// else (wallet, scriptmh, undecodable) links to the address page
function addrHref(a) {
    let p = b58checkDecode(a)
    return (p && p[0] === 1) ? '/contract/' + a : '/address/' + a
}

// non-negative integer (number or digit string) -> normalized decimal string;
// '' when malformed (same contract as the address viewer's uintText)
function uintTextLocal(v) {
    if(typeof v == 'number') {
        if(!isFinite(v) || v < 0 || v % 1 !== 0) {
            return ''
        }
        let s = v + ''
        return /^\d+$/.test(s) ? s : ''
    }
    if(typeof v == 'string') {
        let s = v.trim()
        if(/^\d+$/.test(s)) {
            return s.replace(/^0+(?=\d)/, '')
        }
    }
    return ''
}

// hascan deploy/update txid ("0x"-prefixed 64-hex body hash, the same form
// the p2sh list's first_txid uses) -> bare hash for /tx/<hash> links.
// Synthetic/genesis rows and not-yet-backfilled rows carry null; anything
// that is not exactly "0x" + 64 hex after trim (dirty data) yields null so
// no link renders at all.
function txHash(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    if(!/^0x[0-9a-fA-F]{64}$/.test(s)) {
        return null
    }
    return s.substr(2)
}

// the model's detail() preloads the first updates page (limit returned as
// data.updates.limit); the component's upsFirstLimit() reads it to decide
// the initial "show more" state (see app/component/contract/contract.js)

// map one hascan contract_update row into its display form; x carries the
// update tx link hash (txHash-validated bare hex, or null = no link; the
// same field is rebuilt client-side by the component's upsRow for
// "load more" rows, so both paths share one template)
function upsRow(list_addrs, one) {
    return {
        h: one.height,
        u: (list_addrs && list_addrs[one.updater_aid + '']) || '',
        e: one.edit_size,
        c: one.protocol_cost != undefined ? one.protocol_cost : '',
        x: txHash(one.txid),
    }
}

// sto code type name -> sdk code_type number ("0" bytecode | "1" irnode |
// "2" rv64im), null for unknown (client shows hex only for those)
function codeTypeNum(t) {
    return t === 'bytecode' ? '0' : (t === 'irnode' ? '1' : (t === 'rv64im' ? '2' : null))
}

// safe list/string helpers for malformed upstream payloads
function safeList(v) {
    return Array.isArray(v) ? v : []
}
function safeStr(v) {
    return (v === undefined || v === null) ? '' : (v + '')
}
function safeMetaVal(v) {
    if(v === undefined || v === null) return ''
    if(typeof v == 'object') {
        try {
            let s = JSON.stringify(v)
            if(s === undefined) return ''
            if(s.length > 300) s = s.substring(0, 300) + '…'
            return escapeHtml(s)
        }catch(e) {
            return ''
        }
    }
    return escapeHtml(safeStr(v))
}
function addrViewList(v) {
    let out = []
    safeList(v).forEach(function(a) {
        if(typeof a != 'string' && typeof a != 'number') return
        let s = a + ''
        out.push({ a: escapeHtml(s), h: escapeHtml(addrHref(s)) })
    })
    return out
}

// flatten abstcalls + userfuncs + calcfuncs into the light client metadata
// list, in card order. This list intentionally carries NO code hex/data:
// the raw code bytes are fetched lazily from /api/contract/sto on first need
// (see app/component/contract/contract.js), keeping the initial HTML small
// and big code out of Vue's reactive state
function stoClientFns(sto) {
    let list = []
    let add = function(t, f) {
        if(!f || typeof f != 'object') return
        let code = (f.code && typeof f.code == 'object') ? f.code : {}
        let params = safeList(f.params).map(function(p) {
            return (p === undefined || p === null) ? '' : (p + '')
        })
        let output = (f.output === undefined || f.output === null) ? null : (f.output + '')
        list.push({
            t: t,
            sign: safeStr(f.sign),
            name: f.name ? (f.name + '') : null,
            external: !!f.external,
            params: params,
            output: output,
            ct: codeTypeNum(code.type),
            tn: code.type ? (code.type + '') : 'unknown',
            size: (code.size !== undefined && code.size !== null) ? code.size : '',
        })
    }
    safeList(sto && sto.abstcalls).forEach(function(f) { add('a', f) })
    safeList(sto && sto.userfuncs).forEach(function(f) { add('u', f) })
    safeList(sto && sto.calcfuncs).forEach(function(f) { add('c', f) })
    return list
}

// display fields for the code card's static part (all escaped)
function stoView(sto) {
    let meta = (sto && sto.metas && typeof sto.metas == 'object' && !Array.isArray(sto.metas))
        ? sto.metas : {}
    return {
        revision: (sto && sto.revision !== undefined && sto.revision !== null)
            ? escapeHtml(sto.revision) : '',
        raw_size: (sto && sto.raw_size !== undefined && sto.raw_size !== null)
            ? escapeHtml(sto.raw_size) : '',
        edition_hash: (sto && sto.edition_hash) ? escapeHtml(sto.edition_hash) : '',
        library: addrViewList(sto && sto.library),
        inherit: addrViewList(sto && sto.inherit),
        abst_n: safeList(sto && sto.abstcalls).length,
        user_n: safeList(sto && sto.userfuncs).length,
        calc_n: safeList(sto && sto.calcfuncs).length,
        metas: {
            vrsn: safeMetaVal(meta.vrsn),
            revision: safeMetaVal(meta.revision),
            mark: safeMetaVal(meta.mark),
            mext: safeMetaVal(meta.mext),
        },
    }
}


exports.components = [
    'html',
    'header',

    'contract',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    let address = ctx.params.address;
    let data = {}
    let blkobj = null
    let sto_res = null
    if(address) {
        // A6: sto, index detail and balance are independent upstream calls;
        // start all three concurrently and wrap each in a safe fallback so
        // one slow/dead upstream cannot serialize the others' TTFB and no
        // rejection can become an unhandled rejection / 500.
        let stoP = Promise.resolve().then(function() {
            return contractsto.sto(ctx, address)
        }).catch(function(e) {
            console.log('[contract] sto unavailable, degraded fallback:', e && e.message || e)
            return { ret: 0, address: address, sto: null, degraded: true }
        })
        let detailP = Promise.resolve().then(function() {
            return koappx.model('contracts').detail(ctx, address)
        }).catch(function(e) {
            // model unavailable (indexer down etc) -> degrade to empty view
            console.log('[contract] detail unavailable, empty fallback:', e && e.message || e)
            return {}
        })
        // optional balance summary line, independent of the indexer; the
        // assets flags bring HIP-20 holdings into list[0].assets so the
        // contract page can list them with the issuer note. 30s TTL —
        // balances move but the page tolerates short staleness; ret:1
        // invalid-address answers stay out of the cache by the default
        // success gate. detail() is intentionally NOT cached: it merges the
        // immutable deploy row with the mutable updates list, and caching it
        // would delay new call records from showing up.
        let balanceP = Promise.resolve().then(function() {
            return upcache.getOrLoad('ctbal:' + address, 30, function() {
                return fullnode.query('balance', {address, assets: true, asset_meta: true})
            })
        }).catch(function(e) {
            console.log('[contract] fullnode balance unavailable:', e && e.message || e)
            return null
        })
        let results = await Promise.all([stoP, detailP, balanceP])
        sto_res = results[0]
        data = (results[1] && typeof results[1] == 'object') ? results[1] : {}
        blkobj = results[2]
    }

    let dep = data && data.contract ? data.contract : null
    let addrs = (data && data.addrs) || {}
    // shape guards: malformed/partial upstream payloads must degrade to the
    // empty view, never throw (list rows that are not objects are dropped)
    let have1 = !!(blkobj && blkobj.list && blkobj.list.length
        && blkobj.list[0] && typeof blkobj.list[0] == 'object')
    let brow = have1 ? blkobj.list[0] : null

    // HIP-20 holdings shown on the contract page: normalize to a plain array
    // and annotate the self-issued ones. Same rule as the address page: a
    // HIP-20 asset is issued ONCE — the full initial supply lands on the
    // issuer, so when this contract IS the issuer its raw balance is easily
    // misread as circulating supply and each held row gets issuer_self =
    // 'contract' | 'script' | 'normal' (version byte of the issuer, which
    // here equals the page address). The issuer comes from the hascan
    // asset_create index; a lookup failure, an unindexed serial, or an
    // issuer that is not this contract just leaves the row unannotated.
    // Bounded: at most ASSET_ISSUER_CAP single-row lookups, deduped, parallel.
    const ASSET_ISSUER_CAP = 50;
    let assets = have1 && Array.isArray(brow.assets) ? brow.assets : [];
    if(assets.length) {
        let snlist = []
        , snseen = {}
        for(let i = 0; i < assets.length; i++) {
            let one = assets[i]
            , sn = one && typeof one == 'object' ? uintTextLocal(one.serial) : ''
            if(sn === '' || snseen[sn]) continue
            snseen[sn] = true
            snlist.push(sn)
            if(snlist.length >= ASSET_ISSUER_CAP) break
        }
        let resList = await Promise.all(snlist.map(function(sn) {
            // asset_create rows are immutable once written, so the issuer
            // lookup is cached for 6h under the exact serial sent upstream;
            // an empty list (serial not yet indexed) must stay out of the
            // cache so the next render re-queries until the row shows up
            return upcache.getOrLoad('issuer:' + sn, 21600, function() {
                return hascan.query('ecosystem/asset', {serial: sn})
            }, {
                canCache: function(res) {
                    return !!(res && res.list && res.list.length && res.list[0] && typeof res.list[0] == 'object')
                }
            }).catch(function(e) {
                console.log('[contract] asset issuer unavailable, no note for serial ' + sn + ':', e && e.message || e)
                return null
            })
        }))
        for(let i = 0; i < snlist.length; i++) {
            let res = resList[i]
            , row = (res && res.list && res.list.length && res.list[0] && typeof res.list[0] == 'object')
                ? res.list[0] : null
            , iaddrs = (res && res.addrs && typeof res.addrs == 'object') ? res.addrs : {}
            , issuer = row ? iaddrs[row.issuer_aid + ''] : ''
            if(typeof issuer != 'string' || issuer !== address) continue
            let p = b58checkDecode(issuer)
            , vb = p ? p[0] : null
            , kind = vb === 1 ? 'contract' : (vb === 5 ? 'script' : (vb === 0 ? 'normal' : ''))
            if(kind === '') continue
            for(let j = 0; j < assets.length; j++) {
                let one = assets[j]
                if(one && typeof one == 'object' && uintTextLocal(one.serial) === snlist[i]) {
                    one.issuer_self = kind
                }
            }
        }
    }

    let deployer_aid = dep ? dep.deployer_aid : undefined
    let deployer = (deployer_aid != undefined && addrs[deployer_aid + '']) || ''

    let ups = (data && data.updates && Array.isArray(data.updates.list))
        ? data.updates.list.filter(function(one) { return one && typeof one == 'object' })
        : []
    let upsaddrs = (data && data.updates && data.updates.addrs) || {}
    let ups_init = ups.map(function(one) {
        return upsRow(upsaddrs, one)
    })

    // on-chain contract state view: 'ok' (state with code lists) | 'none'
    // (definitive exists:false answer, incl. normalized endpoint refusals) |
    // 'na' (both upstream bases unreachable / malformed state -> degraded)
    let sto_obj = (sto_res && sto_res.sto && typeof sto_res.sto == 'object') ? sto_res.sto : null
    let sto_mode = 'na'
    if(sto_obj) {
        if(sto_obj.exists === true || sto_obj.exists === 1) {
            sto_mode = 'ok'
        }else if(sto_obj.exists === false || sto_obj.exists === 0) {
            sto_mode = 'none'
        }
    }
    // B3: initial HTML carries only light function metadata (no code hex);
    // raw code is fetched lazily by the browser from /api/contract/sto
    let sto_client = null
    if(sto_mode == 'ok') {
        sto_client = {
            edition_hash: (sto_obj.edition_hash !== undefined && sto_obj.edition_hash !== null)
                ? (sto_obj.edition_hash + '') : '',
            exists: true,
            fns: stoClientFns(sto_obj),
        }
    }

    let addr_esc = escapeHtml(address)
    // call stats come with the detail row itself (hascan LEFT JOINs calls /
    // last_call_height into ecosystem/contract's list[0]; the model passes it
    // through unchanged). calls==0 or missing -> the template hides the row.
    // lastch is a server-generated int, so the inline anchor HTML is safe.
    let calls = dep && dep.calls != undefined && dep.calls > 0 ? dep.calls : 0
    let lastch = dep && dep.last_call_height != undefined ? parseInt(dep.last_call_height) : 0
    if(!(lastch > 0)) {
        lastch = 0
    }
    let lastch_html = lastch ? '<a class="block" target="_blank" href="/block/' + lastch + '">' + lastch + '</a>' : ''
    // client-side (Vue) i18n strings: copy feedback, fetch/decompile errors,
    // group labels. Safe trust boundary: values come from language/*/contract.js
    let ctr_lang = (ctx && ctx.lang && ctx.lang.data && ctx.lang.data.contract) || {}
    let pdata = {
        address: addr_esc,
        title: addr_esc + ' - Contract',
        toThousands: number.toThousands,
        d: data,
        have: !!dep,
        bls: have1 ? brow : null,
        // PH1-25: raw-unit HAC balance annotation for the balance card
        hac_note: have1 ? amtNote(brow.hacash) : '',
        v: {
            deployer: escapeHtml(deployer),
            height: dep && dep.height ? escapeHtml(dep.height) : '',
            // PH1 P0-4: deploy transaction link. txHash() only ever returns
            // null or a pure 64-hex string, so this is safe to embed
            // unescaped in the template's href/title attributes
            deploy_txid: txHash(dep && dep.deploy_txid) || '',
            nonce: dep && dep.nonce != undefined ? escapeHtml(dep.nonce) : '',
            code_size: dep && dep.code_size != undefined ? escapeHtml(dep.code_size) : '',
            pcost: dep && dep.protocol_cost != undefined ? escapeHtml(dep.protocol_cost) : '',
            pcost_note: dep && dep.protocol_cost != undefined ? amtNote(dep.protocol_cost) : '',
            calls: calls ? escapeHtml(calls) : 0,
            lastch: lastch,
            lastch_html: lastch_html,
        },
        ups_init: ups_init,
        ups_json: jsonForScript(ups_init),
        ups_json_addr: jsonForScript(address),
        // HIP-20 holdings for the assets card: server-side array for the
        // template condition plus the script-safe JSON literal (issuer_self
        // annotations baked in above)
        assets: assets,
        json_assets: jsonForScript(assets),
        // PH1 phase1: on-chain contract state (code card). sto_client is the
        // light metadata object {edition_hash, exists, fns} (no code hex) or
        // null outside 'ok' mode; stov feeds the server-rendered card. Raw
        // code is fetched lazily from /api/contract/sto.
        sto_mode: sto_mode,
        stov: sto_mode == 'ok' ? stoView(sto_obj) : null,
        sto_json: jsonForScript(sto_client),
        ci18n_json: jsonForScript(ctr_lang),
    }
    // console.log(pdata)

    return pdata;
}

