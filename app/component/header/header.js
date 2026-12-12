
;VueCreateAppCommon('header', {
    search_str: "",
},{
    choiseLang(lang) {
        setCookie("lang", lang, "/", 1000) 
        window.location.href += "" 
    },
    keyEnterSearch(e) {
        if(e.key=="Enter"){
            this.clickSearch()
        }
    },
    clickSearch() {
        let t = this
        , ss = t.search_str
        doHeaderSearch(ss)
    }
});


function doHeaderSearch(ss) {
    ss = ss.replace(/\s+/i,'')
    if (ss) {
        if (ss.replace(/[WTYUIAHXVMEKBSZN\,]+/ig, "")=="") {
            if(ss.length == 6){
                window.open('/diamond/'+ss)
            }else if(ss.length >= 6 + 1 + 6){
                window.open('/diamond-views?name='+ss)
            }
        }else if( ss[0]=="#" && parseInt(ss.substr(1)) > 0){
            window.open('/diamond/'+ss.substr(1))
        }else if (parseInt(ss) > 0 && ss.replace(/[0-9]+/,'')=='') {
            window.open('/block/'+ss)
        }else if (ss.replace(/[0-9a-fA-F]+/gi,'')=='') {
            if (ss.length==2*16) {
                window.open('/channel/'+ss)
            }else if (ss.length==2*14 || ss.length==2*15 || ss.length==2*17 || ss.length==2*18) {
                // 2*14 hacdlend / 2*15 btclend / 2*17 usrlend / 2*18 lockbls:
                // no such views in routes.js, these used to open bare 404 pages
                alert(lang.header.query_unsupported)
                return
            }else if (ss.length==2*32) {
                if(ss.substr(0,4)=='0000'){
                    window.open('/block/'+ss)
                }else{
                    window.open('/tx/'+ss)
                }
            }
         }else if (ss.length>=31&&ss.length<=34) {
            // contract address or wallet address? probe the indexer,
            // any failure (no record / hascan down) falls back to the address page
            apiget('/api/contract', { address: ss }, function(d){
                // /api/contract answers {ret:0, contract: obj|null, …} — contract key, no list
                if(d && d.contract){
                    window.open('/contract/'+ss)
                }else{
                    window.open('/address/'+ss)
                }
            }, function(){
                window.open('/address/'+ss)
            })
        }else{
            alert(lang.header.query_unrecognized)
        }
        
    }
}

// dvhipck
;(function(){

    var ds = $clas('dvhipck')
    if(!ds) return;
    // toggle
    var toggle = function(e) {
        var dvhip = $attr(this, 'dvhip')
        setCookie('dvhip', dvhip, '/', 30)
        location.reload()
    }
    // console.log(ds)
    var as = $class(ds, 'hipit');
    // console.log(as)
    for(var i=0; i<as.length; i++){
        // console.log(as[i])
        as[i].onclick = toggle
    }
    // chrome tip
    var ua = window.navigator.userAgent
    // console.log(ua)
    var bn = "Chrome"
    , bnn = ua.indexOf(bn)
    , isOk = bnn > -1
    ;
    if(isOk) {
        var si = bnn + bn.length + 1
        , vi = parseFloat(ua.slice(si, si+3))
        ;
        // console.log(vi)
        if(vi < 100) {
            isOk = false //not ok
        }
    }
    if(!isOk) {
        var t = $clas(ds, 'browsertip')
        if(t){
            t.style.display = 'block';
        }
    }

})();


