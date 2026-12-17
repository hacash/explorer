//
//  Unified short-TTL cache for upstream (fullnode / hascan) responses.
//
//  One place for the explorer's per-object caches (tx / block / diamond /
//  api endpoints) with the safety rules learned from past incidents:
//
//  - getOrLoad(key, ttlSeconds, fetcher, opts?) resolves with the payload
//    exactly as `fetcher` returned it (typically the raw hascan.query() /
//    fullnode.query() JSON). No shaping or escaping happens here — display
//    shaping must stay at the viewer/controller exit so a cached raw object
//    is never re-escaped or re-shaped on later renders.
//  - Only successful results enter the cache: `ret === 0`, no `degraded`
//    marker, and (when provided) opts.canCache(data) must return true.
//    Upstream errors, degraded fallbacks and not-found payloads stay out of
//    the cache so the very next request re-queries the upstream once it is
//    back — a degraded response must never lock itself into the cache.
//  - A rejected fetcher rejects the shared promise for every concurrent
//    waiter and caches nothing, so callers keep their existing
//    `.catch(...)` degradation paths unchanged.
//  - Concurrent calls on the same key share one in-flight fetcher promise
//    (same pattern as model/contracts.js pendingContractsPage1); the slot
//    is cleared as soon as the fetch settles.
//  - node-cache keeps its default useClones:true: every get() hands out a
//    deep copy, so caller-side mutation (escapeHtml rewrites, normalize,
//    ...) can never pollute the cached object.
//

const NodeCache = require('node-cache');

const cache = new NodeCache({ checkperiod: 120 });

// in-flight fetchers, keyed by cache key
const pending = Object.create(null);

// success gate: ret:0, not a degraded fallback, and (when given) accepted by
// the caller's extra rule (e.g. confirmed-only for transactions)
function cacheable(res, opts) {
    return !!(res
        && res.ret === 0
        && !res.degraded
        && (!opts.canCache || opts.canCache(res)))
}

// getOrLoad(key, ttlSeconds, fetcher, opts?) -> Promise<data>
//   fetcher: async () => data (usually () => hascan.query(...) or
//   fullnode.query(...)); opts.canCache(data) -> boolean gates what counts
//   as cacheable on top of the default ret:0 / non-degraded rule
exports.getOrLoad = function(key, ttlSeconds, fetcher, opts) {
    opts = opts || {}
    const cached = cache.get(key)
    if (cached !== undefined) {
        return Promise.resolve(cached)
    }
    if (!pending[key]) {
        // Promise.resolve().then() also turns sync fetcher throws into
        // rejections shared by every waiter of this key
        const wrapped = Promise.resolve().then(fetcher).then(res => {
            // error / degraded / custom-rejected payloads stay uncached
            if (cacheable(res, opts)) {
                cache.set(key, res, ttlSeconds)
            }
            return res
        })
        pending[key] = wrapped
        // drop the slot once the shared fetch settles (success or failure);
        // the guard keeps a slot started by a later caller safe
        const clear = () => { if (pending[key] === wrapped) delete pending[key] }
        wrapped.then(clear, clear)
    }
    return pending[key]
}

// light counters for ops checks; never used in request paths
exports.stats = function() {
    return {
        keys: cache.getStats().keys,
        inflight: Object.keys(pending).length,
    }
}
