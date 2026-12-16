

// data callback
let allNoticeTotalSupply = [];


// HTML-escape a value for interpolation into innerHTML template strings
// (fullnode-derived block messages/miners/hashes, diamond names). Escaping
// & first avoids double-escaping; the quotes are covered too because the
// values also land in attribute positions (id="…", class="…").
function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}



// client i18n helper: strings are injected by index.html as index_i18n
// (server language data for the main namespace). fallback keeps rendering
// safe if a key is missing.
function ii18n(key, fallback) {
    try {
        if(typeof index_i18n == 'object' && index_i18n
            && index_i18n[key] !== undefined && index_i18n[key] !== null) {
            return index_i18n[key] + ''
        }
    }catch(e) {}
    return fallback || key
}




/********************** top search **********************/

 
;VueCreateAppCommon('topsc', {
    search_str: "",
},{
    keyEnterSearch(e) {
        if(e.key=="Enter"){
            this.clickSearch()
        }
    },
    clickSearch() {
        let t = this,
        ss = t.search_str
        doHeaderSearch(ss)
    }
});


/********************** total supply **********************/


const rwdcis = [1,1,2,3,5,8,
    8,8,8,8,8,8,8,8,8,8,
    5,5,5,5,5,5,5,5,5,5,
    3,3,3,3,3,3,3,3,3,3,
    2,2,2,2,2,2,2,2,2,2,
    1,1,1,1,1,1,1,1,1,1,
    1,1,1,1,1,1,1,1,1,1,
]

const $blkrwd = $id('blkrwd')
;

function showCoinbasePaceChart(cbh, rwd, circ, burn) {
    // console.log(cbh, rwd, circ, burn)
    // 112358
    var $cblish = $clas($blkrwd, 'cblist')
    // measure the actual bar row so the svg polyline matches the flex width
    // (the row is width:100% now, not a fixed 1000px); 930 keeps the old
    // geometry when the section is not laid out yet (v-cloak)
    , cbsw = (function(){ try { var w = parseInt($cblish.offsetWidth); return w > 0 ? w : 930 } catch(e) { return 930 } })()
    , cbsh = 128 //parseInt($cblish.offsetHeight)
    , tlpis = []
    , tzlpt = []
    ;
    var chi = parseInt(cbh / (10*10000))
    , cind = rwdcis[chi]
    , ctrds = 0
    , bs = []
    , reduce_days = '*'
    , ch = 0
    , chtt = 0
    ;
    for(var i in rwdcis) {
        var h = rwdcis[i]
        , cla = ''
        ctrds += h
        if(i<chi) {
            cla = ' ps'
            chtt += h
        }else if(i==chi) {
            cla = ' cur'
            ch = h
            chtt += h
            // console.log("spxd:", i)
            var spxd = 600000 + 100*10000*1
            reduce_days = parseInt((spxd - cbh) / 288) + 1
        }
        bs.push('<b class="h'+h+cla+'"><i>'+h+'</i></b>')
        // points
        var x = cbsw / 66 * i + 13
        , y = cbsh - (ctrds / 220.0 * cbsh)
        // console.log(ctrds / 220.0 )
        tlpis.push(x+','+y)
        // console.log(h/ctrds,cbsh )
        var tzl = cbsh - (parseFloat(h) / parseFloat(ctrds)) * cbsh
        tzlpt.push(x+','+tzl)
    }
    // console.log(parseFloat(ch) , chtt)
    var ytxt = reduce_days<366 ? '' : ii18n('blkrwd_years', ' ({y} years)').replace('{y}', (reduce_days/365).toFixed(2))
    // polyline hues follow the theme tokens (green = reward area, brown = avg bid)
    var bstyle = getComputedStyle(document.body)
    , goodcl = bstyle.getPropertyValue('--good').trim() || '#2f7d42'
    , warlcl = bstyle.getPropertyValue('--warn').trim() || '#8a6122'
    ;
    // the chart section may sit anywhere in the page (it is not part of the
    // supply Vue app's mount root any more), so the three panels are written
    // straight into the DOM instead of through v-html bindings
    $clas($blkrwd, 'cblist').innerHTML = bs.join('') + `<p class="tt">${ii18n('blkrwd_tt', 'Block reward in 66 years')}<br/>
        ${ii18n('blkrwd_reduce', 'Reduces to 5 HAC after {d} days{y}').replace('{d}', reduce_days).replace('{y}', ytxt)}<br/>
        ${ii18n('blkrwd_inflation', 'Current annual inflation ratio: {pct}').replace('{pct}', (parseFloat(ch)/chtt*100).toFixed(2) + '%')}</p><svg viewBox="0 0 ${cbsw} ${cbsh}" preserveAspectRatio="none">
        <polyline points="2,${cbsh} ${tlpis.join(' ')} ${cbsw},0 ${cbsw},${cbsh}" stroke-width="1" stroke="${goodcl}" stroke-opacity="0.53" fill="${goodcl}" fill-opacity="0.07" />
        <polyline points="${tzlpt.join(' ')}" stroke-width="1" stroke-dasharray="2 2" stroke="${warlcl}" stroke-opacity="0.4" fill="none"/>
        </svg>`
    // reward percent
    var ttn = 2200*10000
    var per = parseFloat(rwd) / ttn * 100
    $clas($blkrwd, 'rwdper').innerHTML = `
        <div class="bar">
            <p class="tt">${ii18n('ttspl_minted_hacdper', 'Mined ratio')}</p>
            <div class="sld" style="width: ${per}%"><p>${per.toFixed(2)}%</p></div>
            <div class="num"><p>${toThousands(rwd)} / ${toThousands(ttn)}</p></div>
        </div>
    `
    // burn percent
    var ttcc = circ + burn
    , bcp1 = circ / ttcc * 100
    , bcp2 = burn / ttcc * 100
    ;
    $clas($blkrwd, 'burner').innerHTML = `
    <div class="cp c1" style="width: ${bcp1}%"><b>${toThousands(circ.toFixed(1))}</b><i class="tt">${ii18n('ttspl_current_circulation', 'Current circulation')}</i><p>${bcp1.toFixed(1)}%</p></div>
    <div class="cp c2" style="width: ${bcp2}%"><div class="oo"></div><p>${bcp2.toFixed(1)}%</p><i class="tt">${ii18n('ttspl_burned_total', 'Burned total')}</i><b>${toThousands(burn.toFixed(1))}</b></div>
    `
}


