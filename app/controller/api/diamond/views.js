
// /query/diamond/views list for the home page (latest minted diamonds)


const fullnode = koappx.model('fullnode');
const datautil = koappx.util('datas');


// cache key
const ck_diapic6 = "diamond_views_latest6";
// in-flight latest6 request
let pendingLatest6 = null;
const ret_table_keys = ["name", "number", "life_gene", "bid_fee"];

// clamp pagination so malformed/huge query strings stay within sane bounds;
// defaults keep the existing behavior (50 per page, page 1; the diamond
// views page viewer uses the same 200 cap)
const LIMIT_DEFAULT = 50;
const LIMIT_MAX = 200;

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

    if(!q.latest6) {

        try {
            let lidt = await fullnode.query('diamond/views', {
                limit: limitParam(q.limit), 
                page: pageParam(q.page), 
                desc: q.desc||false,
            });
            sendTable(ctx, lidt)
    
        }catch(e) {
            sendErr(ctx, e)

        }
        return
    }


    // load latest6

    // check cache
    let res = ctx.cache.get(ck_diapic6);
    if(res){
        ctx.apiData( res )
        return
    }
    // in-flight dedup so concurrent cold-cache views share one upstream call
    if(!pendingLatest6) {
        pendingLatest6 = fullnode.query('diamond/views', {limit: 6, desc: true});
    }
    try {
        let lidt = await pendingLatest6;
        // console.log(lidt)
        if(!lidt || lidt.ret || !Array.isArray(lidt.list)) {
            sendTable(ctx, lidt)
            return
        }
        res = datautil.list_to_table(lidt.list, ret_table_keys);
        // console.log(res)
        ctx.cache.set(ck_diapic6, res, 200); // cache 200s (success only)
        ctx.apiData( res )

    }catch(e) {

        sendErr(ctx, e)

    }finally {
        pendingLatest6 = null
    }

}
    
