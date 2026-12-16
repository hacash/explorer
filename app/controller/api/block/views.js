
// /query/block/views list for the home page (and pagination)


const fullnode = koappx.model('fullnode');
const datautil = koappx.util('datas');


// cache key
const ck_allblkpg1 = "block_all_page1_limit";
// in-flight page1 requests, bucketed by limit
let pendingPage1 = {};
const ret_table_keys = ["height", "hash", "msg", "reward", "miner", "time", "txs"];

// clamp pagination so malformed/huge query strings stay within sane bounds
// (the fullnode happily answers limit=9999 with a huge list); defaults keep
// the existing behavior (50 per page, page 1)
const LIMIT_DEFAULT = 50;
const LIMIT_MAX = 100;

function pageParam(v) {
    return parseInt(v) > 0 ? parseInt(v) : 1;
}

function limitParam(v) {
    return parseInt(v) > 0 ? Math.min(parseInt(v), LIMIT_MAX) : LIMIT_DEFAULT;
}

// upstream answered ret!=0 or a malformed payload: surface ret:1 instead of
// apiData() silently overwriting ret, and never feed list_to_table() a
// non-array list (TypeError -> 500)
function sendTable(ctx, lidt) {
    if(!lidt || lidt.ret) {
        ctx.apiError((lidt && (lidt.err || lidt.error)) || 'upstream unavailable');
        return;
    }
    if(!Array.isArray(lidt.list)) {
        ctx.apiError('upstream response malformed');
        return;
    }
    ctx.apiData( datautil.list_to_table(lidt.list, ret_table_keys) );
}

function sendErr(ctx, e) {
    ctx.apiError((e && e.message) || 'upstream unavailable');
}

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    let limit = limitParam(q.limit);

    if(!q.page1) {

        try {
            let lidt = await fullnode.query('block/views', {
                limit: limit, 
                page: pageParam(q.page), 
                desc: q.desc||false,
            });
            sendTable(ctx, lidt)
    
        }catch(e) {
            sendErr(ctx, e)

        }
        return
    }


    // load page1

    // check cache
    let ccku = ck_allblkpg1 + limit
    let res = ctx.cache.get(ccku);
    if(res){
        ctx.apiData( res )
        return
    }
    // in-flight dedup so concurrent cold-cache views share one upstream call
    // (same pattern as the assets / contracts models' page1 path)
    if(!pendingPage1[limit]) {
        pendingPage1[limit] = fullnode.query('block/views', {limit: limit, desc: true});
    }
    try {
        let lidt = await pendingPage1[limit];
        // console.log(lidt)
        if(!lidt || lidt.ret || !Array.isArray(lidt.list)) {
            sendTable(ctx, lidt)
            return
        }
        res = datautil.list_to_table(lidt.list, ret_table_keys);
        // console.log(res)
        ctx.cache.set(ccku, res, 45); // cache 45s (success only)
        ctx.apiData( res )

    }catch(e) {

        sendErr(ctx, e)

    }finally {
        delete pendingPage1[limit]
    }

}
    