// total supply
// supply data feeds two flat sections (coin cards + channel stats); one
// fetch fans out to both section apps through the notice list, so every
// card is its own top-level Vue root and no wrapper layer is needed
;VueCreateAppCommon('coin3', {
    d: {},
},{
    toThousands,
    querySupply() {
        let t = this;
        apiget("/api/total/supply", {
        }, function(data){
            t.d = data
            // trsbtc_subsidy arrives as a decimal HAC number (not a raw-unit
            // display), so per the unit-note spec it gets no annotation —
            // a note here would only duplicate the same digits.
            //
            for(let i in allNoticeTotalSupply){
                allNoticeTotalSupply[i](data);
            }
            // show Chart
            showCoinbasePaceChart(
                data.latest_height,
                parseInt(data.block_reward),
                parseFloat(data.current_circulation),
                parseFloat(data.burned_fee)
            )
        })
    }
}, function() {
    this.querySupply()
});

;VueCreateAppCommon('ly2ch', {
    d: {},
},{
    toThousands,
}, function() {
    // the coin3 app's single /api/total/supply fetch notifies this section
    let t = this;
    allNoticeTotalSupply.push(function(data){ t.d = data })
});


/********************** indexed assets **********************/


;VueCreateAppCommon('assets', {
    assets: [],
    page: 0,
    limit: 20,
    afmore: true,
    // indexer unreachable on the latest fetch (model sets degraded:true
    // instead of caching); empty state then says "index down", not "no data"
    adegraded: false,
},{
    toThousands,
    // HIP-20 supply display, client-side twin of assetFmtSupply in
    // app/component/asset/asset.js: raw integer shifted by 10^decimal as
    // pure string math (supplies up to ~1.8e19 exceed Number.MAX_SAFE_INTEGER,
    // so no parseFloat/Math.pow), trailing zeros stripped, thousands
    // separated; decimal == 0 keeps the raw value.
    fmtSupply(supply, decimal) {
        let s = (supply === undefined || supply === null || supply === '') ? '' : (supply + '')
        if(!/^\d+$/.test(s)) {
            return s === '' ? '-' : s
        }
        try {
            let dec = parseInt(decimal || 0)
            if(dec > 0) {
                s = s.replace(/^0+/, '')
                if(s.length <= dec) {
                    s = '0.' + '0'.repeat(dec - s.length) + s
                }else {
                    s = s.substring(0, s.length - dec) + '.' + s.substring(s.length - dec)
                }
                s = s.replace(/0+$/, '').replace(/\.$/, '')
                if(s == '') s = '0'
            }
            return toThousands(s)
        }catch(e) {
            return String(supply);
        }
    },
    shortAddress(value) {
        if(!value) return '-';
        return value.length > 14 ? value.substring(0, 7) + '…' + value.substring(value.length - 5) : value;
    },
    queryAssets() {
        let t = this;
        t.page += 1;
        let params = {
            page: t.page,
            limit: t.limit,
        }
        if(t.page == 1) {
            params.page1 = true // use cache
        }
        apiget('/api/assets', params, function(data){
            let addrs = data.addrs || {}
            , list = data.list || [];
            for(let i in list) {
                let li = list[i]
                li.issuer = addrs[li.issuer_aid+''] || ''
                // protocol_cost is a raw-unit source (wire "mantissa:unit"
                // string): unified combo form "ㄜ<m>:<u> (<dec>)" rendered
                // whole via v-html; '-' when absent/unparseable
                li.pnote = hacComboHtml(li.protocol_cost) || '-'
            }
            t.assets = t.assets.concat(list)
            t.adegraded = !!data.degraded
            // hide "show more" once the indexer ran out of rows
            t.afmore = list.length == t.limit
        })
    }
}, function() {
    // auto load first page
    this.queryAssets()
});



