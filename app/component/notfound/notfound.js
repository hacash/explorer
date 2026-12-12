

;VueCreateAppCommon('notfound', {
    search_str: "",
},{
    keyEnterSearch(e) {
        if(e.key=="Enter"){
            this.clickSearch()
        }
    },
    clickSearch() {
        let t = this
        , ss = t.search_str
        doNotFoundSearch(ss)
    }
});


// Inline search for the 404 page. Same dispatch rules as the header search
// (doHeaderSearch in component/header/header.js), kept as a self-contained
// copy instead of depending on that file. Hex lengths without a target page
// just alert, like the header search does.
function doNotFoundSearch(ss) {
    ss = ss.replace(/\s+/i,'')
    if (ss) {
        if (ss.replace(/[WTYUIAHXVMEKBSZN\,]+/ig, "")=="") {
            if(ss.length == 6){
                // diamond name
                window.open('/diamond/'+ss)
            }else if(ss.length >= 6 + 1 + 6){
                // diamond list
                window.open('/diamond-views?name='+ss)
            }
        }else if( ss[0]=="#" && parseInt(ss.substr(1)) > 0){
            // diamond by number
            window.open('/diamond/'+ss.substr(1))
        }else if (parseInt(ss) > 0 && ss.replace(/[0-9]+/,'')=='') {
            // block height
            window.open('/block/'+ss)
        }else if (ss.replace(/[0-9a-fA-F]+/gi,'')=='') {
            if (ss.length==2*16) {
                // channel id
                window.open('/channel/'+ss)
            }else if (ss.length==2*32) {
                if(ss.substr(0,4)=='0000'){
                    // block hash
                    window.open('/block/'+ss)
                }else{
                    // tx hash
                    window.open('/tx/'+ss)
                }
            }else{
                alert(lang.header.query_unrecognized)
            }
         }else if (ss.length>=31&&ss.length<=34) {
            // account address or contract address: probe the indexer,
            // any failure falls back to the address page
            apiget('/api/contract', { address: ss }, function(d){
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


