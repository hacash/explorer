
const fullnode = require("./fullnode.js")

// cache key
const ck_supply = "supply";

// in-flight dedup so a cold-cache burst of page views shares one upstream
// call (same pattern as the pool / ecosystem models)
let pending_supply = null;

exports.query = async function(ctx) {

    // check cache
    let res = ctx.cache.get(ck_supply);
    if(res){
        return res
    }

    if(!pending_supply) {
        pending_supply = fullnode.query('supply')
    }
    try {
        res = await pending_supply;
        // console.log(res)
        // cache success only: a ret!=0 payload (node answered but refused)
        // must not pin 503s on /api/total/* for the whole TTL; connection
        // errors reject above and are never cached either
        if(res && res.ret === 0) {
            ctx.cache.set(ck_supply, res, 300); // cache 5min
        }
        return res
    }catch(e) {
        return {ret: 1, err: e.toString()}
    }finally {
        pending_supply = null;
    }

}


// ---------------------------------------------------------------------------
// Protocol burn stats (phase 1, home eco band): the 8 burned_* fields of
// /query/supply, kept as exact decimal strings.
//
// /query/supply returns decimal-HAC floats (not mantissa integers), so each
// value is carried as the exact JSON round-trip string (String(number) is the
// shortest decimal that parses back to the same double — i.e. exactly what
// the fullnode printed); the viewer adds them up with pure string math.
//
// Caching: reuses the 300s "supply" cache of query() above (same single
// endpoint, burn totals are monotonic counters, 5min freshness matches the
// supply snapshot already shown on the home page); the derived payload below
// is computed per call (cheap string ops) and degraded responses
// (fullnode down) are never cached, so recovery is immediate.
// ---------------------------------------------------------------------------

const burnFields = [
    "burned_fee",
    "burned_diamond_bid",
    "burned_diamond_insc",
    "burned_legacy_tx_extra9_fee",
    "burned_ast_vm_gas",
    "burned_asset_issue",
    "burned_contract_protocol_cost",
    "burned_blackhole_hac",
];

// value -> exact plain decimal string; '' when absent/malformed.
// Plain-decimal strings from upstream pass through; numbers go through
// String() and are rejected if that does not yield a plain decimal
// ("1e+300", NaN, Infinity, negatives — nothing exponential ever enters
// the string math downstream).
function burnDecStr(v) {
    if(typeof v === 'number') {
        if(!Number.isFinite(v) || v < 0) return ''
        let s = String(v)
        return /^\d+(\.\d+)?$/.test(s) ? s : ''
    }
    if(typeof v === 'string') {
        let s = v.trim()
        return /^\d+(\.\d+)?$/.test(s) ? s : ''
    }
    return ''
}

// {ret:0, burn:{field: "exact decimal", ...}} or
// {ret:0, burn:null, degraded:true} (fullnode unavailable)
exports.burn = async function(ctx) {

    let res = await exports.query(ctx)
    if(!res || res.ret !== 0) {
        return { ret: 0, burn: null, degraded: true }
    }

    let burn = {}
    for(let i in burnFields) {
        let k = burnFields[i]
        let s = burnDecStr(res[k])
        if(s !== '') {
            burn[k] = s
        }
    }

    return { ret: 0, burn: burn }
}