/********************** indexed contracts **********************/


;VueCreateAppCommon('contracts', {
    contracts: [],
    page: 0,
    limit: 20,
    cfmore: true,
    // indexer unreachable on the latest fetch (model sets degraded:true
    // instead of caching); empty state then says "index down", not "no data"
    cdegraded: false,
},{
    toThousands,
    shortAddress(value) {
        if(!value) return '-';
        return value.length > 14 ? value.substring(0, 7) + '…' + value.substring(value.length - 5) : value;
    },
    queryContracts() {
        let t = this;
        t.page += 1;
        let params = {
            page: t.page,
            limit: t.limit,
        }
        if(t.page == 1) {
            params.page1 = true // use cache
        }
        apiget('/api/contracts', params, function(data){
            let addrs = data.addrs || {}
            , list = data.list || [];
            for(let i in list) {
                let li = list[i]
                li.deployer = addrs[li.deployer_aid+''] || ''
                // protocol_cost is a raw-unit source (wire "mantissa:unit"
                // string): unified combo form "ㄜ<m>:<u> (<dec>)" rendered
                // whole via v-html; '-' when absent/unparseable
                li.pnote = hacComboHtml(li.protocol_cost) || '-'
            }
            t.contracts = t.contracts.concat(list)
            t.cdegraded = !!data.degraded
            // hide "show more" once the indexer ran out of rows
            t.cfmore = list.length == t.limit
        })
    }
}, function() {
    // auto load first page
    this.queryContracts()
});




/********************** hashrate **********************/

;VueCreateAppCommon('dfcts', {
    tg_hs: '0 H/s',
    rt_hs: '0 H/s',
},{
    queryCharts() {
        var t = this;
        apiget("/api/hashrate/charts", {}, function(data){
            // console.log(data)
            t.tg_hs = data.target.show
            t.rt_hs = data.realtime.show
            var thm = theme == 2 ? 'black' : 'white';
            drawHashrateCharts("dfcts_canvas", data.day200, thm)
            drawHashrateCharts("dfcts_canvas_all", data.dayall, thm)
        })
    }
},function() {
    this.queryCharts()
});


function drawGrid(context, color, stepx, stepy) {
    context.save()
    // context.fillStyle = 'white';
    // console.log(context);
    //context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    context.setLineDash([2,6]);
    context.lineWidth = 0.5;
    context.strokeStyle = color;
    for (var i = stepx; i < context.canvas.width; i += stepx) {
        context.beginPath();
        context.moveTo(i, 0);
        context.lineTo(i, context.canvas.height);
        context.closePath();
        context.stroke();
    }
    for (var j = stepy; j < context.canvas.height; j += stepy) {
        context.beginPath();
        context.moveTo(0, j);
        context.lineTo(context.canvas.width, j);
        context.closePath();
        context.stroke();
    }
    context.restore();
}


