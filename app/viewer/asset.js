
const number = koappx.util('number');
const amount = koappx.util('amount');

// PH1-25: muted "(12.5) / (≈0.32) / (<0.01)" annotation html for the HAC
// protocol_cost, a wire "mantissa:unit" string from hascan ("8:248" -> 8 HAC).
function amtNote(v) {
    return /^\d+:\d+$/.test((v === undefined || v === null ? '' : v + '').trim())
        ? amount.wireNote(v) : amount.mantissaNote(v)
}


function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// "0x6162" -> printable "ab"; unreadable bytes stay as 0x hex (truncated)
function bytesReadable(v, maxhex) {
    if(v === undefined || v === null) return ''
    let s = (typeof v === 'string') ? v : (v + '')
    if(s.indexOf('0x') != 0 && s.indexOf('0X') != 0) return s
    let hex = s.substring(2)
    if(hex.length % 2 != 0) return escapeHtml(s)
    let printable = true
    let out = ''
    for(let i = 0; i < hex.length; i += 2) {
        let c = parseInt(hex.substr(i, 2), 16)
        if(c == 0x0a || c == 0x09 || (c >= 0x20 && c <= 0x7e)) {
            out += String.fromCharCode(c)
        }else {
            printable = false
            break
        }
    }
    if(printable) return out
    let limit = (maxhex || 24) * 2
    return escapeHtml('0x' + (hex.length > limit ? hex.substring(0, limit) + '…' : hex))
}

// HIP-20 supply display: raw integer shifted by 10^decimal with trailing
// zeros stripped, then thousands separated; decimal == 0 keeps the raw value.
// (client-side twin lives in app/component/asset/asset.js)
function fmtSupply(supply, decimal) {
    let s = (supply === undefined || supply === null) ? '' : (supply + '')
    if(!/^\d+$/.test(s)) {
        return escapeHtml(s)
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
        return number.toThousands(s)
    }catch(e) {
        return escapeHtml(supply)
    }
}


exports.components = [
    'html',
    'header',

    'asset',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    let serial = ctx.params.serial;
    let data = {}
    // a non-numeric serial is simply "not found", never an error page
    if(/^\d+$/.test(serial)) {
        try {
            data = await koappx.model('assets').detail(ctx, serial)
        }catch(e) {
            // model unavailable (indexer down etc.) -> degrade to not found
            console.log('[asset] detail unavailable, empty fallback:', e && e.message || e)
            data = {}
        }
    }
    let a = data && data.asset ? data.asset : null
    let c = data && data.chain ? data.chain : null
    let addrs = (data && data.addrs) || {}
    // the node answers missing assets with a sparse {serial, metadata:false}
    // object: only treat chain data as existing when it carries real fields
    let c_real = !!(c && (c.name != undefined || c.ticket != undefined
        || c.supply != undefined || c.decimal != undefined))

    // supply: prefer the on-chain value when present (noted in the UI)
    let supply_src = null
    if(c && c.supply != undefined) supply_src = c
    else if(a && a.supply != undefined) supply_src = a

    let issuer_aid = a ? a.issuer_aid : undefined
    let issuer = (issuer_aid != undefined && addrs[issuer_aid + '']) || ''

    let ticket = a && a.ticket != undefined ? a.ticket : (c && c.ticket != undefined ? c.ticket : '')
    let name = a && a.name != undefined ? a.name : (c && c.name != undefined ? c.name : '')
    let decimal = a && a.decimal != undefined ? a.decimal : (c && c.decimal != undefined ? c.decimal : '')

    let pdata = {
        serial: escapeHtml(serial),
        title: 'Asset #' + escapeHtml(serial),
        toThousands: number.toThousands,
        fmtSupply,
        d: data,
        have: !!(a || c_real),
        v: {
            // bytesReadable decodes 0x hex into printable text, so its output
            // is attacker-controlled text and must still be html-escaped
            ticket: ticket ? escapeHtml(bytesReadable(ticket, 24)) : '-',
            name: name ? escapeHtml(bytesReadable(name, 32)) : '-',
            decimal: (decimal === 0 || decimal) ? escapeHtml(decimal) : '-',
            supply: supply_src ? fmtSupply(supply_src.supply, supply_src.decimal) : '-',
            supply_chain: supply_src === c,
            issuer: escapeHtml(issuer),
            height: a && a.height ? escapeHtml(a.height) : '',
            pcost: a && a.protocol_cost != undefined ? escapeHtml(a.protocol_cost) : '',
            pcost_note: a && a.protocol_cost != undefined ? amtNote(a.protocol_cost) : '',
            meta: c ? (c.metadata === true ? 'true' : (c.metadata === false ? 'false' : '-')) : '-',
        },
    }
    // console.log(pdata)

    return pdata;
}

