const hascan = koappx.model('hascan');

// indexer unreachable (connection error) or answered ret!=0: still ret:0 +
// empty list (never throw / never 500) plus a degraded marker so the view can
// tell "index down" apart from "no data yet". Degraded responses are never
// cached so the next request re-queries the indexer as soon as it is back.
function degradedList() { return { ret: 0, total: 0, list: [], degraded: true } }

function safe(q) {
    return q.then(res => {
        if(res && res.ret) {
            console.log('[p2sh] indexer answered ret=' + res.ret + ', degraded fallback')
            return degradedList()
        }
        return res
    }).catch(e => {
        console.log('[p2sh] indexer unavailable, degraded fallback:', e && e.message || e)
        return degradedList()
    })
}

// P2SH script addresses, ordered by first discovery (rowid DESC, newest
// first); `address` is the on-chain base58 literal, `first_ts` unix seconds.
// Rows also carry `first_height` (int|null) and `first_txid` ("0x"-prefixed
// hex|null) from the indexer — the provenance of the first discovery; both
// pass through untouched (null = no proving tx seen yet) and the view links
// them to /tx and /block.
exports.list = async function(ctx, opts) {
    opts = opts || {}
    // clamp here too (not only in the controller) so every caller of this
    // model stays within hascan's pagination() bounds (limit cap 100)
    let page = opts.page > 0 ? parseInt(opts.page) : 1
    let limit = opts.limit > 0 ? Math.min(parseInt(opts.limit), 100) : 20
    return await safe(hascan.query('p2sh/list', { page, limit }))
}
