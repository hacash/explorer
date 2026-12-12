

;VueCreateAppCommon('block', {
    // A5 height-jump input (breadcrumb-area jumpbar in block.html)
    jump_str: "",
},{
    formatDate,

    jumpKeyEnter(e) {
        if(e.key=="Enter"){
            this.jumpGo()
        }
    },
    // pure digits -> /block/{height} (height 0 allowed, leading zeros
    // normalized); 64-char hex -> /block/{hash}; anything else is blocked
    // client-side with a message. Navigation style mirrors the header
    // search (doHeaderSearch): window.open, never a silent no-op.
    jumpGo() {
        let s = (this.jump_str+'').trim()
        if (!s) return
        if (/^\d+$/.test(s)) {
            window.open('/block/'+parseInt(s, 10))
        }else if (/^[0-9a-fA-F]{64}$/.test(s)) {
            window.open('/block/'+s)
        }else{
            alert(lang.block.jump_invalid)
        }
    }
});
