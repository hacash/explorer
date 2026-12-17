
const crypto = require('crypto');

const fullnode = koappx.model('fullnode');
const hascan = koappx.model('hascan');
const contractsto = koappx.model('contractsto');

const number = koappx.util('number');
const amount = koappx.util('amount');
const upcache = koappx.util('upcache');

// PH1-25: muted "(12.5) / (≈0.32) / (<0.01)" annotation html for HAC values
// shown in raw units. Node versions differ in the wire shape of some fields
// (balance.hacash is a "mantissa:unit" string here, a raw mantissa int on
// older nodes), so dispatch on the shape; client twin is hacNoteHtml().
function amtNote(v) {
    return /^\d+:\d+$/.test((v === undefined || v === null ? '' : v + '').trim())
        ? amount.wireNote(v) : amount.mantissaNote(v)
}


// Address type badge (phase1 item 20): decode the base58check version byte of
// an address server-side. Payload = version(1) + hash160(20) + checksum(4) =
// 25 bytes, checksum = first 4 bytes of sha256d (the standard base58check
// crate the fullnode uses; field/src/types/address.rs defines the versions:
// 0 = normal wallet, 1 = vm contract, 5 = scriptmh/P2SH). Returns the version
// byte (number), or '' on ANY parse failure: bad charset, wrong length, bad
// checksum. Pure string/hash math — no network, independent of the hascan
// contract probe below.
const B58_ALPH = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function addressVersion(s) {
    try {
        if(typeof s != 'string' || !s || /[^1-9A-HJ-NP-Za-km-z]/.test(s)) {
            return '' // empty or not pure base58 (0 O I l and the rest excluded)
        }
        let n = [] // big-endian byte array
        for(let i = 0; i < s.length; i++) {
            let carry = B58_ALPH.indexOf(s[i])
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
        if(n.length != 25) {
            return ''
        }
        let sum = crypto.createHash('sha256').update(Buffer.from(n.slice(0, 21))).digest()
        sum = crypto.createHash('sha256').update(sum).digest()
        for(let i = 0; i < 4; i++) {
            if(sum[i] != n[21 + i]) {
                return ''
            }
        }
        return n[0]
    }catch(e) {
        return ''
    }
}


// the raw addr is reflected into both a JS string literal and HTML in the
// template; escaping it here is a no-op for legit base58 addresses and
// neutralizes crafted ones in every context it is interpolated into
function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// primitive scalar -> string (objects/arrays/nullish -> ''), so malformed
// upstream payloads never render "[object Object]" or throw
function scalarText(v) {
    if(typeof v == 'string') {
        return v
    }
    if(typeof v == 'number') {
        return isFinite(v) ? v + '' : ''
    }
    if(typeof v == 'boolean') {
        return v ? 'true' : 'false'
    }
    return ''
}

// non-negative integer (number or digit string) -> normalized decimal string;
// '' when malformed. Avoids parseInt on huge strings and never yields NaN.
function uintText(v) {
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
        if(/^\d+\.0+$/.test(s)) {
            return s.replace(/\.0+$/, '').replace(/^0+(?=\d)/, '')
        }
    }
    return ''
}

// template-safe scalar field: numbers keep their type (tppl renders them
// safely), strings are escaped because template output is raw HTML, and
// malformed values fall back instead of leaking undefined/NaN/[object Object]
function safeField(v, fallback) {
    if(typeof v == 'number') {
        return isFinite(v) ? v : fallback
    }
    if(typeof v == 'string') {
        return escapeHtml(v)
    }
    if(typeof v == 'boolean') {
        return escapeHtml(v ? 'true' : 'false')
    }
    return fallback
}

