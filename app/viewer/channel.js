

const fullnode = koappx.model('fullnode');

const number = koappx.util('number');
const amount = koappx.util('amount');

// PH1-25: muted "(12.5) / (≈0.32) / (<0.01)" annotation html for HAC values
// shown in raw units. Node versions differ in the wire shape of some fields
// (channel hacash amounts are "mantissa:unit" strings here, raw mantissa
// ints on older nodes), so dispatch on the shape; client twin is hacNoteHtml().
function amtNote(v) {
    return /^\d+:\d+$/.test((v === undefined || v === null ? '' : v + '').trim())
        ? amount.wireNote(v) : amount.mantissaNote(v)
}

// html-escape user-controlled strings at the data exit (tppl `[:=x:]` does NOT escape)
function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// U2-dia: 64-hex channel ids overflow narrow rows — show head…tail with the
// full value in title= (the template adds a click-to-copy button)
function shortId(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    return s.length > 24 ? s.slice(0, 12) + '…' + s.slice(-6) : s
}

// U2-dia: the close-distribution object arrives as raw nested JSON in the
// template; render it as one muted "left: … / right: …" line instead. The
// note html is our own trusted helper output and is spliced in raw; every
// chain-sourced piece is escaped on the way in.
function distText(d, toThousands, note, esc) {
    if(!d || typeof d != 'object') return ''
    let side = function(o) {
        if(!o || typeof o != 'object' || o.hacash === undefined) return '-'
        let s = 'ㄜ' + esc(toThousands(o.hacash))
        let n = note(o.hacash)
        if(n) s += ' ' + n
        if(parseInt(o.satoshi) > 0) s += ', ' + esc(toThousands(o.satoshi)) + ' SAT'
        return s
    }
    return 'left: ' + side(d.left) + ' · right: ' + side(d.right)
}



    
exports.components = [
    'html',
    'header',

    'channel',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // 
    let chid = ctx.params.chid;
    // params
    let qps = {
        id: chid
    }
    // upstream unavailable (connection error / timeout / non-json) degrades
    // to null so the page renders its not-found UI with HTTP 200, never a 500
    let chobj = await fullnode.query('channel', qps).catch(e => {
        console.log('[channel] fullnode unavailable, not-found fallback:', e && e.message || e)
        return null
    });
    // console.log(diaobj)
    if(!chobj || !chobj.id) {
        chobj = null // not find
    }else{
        // PH1-25: raw-unit HAC amount annotations
        chobj.left_note = amtNote(chobj.left && chobj.left.hacash)
        chobj.right_note = amtNote(chobj.right && chobj.right.hacash)
        if(chobj.challenge) {
            chobj.assert_note = amtNote(chobj.assert_hacash)
        }
        // U2-dia: human-readable close distribution (raw JSON until now)
        chobj.dist_text = distText(chobj.distribution, number.toThousands, amtNote, escapeHtml)
    }

    let chid_esc = escapeHtml(chid)

    let pdata = {
        chid: chid_esc,
        chid_short: escapeHtml(shortId(chid)),
        title: chid_esc + " - Channel",
        toThousands: number.toThousands,
        channel: chobj,
    }

    return pdata;
}

    