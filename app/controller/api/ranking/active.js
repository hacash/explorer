
const hascan = koappx.model('hascan');


// cache key
const ck_rkactive = "chain_active";

// in-flight dedup so a cold-cache burst of views shares one upstream call
let pending_active = null;

module.exports = async function(cnf, ctx){

    // check cache
    let res = ctx.cache.get(ck_rkactive);
    if(res){
        ctx.apiData( res )
        return
    }

    if(!pending_active) {
        pending_active = hascan.query('chain/active', {});
    }

    // query from hascan
    try {

        res = await pending_active;
        // console.log(res)
        // upstream answered ret!=0: surface ret:1 instead of apiData()
        // silently overwriting it, and never cache an error payload
        if(!res || res.ret) {
            ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
            return;
        }
        ctx.cache.set(ck_rkactive, res, 379); // cache 5min (success only)
        ctx.apiData( res )

    }catch(e) {

        ctx.apiError((e && e.message) || 'upstream unavailable')

    }finally {
        pending_active = null;
    }

}
    
