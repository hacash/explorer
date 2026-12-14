const hascan = koappx.model('hascan');

// namespaced cache key: this model may later grow more queries
const cacheKey = 'ecosystem_stats';
const cacheTtl = 66;
// in-flight deduplication so concurrent cache misses share one upstream call
let pendingStats = null;

// indexer unreachable or bad ret: still ret:0 + null stats (phase-3
// contract, no throw / no 500) plus a degraded marker so views can tell
// "index down" apart from "no data yet"; degraded responses must never
// be cached so the next request re-queries as soon as hascan is back
function degradedStats() { return { ret: 0, stats: null, degraded: true } }

async function fetchStats() {
    let res
    try {
        res = await hascan.query('ecosystem/stats');
    }catch(e) {
        console.log('[ecosystem] indexer unavailable, degraded fallback:', e && e.message || e)
        return degradedStats()
    }
    if(!res || res.ret !== 0 || (!res.assets && !res.contracts && !res.script)) {
        console.log('[ecosystem] stats bad response, degraded fallback:', res && (res.err || res.ret))
        return degradedStats()
    }
    let stats = Object.assign({}, res)
    delete stats.ret
    return { ret: 0, stats: stats }
}

exports.stats = async function(ctx) {

    // check cache
    let cached = ctx.cache.get(cacheKey);
    if(cached){
        return cached
    }

    if(!pendingStats) {
        pendingStats = fetchStats()
    }
    let res
    try {
        res = await pendingStats
    } finally {
        pendingStats = null
    }

    // degraded responses stay out of the cache so the next request
    // re-queries the indexer as soon as it is back
    if(res.ret === 0 && !res.degraded) {
        ctx.cache.set(cacheKey, res, cacheTtl); // cache 66s
    }
    return res
}
