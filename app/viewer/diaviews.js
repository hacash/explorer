

const fullnode = koappx.model('fullnode');
const datautil = koappx.util('datas');
const number = koappx.util('number');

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

    // query
    let res = await fullnode.query('diamond/views', params);
    let latest_number = res.latest_number;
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
        diamonds: res.list,
    }

    return pdata;
}
