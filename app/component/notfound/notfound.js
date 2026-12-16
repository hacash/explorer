

;VueCreateAppCommon('notfound', {
    search_str: "",
},{
    keyEnterSearch(e) {
        if(e.key=="Enter"){
            this.clickSearch()
        }
    },
    clickSearch() {
        // same dispatch rules as the header search box: doHeaderSearch is
        // defined by the header component, which every page bundle (this one
        // included) concatenates — one dispatcher, no divergent copy
        doHeaderSearch(this.search_str)
    }
});
