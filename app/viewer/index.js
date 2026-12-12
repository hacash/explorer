
    
exports.components = [
    'html',
    'header',

    'index',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // dvhip only allows 5/8/9 (cookie value is injected into a script context)
    let n = parseInt(ctx.cookies.get("dvhip"));
    return {
        dvhip: (n == 5 || n == 8 || n == 9) ? n : undefined,
        title: null,
    }
}

    