// state summary view for the address page chain-state fallback card: every
// upstream string is escaped here (template output is raw HTML), counts/ints
// are normalized so malformed payloads render '-' / 0 rather than NaN or
// undefined. Arrays that are not arrays count as 0.
function stoView(sto) {
    let arrLen = function(a) {
        return Array.isArray(a) ? a.length : 0
    }
    let revision = uintText(sto.revision)
    let raw_size = uintText(sto.raw_size)
    return {
        revision: revision !== '' ? escapeHtml(revision) : '',
        raw_size: raw_size !== '' ? escapeHtml(raw_size) : '',
        edition_hash: escapeHtml(scalarText(sto.edition_hash)),
        library_n: arrLen(sto.library),
        inherit_n: arrLen(sto.inherit),
        abst_n: arrLen(sto.abstcalls),
        user_n: arrLen(sto.userfuncs),
    }
}


exports.components = [
    'html',
    'header',

    'address',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{

    let address = ctx.params.addr;
    // address type badge (phase1 item 20): '' = no tag (normal wallets and
    // anything unparseable — invalid addresses are covered by the error card
    // above, which never shows a badge), 'contract' = version 1 vm contract,
    // 'scriptmh' = version 5 P2SH scriptmh. Decoded purely from the URL param,
    // so it renders even when the hascan contract probe finds nothing. Decoded
    // synchronously before the queries so the v1-only sto probe can run in
    // parallel with the rest.
    let avers = addressVersion(address)
    let addr_type = avers === '' ? '' : (avers == 1 ? 'contract' : (avers == 5 ? 'scriptmh' : ''))

    // All upstream queries run concurrently; each .catch preserves its null
    // fallback + log, so one unavailable upstream degrades only its own card.
    // assets + asset_meta bring HIP-20 holdings into the balance response;
    // list[0].assets is [] for plain HAC/BTC/HACD-only addresses.
    // diamonds makes list[0].diamonds carry the concatenated HACD name string
    // (6 chars per diamond, on-chain charset WTYUIAHXVMEKBSZN); empty when the
    // address holds no diamonds.
    // balance moves constantly but the page tolerates 30s staleness: cache
    // the raw balance payload (incl. assets/asset_meta/diamonds) per exact
    // address; the default success gate keeps ret:1 invalid-address answers
    // out of the cache
    let blkP = upcache.getOrLoad('addrbal:' + address, 30, () => fullnode.query('balance', {address, assets: true, asset_meta: true, diamonds: true})).catch(e => {
        console.log('[address] fullnode balance unavailable, empty fallback:', e && e.message || e)
        return null
    });
    // address/count is a hascan-only index; degrade to empty stats when the
    // node has no indexer attached (e.g. the defi localnet testnet fullnode).
    // Index counts only advance with new chain activity, 66s staleness is fine.
    let cntP = upcache.getOrLoad('addrcnt:' + address, 66, () => hascan.query('address/count', {address})).catch(e => {
        console.log('[address] indexer unavailable, empty stats fallback:', e && e.message || e)
        return null
    });
    // contract deployment probe: any failure (no indexer, endpoint missing,
    // bad address) just means no contract card, never a 500. A deploy record
    // is immutable, so it is cached 600s per exact address; ret:1 (not a
    // contract / bad address) and errors stay out of the cache by the
    // default success gate.
    let ctrP = upcache.getOrLoad('addrctr:' + address, 600, () => hascan.query('ecosystem/contract', {address})).catch(e => {
        console.log('[address] indexer contract unavailable, no contract fallback:', e && e.message || e)
        return null
    });
    // v1-only on-chain contract state probe (phase1 A4): uses the same cached
    // contractsto model as the contract page. Not queried for non-contract
    // addresses; a rejection degrades to null (state unavailable note).
    let stoP = addr_type == 'contract' ? contractsto.sto(ctx, address).catch(e => {
        console.log('[address] contract state unavailable, degraded fallback:', e && e.message || e)
        return null
    }) : Promise.resolve(null);
    let [blkobj, cntobj, ctrobj, sto_res] = await Promise.all([blkP, cntP, ctrP, stoP]);
    let have1 = !!(blkobj && blkobj.list && blkobj.list.length
        && blkobj.list[0] && typeof blkobj.list[0] == 'object');
    let have2 = !!(cntobj && cntobj.list && cntobj.list.length
        && cntobj.list[0] && typeof cntobj.list[0] == 'object');
    let have3 = !!(ctrobj && ctrobj.list && ctrobj.list.length
        && ctrobj.list[0] && typeof ctrobj.list[0] == 'object');
    // row objects (null/undefined/malformed rows fall back to the empty view
    // below instead of throwing on a partial upstream payload)
    let brow = have1 ? blkobj.list[0] : null;
    let crow = have2 ? cntobj.list[0] : null;

    let pdata = {
        address: escapeHtml(address),
        title: escapeHtml(address) + " - Address",
        toThousands: number.toThousands,
        bls: have1 ? brow : {},
        // PH1-25: raw-unit HAC balance annotation ("9996150441801476:233" -> " (≈10)")
        hac_note: have1 ? amtNote(brow.hacash) : '',
        cnt: have2 ? crow : {},
        // the fullnode rejects malformed / bad-checksum addresses with
        // {ret:1,err:"address ... format invalid"}; the template then shows
        // the unified error card instead of an all-zero balance page. A valid
        // address never seen on chain still answers ret:0 (bls all zero) and
        // must NOT be flagged invalid. bls stays {} in every case below.
        invalid: !!(blkobj && blkobj.ret),
    }
    pdata.addr_type = addr_type
    // HIP-20 holdings: normalize to a plain array; each item is either
    // {serial, amount, decimal, name, ticket, supply} (with metadata) or
    // {serial, amount, metadata:false, name:"Asset #N", decimal:null}.
    let assets = have1 ? brow.assets : null;
    pdata.assets = Array.isArray(assets) ? assets : [];
    // Self-issued holdings annotation: a HIP-20 asset is issued ONCE — the
    // full initial supply is credited to the issuer address at the issuance
    // height. When the viewed address IS the issuer, the raw balance is
    // easily misread as circulating supply, so each held row of such an
    // asset gets issuer_self = 'contract' | 'script' | 'normal' (version
    // byte of the issuer, which here equals the page address) and the
    // client renders a muted note under the balance. The issuer comes from
    // the hascan asset_create index (fullnode /query/asset metadata carries
    // no issuer); a lookup failure, an unindexed serial, or an issuer that
    // is not this address just leaves the row unannotated. Bounded: at most
    // ISSUER_LOOKUP_CAP single-row lookups, deduped (balance may repeat a
    // serial), all in parallel.
    const ISSUER_LOOKUP_CAP = 50;
    if(pdata.assets.length) {
        let snlist = []
        , snseen = {}
        for(let i = 0; i < pdata.assets.length; i++) {
            let one = pdata.assets[i]
            , sn = one && typeof one == 'object' ? uintText(one.serial) : ''
            if(sn === '' || snseen[sn]) continue
            snseen[sn] = true
            snlist.push(sn)
            if(snlist.length >= ISSUER_LOOKUP_CAP) break
        }
        // asset_create rows are immutable once written, so the issuer lookup
        // is cached for 6h under the exact serial sent upstream; an empty
        // list (serial not yet indexed) must stay out of the cache so the
        // next render re-queries until the issuer row shows up
        let resList = await Promise.all(snlist.map(sn => upcache.getOrLoad('issuer:' + sn, 21600, () => hascan.query('ecosystem/asset', {serial: sn}), {
            canCache: res => !!(res && res.list && res.list.length && res.list[0] && typeof res.list[0] == 'object')
        }).catch(e => {
            console.log('[address] asset issuer unavailable, no note for serial ' + sn + ':', e && e.message || e)
            return null
        })));
        for(let i = 0; i < snlist.length; i++) {
            let res = resList[i]
            , row = (res && res.list && res.list.length && res.list[0] && typeof res.list[0] == 'object')
                ? res.list[0] : null
            , addrs = (res && res.addrs && typeof res.addrs == 'object') ? res.addrs : {}
            , issuer = row ? addrs[row.issuer_aid + ''] : ''
            if(typeof issuer != 'string' || issuer !== address) continue
            // the issuer is the page address itself: classify by version
            // byte for the note wording (1 contract / 5 scriptmh / 0 wallet)
            let v = addressVersion(issuer)
            , kind = v == 1 ? 'contract' : (v == 5 ? 'script' : (v == 0 ? 'normal' : ''))
            if(kind === '') continue
            for(let j = 0; j < pdata.assets.length; j++) {
                let one = pdata.assets[j]
                if(one && typeof one == 'object' && uintText(one.serial) === snlist[i]) {
                    one.issuer_self = kind
                }
            }
        }
    }
    // JSON literal for the inline <script> in the template; escaped so that
    // "</script>", U+2028/2029 can not break out of the script element.
    pdata.json_assets = JSON.stringify(pdata.assets)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
    // diamond name string for the address page diamond card, injected whole:
    // the upstream balance payload already carries every held diamond (6
    // chars each), so no slicing here — the component renders a bounded
    // first page and offers a client-side "load all" for the rest (no
    // extra upstream calls).
    pdata.json_diamonds = JSON.stringify(have1 && typeof brow.diamonds == 'string' ? brow.diamonds : '')
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
    // contract deploy record (hascan index): first row + deployer address
    // resolved from the aid -> address map. Null (never undefined) so the
    // template's `if(contract)` can reference it without a ReferenceError.
    // Interpolated fields are normalized/escaped server-side (template output
    // is raw HTML); other row fields are preserved as-is.
    pdata.contract = null;
    pdata.contract_deployer = null;
    if(have3) {
        let dep = ctrobj.list[0];
        let calls = uintText(dep.calls);
        let lastch = uintText(dep.last_call_height);
        let calls_val = calls === '' ? 0 : (typeof dep.calls == 'number' ? dep.calls : calls);
        let lastch_val = lastch === '' ? 0 : (typeof dep.last_call_height == 'number' ? dep.last_call_height : lastch);
        let cv = Object.assign({}, dep);
        cv.height = safeField(dep.height, '');
        cv.nonce = safeField(dep.nonce, '0');
        cv.code_size = safeField(dep.code_size, '0');
        cv.calls = calls_val;
        cv.last_call_height = lastch_val;
        cv.has_calls = calls !== '' && /[1-9]/.test(calls);
        cv.has_last_call = cv.has_calls && lastch !== '' && /[1-9]/.test(lastch);
        pdata.contract = cv;
        let addrs = ctrobj.addrs && typeof ctrobj.addrs == 'object' ? ctrobj.addrs : {};
        let depaddr = (dep && dep.deployer_aid !== undefined && dep.deployer_aid !== null)
            ? addrs[dep.deployer_aid + ''] : '';
        let depaddr_esc = scalarText(depaddr) ? escapeHtml(scalarText(depaddr)) : '';
        pdata.contract_deployer = depaddr_esc ? depaddr_esc : null;
    }
    // on-chain contract state fallback card (phase1 A4): only for version-1
    // contract addresses with no hascan contract row. 'ok' shows the state
    // summary, 'none' a minimal no-state note (undeployed / no state), 'na'
    // keeps an entry link to /contract/<address> when the state service is
    // unavailable.
    pdata.contract_sto_mode = '';
    pdata.contract_sto = null;
    if(addr_type == 'contract' && !pdata.contract) {
        let sto_obj = (sto_res && sto_res.sto && typeof sto_res.sto == 'object')
            ? sto_res.sto : null;
        if(sto_obj && sto_obj.exists === true) {
            pdata.contract_sto_mode = 'ok';
            pdata.contract_sto = stoView(sto_obj);
        } else if(sto_obj && sto_obj.exists === false) {
            pdata.contract_sto_mode = 'none';
        } else {
            pdata.contract_sto_mode = 'na';
        }
    }
    // console.log(pdata)

    return pdata;
}

    