function drawHashrateCharts(idname, data, theme){
    var cvs = document.getElementById(idname);
    if(!cvs.getContext){  
        return
    }
    //get CanvasRenderingContext2D 
    cvs.width = parseInt(getStyle(cvs, "width"))
    var ctx = cvs.getContext("2d")
    ctx.lineWidth = 1;
    // get distance between the axis and the bottom-right left margin on the canvas
    var padding = {
        top: 2,
        right: 2,
        bottom: 2,
        left: 2
    }
    // get the coordinates of the axis origin
    var origin = {
        x: padding.left,
        y: cvs.height - padding.bottom
    }
    // get default axis displays the range of the data
    var coordMaxX = cvs.width - padding.left - padding.right;
    var coordMaxY = cvs.height - padding.top - padding.bottom ;

    // var data = [ 100, 200, 400, 600, 1200, 1800, 1000, 500, 20 ];

    // clal the scale of the data
    var ratioX = coordMaxX / data.length;
    var maxd = Math.max.apply( null, data )
    var ratioY = coordMaxY / maxd;

    // metadata is scaled according to scale
    var ratioData = data.map( function( val, index ) {
        return val * ratioY;
    });

    // draw grid
    var grcl = theme == 'white' ? '#ccc' : '#444';
    drawGrid(ctx, grcl, 20, 50);

    // draw polyline
    ctx.beginPath();
    var pancl = theme == 'white' ? '#000' : '#fff';
    ctx.strokeStyle = pancl
    ratioData.forEach( function( val, index ) {
        ctx.lineTo( origin.x + ( index * ratioX), origin.y - val );
    });
    ctx.stroke();
}



/********************** diamond bidding **********************/


;VueCreateAppCommon('diabid', {
    number: 0,
    txs: [],
}, {
    queryBids: function(){
        var t = this
        apiget("/api/diamond/bidding", {
        }, function(data){
            // console.log(data)
            t.txs = t.dropSames(table_to_list(data))
            t.number = data.number
            // bid fee is a raw-unit source: unified combo form
            // "ㄜ<m>:<u> (<dec>)" rendered whole via v-html
            for(let i in t.txs) {
                t.txs[i].fnote = hacComboHtml(t.txs[i].fee) || '-'
            }
        })
    },
    dropSames: function(txs) {
        let maps = {}
        let ntxs = []
        for(let i in txs) {
            let li = txs[i]
            , n = li.name;
            if(!maps[n]) {
                maps[n] = true
                ntxs.push(li)
            }
        }
        return ntxs
    }
}, function(){
    this.queryBids();
})


/********************** latest diamond views **********************/

;VueCreateAppCommon('diapic6', {
    scdiastr: '',
}, {
    checkDias() {
        var ds = this.scdiastr;
        if(ds){
            window.open("/diamond-views?name=" + ds)
        }
    },
    latest6() {
        var t = this
        apiget("/api/diamond/views?latest6=true", {}, function(data){
            let list = table_to_list(data)
            t.show6(list)
        })
    },
    show6(datalist) {
        let blk = $id("diapic6")
        , picdivs = $class(blk, "diapic")
        , more = $clas($id("ltsdias"), "more")
        for(var n=0; n<datalist.length; n++){
            var one = datalist[n]
            , li = picdivs[n]
            , visual_gene = DiamondLifeGeneConvertVisualGene(one.life_gene, one.name)
            ;
            li.setAttribute("href", '/diamond/' + one.name)
            more.setAttribute("href", '/diamond-views')
            // dvhip = 5
            var diapic = CreateDiamondImageTagSVG(visual_gene, 140)
            // dvhip = 8
            var dbk = theme == 2 ? '#333' : 'white'; 
            if(dvhip==8) {
                // console.log(visual_gene)
                diapic = CreateDiamondBrillianceSVG(visual_gene, 140, dbk)
            }
            if(dvhip==9) {
                diapic = CreateLifeGameInitialSVG(one.life_gene, 120, dbk)[0]
            }
            picdivs[n].innerHTML = diapic
                + '<h3 class="name">' + escapeHtml(one.name) + '</h3>'
                + '<p class="num">#' + escapeHtml(one.number) + '</p>'
        }
    },

}, function(){
    this.latest6()
});



/********************** recent fork blocks **********************/


