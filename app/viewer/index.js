

const number = koappx.util('number');
const amount = koappx.util('amount');

exports.components = [
    'html',
    'header',

    'index',

    'footer',
    'tail',
]


// band numbers are served pre-formatted: the template only prints
// constructed digit/comma strings (no raw upstream values)
function safeNonNegInt(v) {
    if(typeof v === 'string') {
        if(!/^\d+$/.test(v.trim())) return 0
    } else if(typeof v !== 'number') {
        return 0
    }
    let n = Number(v)
    return (Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER) ? Math.floor(n) : 0
}

function fmtNum(v) {
    return number.toThousands(safeNonNegInt(v))
}

// base58 characters only (no HTML/URL metacharacters); anything else
// from upstream is dropped rather than printed


// exact decimal-string addition of non-negative plain decimals
// ("1707906.9350000427" + "1706885.255163852" -> "3414792.1901638947");
// never float, '' on malformed input
function addDec(a, b) {
    if(!/^\d+(\.\d+)?$/.test(a) || !/^\d+(\.\d+)?$/.test(b)) return ''
    let pa = a.split('.'), pb = b.split('.')
    , ia = pa[0], ib = pb[0]
    , fa = pa[1] || '', fb = pb[1] || ''
    , fl = Math.max(fa.length, fb.length)
    , ia2 = ia + fa.padEnd(fl, '0')
    , ib2 = ib + fb.padEnd(fl, '0')
    , carry = 0
    , out = []
    ;
    for(let i = ia2.length - 1, j = ib2.length - 1; i >= 0 || j >= 0; i--, j--) {
        let s = (i >= 0 ? +ia2[i] : 0) + (j >= 0 ? +ib2[j] : 0) + carry
        if(s >= 10) { s -= 10; carry = 1 }else{ carry = 0 }
        out.unshift('' + s)
    }
    if(carry) out.unshift('1')
    let s = out.join('')
    if(fl > 0) s = s.substring(0, s.length - fl) + '.' + s.substring(s.length - fl)
    return s
}

// thousands-separate the integer part of a plain decimal string
// ("1707906.935" -> "1,707,906.935"); non-decimals pass through unchanged
function groupDec(s) {
    let m = /^(\d+)(\.\d+)?$/.exec(s)
    if(!m) return s
    return m[1].replace(/\B(?=(?:\d{3})+(?!\d))/g, ',') + (m[2] || '')
}

// band activity box payload from the (optional) channels / inscriptions /
// messages groups; each group is included only when present upstream so an
// old hascan simply renders fewer rows, and an empty payload (no group at
// all) keeps the whole box hidden
// activity box payload with a guaranteed shape: the template renders it
// unconditionally, so every field always exists — degraded upstreams show
// '--' (the insc_ops breakdown stays an empty object, its muted line just
// renders blank until the indexer answers with the op groups)
function buildActivity(stats) {
    let ch = stats && stats.channels
    , ins = stats && stats.inscriptions
    , msg = stats && stats.messages
    , act = {
        channels: { open_total: '--', close_total: '--' },
        insc_total: '--',
        insc_ops: {},
        messages: { message_total: '--', blob_total: '--' },
    }

    if(ch && (ch.open_total != undefined || ch.close_total != undefined)) {
        act.channels = {
            open_total: fmtNum(ch.open_total),
            close_total: fmtNum(ch.close_total),
        }
    }

    if(ins) {
        // 5-op total (exact string math, counts may be big) + per-op
        // breakdown for the muted sub-line (op labels are i18n'd in the
        // template via the shared transaction.act_insc_* keys); fixed op
        // order regardless of upstream key order
        const opKeys = ["push", "clean", "edit", "move", "drop"]
        let ops = {}
        , total = '0'
        , has = false
        for(let i in opKeys) {
            let k = opKeys[i]
            , raw = ins[k + '_total']
            if(raw == undefined || !/^\d+$/.test(String(raw).trim())) {
                continue
            }
            let v = safeNonNegInt(raw)
            ops[k] = fmtNum(v)
            total = addDec(total, String(v)) || total
            has = true
        }
        if(has) {
            act.insc_total = groupDec(total)
            act.insc_ops = ops
        }
    }

    if(msg && (msg.message_total != undefined || msg.blob_total != undefined)) {
        act.messages = {
            message_total: fmtNum(msg.message_total),
            blob_total: fmtNum(msg.blob_total),
        }
    }

    return act
}

