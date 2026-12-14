const p2sh = koappx.model('p2sh');

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    // hascan's pagination() defaults to limit=20 and caps it at 100; clamp on
    // our side too so bad query strings can never reach the indexer raw
    let page = parseInt(q.page) > 0 ? parseInt(q.page) : 1;
    let limit = parseInt(q.limit) > 0 ? Math.min(parseInt(q.limit), 100) : 20;

    // the model degrades indexer failures to ret:0 + empty + degraded:true,
    // so the apiError branch below only fires on unexpected shapes
    let data = await p2sh.list(ctx, {
        page: page,
        limit: limit,
    });
    if(data.ret) {
        ctx.apiError(data.err);
        return;
    }
    ctx.apiData(data)
}
