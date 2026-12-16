
const hascan = koappx.model('hascan');


// cache key
const ck_rktop = "rk_top_100_";

// in-flight dedup, keyed by coin, so a cold-cache burst of views sharing the
// same coin issues one upstream call (same pattern as the assets model)
let pending_top = {};

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    if(q.coin!="HAC" && q.coin!="BTC" && q.coin!="HACD"){
        ctx.apiError("param coin error")
        return
    }

    let chkey = ck_rktop + q.coin
    // check cache
    let res = ctx.cache.get(chkey);
    if(res){
        ctx.apiData( res )
        return
    }

    if(!pending_top[q.coin]) {
        pending_top[q.coin] = hascan.query('ranking/top100', {coin: q.coin});
    }

    // query from hascan
    try {

        res = await pending_top[q.coin];
        // console.log(res)
        // upstream answered ret!=0: surface ret:1 instead of apiData()
        // silently overwriting it, and never cache an error payload
        if(!res || res.ret) {
            ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
            return;
        }
        ctx.cache.set(chkey, res, 330); // cache 5min (success only)
        ctx.apiData( res )

    }catch(e) {

        ctx.apiError((e && e.message) || 'upstream unavailable')

    }finally {
        delete pending_top[q.coin];
    }

}
    