function drawRecentBlocks(recent_blocks){

    const rctblkpsrli = function(rct) {
        var right = '';
        if(rct.nexts&&rct.nexts.length){
            right = `<div class="right">${rctblkpsrloopary(rct.nexts)}</div>`
        }
        // every fullnode-derived value is escaped (msg/miner are miner
        // supplied; hx/hi land in id/class attribute positions). Escaping
        // preserves the parsed attribute value, so the id lookup by the
        // raw rct.hx in rctblksdrawlines keeps matching.
        return `<div class="itwp"><div class="left"><div id="${escapeHtml(rct.hx)}" class="blk  h${escapeHtml(rct.hi)} ${!right?'leaf':''}"><div class="rect h${escapeHtml(rct.hi)} ">
                <p class="">${escapeHtml(rct.height)}</p>
                <p class="b">${escapeHtml(rct.msg)}</p>
                <p class="m">${escapeHtml(rct.miner)}</p>
                <p class="t">${formatDate(new Date(rct.display_time*1000), 'hh:mm:ss')}</p>
            </div></div></div>${right}</div>`;
    };

    const rctblkpsrloopary = function(list) {
        var ary = []
        for(var i in list) {
            ary.push( rctblkpsrli(list[i]) )
        }
        return ary.join('')
    };


    var rctblks = $id('rctblks')
    , rctblks_con = $clas(rctblks, 'con')
    ;
    rctblks_con.innerHTML = '<div class="box"><svg class="lines"></svg>'+rctblkpsrloopary(recent_blocks)+'</div>'


    const rctblksdrawlines = function() {
        var $blks = $class(rctblks, 'blk')
        , $svg =  $clas(rctblks, 'lines')
        , svgxy = $svg.getBoundingClientRect()
        , xleft = svgxy.left
        , xtop =  svgxy.top
        ;
        for(var i=0; i<$blks.length; i++) {
            var li = $blks[i]
            , rect = li.getBoundingClientRect()
            li.setAttribute('x', rect.left - xleft)
            li.setAttribute('y', rect.top - xtop)
        }
        // 
        var draw_lines = [`<rect width="49.8%" height="100%" style="fill: #0000000f;" />`]
        function xy(e, n) {
            return parseInt(e.getAttribute(n))
        }
        function drawgroup(blk) {
            var blkhw = 46
            , $div = $id(blk.hx)
            , x1 = xy($div, 'x') + blkhw
            , y1 = xy($div, 'y') + blkhw
            ;
            // nexts
            for(var i in blk.nexts) {
                var one = blk.nexts[i]
                , $chd =  $id(one.hx)
                , x2 = xy($chd, 'x') + blkhw
                , y2 = xy($chd, 'y') + blkhw
                , line = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"></line>`
                draw_lines.push(line)
                drawgroup(one) // draw child
            }
        }
        for(var i in recent_blocks) {
            drawgroup(recent_blocks[i])
        }
        $svg.innerHTML = draw_lines.join('')
    }

    setTimeout(rctblksdrawlines, 50)
}


apiget("/api/block/recents", {}, function(data){
    drawRecentBlocks(data.list)
})



/********************** all blocks **********************/



;VueCreateAppCommon('blocks', {
    blocks: [],
    page: 0,
    limit: 15,
},{
    formatDate,
    queryBlks: function(){
        let t = this;
        t.page += 1;
        let params = {
            desc: true,
            page: t.page,
            limit: t.limit,
        }
        if(t.page == 1) {
            params.page1 = true // use cache
        }
        apiget("/api/block/views", params, function(data){
            let list = table_to_list(data)
            // reward is a raw-unit source: unified combo form
            // "ㄜ<m>:<u> (<dec>)" rendered whole via v-html
            for(let i in list) {
                list[i].rnote = hacComboHtml(list[i].reward) || '-'
            }
            t.blocks = t.blocks.concat(list)
        })
    }
}, function() {
    // auto load first page
    this.queryBlks()
})



/********************** all coin transfer **********************/



