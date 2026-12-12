

// HIP-20 supply display, client-side twin of the helper in viewer/asset.js:
// raw integer shifted by 10^decimal, trailing zeros stripped, then thousands
// separated; decimal == 0 keeps the raw value.
function assetFmtSupply(supply, decimal) {
    let s = (supply === undefined || supply === null) ? '' : (supply + '')
    if(!/^\d+$/.test(s)) {
        return s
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
        return s
    }
}


;VueCreateAppCommon('asset', {
    serial: '',
}, {
    toThousands,
    fmtSupply: assetFmtSupply,
    shortAddress(v) {
        if(!v) return '-'
        return v.length > 14 ? v.substring(0, 7) + '…' + v.substring(v.length - 5) : v
    },
}, function(){
    // page data is rendered server-side; nothing to request here
    this.serial = asset_serial
});
