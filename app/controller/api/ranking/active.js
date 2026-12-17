
const NodeCache = require("node-cache");

const hascan = koappx.model('hascan');


// cache key
const ck_rkactive = "chain_active";

// Clone-free cache for this hotspot key. Audit (PERF-p2-nodecache): the only
// writer and the only reader are both in this file; the cached payload is the
// transparent /api/ranking/active response and is only stored after the
// ret===0 gate below, so ctx.apiData()'s `data.ret = 0` write stays
// value-identical on the shared instance. No other consumer of this key.
const roCache = new NodeCache({useClones: false});

// in-flight dedup so a cold-cache burst of views shares one upstream call
let pending_active = null;

module.exports = async function(cnf, ctx){

    // check cache
    let res = roCache.get(ck_rkactive);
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
        roCache.set(ck_rkactive, res, 379); // cache 5min (success only)
        ctx.apiData( res )

    }catch(e) {

        ctx.apiError((e && e.message) || 'upstream unavailable')

    }finally {
        pending_active = null;
    }

}
    
