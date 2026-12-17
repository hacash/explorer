
// /query/hashrate/logs?scale=1000&target=true


const NodeCache = require("node-cache");

const fullnode = koappx.model('fullnode');


// cache key
const ck_hsrtcts = "hashrate_charts";

// Clone-free cache for this hotspot key. Audit (PERF-p2-nodecache): the only
// writer and the only reader are both in this file; the cached payload is the
// transparent /api/hashrate/charts response and is only stored after the
// ret===0 gate below, so ctx.apiData()'s `data.ret = 0` write stays
// value-identical on the shared instance. No other consumer of this key.
const roCache = new NodeCache({useClones: false});

// in-flight dedup so a cold-cache burst of homepage views shares one
// upstream call (same pattern as the pool model)
let pending_charts = null;

module.exports = async function(cnf, ctx){

    // check cache
    let res = roCache.get(ck_hsrtcts);
    if(res){
        ctx.apiData( res )
        return
    }

    if(!pending_charts) {
        pending_charts = fullnode.query('hashrate/logs', {scale: 1000, target: true});
    }

    // query from fullnode
    try {

        res = await pending_charts;
        // console.log(res)
        // upstream answered ret!=0: surface ret:1 instead of apiData()
        // silently overwriting it, and never cache an error payload
        if(!res || res.ret) {
            ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
            return;
        }
        roCache.set(ck_hsrtcts, res, 60*60); // cache 1hour (success only)
        ctx.apiData( res )

    }catch(e) {

        ctx.apiError((e && e.message) || 'upstream unavailable')

    }finally {
        pending_charts = null;
    }

}
    
