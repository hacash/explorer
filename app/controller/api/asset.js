const assets = koappx.model('assets');

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    let serial = q.serial;
    if(!serial || !(/^\d+$/.test(String(serial)))) {
        ctx.apiError('serial format invalid');
        return;
    }

    let data = await assets.detail(ctx, serial);
    if(data.ret) {
        ctx.apiError(data.err);
        return;
    }
    ctx.apiData(data)
}
