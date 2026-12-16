//
//  Shared HAC amount presentation helpers (server side).
//
//  Hacash wire amounts are "mantissa:unit" strings, unit 248 == 1 HAC,
//  each unit step is one decimal place (e.g. "165:246" == 1.65 HAC).
//  Raw mantissa integers (fullnode JSON numeric fields such as fee,
//  reward, balance, bid_fee) are in units of 1e-8 HAC.
//
//  All math here is string based, never float. A client twin of these
//  functions lives in app/component/html/html.js (hac* prefixed).
//

// "1265415:238" -> "0.0001265415"; '' when malformed.
function wireToText(v) {
    let m = /^(\d+):(\d+)$/.exec((v === undefined || v === null ? '' : v + '').trim())
    if(!m) return ''
    let digits = m[1].replace(/^0+(?=\d)/, '')
    let exp = parseInt(m[2], 10) - 248
    let out
    if(exp >= 0) {
        out = digits + (exp ? '0'.repeat(exp) : '')
    }else{
        let cut = digits.length + exp // decimal point position
        out = cut > 0 ? digits.substring(0, cut) + '.' + digits.substring(cut)
            : '0.' + '0'.repeat(-cut) + digits
    }
    // strip trailing zeros of the fraction ("0.010" -> "0.01", "1.0" -> "1")
    return out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

// raw mantissa integer (1e-8 HAC units) -> decimal string; '' when malformed.
function mantissaToText(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    if(!/^\d+$/.test(s)) return ''
    s = s.replace(/^0+(?=\d)/, '')
    if(s === '' || s === '0') return '0'
    if(s.length <= 8) return ('0.' + '0'.repeat(8 - s.length) + s).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    return (s.substring(0, s.length - 8) + '.' + s.substring(s.length - 8)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function _splitDec(dec) {
    return /^(\d+)(?:\.(\d+))?$/.exec(dec)
}

// compare two non-negative decimal strings; -1 / 0 / 1 ('' on malformed input)
function decCompare(a, b) {
    let pa = _splitDec(a), pb = _splitDec(b)
    if(!pa || !pb) return 0
    let ia = pa[1].replace(/^0+(?=\d)/, ''), ib = pb[1].replace(/^0+(?=\d)/, '')
    if(ia.length != ib.length) return ia.length < ib.length ? -1 : 1
    if(ia != ib) return ia < ib ? -1 : 1
    let fa = (pa[2] || '').replace(/0+$/, ''), fb = (pb[2] || '').replace(/0+$/, '')
    if(fa == fb) return 0
    return fa < fb ? -1 : 1
}

function _incDigits(s) { // "099" -> "100", "99" -> "100"
    let a = s.split(''), i = a.length - 1
    while(i >= 0) {
        if(a[i] == '9') { a[i] = '0'; i-- }
        else { a[i] = String(parseInt(a[i], 10) + 1); break }
    }
    if(i < 0) a.unshift('1')
    return a.join('')
}

// round half-up to n decimal places, strip trailing zeros; '' on malformed
function decRound(dec, n) {
    let m = _splitDec(dec)
    if(!m) return ''
    let ip = m[1].replace(/^0+(?=\d)/, '') || '0'
    let fr = ((m[2] || '') + '0'.repeat(n + 1)).substring(0, n + 1)
    let keep = fr.substring(0, n)
    if(parseInt(fr.substring(n, n + 1) || '0', 10) >= 5) {
        let num = _incDigits((ip == '0' ? '' : ip) + keep)
        while(num.length < n + 1) num = '0' + num
        ip = num.substring(0, num.length - n) || '0'
        keep = num.substring(num.length - n)
    }
    let out = ip + (n && keep ? '.' + keep : '')
    return out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

// muted "(12.5) / (≈0.32) / (<0.01)" html annotation for a decimal HAC
// value; '' for empty/zero/unparseable. The label is exact when the value
// survives 0.01 rounding losslessly, "≈" rounded otherwise, "<0.01" for
// dust. The title carries the full precision decimal.
function noteHtml(dec) {
    dec = (dec === undefined || dec === null ? '' : dec + '').trim()
    if(!_splitDec(dec)) return ''
    let norm = dec.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    if(norm == '' || norm == '0' || /^0\.0*$/.test(norm)) return ''
    let label, title = norm
    if(decCompare(norm, '0.01') < 0) {
        label = '&lt;0.01'
    }else{
        let r = decRound(norm, 2)
        label = decCompare(r, norm) == 0 ? r : '≈' + r
    }
    // keep the title bounded but clearly longer than the visible label
    // bound the title by prefix truncation (never round: rounding a dust
    // value at 12 decimals yields "0…", which is shorter than the label)
    if(title.length > 30) {
        let head = title.substring(0, 30)
        title = /[1-9]/.test(head) ? head + '…'
            : head + '…' + title.replace(/^[^1-9]*/, '').substring(0, 4)
    }
    return '<span class="hnote" title="' + title + '">(' + label + ')</span>'
}

// wire "mantissa:unit" string -> annotation html
function wireNote(v) {
    return noteHtml(wireToText(v))
}

// raw mantissa integer -> annotation html
function mantissaNote(v) {
    return noteHtml(mantissaToText(v))
}

// decimal HAC string -> canonical wire "mantissa:unit" string.
// HAC carries 8 decimals (unit 240 == 1e-8 HAC); values with more fraction
// digits are rounded half-up at 8 first. Zero normalizes to "0:248".
function decToWire(dec) {
    let s = (dec === undefined || dec === null ? '' : dec + '').trim()
    if(!/^\d+(?:\.\d+)?$/.test(s)) return ''
    if(/^0?\.?0*$/.test(s) || s == '0') return '0:248'
    let r = decRound(s, 8)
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

// Unified HAC amount presentation "ㄜ<mantissa>:<unit> (<decimal note>)".
// Accepts a wire "mantissa:unit" string, a raw 1e-8 mantissa integer, or a
// decimal HAC string — every source renders as the same wire + muted note
// combination. '' for empty/unparseable input.
function comboHtml(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    let wire = '', dec = ''
    if(/^\d+:\d+$/.test(s)) { wire = s; dec = wireToText(s) }
    else if(/^\d+$/.test(s)) { wire = s + ':240'; dec = mantissaToText(s) }
    else if(_splitDec(s)) { wire = decToWire(s); dec = s }
    else return ''
    if(wire == '') return ''
    let parts = wire.split(':')
    let wm = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    let note = noteHtml(dec)
    return 'ㄜ' + wm + ':' + parts[1] + (note ? ' ' + note : '')
}

module.exports = {
    wireToText, mantissaToText,
    decCompare, decRound, noteHtml,
    wireNote, mantissaNote,
    decToWire, comboHtml,
}
