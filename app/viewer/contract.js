
const fullnode = koappx.model('fullnode');

const number = koappx.util('number');


function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// JSON literal safe for embedding inside a <script> block (no `</script>`,
// `<`, `>` or `&` breakouts possible from arbitrary upstream values)
function jsonForScript(v) {
    return JSON.stringify(v === undefined ? null : v)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
}

// the model's detail() preloads the first updates page (limit returned as
// data.updates.limit); the component's upsFirstLimit() reads it to decide
// the initial "show more" state (see app/component/contract/contract.js)

// map one hascan contract_update row into its display form
function upsRow(list_addrs, one) {
    return {
        h: one.height,
        u: (list_addrs && list_addrs[one.updater_aid + '']) || '',
        e: one.edit_size,
        c: one.protocol_cost != undefined ? one.protocol_cost : '',
    }
}


exports.components = [
    'html',
    'header',

    'contract',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    let address = ctx.params.address;
    let data = {}
    let blkobj = null
    if(address) {
        try {
            data = await koappx.model('contracts').detail(ctx, address)
        }catch(e) {
            // model unavailable (indexer down etc.) -> degrade to not found
            console.log('[contract] detail unavailable, empty fallback:', e && e.message || e)
            data = {}
        }
        // optional balance summary line, independent of the indexer
        blkobj = await fullnode.query('balance', {address}).catch(e => {
            console.log('[contract] fullnode balance unavailable:', e && e.message || e)
            return null
        })
    }

    let dep = data && data.contract ? data.contract : null
    let addrs = (data && data.addrs) || {}
    let have1 = blkobj && blkobj.list && blkobj.list.length

    // `deploy_indexed === false` marks an address hascan knows only through
    // its maincall statistics (e.g. a contract seeded by the chain genesis
    // state, with no deploy action to index). Such contracts render the
    // reduced call-stats card instead of the full deploy info / not-found.
    let callsonly = !!(dep && dep.deploy_indexed === false)
    let have = !!dep && !callsonly

    let deployer_aid = dep ? dep.deployer_aid : undefined
    let deployer = (deployer_aid != undefined && addrs[deployer_aid + '']) || ''

    let ups = (data && data.updates && data.updates.list) || []
    let upsaddrs = (data && data.updates && data.updates.addrs) || {}
    let ups_init = ups.map(function(one) {
        return upsRow(upsaddrs, one)
    })

    let addr_esc = escapeHtml(address)
    // call stats come with the detail row itself (hascan LEFT JOINs calls /
    // last_call_height into ecosystem/contract's list[0]; the model passes it
    // through unchanged). calls==0 or missing -> the template hides the row.
    // the *ch fields are server-generated ints, so the inline anchors are safe.
    let calls = dep && dep.calls != undefined && dep.calls > 0 ? dep.calls : 0
    let lastch = dep && dep.last_call_height != undefined ? parseInt(dep.last_call_height) : 0
    if(!(lastch > 0)) {
        lastch = 0
    }
    let firstch = callsonly && dep.first_call_height != undefined ? parseInt(dep.first_call_height) : 0
    if(!(firstch > 0)) {
        firstch = 0
    }
    let lastch_html = lastch ? '<a class="block" target="_blank" href="/block/' + lastch + '">' + lastch + '</a>' : ''
    let firstch_html = firstch ? '<a class="block" target="_blank" href="/block/' + firstch + '">' + firstch + '</a>' : ''
    let pdata = {
        address: addr_esc,
        title: addr_esc + ' - Contract',
        toThousands: number.toThousands,
        d: data,
        have: have,
        callsonly: callsonly,
        bls: have1 ? blkobj.list[0] : null,
        v: {
            deployer: escapeHtml(deployer),
            height: dep && dep.height ? escapeHtml(dep.height) : '',
            nonce: dep && dep.nonce != undefined ? escapeHtml(dep.nonce) : '',
            code_size: dep && dep.code_size != undefined ? escapeHtml(dep.code_size) : '',
            pcost: dep && dep.protocol_cost != undefined ? escapeHtml(dep.protocol_cost) : '',
            calls: calls ? escapeHtml(calls) : 0,
            lastch: lastch,
            lastch_html: lastch_html,
            firstch: firstch,
            firstch_html: firstch_html,
        },
        ups_init: ups_init,
        ups_json: jsonForScript(ups_init),
        ups_json_addr: jsonForScript(address),
    }
    // console.log(pdata)

    return pdata;
}

