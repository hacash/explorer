
// recent blocks (fork tree) for the home page


const block = koappx.model('block');


module.exports = async function(cnf, ctx){

    try {
        let res = await block.get_recent_blocks();
        ctx.apiData( {ret: 0, list: Array.isArray(res) ? res : []} )
    }catch(e) {
        ctx.apiError((e && e.message) || 'upstream unavailable')
    }
    
}
    
