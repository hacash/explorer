const hascan = koappx.model('hascan');

// namespaced cache key: this model may later grow more queries
const cacheKey = 'ecosystem_stats';
const cacheTtl = 66;

// indexer unreachable or bad ret: still ret:0 + null stats (phase-3
// contract, no throw / no 500) plus a degraded marker so views can tell
// "index down" apart from "no data yet"; degraded responses must never
// be cached so the next request re-queries as soon as hascan is back
function degradedStats() { return { ret: 0, stats: null, degraded: true } }

exports.stats = async function(ctx) {

    // check cache
    let res = ctx.cache.get(cacheKey);
    if(res){
        return res
    }

    try {
        res = await hascan.query('ecosystem/stats');
    }catch(e) {
        console.log('[ecosystem] indexer unavailable, degraded fallback:', e && e.message || e)
        return degradedStats()
    }
    if(!res || res.ret !== 0) {
        console.log('[ecosystem] stats bad response, degraded fallback:', res && (res.err || res.ret))
        return degradedStats()
    }

    ctx.cache.set(cacheKey, res, cacheTtl); // cache 66s
    return res
}
