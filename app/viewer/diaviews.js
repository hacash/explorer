

const fullnode = koappx.model('fullnode');
const datautil = koappx.util('datas');
const number = koappx.util('number');
const amount = koappx.util('amount');

// PH1-25: muted "(12.5) / (≈0.32) / (<0.01)" annotation html for HAC values
// shown in raw units. Node versions differ in the wire shape of some fields
// (diamond bid_fee is a "mantissa:unit" string here, a raw mantissa int on
// older nodes), so dispatch on the shape; client twin is hacNoteHtml().
function amtNote(v) {
    return /^\d+:\d+$/.test((v === undefined || v === null ? '' : v + '').trim())
        ? amount.wireNote(v) : amount.mantissaNote(v)
}

// html-escape user-controlled strings at the data exit (tppl `[:=x:]` does NOT escape)
function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// dvhip only allows 5/8/9 (cookie value is injected into a script context)
function normalizeDvhip(v) {
    let n = parseInt(v);
    return (n == 5 || n == 8 || n == 9) ? n : undefined;
}



exports.components = [
    'html',
    'header',

    'diaviews',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    let q = ctx.query || {};
    let dianames = q.name || ''
    let page = parseInt((ctx.params||{}).page || q.page || 1);
    let limit = parseInt(q.limit || 200);
    page = Number.isSafeInteger(page) && page > 0 ? page : 1;
    limit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 200) : 200;
    let params = {
        limit, page, desc: true,
    }
    if(dianames.length >= 6){
        params.name = dianames
    }

    // query; upstream unavailable (connection error / timeout / non-json)
    // degrades to an empty list so the existing empty UI renders HTTP 200,
    // never a 500
    let res = await fullnode.query('diamond/views', params).catch(e => {
        console.log('[diaviews] fullnode unavailable, empty fallback:', e && e.message || e)
        return null
    });
    // malformed/partial upstream shapes must not throw: no list -> empty page
    let dlist = (res && Array.isArray(res.list)) ? res.list : [];
    // PH1-25: per-diamond raw-unit bid fee annotation
    for(let i in dlist) {
        dlist[i].bid_fee_note = amtNote(dlist[i].bid_fee)
    }
    // latest minted diamond number drives the pager; bad/missing value -> 0
    // (pager falls back to page 1, page shows no total)
    let latest_number = parseInt(res && res.latest_number);
    if(!(latest_number > 0)) {
        latest_number = 0
    }
    // console.log(res);
    // res = datautil.list_to_table(lidt.list, ret_table_keys);

    let pdata = {
        dvhip: normalizeDvhip(ctx.cookies.get("dvhip")),
        title: "Diamond View",
        toThousands: number.toThousands,
        show_fee: !q.no_fee,
        show_info: !q.no_info,
        p: {
            page: page,
            limit: limit,
            maxpage: dianames.length >= 6 ? 1 : Math.max(1, Math.ceil(latest_number / limit)),
        },
        curdianum: latest_number,
        dianames: escapeHtml(dianames),
        diamonds: dlist,
    }

    return pdata;
}
