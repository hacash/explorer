const assets = koappx.model('assets');

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    let limit = q.limit;

    let data = await assets.list(ctx, {
        page: q.page,
        limit: limit || 20,
        page1: !!q.page1,
    });
    if(data.ret) {
        ctx.apiError(data.err);
        return;
    }
    ctx.apiData(data)
}
