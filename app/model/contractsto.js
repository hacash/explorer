const util_http = koappx.util('http');

const cnf = koappx.config();

// On-chain contract state (ContractSto) lives in the VM and is exposed by the
// GET /query/contract/sto route (phase-1 fullnode build). Production
// topologies either run one integrated node (fullnode_api_url answers) or a
// standalone hascan embedding the same app (hascan_api_url answers); older
// fullnodes lack the route entirely (404 / non-json body). This model tries
// the fullnode base first and falls back to the hascan base on any failure
// (orchestration §2.12). The route is NOT under the /explorer/query/ prefix
// that model('hascan') prepends, so both URLs are built explicitly here.

const cacheTtl = 66;
// in-flight requests keyed by address, so concurrent page renders share one
// upstream round trip (mirrors the contracts.js page-1 dedupe pattern)
let pendingSto = {};


// a trustworthy endpoint answer: ret:0 plus an explicit exists flag. Network
// errors and non-json bodies (404 html from old nodes) reject upstream;
// ret!=0 resolves but is not usable as state (see packError below)
function usableSto(res) {
    return !!(res && typeof res == 'object' && res.ret === 0 && res.exists !== undefined)
}

function querySto(base, address) {
    return util_http.json(base + "/query/contract/sto", { address: address })
}

// pass a usable endpoint response through unchanged (exists:true with the
// code lists, or exists:false — both are valid, cacheable results)
function pack(res) {
    return { ret: 0, address: res.address, sto: res, degraded: false }
}

// the expected per-address refusal: the endpoint is healthy but rejects the
// readable address because it is not a contract address version (v0 wallet /
// genesis-seeded records, e.g. "contract address version error"). Only this
// known refusal is a definitive negative; any other ret!=0 answer (unknown
// route on an old node, bad config, unexpected indexer error) must stay
// degraded so the UI shows "service unavailable" instead of falsely claiming
// the contract has no on-chain state.
function isAddressVersionRefusal(res) {
    let msg = res && (res.err || res.error)
    return typeof msg == 'string' && /version error/i.test(msg)
}

// the fallback base answered ret!=0: normalize the expected address-version
// refusal into an exists:false shape (cacheable, non-degraded); treat every
// other refusal as degraded (sto null, uncached) so views render the service
// unavailable note while preserving the rest of the contract page
function packError(address, res) {
    let err = (res && (res.err || res.error)) || 'contract state unavailable'
    if(isAddressVersionRefusal(res)) {
        return {
            ret: 0,
            address: address,
            sto: {
                ret: res && res.ret != undefined ? res.ret : 1,
                address: address,
                exists: false,
                err: err,
            },
            degraded: false,
        }
    }
    console.log('[contractsto] fallback refused request, degraded:', err)
    return { ret: 0, address: address, sto: null, degraded: true }
}

async function doSto(address) {
    // primary: the fullnode base (integrated topologies answer directly;
    // a missing route / dead node / non-json answer falls through)
    try {
        let res = await querySto(cnf.fullnode_api_url, address)
        if(usableSto(res)) return pack(res)
    }catch(e) {
        // fall through to the hascan base
    }
    // fallback: the hascan base
    try {
        let res = await querySto(cnf.hascan_api_url, address)
        if(usableSto(res)) return pack(res)
        return packError(address, res)
    }catch(e) {
        // both bases unreachable: degrade (never cached, see sto())
        console.log('[contractsto] both upstreams unavailable, degraded:', e && e.message || e)
        return { ret: 0, address: address, sto: null, degraded: true }
    }
}

// On-chain contract state for one address. Never throws; exists:false is a
// normal result; degraded results bypass the cache so the next request
// re-queries upstream as soon as a base is back.
exports.sto = async function(ctx, address) {
    let key = 'contract_sto_' + address
    let cached = ctx.cache.get(key)
    if(cached) return cached
    if(!pendingSto[key]) {
        pendingSto[key] = doSto(address)
    }
    let res
    try {
        res = await pendingSto[key]
    } finally {
        delete pendingSto[key]
    }
    if(res.ret === 0 && !res.degraded) ctx.cache.set(key, res, cacheTtl)
    return res
}
