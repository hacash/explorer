

exports.components = [
    'html',
    'header',

    'notfound',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // real HTTP 404: koappx viewer.render() only overrides ctx.body after
    // datas() returns, and koa keeps an explicitly set status when the body
    // is assigned later (only 301..302 get a special branch in the viewer)
    ctx.status = 404;

    return {
        title: null,
    }
}
