
const supply = koappx.model('supply');


module.exports = async function(cnf, ctx){

    let data = await supply.query(ctx);
    let cc = data.current_circulation;
    if(data.ret || cc === undefined) {
        ctx.res.statusCode = 503;
        ctx.res.end('');
        return;
    }

    // raw res.end bypasses koa: mark success explicitly (koa default status is 404)
    ctx.res.statusCode = 200;
    ctx.res.end(cc + '')

}