;VueCreateAppCommon('tsfs', {
    transfers: [],
    page: 0,
    limit: 20,
},{
    queryLogs() {
        let t = this;
        t.page += 1;
        let params = {
            page: t.page,
            limit: t.limit,
        }
        if(t.page == 1) {
            params.page1 = true // use cache
        }
        let rlamtwid = function(ty, amt) {
            if(ty == 1){
                // raw mantissa -> decimal HAC by pure string math (amounts
                // can exceed Number.MAX_SAFE_INTEGER, so no float division),
                // plus the muted 1-HAC note; bar width keeps the old float
                // semantics (display only, clamped by css max-width)
                let txt = hacMantissaToText(amt)
                // unified raw-unit presentation "ㄜ<m>:<u> (<dec>)" from the
                // 1e-8 mantissa source; the note is embedded in the combo
                return [hacComboHtml(amt), parseFloat(txt) + '%', '']
            }else if(ty == 2){
                let pr = parseFloat(amt)/1000000.0;
                return [amt + ' SAT', pr + '%', '']
            }else if(ty == 3){
                let pr = parseFloat(amt);
                return [amt + ' HACD', pr + '%', '']
            }
            return [amt, '', '']
        }
        apiget("/api/actlogs/cointrs", params, function(data){
            let addrs = data.addrs
            , list = data.list;
            for(let i in list ){
                let li = list[i]
                li[1] = addrs[li[1]+'']
                li[2] = addrs[li[2]+'']
                let amtwd = rlamtwid(li[3], li[4])
                li[3] = amtwd[0] // amout
                li[4] = amtwd[1] // percent
                li[5] = amtwd[2] // muted 1-HAC note (HAC rows only)
            }
            t.transfers = t.transfers.concat(list)
        })
    }
}, function() {
    // auto load first page
    this.queryLogs()
})



;VueCreateAppCommon('actopts', {
    logs: [],
    showMoreBtn: true,
    firstMore: true,
    page: 0,
    limit: 20,
}, {
    geTarIdJumpUrl(ty, id) {
        if( ty == 1 || ty == 2 ){
            return `/channel/${id}`
        }
        return '#'
    },
    queryLogs(){
        var t = this
        t.page++
        t.firstMore = false
        const optns = {'1': 'channel open', '2': 'channel close'}
        apiget("/api/actlogs/fiopts", {
            page: t.page,
            limit: t.limit,
        }, function(data){
            let addrs = data.addrs
            , list = data.list;
            for(let i in list ){
                let li = list[i]
                li[1] = addrs[li[1]+''] || ''
                li[2] = addrs[li[2]+''] || ''
                li.push(t.geTarIdJumpUrl(li[3], li[4])) // 6
                li[3] = optns[li[3]] || '~'
            }
            t.logs = t.logs.concat(list)
        })
    },
}, function(){
    // this.queryLogs()
})





/********************** miner pool stats **********************/



