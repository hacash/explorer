exports.components = [
    'html',
    'header',

    'help',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // the guide is fully static and localized through language/*/help.js;
    // no upstream query is needed, so this never fails on backend outages
    let hl = (ctx && ctx.lang && ctx.lang.data && ctx.lang.data.help) || {};
    return {
        title: hl.title || "Guide",
    }
}
