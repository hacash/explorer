

// the model's detail() preloads the first updates page into the
// server-rendered page; page counting here starts at 1 and "show more"
// requests page 2, 3, ... with the same page size
const UPS_PAGE_LIMIT = 20;
// fallback for pages served by an older model whose detail() response
// carries no updates.limit field (must match the model's UPDATES_FIRST_LIMIT,
// hascan pages by offset=(page-1)*limit, so a smaller "load more" page only
// lines up when the first page uses the same size)
const UPS_FIRST_LIMIT_FALLBACK = 20;

// first-screen row threshold: the limit the model actually used when
// preloading the first updates page (exposed by contract.html as
// ups_first_limit, sourced from the detail response's updates.limit)
function upsFirstLimit() {
    return (typeof ups_first_limit == 'number' && ups_first_limit > 0)
        ? ups_first_limit : UPS_FIRST_LIMIT_FALLBACK
}

// map one hascan contract_update row into its display form
function upsRow(addrs, one) {
    return {
        h: one.height,
        u: (addrs && addrs[one.updater_aid + '']) || '',
        e: one.edit_size,
        c: one.protocol_cost != undefined ? one.protocol_cost : '',
    }
}


;VueCreateAppCommon('contract', {
    address: '',
    ups: [],
    upsifmore: false,
    upspage: 1,
}, {
    toThousands,

    loadupdates() {
        let t = this
        t.upspage++
        apiget("/api/contract/updates", {
            address: t.address,
            page: t.upspage,
            limit: UPS_PAGE_LIMIT,
        }, function(data){
            let list = (data && data.list) || []
            let rows = (list || []).map(function(one){
                return upsRow(data.addrs, one)
            })
            t.ups = t.ups.concat(rows)
            // fewer rows than requested -> index has no more updates
            t.upsifmore = list.length == UPS_PAGE_LIMIT
        }, function(){
            // request failed (e.g. indexer down): nothing more to show
            t.upsifmore = false
        })
    },

}, function(){
    this.address = ctaddr
    this.ups = ups_init || []
    // a full first page (per the limit the model actually used) means there
    // may be more updates behind it
    this.upsifmore = this.ups.length >= upsFirstLimit()
});
