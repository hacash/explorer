const hascan = koappx.model('hascan');

const cacheKey = 'contracts_page1_limit';
const cacheTtl = 66;
// size of the updates page preloaded by detail(); "load more" fetches page 2
// with UPS_PAGE_LIMIT (=20, component side) — hascan pages by
// offset=(page-1)*limit, so equal sizes keep the two pages contiguous
const UPDATES_FIRST_LIMIT = 20;
// in-flight page1 requests, bucketed by limit so concurrent callers with
// different limits never share a wrong-sized response
let pendingContractsPage1 = {};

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
        console.log('[contracts] indexer unavailable, degraded fallback:', tag, e && e.message || e)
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
        if(!pendingContractsPage1[limit]) {
            pendingContractsPage1[limit] = safe(hascan.query('ecosystem/contracts', { page: 1, limit }), 'list')
        }
        let res
        try {
            res = await pendingContractsPage1[limit]
        } finally {
            delete pendingContractsPage1[limit]
        }
        // degraded responses stay out of the cache so the next request
        // re-queries the indexer as soon as it is back
        if(res.ret === 0 && !res.degraded) ctx.cache.set(chkey, res, cacheTtl)
        return res
    }
    return await safe(hascan.query('ecosystem/contracts', { page: pageOf(opts), limit }), 'list')
}

exports.detail = async function(ctx, address) {
    let q1 = safe(hascan.query('ecosystem/contract', { address }), 'detail')
    let q2 = safe(hascan.query('ecosystem/contract/updates', { address, page: 1, limit: UPDATES_FIRST_LIMIT }), 'updates')
    let [dep, ups] = await Promise.all([q1, q2])
    if(dep && dep.ret) {
        return { ret: dep.ret, err: dep.err }
    }
    if(ups && ups.ret) {
        return { ret: ups.ret, err: ups.err }
    }
    let contract = dep && dep.list && dep.list.length ? dep.list[0] : null
    return {
        ret: 0,
        contract: contract,
        addrs: (dep && dep.addrs) || {},
        // which side of the detail hit the degraded fallback, so the
        // contract page can tell "index down" from "not found / empty"
        degraded: !!(dep && dep.degraded),
        updates: {
            addrs: (ups && ups.addrs) || {},
            list: (ups && ups.list) || [],
            limit: UPDATES_FIRST_LIMIT,
            degraded: !!(ups && ups.degraded),
        },
    }
}

exports.updates = async function(ctx, address, page, limit) {
    return await safe(hascan.query('ecosystem/contract/updates', {
        address: address,
        page: page > 0 ? Math.min(parseInt(page), 10000) : 1,
        limit: limit > 0 ? Math.min(parseInt(limit), 100) : 20,
    }), 'updates')
}
