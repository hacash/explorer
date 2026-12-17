

const fullnode = koappx.model('fullnode');
const hascan = koappx.model('hascan');

const number = koappx.util('number');
const amount = koappx.util('amount');
const upcache = koappx.util('upcache');

function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}



// B2s block summary ---------------------------------------------------------
// Turn the hascan block/summary aggregate into ordered display chips.
// Every value here is a server-built number or formatted amount string
// (never raw on-chain text), so the template output keeps no XSS surface.
// Only non-zero items are shown, plus the tx count which is always present.
// Chip = { lk: lang key in block ns, lt: plain fallback label, v: display
// value, pre: true renders label before value ("HAC Pay ㄜ533.119") }.
function summaryChips(s) {
    const num = v => Number(v) || 0;  // accepts numbers and numeric strings
    const fmt = v => number.toThousands(num(v) + '');
    // amount strings from hascan are rendered verbatim; accept plain decimal
    // digits only so nothing untrusted can ever reach the page markup
    const decstr = v => /^\d+(\.\d+)?$/.test((v + '').trim()) ? (v + '').trim() : null;
    let chips = [];
    let put = (lk, v, pre) => chips.push({ lk, lt: lk, v: v + '', pre: !!pre });

    put('sum_txs', fmt(s.txs));  // fixed chip, always visible
    let hac = decstr(s.hac);
    if(hac && num(hac) > 0) put('sum_hac', hac + ' HAC', true);
    if(num(s.sat) > 0) put('sum_sat', fmt(s.sat) + ' SAT', true);
    if(num(s.hacd) > 0) put('sum_hacd', fmt(s.hacd));
    if(num(s.asset_transfer) > 0) put('sum_asset_trs', fmt(s.asset_transfer));
    if(num(s.asset_create) > 0) put('sum_asset_create', fmt(s.asset_create));

    // inscription ops aggregated into one chip (push/clean/edit/move/drop)
    let insc = s.insc || {}, inscsum = 0;
    for(let k in insc) inscsum += num(insc[k]);
    if(inscsum > 0) put('sum_insc', fmt(inscsum));

    let ctr = s.contract || {};
    if(num(ctr.deploy) > 0) put('sum_deploy', fmt(ctr.deploy));
    if(num(ctr.update) > 0) put('sum_update', fmt(ctr.update));
    if(num(ctr.maincall) > 0) put('sum_maincall', fmt(ctr.maincall));

    // channel open + close aggregated into one chip
    let chn = s.channel || {};
    let chnsum = num(chn.open) + num(chn.close);
    if(chnsum > 0) put('sum_channel', fmt(chnsum));

    if(num(s.msg) > 0) put('sum_msg', fmt(s.msg));
    if(num(s.other) > 0) put('sum_other', fmt(s.other));
    let fee = decstr(s.fee);
    if(fee && num(fee) > 0) put('sum_fee', fee + ' HAC', true);
    return chips;
}

