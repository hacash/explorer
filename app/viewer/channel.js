

const fullnode = koappx.model('fullnode');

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



    
exports.components = [
    'html',
    'header',

    'channel',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // 
    let chid = ctx.params.chid;
    // params
    let qps = {
        id: chid
    }
    let chobj = await fullnode.query('channel', qps);
    // console.log(diaobj)
    if(!chobj || !chobj.id) {
        chobj = null // not find
    }

    let pdata = {
        chid: escapeHtml(chid),
        title: escapeHtml(chid) + " - Channel",
        toThousands: number.toThousands,
        channel: chobj,
    }

    return pdata;
}

    