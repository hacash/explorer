exports.components = [
    'html',
    'header',

    'p2sh',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // the list is fetched client-side (apiget, 20 per page) so pagination
    // never reloads the page; no server-side data needed here
    return {
        title: "P2SH Scripts",
    }
}
