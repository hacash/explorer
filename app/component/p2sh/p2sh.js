

// P2SH first-seen list: client-side paging in the same apiget style as the
// homepage assets/contracts modules — `page` starts at 0 and is incremented
// BEFORE each request, but instead of a "show more" accumulator this page
// replaces the list per page (prev/next), so button states must reflect
// total/maxpage and a short last page.
;VueCreateAppCommon('p2sh', {
    list: [],
    page: 0, // last loaded page; next() makes it 1 on the auto first load
    limit: 20,
    total: 0,
    loading: false,
    loaded: false,
    degraded: false,
    nomore: false, // true once the last page is reached (or known short)
},{
    formatDate, // global from html.js (html component is loaded first)
    toThousands,
    fmtTs(ts) {
        // first_ts is unix seconds from the indexer
        let n = parseInt(ts)
        if(!(n > 0)) return '-'
        return formatDate(new Date(n * 1000), 'yyyy-MM-dd hh:mm')
    },
    // first-proof link target: the indexer sends first_txid as "0x"-prefixed
    // hex while the tx page (and the fullnode behind it) expects the bare
    // hash; anything else (missing, wrong length, non-hex) is "no proof
    // seen yet" and renders as the muted dash
    proofTxid(one) {
        let s = (one && one.first_txid ? one.first_txid + '' : '').replace(/^0[xX]/, '')
        return /^[0-9a-fA-F]{64}$/.test(s) ? s : null
    },
    // compact display form of the proven txid: head + ellipsis + tail (the
    // full hash lives in the link tooltip)
    shortTxid(s) {
        return s ? s.substr(0, 8) + '…' + s.substr(-6) : ''
    },
    maxpage() {
        return Math.max(1, Math.ceil((this.total || 0) / this.limit))
    },
    prev() {
        if(this.page > 1 && !this.loading) {
            this.page -= 1
            this.queryList()
        }
    },
    next() {
        if(!this.nomore && !this.loading) {
            this.page += 1 // page starts at 0: increment first, then request
            this.queryList()
        }
    },
    queryList() {
        let t = this;
        t.loading = true
        apiget('/api/p2sh/list', {
            page: t.page,
            limit: t.limit,
        }, function(data){
            t.list = data.list || []
            t.total = data.total || 0
            t.degraded = !!data.degraded
            // short page = indexer ran out of rows (guards against a stale
            // total); a full page whose number reached maxpage is also the end
            t.nomore = t.page >= t.maxpage() || t.list.length < t.limit
            t.loading = false
            t.loaded = true
        }, function(){
            // network-level failure: same display as the model's degraded
            // fallback (never "no data")
            t.list = []
            t.total = 0
            t.degraded = true
            t.loading = false
            t.loaded = true
        })
    },
}, function() {
    // auto load first page (page 0 -> next() -> requests page 1)
    this.next()
});
