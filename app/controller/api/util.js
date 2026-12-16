// Bound on the raw request body accumulated in memory: no current route
// takes a POST body, but this helper must never become an unbounded memory
// growth path if one is added (orchestration: no unbounded storage). A
// larger body stops accumulation and resolves as '' (JSON.parse fails ->
// ''), which callers already treat as "no usable post data".
const MAX_POST_BYTES = 1024 * 1024; // 1MB

exports.parseJsonPostData = async function(ctx){
    return new Promise((resolve,reject)=>{
        try{
            let postData=''
            let size=0
            let over=false
            ctx.req.addListener('data',(data)=>{
                size += data.length
                if(size > MAX_POST_BYTES) {
                    over = true
                    postData = ''
                    return
                }
                if(!over) postData+=data
            })
            ctx.req.on('end', ()=>{
                try{
                postData = JSON.parse(postData)
                }catch(e){}
                resolve(postData)
            })
        }catch(err){
            reject(err)
        }
    })
}
