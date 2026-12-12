
const supply = koappx.model('supply');


module.exports = async function(cnf, ctx){

    let data = await supply.query(ctx);
    let total = Number(data.block_reward) + Number(data.channel_interest);
    if(data.ret || !Number.isFinite(total)) {
        ctx.res.statusCode = 503;
        ctx.res.end('');
        return;
    }

    // raw res.end bypasses koa: mark success explicitly (koa default status is 404)
    ctx.res.statusCode = 200;
    ctx.res.end(total+'')
    
}
