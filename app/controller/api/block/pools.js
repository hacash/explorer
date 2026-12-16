
const pool = koappx.model('pool');


module.exports = async function(cnf, ctx){
    try {
        let data = await pool.query(ctx);
        if(!data || data.ret) {
            ctx.apiError((data && (data.err || data.error)) || 'upstream unavailable');
            return;
        }
        ctx.apiData(data)
    }catch(e) {
        ctx.apiError((e && e.message) || 'upstream unavailable')
    }
}
