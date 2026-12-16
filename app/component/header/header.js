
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


// minimal base58 decoder (bitcoin alphabet — the one Hacash base58check
// uses); returns the decoded bytes as an array or null. Structural check
// only: the 4-byte checksum is NOT verified here (pages carry no sha256
// helper and Web Crypto is unavailable on plain-http deployments); a
// well-formed-but-wrong string just lands on the address page not-found
// state, exactly like the old probe-fallback path.
function base58Decode(s) {
    const ALPH = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
    if(!s || /[^1-9A-HJ-NP-Za-km-z]/.test(s)) {
        return null // empty or not pure base58 (0 O I l and the rest excluded)
    }
    let n = [] // big-endian byte array
    for(let i = 0; i < s.length; i++) {
        let carry = ALPH.indexOf(s[i])
        for(let j = n.length - 1; j >= 0; j--) {
            let v = n[j] * 58 + carry
            n[j] = v & 0xff
            carry = v >> 8
        }
        while(carry > 0) {
            n.unshift(carry & 0xff)
            carry >>= 8
        }
    }
    // each leading '1' is a leading zero byte
    let z = 0
    while(z < s.length && s[z] == '1') z++
    while(z-- > 0) {
        n.unshift(0)
    }
    return n
}


// P2SH scriptmh address: base58check payload is version(1) + body(20) +
// checksum(4) = 25 bytes with version byte 5 (field/src/types/address.rs)
function isScriptmhAddr(ss) {
    let b = base58Decode(ss)
    return !!b && b.length == 25 && b[0] == 5
}


// VM contract address: same 25-byte structural payload with version byte 1
// (field/src/types/address.rs VERSION_CONTRACT). Structural decode only (no
// checksum), consistent with isScriptmhAddr; v0 wallets and other 31-34 char
// addresses keep the indexer probe below.
function isContractAddr(ss) {
    let b = base58Decode(ss)
    return !!b && b.length == 25 && b[0] == 1
}


function doHeaderSearch(ss) {
    // strip every whitespace run ("  408272  ", "408 272"): a single
    // non-global replace would leave surrounding/internal spaces that
    // break every branch below
    ss = (ss||'').replace(/\s+/g,'')
    if (ss) {
        if (ss.replace(/[WTYUIAHXVMEKBSZN\,]+/ig, "")=="") {
            if(ss.length == 6){
                window.open('/diamond/'+ss)
            }else if(ss.length >= 6 + 1 + 6){
                window.open('/diamond-views?name='+ss)
            }else{
                alert(lang.header.query_unrecognized)
                return
            }
        }else if( ss[0]=="#" && /^a\d+$/i.test(ss.substr(1))){
            // asset serial ("#a1025"); the plain "#<int>" diamond branch
            // below stays untouched
            window.open('/asset/'+ss.substr(2))
        }else if( ss[0]=="#" && parseInt(ss.substr(1)) > 0){
            window.open('/diamond/'+ss.substr(1))
        }else if (parseInt(ss) > 0 && ss.replace(/[0-9]+/,'')=='') {
            // all-digit 32-hex channel ids (e.g. 0000…0001) are pure digits
            // too — route them to the channel page; no real height is anywhere
            // near 32 digits, so shorter digit strings keep the height branch
            if(ss.length == 32){
                window.open('/channel/'+ss)
            }else{
                window.open('/block/'+ss)
            }
        }else if (isScriptmhAddr(ss)) {
            // P2SH scriptmh address: straight to the address page, no
            // misleading probe/alert (version-1 contracts route directly in
            // the branch below; version-0 wallets keep the probe branch)
            window.open('/address/'+ss)
        }else if (isContractAddr(ss)) {
            // VM contract address: route straight to /contract/<addr>, no
            // indexer probe needed. The contract page renders a minimal
            // sto-only view from the fullnode state query even when the
            // indexer (or /api/contract) is down, so direct routing still
            // works during indexer degradation. Version-0 wallet addresses
            // (and fixture rows) keep the 31-34 char probe branch below.
            window.open('/contract/'+ss)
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
            }else{
                alert(lang.header.query_unrecognized)
                return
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