;VueCreateAppCommon('poolct', {
    periods: null,
    latestHeight: 0,
},{
    queryStats() {
        let t = this;
        apiget("/api/block/pools", {}, function(data){
            const coolColors = ['#9fddc4', '#8ed8d0', '#91dcec', '#a4ccf0', '#9bbbe3', '#b1b9e7', '#87cec0', '#ace5dc'];
            const warmColors = ['#f4c5aa', '#f4d29a', '#f3e29e', '#f3b9ad', '#edbfce', '#f0c7a8', '#efaeb0', '#f4d6bb'];
            const labels = {'1d': ii18n('pool_1d', '1 day'), '7d': ii18n('pool_7d', '7 days'), '30d': ii18n('pool_30d', '30 days')};
            const order = {'1d': 0, '7d': 1, '30d': 2};
            t.latestHeight = data.latest_height || 0;
            t.periods = (data.periods || []).slice().sort(function(left, right){
                const leftOrder = left && left.key in order ? order[left.key] : 99;
                const rightOrder = right && right.key in order ? order[right.key] : 99;
                return leftOrder - rightOrder;
            }).map(function(period){
                period = period || {};
                let total = Number(period.total) || 0;
                let items = (period.list || []).map(function(item){
                    item = item || {};
                    let miner = item.miner ? String(item.miner) : '';
                    let name = item.name ? String(item.name) : '';
                    let label = name || (miner ? miner.substring(0, 10) + '...' : '-');
                    let count = Number(item.count) || 0;
                    let percent = total ? count / total * 100 : 0;
                    let colors = percent > 10 ? coolColors : warmColors;
                    return {
                        label,
                        miner,
                        count,
                        color: colors[Math.floor(Math.random() * colors.length)],
                        percent: percent.toFixed(1),
                    };
                });
                let shown = items.reduce(function(sum, item){ return sum + item.count }, 0);
                if(total > shown) {
                    let count = total - shown;
                    let percent = count / total * 100;
                    let colors = percent > 10 ? coolColors : warmColors;
                    items.push({
                        label: ii18n('pool_other', 'Other'),
                        miner: '',
                        count,
                        color: colors[Math.floor(Math.random() * colors.length)],
                        percent: percent.toFixed(1),
                    });
                }
                return {key: period.key, label: labels[period.key] || period.key || '', total, totalLabel: ii18n('pool_blocks', '{n} blocks').replace('{n}', toThousands(total)), items};
            });
            setTimeout(function(){ t.drawCharts() }, 0);
        })
    },
    drawCharts() {
        // ring chart with a real punched hole: slices are stroke arcs, so
        // the hole is genuinely transparent and the card surface
        // (--bg-card-in) shows through unchanged on both themes. Theme-
        // adaptive parts (center ink, background track) read the CSS
        // variables at draw time — the server-rendered theme switch reloads
        // the page, so every redraw naturally picks up the new theme.
        // Slice colors stay the fixed pastel palette (color = data
        // semantics, identical across themes).
        for(let i in this.periods || []) {
            let period = this.periods[i];
            let canvas = $id('pool-pie-' + period.key);
            if(!canvas || !period.total) continue;
            let context = canvas.getContext('2d');
            let bstyle = getComputedStyle(document.body)
            , ink = bstyle.getPropertyValue('--txt-main').trim() || '#3d4b54'
            , track = bstyle.getPropertyValue('--bg-soft').trim() || 'rgba(125,138,150,0.10)';
            let center = canvas.width / 2;
            let ringW = 26;
            let radius = center - 6 - ringW / 2;
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.lineWidth = ringW;
            // background track: visible where the listed pools don't fill
            // the full circle
            context.beginPath();
            context.arc(center, center, radius, 0, Math.PI * 2);
            context.strokeStyle = track;
            context.stroke();
            let start = -Math.PI / 2;
            for(let k in period.items) {
                let item = period.items[k];
                let end = start + Math.PI * 2 * item.count / period.total;
                context.beginPath();
                context.arc(center, center, radius, start, end);
                context.strokeStyle = item.color;
                context.stroke();
                start = end;
            }
            // center number sits on the transparent hole, i.e. on the card
            // surface — the theme-following ink passes on both themes
            context.fillStyle = ink;
            context.font = 'bold 12px sans-serif';
            context.textAlign = 'center';
            context.fillText(toThousands(period.total), center, center + 5);
        }
    },
}, function(){
    this.queryStats()
});







/********************** ranking top **********************/



;let vueRankingApp = VueCreateAppCommon('ranking', {
    tabn: "",
    dtcaches: {},
    list: null,
    actives: null,
    supply: {},
},{
    queryActive() {
        let t = this;
        /*
            secnum:  Uint4
            newadr:  Uint4 // new address
            txs:     Uint4
            trszhu:  Uint4
            trssat:  Uint4
            trsdia:  Uint4
            mvzhu:   Uint8 // HAC: ZHU
            mvsat:   Uint8 // SAT
            mvdia:   Uint3 // DIAMOND
        */
        apiget("/api/ranking/active", {}, function(data){
            let list = data.list;
            let actvs = [];
            for(let i in list){
                let one = list[i];
                actvs.push(one);
            }
            t.actives = actvs;
        });
    },
    selectTop(coin) {
        // alert(coin)
        let t = this;
        t.tabn = coin
        if(t.dtcaches[coin]){
            return t.list = t.dtcaches[coin]
        }
        let splkey = {HAC: 'current_circulation', HACD: 'minted_diamond', BTC: 'transferred_bitcoin'}
        apiget("/api/ranking/top100", {
            coin: coin,
        }, function(data){
            if(data.list || data.list.length>0){
                let items = []
                for(let i in data.list){
                    let li = data.list[i]
                    , per = li[1] / (t.supply[splkey[coin]] || 1) * 100;
                    items.push({
                        num: parseInt(i)+1,
                        addr: li[0],
                        amount: coin=='HACD' ? li[1] : li[1].toFixed(2),
                        percent: per.toFixed(2),
                    })
                }
                t.list = items;
                t.dtcaches[coin] = items
            }else{
                t.list = [];
                t.dtcaches[coin] = [] // btc
            }
        })
    },
}, function(){

    let t = this;
    allNoticeTotalSupply.push(function(data){
        t.supply = data;
        // t.selectTop('HAC')
        // t.queryActive()
    })
});
