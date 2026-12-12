

// catch-all for every unmatched /api/* path: answer JSON instead of koa's
// plain-text "Not Found", so front-end API calls never receive HTML
module.exports = async function(cnf, ctx){

    // keep the same HTTP status koa used to answer (404); axios-based
    // clients reject non-2xx as before, but can now parse the error body
    ctx.status = 404;
    ctx.body = {
        ret: 1,
        err: 'not found',
    }
}

