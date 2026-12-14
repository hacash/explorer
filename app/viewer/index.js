

const number = koappx.util('number');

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
const base58AddrRe = /^[1-9A-HJ-NP-Za-km-z]{20,45}$/;

function shortAddress(a) {
    return a.length > 14 ? a.slice(0, 7) + '...' + a.slice(-5) : a
}

exports.datas = async function(cnf, ctx)
{
    // dvhip only allows 5/8/9 (cookie value is injected into a script context)
    let n = parseInt(ctx.cookies.get("dvhip"));

    // eco stats band: indexer stats + top-1 most-called contract, fetched
    // in parallel; every failure degrades to null so the band just never
    // renders and the rest of the page is unaffected
    let [eco, calls] = await Promise.all([
        koappx.model('ecosystem').stats(ctx).catch(e => {
            console.log('[index] ecosystem stats unavailable:', e && e.message || e)
            return null
        }),
        koappx.model('hascan').query('ecosystem/contract/calls', { limit: 1 }).catch(e => {
            console.log('[index] contract calls unavailable:', e && e.message || e)
            return null
        }),
    ])

    let stats = (eco && eco.ret === 0 && eco.stats) ? eco.stats : null

    // band payload: null (indexer down / bad data) -> template skips it all
    let band = null
    let top1 = null
    if(stats) {
        band = {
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
        }
        // top contract needs its own endpoint; without it the row is hidden
        if(calls && calls.ret === 0 && calls.list && calls.list.length) {
            let one = calls.list[0]
            let cnt = one ? safeNonNegInt(one.calls) : 0
            if(one && cnt > 0 && base58AddrRe.test(one.address || '')) {
                top1 = {
                    address: one.address,
                    short: shortAddress(one.address),
                    calls: number.toThousands(cnt),
                }
            }
        }
    }

    return {
        dvhip: (n == 5 || n == 8 || n == 9) ? n : undefined,
        title: null,
        ecostats: band,
        ecotop1: top1,
    }
}

    