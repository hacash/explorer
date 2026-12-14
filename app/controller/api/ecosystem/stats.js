const ecosystem = koappx.model('ecosystem');

module.exports = async function(cnf, ctx){

    let data = await ecosystem.stats(ctx);
    if(data.ret) {
        ctx.apiError(data.err);
        return;
    }
    ctx.apiData(data)
}
