

const querystring = require("querystring");

const hascan = koappx.model('hascan');
const upcache = koappx.util('upcache');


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


// cache key covers every query parameter that can change the response.
// Audit: limit / page / both are the only params this endpoint reads from
// the query string (anything else is ignored), and the key serializes
// exactly the canonical params sent upstream, in fixed insertion order:
//   plain page1      -> "fio:limit=20"
//   paged            -> "fio:limit=20&page=2"
//   address-filtered -> "fio:both=1ABC...&limit=20"
//   both + page      -> "fio:both=1ABC...&limit=20&page=3"
// (invalid `page=` values fail before any cache is touched). Upstream
// errors / ret!=0 answers reject or fail the success gate inside upcache
// and are never cached, so recovery is immediate once hascan is back.
const ck_fio = "fio:";


module.exports = async function(cnf, ctx){


    let q = ctx.query || {};
    let limit = limitParam(q.limit);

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

    // unified short cache (66s, success-only) for every parameter
    // combination with in-flight dedup (same pattern as the other upcache
    // callers); repeated views share one upstream call
    try {
        let res = await upcache.getOrLoad(ck_fio + querystring.stringify(params), 66,
            () => hascan.query('defi/operate', params));
        sendRes(ctx, res)
    }catch(e) {
        ctx.apiError((e && e.message) || 'upstream unavailable')
    }

}
    
