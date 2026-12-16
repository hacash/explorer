


;VueCreateAppCommon('address', {
    address: '',
    assets: [],
    trstype: 'all',
    cointrs: null,
    trspage: 0,
    trslimit: 20,
    trsifmore: false,
    trsfirstbtn: true,
    ranking_api_url: "",
    dmdns: [],
    dmdns_all: [],
    optlogs: null,
    colpage: 0,
    collimit: 20,
    colifmore: false,
    colfirstbtn: true,
    ckvdmnas: '',
    cpok: false,
    addr_copy_txt: '',
    addr_copied_txt: '',
    dia_ph_txt: '',
    issuer_note: {},
},{
    formatDate, // global from html.js; formats the indexer first-seen timestamp

    // Escape indexer-provided strings before building HTML/attribute output
    // (cointrs/optlogs are rendered with v-html in address.html). Legit
    // base58 addresses are unaffected.
    escapeHtml: function(v) {
        return (v === undefined || v === null ? '' : v + '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
    },

    init(){
        let t = this
        t.address = window.address
        // copy-chip labels injected by the server template (i18n strings for
        // the explicit touch-friendly copy control next to the address; the
        // shared hover .copybtn from html.js keeps covering pointer devices)
        t.addr_copy_txt = typeof window.addr_copy == 'string' ? window.addr_copy : 'Copy address'
        t.addr_copied_txt = typeof window.addr_copied == 'string' ? window.addr_copied : 'Copied'
        t.dia_ph_txt = typeof window.dia_ph == 'string' ? window.dia_ph : 'HACD names, comma separated, max 200'
        // operation-log type labels (i18n); geTarIdJumpUrl still matches the
        // same strings below, so both come from the same injected source
        t.ch_open = typeof window.ch_open == 'string' ? window.ch_open : 'Channel open'
        t.ch_close = typeof window.ch_close == 'string' ? window.ch_close : 'Channel close'
        // issuer-balance note texts injected by the server template (i18n);
        // keyed 'contract' | 'script' | 'normal' plus the 'view_code' link label
        t.issuer_note = (window.addr_issuer_note && typeof window.addr_issuer_note == 'object')
            ? window.addr_issuer_note : {}
        // HIP-20 holdings injected by the server (viewer/address.js)
        t.assets = Array.isArray(window.addr_assets) ? window.addr_assets : []
        // diamond names injected by the server (viewer/address.js): the
        // concatenated name string, 6 chars per diamond, sent whole. Split
        // and render as links; whitelist the on-chain charset as defense in
        // depth (Vue interpolation escapes anyway). Only the first
        // DMDNS_PAGE names mount initially — the "load all" chip reveals the
        // rest client-side from the same injected payload (no network).
        let ds = typeof window.addr_diamonds == 'string' ? window.addr_diamonds : ''
        , dmdns_all = []
        for(let i = 0; i + 6 <= ds.length; i += 6) {
            let nm = ds.substr(i, 6)
            if(/^[WTYUIAHXVMEKBSZN]{6}$/.test(nm)) {
                dmdns_all.push(nm)
            }
        }
        t.dmdns_all = dmdns_all
        t.dmdns = dmdns_all.slice(0, 200)
    },

    // reveal every held diamond in the card; the names are already in the
    // page payload, this only mounts the remaining anchors
    loadAllDmdns: function() {
        this.dmdns = this.dmdns_all
    },

    // Format a HIP-20 balance: amount is the on-chain integer string, decimal
    // the asset's fraction digits. decimal > 0 -> amount / 10^decimal with
    // trailing zeros trimmed, thousands separated; null/0 -> raw amount.
    // Pure string math: no float precision loss on large supplies.
    fmtAssetAmt: function(amount, decimal) {
        let n = (amount === undefined || amount === null) ? '' : (amount + '').replace(/[^0-9]/g, '')
        if(n === '') {
            return (amount === undefined || amount === null) ? '' : toThousands(amount)
        }
        let d = parseInt(decimal)
        if(!(d > 0)) {
            return toThousands(n)
        }
        if(n.length <= d) {
            n = new Array(d + 2 - n.length).join('0') + n // left pad, keep one int digit
        }
        let intp = n.substring(0, n.length - d)
        , decp = n.substring(n.length - d).replace(/0+$/, '')
        return toThousands(intp) + (decp ? '.' + decp : '')
    },

    // Muted explanation html rendered under the balance of a self-issued
    // HIP-20 holding (viewer/address.js sets one.issuer_self only when the
    // viewed address is the asset's issuer — HIP-20 issuance is one-time, so
    // the full initial supply lands here and the raw balance is easily
    // misread as circulating supply). The texts come from the server-injected
    // addr_issuer_note map; in the contract variant {link} becomes the
    // contract-code anchor (t.address is already server-escaped and the
    // label is i18n, so the v-html output stays safe).
    issuerNoteHtml: function(one) {
        let t = this
        , m = t.issuer_note || {}
        , k = one && one.issuer_self
        if(k != 'contract' && k != 'script' && k != 'normal') {
            return ''
        }
        let txt = typeof m[k] == 'string' ? m[k] : ''
        if(txt === '') {
            return ''
        }
        if(k == 'contract') {
            let lbl = typeof m.view_code == 'string' && m.view_code ? m.view_code : 'View contract code'
            txt = txt.replace('{link}', '<a class="ilnk" target="_blank" href="/contract/' + t.address + '">' + lbl + '</a>')
        }
        return txt
    },

    dotrstype: function(){
        let t = this
        , oldtt = t.trstype
        t.trsfirstbtn = false
        setTimeout(function(){
            if (oldtt != t.trstype) {
                t.cointrs = []
                t.trspage = 0 // reset
            }
            t.domoretrs()
        }, 30);
    },

    domoretrs: function(){
        let t = this
        t.trsfirstbtn = false
        t.trspage++;
        let params = {
            page: t.trspage,
            limit: t.trslimit,
        }
        if(t.trstype=='in'){
            params.to = t.address
        }else if(t.trstype=='out'){
            params.from = t.address
        }else{ // all
            params.both = t.address
        }
        let rlamtwid = function(ty, amt) {
            if(ty == 1){
                // PH1-25: exact string math instead of parseFloat/1e8 (which
                // loses precision on large mantissas); unified raw-unit
                // presentation "ㄜ<m>:<u> (<dec>)" with the note embedded
                return hacComboHtml(amt)
            }else if(ty == 2){
                let pr = parseFloat(amt)/1000000.0;
                return t.escapeHtml(toThousands(amt)) + ' SAT'
            }else if(ty == 3){
                let pr = toThousands(parseFloat(amt));
                return t.escapeHtml(amt) + ' HACD'
            }
            return t.escapeHtml(amt)
        }
        apiget("/api/actlogs/cointrs", params, function(data){
            let list = data.list || []
            , addrs = data.addrs || {}
            , myaddr = t.escapeHtml(t.address.substr(0,7) + '…')
            , my =  '<u class="my" title="'+t.escapeHtml(t.address)+'">'+myaddr+'</u>'
            for(let i in list){
                let li = list[i];
                // resolve from/to to their raw address strings for comparison
                // with the page address; escape only the display values
                li[1] = addrs[li[1]+'']
                li[2] = addrs[li[2]+'']
                if(li[1] == t.address){
                    li[1] = my
                }else{
                    li[1] = t.escapeHtml(li[1])
                }
                if(li[2] == t.address){
                    li[2] = my
                }else{
                    li[2] = t.escapeHtml(li[2])
                }
                // amt
                li[3] = rlamtwid(li[3], li[4])
                // the HAC combo cell already embeds its muted note; the
                // note column stays for SAT/HACD rows only
                li[5] = (li[3]+'').indexOf('ㄜ') == 0 ? '' : t.escapeHtml(li[5])
            }
            if(!t.cointrs) {
                t.cointrs = []
            }
            t.cointrs = t.cointrs.concat(list)
            // show more
            t.trsifmore = list.length == t.trslimit ? true : false
        })
    },

    chdmsvsl: function(){
        let dms = this.ckvdmnas.replace(/[^WTYUIAHXVMEKBSZN\,]+/ig, "")
        dms = dms.replace(/^\,+|\,+$/ig, '')
        window.open('/diamond-views?name='+dms)
    },

    // copy the full address from the crumb chip (tap target next to the
    // shared hover copy button); copyText() is the html.js global helper
    copyaddr: function(){
        let t = this
        if(!t.address || typeof copyText != 'function') {
            return
        }
        copyText(t.address, function(ok){
            if(!ok) {
                return
            }
            t.cpok = true
            setTimeout(function(){ t.cpok = false }, 1500)
        })
    },

    // PH1-24: /api/actlogs/fiopts rows are
    // [height, from_aid, to_aid, type, channel_id, notes] where type 1/2
    // (channel open / close) carry the channel id in slot 4, so those link
    // to the channel page. loadoptlogs() replaces the numeric type with its
    // label text before render, hence the label forms below (the same
    // injected i18n strings set in init()); any other type stays '#'
    // (safe bare link).
    geTarIdJumpUrl(ty, id) {
        let t = this
        if( id && ( ty == 1 || ty == 2 || ty == t.ch_open || ty == t.ch_close ) ){
            return `channel/${id}`
        }
        return '#'
    },

    // Channel-open rows carry "left,right" wire amounts ("mantissa:unit",
    // unit 248 == 1 HAC) in the notes slot: format them into readable HAC
    // amounts in the same order as the Address1 / Address2 rows above (the
    // channel page's left / right). Any other shape keeps the raw value
    // (Vue interpolation escapes it); empty renders a muted dash.
    fmtOptNotes: function(v) {
        let s = (v === undefined || v === null ? '' : v + '').trim()
        if(s === '') {
            return '-'
        }
        if(/^\d+:\d+(,\d+:\d+)*$/.test(s)) {
            return s.split(',').map(function(p){
                let t = toThousands(hacWireToText(p))
                return (t === '' ? p : t) + ' HAC'
            }).join(' / ')
        }
        return s
    },

    loadoptlogs(){
        var that = this
        that.colpage ++
        that.colfirstbtn = false
        const optns = {'1': that.ch_open, '2': that.ch_close}
        apiget("/api/actlogs/fiopts", {
            both: that.address,
            page: that.colpage,
            limit: that.collimit,
        }, function(data){
            let list = data.list || []
            , addrs = data.addrs || {}
            , myaddr = that.escapeHtml(that.address.substr(0,7) + '…')
            , my =  '<u class="my" title="'+that.escapeHtml(that.address)+'">'+myaddr+'</u>'
            // console.log(data)
            for(let i in list){
                let li = list[i]
                let from = addrs[li[1]+'']
                let to = addrs[li[2]+'']
                li[3] = optns[li[3]] || that.escapeHtml(li[3])
                li[5] = that.fmtOptNotes(li[5])
                if(from == that.address){
                    let to_esc = that.escapeHtml(to)
                    li[1] = my
                    li[2] = '<a class="addr" target="_blank" href="/address/'+to_esc+'">'+to_esc+'</a>'
                }else if(to == that.address){
                    let from_esc = that.escapeHtml(from)
                    li[1] = '<a class="addr" target="_blank" href="/address/'+from_esc+'">'+from_esc+'</a>'
                    li[2] = my
                }else{
                    li[1] = that.escapeHtml(from)
                    li[2] = that.escapeHtml(to)
                }
            }
            if(!that.optlogs) {
                that.optlogs = []
            }
            that.optlogs = that.optlogs.concat(list)
            // more
            that.colifmore = list.length == that.collimit
        })
    },

}, function(){
    this.init()
    // auto-load the first transfer page on mount (mainstream-explorer
    // behavior); operation logs stay lazy behind their button
    if(!window.addr_invalid) {
        this.domoretrs()
    }
});