// display trim for decimal supply strings: fullnode doubles carry up to 10
// raw decimals ("5,127,263.0975185073"), the UI shows at most 4 (copy guide:
// 2-4 decimals); the exact value stays available as a title attribute on the
// element (plain digits/dots/commas only, safe unescaped in a double-quoted
// attribute). Values with 4 or fewer decimals render unchanged.
function trimDec(s) {
    let m = /^(\d+)\.(\d+)$/.exec(s)
    if(!m || m[2].length <= 4) return s
    let f = m[2].substring(0, 4).replace(/0+$/, '')
    return f === '' ? m[1] : m[1] + '.' + f
}

// protocol burn box payload from model('supply').burn(): exact decimal
// strings in, exact string-sum out, thousands-grouped for display; visible
// text is trimmed to 4 decimals (trimDec) and the full-precision value is
// kept in a title attribute whenever it differs (supply values are decimal
// HAC floats, so no raw-unit / (≈) note applies). Fields missing from an old
// fullnode are simply skipped.
//
// Supply accounting (fullnode mint/src/api/util/supply.rs) — the upstream
// fields overlap, so summing all of them triple-counts:
//   burned_fee = burned_legacy_tx_extra9_fee + burned_ast_vm_gas
//                + burned_contract_protocol_cost + burned_asset_issue
//                + burned_diamond_insc            (fullnode aggregate)
//   current_circulation = block_reward + channel_interest
//                         - burned_fee - burned_blackhole_hac
// i.e. the true supply burn is burned_fee + burned_blackhole_hac, and the
// five lines below are its exact decomposition. burned_diamond_bid is NOT
// part of that identity: diamond mint txs (type 2) record their bid-fee burn
// both in the legacy extra9 fee accumulator (protocol/src/exec/tx.rs) and in
// the diamond-specific display accumulator (mint-core/src/exec/diamond.rs),
// so it is shown as a sub-item of the legacy fee line, never summed.
const burnSumLineKeys = [
    "burned_legacy_tx_extra9_fee",
    "burned_ast_vm_gas",
    "burned_contract_protocol_cost",
    "burned_asset_issue",
    "burned_diamond_insc",
    "burned_blackhole_hac",
];
// rendered indented under the legacy fee line, excluded from the total
const burnSubKey = "burned_diamond_bid";
// upstream aggregate; when an old fullnode omits it the total falls back to
// the explicit sum of the component lines
const burnTotalKey = "burned_fee";

// grouped display value + optional title attribute carrying the exact value
function burnOut(s) {
    let short = trimDec(s)
    return {
        amt: groupDec(short),
        tattr: short === s ? '' : ' title="' + groupDec(s) + '"',
    }
}

