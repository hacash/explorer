

const hascan = koappx.model('hascan');


// clamp pagination like the other hascan-backed controllers: hascan rejects
// non-unsigned-integer page/limit with {ret:1,...}
const LIMIT_MAX = 100;

function pageParam(v) {
    return parseInt(v) > 0 ? parseInt(v) : undefined;
}

// explicit page values that fail pageParam are a genuine client error: keep
// returning ret:1 (same messages as hascan) instead of forwarding an empty
// `page=` upstream. An absent page key is omitted so hascan uses page 1.
function invalidPageErr(v) {
    return /^\s*0+\s*$/.test((v === undefined || v === null ? '' : v + ''))
        ? 'page must be greater than zero' : 'page must be an unsigned integer';
}

function limitParam(v) {
    return parseInt(v) > 0 ? Math.min(parseInt(v), LIMIT_MAX) : 20;
}

// upstream answered ret!=0: surface ret:1 instead of apiData() silently
// overwriting it to ret:0 (an error must never look like an empty success)
function sendRes(ctx, res) {
    if(!res || res.ret) {
        ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
        return;
    }
    ctx.apiData(res);
}


// cache key
const ck_fioptpg1 = "fiops_page1_limit";

// in-flight page1 requests, bucketed by limit (same pattern as the cointrs
// controller's page1 cache)
let pendingPage1 = {};


module.exports = async function(cnf, ctx){


    let q = ctx.query || {};
    let limit = limitParam(q.limit);

    // load another page

    // build the upstream query omitting undefined keys: querystring.stringify
    // renders undefined as `key=`, and hascan rejects `page=` as an invalid
    // parameter (`both` is optional and only sent when supplied)
    let page = pageParam(q.page);
    if(q.page !== undefined && page === undefined) {
        ctx.apiError(invalidPageErr(q.page));
        return;
    }
    let params = { limit };
    if(page !== undefined) params.page = page;
    if(q.both) params.both = q.both;

    // plain unfiltered first page (homepage "more" click): reuse the page1
    // short-cache so repeated views share one upstream call (66s, success
    // only — same pattern as the cointrs controller). Filtered requests
    // (both=<address>, the address page) never touch this cache.
    if(!params.both && (page === undefined || page === 1)) {
        let chkey = ck_fioptpg1 + limit;
        let res = ctx.cache.get(chkey);
        if(res){
            ctx.apiData( res )
            return
        }
        if(!pendingPage1[limit]) {
            pendingPage1[limit] = hascan.query('defi/operate', { limit });
        }
        try {
            let res = await pendingPage1[limit];
            if(res && res.ret) {
                sendRes(ctx, res)
                return
            }
            ctx.cache.set(chkey, res, 66); // cache 66s (success only)
            ctx.apiData( res )
        }catch(e) {
            ctx.apiError((e && e.message) || 'upstream unavailable')
        }finally {
            delete pendingPage1[limit]
        }
        return
    }

    try {
        let res = await hascan.query('defi/operate', params);
        // console.log(res, params)
        sendRes(ctx, res)
    }catch(e) {
        ctx.apiError((e && e.message) || 'upstream unavailable')
    }

}
    