// query the hascan summary for one height; any failure (indexer down,
// endpoint missing, view not ready, block not found) degrades to null so
// the page renders normally without the summary card, never an error.
// hascan aggregates summaries in-process already, so this short 60s cache
// only saves the upstream RTT when the same block page is rendered again.
function querySummary(height) {
    return upcache.getOrLoad('blksum:' + height, 60,
        () => hascan.query('block/summary', { height })
    ).then(res => {
        return (res && res.ret === 0) ? res : null;
    }).catch(e => {
        console.log('[block] hascan summary unavailable, no summary card:', e && e.message || e)
        return null;
    });
}



    
exports.components = [
    'html',
    'header',

    'block',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{

    /*for(let i=519240; ;i++) {
        if(i%1000 == 0){
            console.log(i)
        }
        let data = await fullnode.query('diamond/engrave', {height: i, tx_hash: true});
        let l = data.list.length;
        if(l==0){
            continue
        }
        //
        console.log(i, data.list)
    }*/
    
    // 
    let blkid = ctx.params.blkid;
    // params
    let qps = {
        tx_hash_list: true,
    }
    if(blkid.length == 64) {
        qps.hash = blkid
    }else{
        qps.height = blkid
    }

    // A5: chain tip for the prev/next height navigation. Fired in parallel
    // with the intro query; any failure (fullnode hiccup) degrades to null,
    // meaning no "next" button — the page itself is never blocked by it.
    let latest_p = fullnode.query('latest').then(res => {
        return (res && Number(res.height) > 0) ? res : null;
    }).catch(e => {
        console.log('[block] fullnode latest unavailable, no next-height nav:', e && e.message || e)
        return null;
    });

    // settled blocks are immutable, so the raw intro response is cached for
    // 10 minutes under the raw blkid (height or hash, exactly as requested).
    // Not-found responses carry no `height` and canCache keeps them out of
    // the cache. Rejections still flow into the existing catch below
    // (upstream unavailable (connection error / timeout / non-json) degrades
    // to null so the page renders its not-found UI with HTTP 200, never a
    // 500). The latest-height query above stays uncached so the prev/next
    // navigation keeps following the chain tip.
    let block_intro = await upcache.getOrLoad('blk:' + blkid, 600, () => fullnode.query('block/intro', qps), {
        canCache: res => !!(res && res.height), // settled blocks only
    }).catch(e => {
        console.log('[block] fullnode intro unavailable, not-found fallback:', e && e.message || e)
        return null
    });
    if(!block_intro || !block_intro.height) {
        block_intro = null // not find
    }else if(block_intro.message) {
        // X3: the coinbase message is miner-supplied on-chain text printed
        // raw by the template, so escape it at the data exit
        block_intro.message = escapeHtml(block_intro.message)
    }

    // the raw path segment is echoed back in the crumb and <title>
    let blkid_esc = escapeHtml(blkid)

    // B2s: one hascan in-process aggregation per block, rendered as chips.
    // Numeric entry: the summary can race the intro query (height is known
    // already). Hash entry: wait for the intro to resolve the height.
    let summary_p = null;
    if(blkid.length != 64 && /^\d+$/.test(blkid)) {
        summary_p = querySummary(blkid);
    }else if(block_intro) {
        summary_p = querySummary(block_intro.height);
    }
    // never let the summary query fail or delay the page rendering
    let summary = (block_intro && summary_p) ? await summary_p : null;

    // A5: adjacent-height navigation targets. null hides the button, so the
    // chain-floor and chain-tip edges fall out naturally — height values can
    // be 0, hence the !== null tests in the template, not truthiness.
    // Floor is height 1 in practice: the mainnet fullnode has no block at
    // height 0 (intro answers ret:1 "block not found"; block 1's prevhash is
    // the genesis marker), so "prev" is hidden at h <= 1 — a h > 0 rule
    // would render a prev button on block 1 that can only hit the error card.
    let latest = await latest_p;
    let nav_prev = null, nav_next = null;
    if(block_intro) {
        let h = Number(block_intro.height);
        if(h > 1) nav_prev = h - 1;
        if(latest && h < Number(latest.height)) nav_next = h + 1;
    }

    let pdata = {
        blkid: blkid_esc,
        title: blkid_esc + " - Block",
        toThousands: number.toThousands,
        block_intro: block_intro,
        // PH1-25: unified combo form "ㄜ<m>:<u> (<dec>)" for the reward
        // (wire "8:248", raw 1e-8 mantissa int, or decimal; grouped mantissa)
        reward_combo: block_intro ? amount.comboHtml(block_intro.reward) : '',
        summary: summary,
        // a summary without txs violates the endpoint contract; no card then
        sumchips: (summary && summary.txs !== undefined) ? summaryChips(summary) : null,
        nav_prev: nav_prev,
        nav_next: nav_next,
    }

    return pdata;
}

    