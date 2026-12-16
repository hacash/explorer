
function $id(id){
    return document.getElementById(id)
}

function $clas(a, n){
    return $class(a, n)[0]
}

function $class(elm, name){
    if(!name){
        name = elm
        elm = document
    }
    return elm.getElementsByClassName(name)
}

function $attr(a, n){
    return a.getAttribute(n)
}


// (new Date()).Format("yyyy-MM-dd hh:mm:ss.S") ==> 2006-07-02 08:09:04.423 
// (new Date()).Format("yyyy-M-d h:m:s.S")      ==> 2006-7-2 8:9:4.18 
Date.prototype.format = function (fmt) {
    var o = {
        "M+": this.getMonth() + 1,
        "d+": this.getDate(),
        "h+": this.getHours(),
        "m+": this.getMinutes(), 
        "s+": this.getSeconds(), 
        "q+": Math.floor((this.getMonth() + 3) / 3),
        "S": this.getMilliseconds()
    };
    if (/(y+)/.test(fmt)) {
        fmt = fmt.replace(RegExp.$1, (this.getFullYear() + "").substr(4 - RegExp.$1.length));
    }
    for (var k in o)
        if (new RegExp("(" + k + ")").test(fmt)) 
            fmt = fmt.replace(RegExp.$1, (RegExp.$1.length == 1) ? (o[k]) : (("00" + o[k]).substr(("" + o[k]).length)));
    return fmt;
}


function table_to_list(table) {
    if(!table || !table.cols || table.cols.length == 0){
        return [] // empty
    }
   let list = []
   for(let r in table.rows){
       let row = table.rows[r]
       let obj = {}
       for(let i in table.cols){
           let k = table.cols[i]
           obj[k] = row[i]
       }
       list.push(obj)
   }
   return list
}

function getScrollTop() {  
    var scrollPos;  
    if (window.pageYOffset) {  
    scrollPos = window.pageYOffset; }  
    else if (document.compatMode && document.compatMode != 'BackCompat')  
    { scrollPos = document.documentElement.scrollTop; }  
    else if (document.body) { scrollPos = document.body.scrollTop; }   
    return scrollPos;   
}

function getStyle(obj, attr) { 
    if(obj.currentStyle) 
    { 
        return obj.currentStyle[attr]; 
    } 
    else 
    { 
        return getComputedStyle(obj,false)[attr]; 
    } 
} 

function getCookie(cname) {
    let name = cname + "=";
    let ca = document.cookie.split(";");
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i].trim();
        if (c.indexOf(name) == 0) {
            return c.substring(name.length, c.length);
        }
    }
}

function setCookie (cname, cvalue, path, exdays) {
    var d = new Date();
    d.setTime(d.getTime() + (exdays * 24 * 60 * 60 * 1000));
    var expires = "expires=" + d.toUTCString();
    var path = "path=" + path;
    var ck = cname + "=" + cvalue + "; " + expires + "; " + path
    console.info(ck);
    document.cookie = ck;
    console.info(document.cookie);
}


function delurlquery(url, name) {
    url = url.replace( new RegExp("\\?"+name+"=[^&]*", 'ig'), '?')
        .replace(new RegExp("&"+name+"=[^&]*", 'ig'), '&')
        .replace(/[\?&]+$/ig, '')
    return url
}

function addurlquery(url, k, v) {
    var urls = delurlquery(url, k).split('#')
    , spmk = urls[0].indexOf('?')==-1 ? '?' : '&'
    urls[0] += spmk+k+'='+v
    return urls.join('#')
}



/////////////////////////////////////////////////


