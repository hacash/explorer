

const fullnode = koappx.model('fullnode');

const number = koappx.util('number');
const upcache = koappx.util('upcache');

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

    'diamond',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // 
    let diaid = ctx.params.diaid;
    // params
    let qps = {}
    if(parseInt(diaid) > 0){
        qps.number = parseInt(diaid)
    }else{
        qps.name = diaid
    }
    // diamond details only grow by rare inscription appends, so the raw
    // upstream response is cached for 5 minutes under the raw path id (both
    // the by-number and the by-name entry forms). Not-found responses carry
    // no `name` and canCache keeps them out of the cache, so a freshly
    // minted diamond becomes visible on the next request. Rejections still
    // flow into the existing catch below (upstream unavailable (connection
    // error / timeout / non-json) degrades to null so the page renders its
    // not-found UI with HTTP 200, never a 500)
    let diaobj = await upcache.getOrLoad('dia:' + diaid, 300, () => fullnode.query('diamond', qps), {
        canCache: res => !!(res && res.name), // found diamonds only
    }).catch(e => {
        console.log('[diamond] fullnode unavailable, not-found fallback:', e && e.message || e)
        return null
    });
    // console.log(diaobj)
    if(!diaobj || !diaobj.name) {
        diaobj = null // not find
    }else{
        // X1: inscription contents are arbitrary user-supplied on-chain text
        // and the template prints them raw, so escape each item at the data exit
        if(Array.isArray(diaobj.inscriptions)) {
            diaobj.inscriptions = diaobj.inscriptions.map(ins => escapeHtml(ins))
        }
        // structured twin of the same data (content is user text as well)
        if(Array.isArray(diaobj.inscription_items)) {
            diaobj.inscription_items = diaobj.inscription_items.map(it =>
                (it && typeof it == 'object' && it.content != undefined)
                    ? Object.assign({}, it, { content: escapeHtml(it.content) })
                    : it)
        }
    }

    // the raw path segment is echoed back in the crumb and <title>
    let diaid_esc = escapeHtml(diaid)

    let pdata = {
        diaid: diaid_esc,
        title: diaid_esc + " - Diamond",
        toThousands: number.toThousands,
        diamond: diaobj,
    }

    return pdata;
}

    