const contractsto = koappx.model('contractsto');

// base58 address: sane charset/length (same shape used across explorer APIs)
const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{25,50}$/;

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    let address = q.address;
    if(address === undefined || address === null) {
        ctx.apiError('address required');
        return;
    }
    if(typeof address != 'string') {
        ctx.apiError('address format invalid');
        return;
    }
    address = address.trim();
    if(!address) {
        ctx.apiError('address required');
        return;
    }
    if(!ADDRESS_RE.test(address)) {
        ctx.apiError('address format invalid');
        return;
    }

    let data = null;
    let degraded = false;
    try {
        data = await contractsto.sto(ctx, address);
    } catch(e) {
        // model never throws by contract; keep the endpoint 200/degraded anyway
        console.log('[api/contract/sto] model failed:', e && e.message || e);
        degraded = true;
    }

    if(data && data.ret !== undefined && data.ret !== 0) {
        ctx.apiError(data.err || 'upstream unavailable');
        return;
    }

    ctx.apiData({
        address: (data && data.address) || address,
        sto: (data && data.sto) || null,
        degraded: data ? !!data.degraded : true,
    });
}