function tppl(tpl, data){
    var fn =  function(d) {
        var i, k = [], v = [];
        for (i in d) {
            k.push(i);
            v.push(d[i]);
        };
        return (new Function(k, fn.$)).apply(d, v);
    };
    if(!fn.$){
        var tpls = tpl.split('[:');
        fn.$ = "var $=''";
        for(var t = 0;t < tpls.length;t++){
            var p = tpls[t].split(':]');
            if(t!=0){
                fn.$ += '='==p[0].charAt(0)
                  ? "+("+p[0].substr(1)+")"
                  : ";"+p[0].replace(/\r\n/g, '')+"$=$"
            }
            // support <pre> & [::] wraped js code
            fn.$ += "+'"+p[p.length-1].replace(/'/g,"\\'").replace(/\r\n/g, '\\n').replace(/\n/g, '\\n').replace(/\r/g, '\\n')+"'";
        }
        fn.$ += ";return $;";
        // log(fn.$);
    }
    return data ? fn(data) : fn;
}


///////////////////////////////////////////////////////


function apicallex(r, okcall, errcall) {
    if( ! r.data ) {
        return errcall && errcall("cannot get data")
    }
    if( r.data.ret > 0 ) {
        return errcall && errcall(r.data.err, r.data)
    }
    okcall && okcall(r.data)
}

function apiget(url, data, okcall, errcall) {
    axios
        .get(url, {
            params: data,
        })
        .then(function(r){
            apicallex(r, okcall, errcall)
        })
        .catch(errcall)
}


function apipost(url, data, okcall, errcall) {
    axios
        .post(url, data)
        .then(function(r){
            apicallex(r, okcall, errcall)
        })
        .catch(errcall)
}

////////////////////////////////////




function formatDate(date, fmt) {
    if (/(y+)/.test(fmt)) {
        fmt = fmt.replace(RegExp.$1, (date.getFullYear() + '').substr(4 - RegExp.$1.length));
    }
    let o = {
        'M+': date.getMonth() + 1,
        'd+': date.getDate(),
        'h+': date.getHours(),
        'm+': date.getMinutes(),
        's+': date.getSeconds()
    };
    for (let k in o) {
        if (new RegExp(`(${k})`).test(fmt)) {
            let str = o[k] + '';
            fmt = fmt.replace(RegExp.$1, (RegExp.$1.length === 1) ? str : padLeftZero(str));
        }
    }
    return fmt;
};

function padLeftZero(str) {
    return ('00' + str).substr(str.length);
}

//       toThousands
function toThousands(num) {
    return (num+'').replace(/\d+/, function(n) {
       return n.replace(/(\d)(?=(?:\d{3})+$)/g, '$1,');
    });
}
 


////////////////////////////////



const VueCreateAppCommon = function(id, data, methods, mounted) {
    let app = Vue.createApp({
        data() {
            return data
        },
        methods,
        mounted: mounted || function(){},
    });
    app.mount('#'+id);
    return app
};


//////////////////////////////////////
//
// A9: copy-to-clipboard & relative time
//
//////////////////////////////////////


// copy text to the clipboard: async Clipboard API first (secure contexts),
// then a hidden-textarea + execCommand fallback (plain http deployments,
// and writeText promises that never settle, e.g. unfocused documents);
// done(ok) reports the final outcome exactly once
function copyText(text, done) {
    let settled = false
    , finish = function(ok) {
        if(!settled) {
            settled = true
            done && done(ok)
        }
    }
    , fallback = function() {
        let ok = false
        try {
            let ta = document.createElement('textarea')
            ta.value = text
            ta.setAttribute('readonly', '')
            ta.style.position = 'fixed'
            ta.style.left = '-9999px'
            document.body.appendChild(ta)
            ta.select()
            ta.setSelectionRange(0, text.length) // mobile safari needs this
            ok = document.execCommand('copy')
            document.body.removeChild(ta)
        }catch(e) {
            ok = false
        }
        finish(ok)
    }
    if(navigator.clipboard && navigator.clipboard.writeText) {
        try {
            let waited = false
            // a working writeText resolves within milliseconds; past this
            // window treat the API as unavailable for this attempt
            setTimeout(function() {
                waited = true
                fallback()
            }, 300)
            navigator.clipboard.writeText(text).then(function(){
                if(!waited) {
                    finish(true)
                }
            }, function(){
                if(!waited) {
                    fallback()
                }
            })
        }catch(e) {
            fallback()
        }
    }else{
        fallback()
    }
}


// ui strings: koappx stores the language in the non-httpOnly cookie `lang`
// (en_US / zh_CN) and .js component files go through no template engine,
// so the strings live here and follow the cookie
function copybtnStrings() {
    if(/^zh/i.test(getCookie('lang') || '')) {
        return { copy: '复制', copied: '已复制', fail: '复制失败' }
    }
    return { copy: 'Copy', copied: 'Copied', fail: 'Copy failed' }
}


// full value behind a copyable element: links carry the complete hash /
// address in their href even when the visible text is truncated, the
// title attribute is the next best source, plain text is the last resort
function copyValueOf(el) {
    let a = el.tagName == 'A' ? el : el.querySelector('a')
    if(a) {
        let m = /^\/(?:block|address|contract|diamond|channel)\/([^\/?#]+)/.exec(a.getAttribute('href') || '')
        if(m) {
            try {
                return decodeURIComponent(m[1])
            }catch(e) {
                return m[1]
            }
        }
    }
    let txt = (el.textContent || '').trim()
    let ti = (el.getAttribute('title') || '').trim()
    return ti.length > txt.length ? ti : txt
}


// hover copy button: one absolutely-positioned singleton near the hovered
// .hx/.addr/.addrstr/.ctr element (no DOM change inside them, so tables
// and links keep their layout), event delegation covers Vue-rendered nodes
function initCopyBtn() {
    // nothing can ever copy (very old browsers): never show the button
    if( !document.documentElement.closest
        || (!navigator.clipboard || !navigator.clipboard.writeText)
            && !document.execCommand ) {
        return
    }
    let SEL = '.hx,.addr,.addrstr,.ctr'
    , strs = copybtnStrings()
    , btn = document.createElement('i')
    , target = null
    , hideTimer = null
    , copiedTimer = null
    ;
    btn.className = 'copybtn none'
    btn.setAttribute('data-cpv', strs.copy)
    btn.textContent = strs.copy
    document.body.appendChild(btn)

    function hide() {
        hideTimer = null
        target = null
        btn.classList.add('none')
    }
    function showFor(el) {
        if(copiedTimer) {
            return // keep the "copied" feedback in place for its 1.5s
        }
        target = el
        btn.textContent = strs.copy
        btn.classList.remove('none', 'okd')
        let r = el.getBoundingClientRect()
        , dx = window.pageXOffset || document.documentElement.scrollLeft
        , dy = window.pageYOffset || document.documentElement.scrollTop
        , above = r.top > (btn.offsetHeight + 8)
        btn.style.left = Math.max(2, r.right + dx - btn.offsetWidth) + 'px'
        btn.style.top = (above
            ? r.top + dy - btn.offsetHeight - 2
            : r.bottom + dy + 2) + 'px'
    }
    document.addEventListener('mouseover', function(e){
        if(hideTimer) {
            clearTimeout(hideTimer)
            hideTimer = null
        }
        if(btn.contains(e.target)) {
            return // moving onto the button itself: keep it visible
        }
        let el = e.target.closest && e.target.closest(SEL)
        if(el) {
            showFor(el)
        }else if(target) {
            hideTimer = setTimeout(hide, 250) // small delay kills flicker
        }
    })
    btn.addEventListener('click', function(e){
        e.preventDefault()
        e.stopPropagation()
        if(!target) {
            return
        }
        let el = target
        , val = copyValueOf(el)
        if(!val) {
            return
        }
        copyText(val, function(ok){
            btn.textContent = ok ? strs.copied : strs.fail
            btn.classList.toggle('okd', ok)
            if(copiedTimer) {
                clearTimeout(copiedTimer)
            }
            copiedTimer = setTimeout(function(){
                copiedTimer = null
                hide()
            }, 1500)
        })
    })
    // scrolling moves targets away from the floating button
    window.addEventListener('scroll', function(){
        if(target && !hideTimer && !copiedTimer) {
            hideTimer = setTimeout(hide, 150)
        }
    }, { passive: true })
}


// seconds-elapsed -> short relative string; empty beyond 30 days (the
// element then simply stays empty, leaving the absolute time alone)
function timeAgo(ts) {
    ts = parseInt(ts)
    if(!ts || ts <= 0) {
        return ''
    }
    let zh = /^zh/i.test(getCookie('lang') || '')
    , n = Math.floor(Date.now() / 1000) - ts
    if(!(n >= 0)) {
        n = 0 // client clock behind the chain: count as "just now"
    }
    if(n < 60) {
        return zh ? '刚刚' : 'just now'
    }
    let str
    if(n < 3600) {
        str = Math.floor(n / 60) + ' 分钟前'
    }else if(n < 86400) {
        str = Math.floor(n / 3600) + ' 小时前'
    }else if(n < 2592000) {
        str = Math.floor(n / 86400) + ' 天前'
    }else{
        return ''
    }
    return zh ? str : str.replace(' 分钟前', 'm ago')
        .replace(' 小时前', 'h ago').replace(' 天前', 'd ago')
}


// fill every .ago[data-ts] element with its relative time and give the
// element (plus its absolute-time container) a title with the exact time
function fillTimeAgo() {
    let els = document.querySelectorAll('.ago[data-ts]')
    if(!els.length) {
        return
    }
    for(let i = 0; i < els.length; i++) {
        let el = els[i]
        , n = parseInt(el.getAttribute('data-ts'))
        if(!n || n <= 0) {
            continue
        }
        let txt = timeAgo(n)
        , full = formatDate(new Date(n * 1000), 'yyyy-MM-dd hh:mm:ss')
        if(el.textContent != txt) {
            el.textContent = txt
        }
        if(!el.title) {
            el.title = full
        }
        let p = el.parentElement
        if(p && !p.title) {
            p.title = full // the absolute time shown next to it
        }
    }
}


// .ago elements mostly live inside Vue-rendered lists: catch their arrival
// with a debounced MutationObserver and keep the strings fresh with a slow
// timer; both no-op instantly on pages without .ago elements
function initTimeAgo() {
    fillTimeAgo()
    if(typeof MutationObserver != 'undefined') {
        let mot = null
        new MutationObserver(function(){
            if(mot) {
                return
            }
            mot = setTimeout(function(){
                mot = null
                fillTimeAgo()
            }, 100)
        }).observe(document.body, { childList: true, subtree: true })
    }
    setInterval(fillTimeAgo, 15000)
}


;initCopyBtn()
initTimeAgo()


/////////////////////////////////////////////////////////////
//  HAC raw-unit annotations: muted "(12.5) / (≈0.32) / (<0.01)"
//  notes appended after raw-unit amounts. Client twin of
//  app/util/amount.js — keep the two in sync.
/////////////////////////////////////////////////////////////

// wire "mantissa:unit" string -> decimal HAC string ("" when malformed)
function hacWireToText(v) {
    let m = /^(\d+):(\d+)$/.exec((v === undefined || v === null ? '' : v + '').trim())
    if(!m) return ''
    let digits = m[1].replace(/^0+(?=\d)/, '')
    let exp = parseInt(m[2], 10) - 248
    let out
    if(exp >= 0) {
        out = digits + (exp ? '0'.repeat(exp) : '')
    }else{
        let cut = digits.length + exp
        out = cut > 0 ? digits.substring(0, cut) + '.' + digits.substring(cut)
            : '0.' + '0'.repeat(-cut) + digits
    }
    return out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

// raw mantissa integer (1e-8 HAC units) -> decimal HAC string
function hacMantissaToText(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    if(!/^\d+$/.test(s)) return ''
    s = s.replace(/^0+(?=\d)/, '')
    if(s == '' || s == '0') return '0'
    let out
    if(s.length <= 8) out = '0.' + '0'.repeat(8 - s.length) + s
    else out = s.substring(0, s.length - 8) + '.' + s.substring(s.length - 8)
    return out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function _hacSplitDec(dec) {
    return /^(\d+)(?:\.(\d+))?$/.exec(dec)
}

function _hacIncDigits(s) {
    let a = s.split(''), i = a.length - 1
    while(i >= 0) {
        if(a[i] == '9') { a[i] = '0'; i-- }
        else { a[i] = String(parseInt(a[i], 10) + 1); break }
    }
    if(i < 0) a.unshift('1')
    return a.join('')
}

function _hacDecRound(dec, n) {
    let m = _hacSplitDec(dec)
    if(!m) return ''
    let ip = m[1].replace(/^0+(?=\d)/, '') || '0'
    let fr = ((m[2] || '') + '0'.repeat(n + 1)).substring(0, n + 1)
    let keep = fr.substring(0, n)
    if(parseInt(fr.substring(n, n + 1) || '0', 10) >= 5) {
        let num = _hacIncDigits((ip == '0' ? '' : ip) + keep)
        while(num.length < n + 1) num = '0' + num
        ip = num.substring(0, num.length - n) || '0'
        keep = num.substring(num.length - n)
    }
    let out = ip + (n && keep ? '.' + keep : '')
    return out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function _hacDecCompare(a, b) {
    let pa = _hacSplitDec(a), pb = _hacSplitDec(b)
    if(!pa || !pb) return 0
    let ia = pa[1].replace(/^0+(?=\d)/, ''), ib = pb[1].replace(/^0+(?=\d)/, '')
    if(ia.length != ib.length) return ia.length < ib.length ? -1 : 1
    if(ia != ib) return ia < ib ? -1 : 1
    let fa = (pa[2] || '').replace(/0+$/, ''), fb = (pb[2] || '').replace(/0+$/, '')
    if(fa == fb) return 0
    return fa < fb ? -1 : 1
}

// muted "(exact) / (≈rounded) / (<0.01)" note html for an ALREADY-decimal
// HAC string; '' for empty/zero/unparseable. Internal helper: hacNoteHtml
// detects the input shape first, hacComboHtml calls this directly with its
// already-known decimal (a whole-HAC decimal like "10" must never be
// re-read here as a raw 1e-8 mantissa).
function _hacNoteDecHtml(dec) {
    if(!_hacSplitDec(dec)) return ''
    let norm = dec.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    if(norm == '' || norm == '0' || /^0\.0*$/.test(norm)) return ''
    let label, title = norm
    if(_hacDecCompare(norm, '0.01') < 0) {
        label = '&lt;0.01'
    }else{
        let r = _hacDecRound(norm, 2)
        label = _hacDecCompare(r, norm) == 0 ? r : '≈' + r
    }
    // bound the title by prefix truncation (never round: rounding a dust
    // value at 12 decimals yields "0…", which is shorter than the label)
    if(title.length > 30) {
        let head = title.substring(0, 30)
        title = /[1-9]/.test(head) ? head + '…'
            : head + '…' + title.replace(/^[^1-9]*/, '').substring(0, 4)
    }
    return '<span class="hnote" title="' + title + '">(' + label + ')</span>'
}

// muted note html for any raw-unit source: a wire "mantissa:unit" string, a
// raw mantissa integer, or an already-decimal HAC string (auto-detected by
// shape). Public behavior: unchanged.
function hacNoteHtml(v) {
    let dec = ''
    let s = (v === undefined || v === null ? '' : v + '').trim()
    if(/^\d+:\d+$/.test(s)) dec = hacWireToText(s)
    else if(/^\d+$/.test(s)) dec = hacMantissaToText(s)
    else if(_hacSplitDec(s)) dec = s
    return _hacNoteDecHtml(dec)
}

// decimal HAC string -> canonical wire "mantissa:unit" (client twin of
// app/util/amount.js decToWire — keep the two in sync)
function hacDecToWire(dec) {
    let s = (dec === undefined || dec === null ? '' : dec + '').trim()
    if(!/^\d+(?:\.\d+)?$/.test(s)) return ''
    if(/^0?\.?0*$/.test(s) || s == '0') return '0:248'
    let r = _hacDecRound(s, 8)
    let m = /^((\d+)(?:\.(\d+))?)$/.exec(r)
    if(!m) return ''
    let ip = m[2].replace(/^0+(?=\d)/, '')
    let fr = m[3] || ''
    let digits = (ip + fr).replace(/^0+(?=\d)/, '') || '0'
    let unit = 248 - fr.length
    // trailing-zero normalization only applies to fraction digits — an
    // integer source's trailing zeros are significant (unit stays 248)
    if(fr != '') {
        while(digits.length > 1 && digits.charAt(digits.length - 1) == '0') {
            digits = digits.slice(0, -1)
            unit += 1
        }
    }
    return digits + ':' + unit
}

// Unified HAC amount presentation "ㄜ<mantissa>:<unit> (<decimal note>)"
// from a wire string, a raw 1e-8 mantissa integer, or a decimal HAC string
// (client twin of app/util/amount.js comboHtml — keep the two in sync).
// Whole-HAC integer counts are NOT auto-detected (ambiguous with 1e-8
// mantissa): pass hacDecToWire(v) for those.
function hacComboHtml(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    let wire = '', dec = ''
    if(/^\d+:\d+$/.test(s)) { wire = s; dec = hacWireToText(s) }
    else if(/^\d+$/.test(s)) { wire = s + ':240'; dec = hacMantissaToText(s) }
    else if(_hacSplitDec(s)) { wire = hacDecToWire(s); dec = s }
    else return ''
    if(wire == '') return ''
    let parts = wire.split(':')
    let wm = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    // dec is already decimal here: the decimal-only note builder must be
    // used, or a whole-HAC value like "10" would be re-detected as a raw
    // 1e-8 mantissa and noted "(<0.01)" instead of "(10)"
    let note = _hacNoteDecHtml(dec)
    return 'ㄜ' + wm + ':' + parts[1] + (note ? ' ' + note : '')
}


/////////////////////////////////////////////////////////////
// Lazy HacSdkBridge loader (decompile/SDK operations only)
// The sdk-bridge script is injected on first SDK use, never on page
// render, so contract/tx pages carry no SDK request until a function or
// code area is actually expanded. Concurrent callers share one promise.
/////////////////////////////////////////////////////////////

// keep in sync with SDK_VERSION in static/sdk/sdk-bridge.js
var HAC_SDK_BRIDGE_VERSION = '2';
var hacSdkBridgePromise = null;

function loadSdkBridge() {
    if(typeof window != 'undefined' && window.HacSdkBridge) {
        return Promise.resolve(window.HacSdkBridge);
    }
    if(hacSdkBridgePromise) {
        return hacSdkBridgePromise;
    }
    if(typeof document == 'undefined') {
        return Promise.reject(new Error('sdk bridge loader: document unavailable'));
    }
    hacSdkBridgePromise = new Promise(function(resolve, reject) {
        var existing = document.querySelector
            ? document.querySelector('script[data-hac-sdk-bridge]') : null;
        if(existing && existing.__hacSdkBridgeLoad) {
            existing.__hacSdkBridgeLoad.then(function() {
                if(window.HacSdkBridge) {
                    resolve(window.HacSdkBridge);
                }else{
                    if(existing.parentNode) existing.parentNode.removeChild(existing);
                    reject(new Error('sdk bridge loader: bridge missing after load'));
                }
            }, reject);
            return;
        }
        if(existing) {
            // stale marker without a tracked load (e.g. failed earlier):
            // remove it so a fresh attempt can load the script
            if(existing.parentNode) existing.parentNode.removeChild(existing);
        }
        var el = document.createElement('script');
        el.src = '/sdk/sdk-bridge.js?v=' + encodeURIComponent(HAC_SDK_BRIDGE_VERSION);
        el.async = true;
        el.setAttribute('data-hac-sdk-bridge', '1');
        var load = new Promise(function(res, rej) {
            el.onload = function() {
                if(window.HacSdkBridge && typeof window.HacSdkBridge.vmCode == 'function') {
                    res(window.HacSdkBridge);
                }else{
                    if(el.parentNode) el.parentNode.removeChild(el);
                    rej(new Error('sdk bridge loader: invalid sdk-bridge.js'));
                }
            };
            el.onerror = function() {
                if(el.parentNode) el.parentNode.removeChild(el);
                rej(new Error('sdk bridge loader: failed to load sdk-bridge.js'));
            };
        });
        el.__hacSdkBridgeLoad = load;
        load.then(function(br) { resolve(br); }, reject);
        (document.head || document.documentElement || document.body).appendChild(el);
    }).then(null, function(err) {
        // clear the shared in-flight state so a later call can retry
        hacSdkBridgePromise = null;
        throw err;
    });
    return hacSdkBridgePromise;
}

