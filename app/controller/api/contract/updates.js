const contracts = koappx.model('contracts');

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    if(!q.address) {
        ctx.apiError('address required');
        return;
    }

    let data = await contracts.updates(ctx, q.address, q.page, q.limit);
    if(data.ret) {
        ctx.apiError(data.err);
        return;
    }
    ctx.apiData(data)
}
