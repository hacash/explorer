
// /query/diamond/bidding list for the home page


const fullnode = koappx.model('fullnode');
const datautil = koappx.util('datas');


// cache key
const ck_diabid = "diamond_bidding";

// in-flight dedup: the 5s cache TTL makes cold-window bursts likely (every
// homepage view hits this), so concurrent misses share one upstream call
let pending_bids = null;

module.exports = async function(cnf, ctx){

    // check cache
    let res = ctx.cache.get(ck_diabid);
    if(res){
        ctx.apiData( res )
        return
    }

    if(!pending_bids) {
        pending_bids = fullnode.query('diamond/bidding', {limit: 50});
    }

    // query from fullnode
    try {

        let lidt = await pending_bids;
        // console.log(lidt)
        // upstream answered ret!=0 or a malformed payload: surface ret:1
        // instead of apiData() overwriting ret; never feed list_to_table()
        // a non-array list (TypeError -> 500)
        if(!lidt || lidt.ret || !Array.isArray(lidt.list)) {
            ctx.apiError((lidt && (lidt.err || lidt.error)) || 'upstream unavailable');
            return;
        }
        res = datautil.list_to_table(lidt.list, ["name", "tx", "belong", "bid", "fee"]);
        res.number = lidt.number // latest diamond number
        // console.log(res)
        ctx.cache.set(ck_diabid, res, 5); // cache 5s (success only)
        ctx.apiData( res )

    }catch(e) {

        ctx.apiError((e && e.message) || 'upstream unavailable')

    }finally {
        pending_bids = null;
    }

}
    
