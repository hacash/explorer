const hascan = koappx.model('hascan');
const fullnode = koappx.model('fullnode');

const cacheKey = 'assets_page1_limit';
const cacheTtl = 66;
// in-flight page1 requests, bucketed by limit so concurrent callers with
// different limits never share a wrong-sized response
let pendingAssetsPage1 = {};

// indexer unreachable: still ret:0 + empty list (phase-1 contract, no
// throw / no 500) plus a degraded marker so views can tell "index down"
// apart from "no data yet"; degraded responses must never be cached
function degradedList() { return { ret: 0, addrs: {}, list: [], degraded: true } }

// clamp pagination so malformed/huge query strings stay within sane bounds
// (hascan's pagination() caps limit at 100; same bounds as the p2sh model)
function pageOf(opts) {
    return opts.page > 0 ? parseInt(opts.page) : 1
}

function limitOf(opts) {
    return opts.limit > 0 ? Math.min(parseInt(opts.limit), 100) : 20
}

function safe(q, tag) {
    return q.catch(e => {
        console.log('[assets] indexer unavailable, degraded fallback:', tag, e && e.message || e)
        return degradedList()
    })
}

exports.list = async function(ctx, opts) {
    opts = opts || {}
    let limit = limitOf(opts)
    if(opts.page1) {
        let chkey = cacheKey + limit
        let cached = ctx.cache.get(chkey)
        if(cached) return cached
        if(!pendingAssetsPage1[limit]) {
            pendingAssetsPage1[limit] = safe(hascan.query('ecosystem/assets', { page: 1, limit }), 'list')
        }
        let res
        try {
            res = await pendingAssetsPage1[limit]
        } finally {
            delete pendingAssetsPage1[limit]
        }
        // degraded responses stay out of the cache so the next request
        // re-queries the indexer as soon as it is back
        if(res.ret === 0 && !res.degraded) ctx.cache.set(chkey, res, cacheTtl)
        return res
    }
    return await safe(hascan.query('ecosystem/assets', { page: pageOf(opts), limit }), 'list')
}

exports.detail = async function(ctx, serial) {
    let q1 = safe(hascan.query('ecosystem/asset', { serial }), 'detail')
    let q2 = fullnode.query('asset', { serial }).catch(e => {
        console.log('[assets] fullnode asset unavailable:', e && e.message || e)
        return null
    })
    let [idx, chain] = await Promise.all([q1, q2])
    if(idx && idx.ret) {
        return { ret: idx.ret, err: idx.err }
    }
    let asset = idx && idx.list && idx.list.length ? idx.list[0] : null
    return {
        ret: 0,
        asset: asset,
        addrs: (idx && idx.addrs) || {},
        chain: chain && chain.asset || null,
    }
}