function buildBurn(burn) {
    // degraded upstream: keep the card structure with '--' so the template
    // can render unconditionally and the layout does not jump on recovery
    if(!burn) {
        let lines = []
        for(let i in burnSumLineKeys) {
            let k = burnSumLineKeys[i]
            lines.push({ key: k, amt: '--', tattr: '' })
            if(k === 'burned_legacy_tx_extra9_fee') {
                lines.push({ key: burnSubKey, cls: ' sub', sub: true, amt: '--', tattr: '' })
            }
        }
        return { total: '--', tattr: '', lines: lines }
    }
    // total: upstream aggregate + blackhole (exact string math); fallback to
    // the explicit component sum when the aggregate field is missing
    let total = ''
    if(burn[burnTotalKey] != undefined) {
        total = addDec(burn[burnTotalKey], burn.burned_blackhole_hac || '0') || total
    }
    if(total === '') {
        for(let i in burnSumLineKeys) {
            let k = burnSumLineKeys[i]
            if(burn[k] != undefined) total = addDec(total === '' ? '0' : total, burn[k]) || total
        }
    }
    if(total === '') return buildBurn(null)
    // lines: the components that sum exactly to the total, with the diamond
    // bid sub-item slotted after the legacy fee line it is included in
    let lines = []
    , has = false
    for(let i in burnSumLineKeys) {
        let k = burnSumLineKeys[i]
        if(burn[k] == undefined) continue
        if(k === 'burned_blackhole_hac') {
            // blackhole closes the sum: insert the sub-item before it so the
            // visual order stays fee -> bids -> gas -> contract -> asset ->
            // inscription -> blackhole even when some fields are missing
            if(burn[burnSubKey] != undefined) {
                lines.push(Object.assign({ key: burnSubKey, cls: ' sub', sub: true }, burnOut(burn[burnSubKey])))
            }
        }
        lines.push(Object.assign({ key: k }, burnOut(burn[k])))
        has = true
    }
    if(!has && burn[burnSubKey] == undefined) return buildBurn(null)
    if(has && burn[burnSubKey] != undefined && !lines.some(function(l){ return l.key === burnSubKey })) {
        // no blackhole line to anchor after (old fullnode): append the sub-item
        lines.push(Object.assign({ key: burnSubKey, cls: ' sub', sub: true }, burnOut(burn[burnSubKey])))
    }
    let tot = burnOut(total)
    return {
        total: tot.amt,
        tattr: tot.tattr,
        lines: lines,
    }
}


// JSON literal safe for embedding inside a <script> block (no `</script>`,
// `<`, `>` or `&` breakouts possible from arbitrary values) — carries the
// main-namespace language data to client-side chart builders (index_i18n)
function jsonForScript(v) {
    return JSON.stringify(v === undefined ? null : v)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
}


exports.datas = async function(cnf, ctx)
{
    // dvhip only allows 5/8/9 (cookie value is injected into a script context)
    let n = parseInt(ctx.cookies.get("dvhip"));

    // eco stats band (hascan) and protocol burn box (fullnode) are
    // independent upstreams: fetch them in parallel so the cold-cache worst
    // case is the slower of the two (~8s) instead of the sum (~16s).
    // Every failure degrades to null so its box just never renders and the
    // rest of the page is unaffected (no 500).
    let eco, burn
    try {
        ;[eco, burn] = await Promise.all([
            koappx.model('ecosystem').stats(ctx).catch(e => {
                console.log('[index] ecosystem stats unavailable:', e && e.message || e)
                return null
            }),
            koappx.model('supply').burn(ctx).catch(e => {
                console.log('[index] supply burn unavailable:', e && e.message || e)
                return null
            }),
        ])
    }catch(e) {
        console.log('[index] homepage band data unavailable:', e && e.message || e)
        eco = null
        burn = null
    }

    let stats = (eco && eco.ret === 0 && eco.stats) ? eco.stats : null

    // band payload always carries the full card shape: a missing indexer
    // yields '--' fields so the template renders unconditionally and the
    // band never disappears or crashes the page
    let band = stats ? {
        assets: {
            create_total: fmtNum(stats.assets && stats.assets.create_total),
            transfer_total: fmtNum(stats.assets && stats.assets.transfer_total),
        },
        contracts: {
            deploy_total: fmtNum(stats.contracts && stats.contracts.deploy_total),
            update_total: fmtNum(stats.contracts && stats.contracts.update_total),
            maincall_total: fmtNum(stats.contracts && stats.contracts.maincall_total),
            maincall_recent: fmtNum(stats.contracts && stats.contracts.maincall_recent),
        },
        p2sh_total: fmtNum(stats.script && stats.script.p2sh_total),
        activity: buildActivity(stats),
    } : {
        assets: { create_total: '--', transfer_total: '--' },
        contracts: { deploy_total: '--', update_total: '--', maincall_total: '--', maincall_recent: '--' },
        p2sh_total: '--',
        activity: buildActivity(null),
    }

    return {
        dvhip: (n == 5 || n == 8 || n == 9) ? n : undefined,
        title: null,
        ecostats: band,
        burnstats: buildBurn(burn && burn.burn),
        // main-namespace language values for client-side strings (chart
        // captions, pool pie labels); consumed by index.html as index_i18n
        i18n_json: jsonForScript((ctx && ctx.lang && ctx.lang.data && ctx.lang.data.main) || {}),

    }
}

    