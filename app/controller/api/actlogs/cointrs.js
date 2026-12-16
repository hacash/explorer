

const hascan = koappx.model('hascan');



// cache key
const ck_tlcoinpg1 = "txlog_coin_page1_limit";

// in-flight page1 requests, bucketed by limit so concurrent cold-cache
// homepage views share one upstream call (same pattern as the assets /
// contracts models)
let pendingPage1 = {};

// hascan's pagination() rejects non-unsigned-integer page/limit with
// {ret:1,...}; clamp on our side so bad query strings stay within valid
// bounds instead of relying on the indexer's error path (same pattern as
// the p2sh list controller)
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

// upstream answered ret!=0 (bad params / indexer error): surface ret:1
// instead of apiData() silently overwriting it to ret:0 — an error must
// never reach the frontend looking like a successful empty list
function sendRes(ctx, res) {
    if(!res || res.ret) {
        ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
        return;
    }
    ctx.apiData(res);
}

function sendErr(ctx, e) {
    ctx.apiError((e && e.message) || 'upstream unavailable');
}


module.exports = async function(cnf, ctx){


    let q = ctx.query || {};
    let limit = limitParam(q.limit);
    let chkey = ck_tlcoinpg1 + limit;

    // the page1 cache/fast path serves the plain unfiltered first page
    // (homepage). A page1 request that also carries from/to/both filters
    // must fall through to the normal filtered query: reusing the cached
    // unfiltered page here would answer a filtered request with wrong rows
    if(q.page1 && q.from === undefined && q.to === undefined && q.both === undefined) {
        let res = ctx.cache.get(chkey);
        if(res){
            ctx.apiData( res )
            return
        }
        if(!pendingPage1[limit]) {
            pendingPage1[limit] = hascan.query('coin/transfer', {limit});
        }
        try {
            let res = await pendingPage1[limit];
            // console.log(res)
            if(res && res.ret) {
                sendRes(ctx, res)
                return
            }
            ctx.cache.set(chkey, res, 66); // cache 66s (success only)
            ctx.apiData( res )
        }catch(e) {
            sendErr(ctx, e)
        }finally {
            delete pendingPage1[limit]
        }
        return
    }


    // load another page

    // build the upstream query omitting undefined keys: querystring.stringify
    // renders undefined as `key=`, and hascan rejects `page=` (and any empty
    // filter) as an invalid parameter
    let page = pageParam(q.page);
    if(q.page !== undefined && page === undefined) {
        ctx.apiError(invalidPageErr(q.page));
        return;
    }
    let params = { limit };
    if(q.from) params.from = q.from;
    if(q.to) params.to = q.to;
    if(q.both) params.both = q.both;
    if(page !== undefined) params.page = page;
    try {
        let res = await hascan.query('coin/transfer', params);
        // console.log(res, params)
        sendRes(ctx, res)
    }catch(e) {
        sendErr(ctx, e)
    }
    
}
    




