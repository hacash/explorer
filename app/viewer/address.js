
const fullnode = koappx.model('fullnode');
const hascan = koappx.model('hascan');

const number = koappx.util('number');


// the raw addr is reflected into both a JS string literal and HTML in the
// template; escaping it here is a no-op for legit base58 addresses and
// neutralizes crafted ones in every context it is interpolated into
function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}


exports.components = [
    'html',
    'header',

    'address',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{

    let address = ctx.params.addr;
    // assets + asset_meta bring HIP-20 holdings into the balance response;
    // list[0].assets is [] for plain HAC/BTC/HACD-only addresses.
    // diamonds makes list[0].diamonds carry the concatenated HACD name string
    // (6 chars per diamond, on-chain charset WTYUIAHXVMEKBSZN); empty when the
    // address holds no diamonds.
    let blkobj = await fullnode.query('balance', {address, assets: true, asset_meta: true, diamonds: true}).catch(e => {
        console.log('[address] fullnode balance unavailable, empty fallback:', e && e.message || e)
        return null
    });
    // address/count is a hascan-only index; degrade to empty stats when the
    // node has no indexer attached (e.g. the defi localnet testnet fullnode).
    let cntobj = await hascan.query('address/count', {address}).catch(e => {
        console.log('[address] indexer unavailable, empty stats fallback:', e && e.message || e)
        return null
    });
    // contract deployment probe: any failure (no indexer, endpoint missing,
    // bad address) just means no contract card, never a 500.
    let ctrobj = await hascan.query('ecosystem/contract', {address}).catch(e => {
        console.log('[address] indexer contract unavailable, no contract fallback:', e && e.message || e)
        return null
    });
    let have1 = blkobj && blkobj.list && blkobj.list.length;
    let have2 = cntobj && cntobj.list && cntobj.list.length;
    let have3 = ctrobj && ctrobj.list && ctrobj.list.length;

    let pdata = {
        address: escapeHtml(address),
        title: escapeHtml(address) + " - Address",
        toThousands: number.toThousands,
        bls: have1 ? blkobj.list[0] : {},
        cnt: have2 ? cntobj.list[0] : {},
        // the fullnode rejects malformed / bad-checksum addresses with
        // {ret:1,err:"address ... format invalid"}; the template then shows
        // the unified error card instead of an all-zero balance page. A valid
        // address never seen on chain still answers ret:0 (bls all zero) and
        // must NOT be flagged invalid. bls stays {} in every case below.
        invalid: !!(blkobj && blkobj.ret),
    }
    // HIP-20 holdings: normalize to a plain array; each item is either
    // {serial, amount, decimal, name, ticket, supply} (with metadata) or
    // {serial, amount, metadata:false, name:"Asset #N", decimal:null}.
    let assets = have1 ? blkobj.list[0].assets : null;
    pdata.assets = Array.isArray(assets) ? assets : [];
    // JSON literal for the inline <script> in the template; escaped so that
    // "</script>", U+2028/2029 can not break out of the script element.
    pdata.json_assets = JSON.stringify(pdata.assets)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
    // diamond name string for the address page diamond card. The page renders
    // at most 200 names (the "N more not shown" note is computed server-side
    // from the full string), so slicing the payload keeps the HTML bounded no
    // matter how many diamonds the address holds.
    pdata.json_diamonds = JSON.stringify(have1 ? (blkobj.list[0].diamonds || '').substr(0, 200 * 6) : '')
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
    // contract deploy record (hascan index): first row + deployer address
    // resolved from the aid -> address map. Null (never undefined) so the
    // template's `if(contract)` can reference it without a ReferenceError.
    pdata.contract = null;
    pdata.contract_deployer = null;
    if(have3) {
        let dep = ctrobj.list[0];
        pdata.contract = dep;
        pdata.contract_deployer = (ctrobj.addrs && dep && dep.deployer_aid !== undefined)
            ? escapeHtml(ctrobj.addrs[dep.deployer_aid+''] || '')
            : null;
    }
    // console.log(pdata)

    return pdata;
}

    