
const fullnode = koappx.model('fullnode');


module.exports = async function(cnf, ctx){

    let q = ctx.query || {};

    // query from fullnode
    try {
        let res = await fullnode.query('balance', {
            address: q.address,
            diamonds: true,
        });
        // the node answers a missing/invalid address with {ret:1,err:...}:
        // surface it as ret:1 instead of letting apiData() overwrite it to
        // ret:0 (an error must never look like a successful balance payload)
        if(!res || res.ret) {
            ctx.apiError((res && (res.err || res.error)) || 'upstream unavailable');
            return;
        }
        ctx.apiData( res )
    }catch(e) {
        ctx.apiError((e && e.message) || 'upstream unavailable')
    }
    
}
    
