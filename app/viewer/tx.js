

const fullnode = koappx.model('fullnode');

const number = koappx.util('number');
const upcache = koappx.util('upcache');

// node-side wasm sdk (lazy singleton) for deploy/update code extraction
const nodevm = require('node:vm');
const nodefs = require('node:fs');
const nodepath = require('node:path');

// shared string-math amount helpers (app/util/amount.js, frozen contract):
// wireToText / mantissaToText / noteHtml / wireNote / mantissaNote
const amount = koappx.util('amount');


function escapeHtml(v) {
    return (v === undefined || v === null ? '' : v + '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}


// Server-side wasm sdk (static/sdk/hacash_sdk.js wrapper + external
// static/sdk/hacash_sdk.wasm) — lazy singleton used ONLY when a tx carries
// contract deploy(40)/update(41) actions whose function code is stripped from
// the node action JSON. The wrapper is evaluated in a vm sandbox and receives
// the raw .wasm bytes as its external input; any failure degrades to null and
// the page simply renders without per-function code (phase-1 degradation rule,
// never throws).
let sdkPromise = null;
let sdkFailAt = 0;

function loadSdk() {
    if (sdkPromise) return sdkPromise;
    if (Date.now() - sdkFailAt < 60000) return Promise.resolve(null); // recent failure: back off
    sdkPromise = (async () => {
        try {
            const src = nodefs.readFileSync(
                nodepath.join(__dirname, '../../static/sdk/hacash_sdk.js'), 'utf8');
            const wasm = nodefs.readFileSync(
                nodepath.join(__dirname, '../../static/sdk/hacash_sdk.wasm'));
            const sandbox = {
                window: { atob: (s) => Buffer.from(s, 'base64').toString('binary') },
                TextEncoder, TextDecoder, WebAssembly, Date, console,
            };
            nodevm.createContext(sandbox);
            nodevm.runInContext(src, sandbox, { filename: 'hacash_sdk.js' });
            const exp = await sandbox.hacash_sdk(wasm);
            if (!exp || typeof exp.sdk_invoke_json !== 'function') {
                throw new Error('sdk exports missing sdk_invoke_json');
            }
            const enc = new TextEncoder();
            // one JSON-envelope round trip; returns the body object or null
            return function sdkInvoke(op, payload) {
                let env;
                try {
                    env = JSON.parse(exp.sdk_invoke_json(op, enc.encode(JSON.stringify(payload))));
                } catch (e) {
                    return null;
                }
                return (env && env.ok === 1) ? env.body : null;
            };
        } catch (e) {
            sdkFailAt = Date.now();
            sdkPromise = null; // allow a later retry (rate-limited by sdkFailAt)
            return null;
        }
    })();
    return sdkPromise;
}

// vm code type (vm crate CodeType): name shown in the code areas
const CODE_TYPE_NAMES = { 0: 'bytecode', 1: 'irnode', 2: 'rv64im' };

// unique key sequence for code entries of AST-nested actions (no index there)
let cxSeq = 0;
function cxKey(CX, suffix) {
    let base = (CX && CX.n >= 0) ? ('a' + CX.n) : ('x' + (++cxSeq));
    return base + suffix;
}

// abstcall hook id -> name (vm/src/rt/abst_call.rs registry)
const ABST_HOOK_NAMES = {
    0: 'Construct', 1: 'Change', 2: 'Append', 50: 'Deferred',
    55: 'PermitHAC', 56: 'PermitSAT', 57: 'PermitHACD', 58: 'PermitAsset',
    65: 'PayableHAC', 66: 'PayableSAT', 67: 'PayableHACD', 68: 'PayableAsset',
};

// strip an optional 0x prefix and keep only clean hex ("" when malformed)
function normHex(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim();
    if (s.indexOf('0x') == 0 || s.indexOf('0X') == 0) s = s.substring(2);
    return /^[0-9a-fA-F]*$/.test(s) ? s.toLowerCase() : '';
}

// function selector / abst hook id -> printable label; both wire forms occur
// (4-byte "0xcb46d872" hex string for user funcs, plain id number for hooks)
function funcLabel(sign) {
    if (typeof sign === 'number' && sign >= 0 && sign <= 255) {
        return { name: ABST_HOOK_NAMES[sign] || ('hook#' + sign), sel: '' };
    }
    let s = (sign === undefined || sign === null ? '' : sign + '').trim();
    if (/^\d+$/.test(s)) {
        let id = parseInt(s);
        return { name: ABST_HOOK_NAMES[id] || ('hook#' + id), sel: '' };
    }
    let hex = normHex(s);
    if (hex) return { name: '', sel: '0x' + hex };
    return { name: '', sel: '' };
}

// fncnf bit 0x80 = external (vm FnConf::External); accepts int or "0x80" hex
function funcExternal(v) {
    if (v === undefined || v === null) return false;
    if (typeof v === 'number') return (v & 128) != 0;
    let s = (v + '').trim();
    if (/^\d+$/.test(s)) return (parseInt(s) & 128) != 0;
    let hex = normHex(s);
    if (hex.length > 0 && hex.length <= 2) return (parseInt(hex, 16) & 128) != 0;
    return false;
}

// One page-level collector for lazy-decompilable code entries:
// CX = { map: { ckey: {ct, hex} } } — serialized into the page as JSON and
// consumed by the client component which calls the browser sdk bridge on
// expand. Hex-only values: safe to embed without escaping.
function funcEntry(CX, pfx, i, g, f) {
    let cs = f.code_stuff || {};
    let hex = normHex(cs.data);
    if (!hex) return null;
    let ct = parseInt(cs.conf === undefined || cs.conf === null ? 0 : cs.conf);
    if (!(ct >= 0 && ct <= 2)) return null;
    let lb = funcLabel(f.sign);
    let ck = pfx + i;
    CX.map[ck] = { ct: ct, hex: hex };
    return {
        ck: ck,
        g: g, // abst | user | calc
        name: lb.name,
        sel: lb.sel,
        ext: funcExternal(f.fncnf),
        ct: ct,
        ctname: CODE_TYPE_NAMES[ct] || ('conf' + ct),
        size: hex.length / 2,
    };
}

// Decode the raw tx body (op 10) and pull every code-bearing function of the
// kind 40/41 actions into CX. The node JSON strips code_stuff, so this is the
// only source for the deploy/update function lists. Best-effort: on any
// mismatch (index/kind/json) the affected action just gets no funcs.
async function extractContractCode(hx, txdesc, CX) {
    let sdk = await loadSdk();
    if (!sdk) return;
    let bj = await fullnode.query('transaction', { hash: hx, body: true }).catch(e => null);
    let body = bj && bj.body;
    if (!body) return;
    let dec = sdk(10, { body: normHex(body) });
    if (!dec || !Array.isArray(dec.actions)) return;
    let acts = txdesc.actions || [];
    if (acts.length != dec.actions.length) return; // index alignment is the contract
    for (let i = 0; i < acts.length; i++) {
        let raw = dec.actions[i];
        let one = acts[i] && (acts[i].action || acts[i]);
        let k = parseInt((one && one.kind) || 0);
        if (k != 40 && k != 41) continue;
        if (parseInt((raw && raw.kind) || 0) != k) continue;
        let j = null;
        try { j = JSON.parse(raw.json || ''); } catch (e) { }
        if (!j || typeof j != 'object') continue;
        let c = k == 40 ? (j.contract || {}) : (j.edit || {});
        let pfx = 'a' + i + 'f';
        let funcs = [];
        let push = (g, key, list) => {
            list = Array.isArray(list) ? list : [];
            for (let x = 0; x < list.length; x++) {
                let e = funcEntry(CX, pfx, funcs.length, g, list[x]);
                if (e) funcs.push(e);
            }
        };
        push('abst', 'abstcalls', c.abstcalls);
        push('user', 'userfuncs', c.userfuncs);
        push('calc', 'calcfuncs', c.calcfuncs);
        if (funcs.length) {
            one.__cx_funcs = funcs;
        }
    }
}


// Address / diamond printable helpers ------------------------------------

function addrfmt(v, main_address) {
    if(!v) {
        return main_address || ''
    }
    if(typeof v === 'string') {
        return v
    }
    if(typeof v === 'object') {
        if(typeof v.address === 'string') {
            return v.address
        }
        if(v.type == 1 && typeof v.value === 'string') {
            return v.value
        }
    }
    return main_address || ''
}

// AddrOrPtr on the wire: string address, or a bare number meaning a
// pointer into the transaction address table — honest label, not main addr.
function addrptrfmt(v, main_address) {
    if(typeof v === 'number') {
        return { ptr: v }
    }
    let a = addrfmt(v, '')
    if(!a) {
        return { main: true, addr: main_address || '' } // omitted endpoint = main address
    }
    return { addr: a }
}

function diamondCount(diamonds) {
    let dms = (diamonds || '') + ''
    dms = dms.replace(/[^WTYUIAHXVMEKBSZN]/ig, '')
    return parseInt(dms.length / 6)
}

// "0x6162" -> printable "ab"; unreadable bytes stay as 0x hex (truncated)
function bytesReadable(v, maxhex) {
    if(v === undefined || v === null) return ''
    let s = (typeof v === 'string') ? v : (v + '')
    if(s.indexOf('0x') != 0 && s.indexOf('0X') != 0) return s
    let hex = s.substring(2)
    if(hex.length % 2 != 0) return s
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
    let limit = (maxhex || 64) * 2
    return '0x' + (hex.length > limit ? hex.substring(0, limit) + '…' : hex)
}

function hexBytesLen(v) {
    let s = (v || '') + ''
    if(s.indexOf('0x') != 0 && s.indexOf('0X') != 0) return 0
    return parseInt((s.length - 2) / 2)
}

// Server-built muted HAC note html ("(12.5) / (≈0.32) / (<0.01)", span.hnote)
// for a value in wire "mantissa:unit" form or raw mantissa integer form;
// '' when the value is neither (e.g. SAT amounts — no note by design).
function rawNote(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim()
    let note = ''
    if(/^\d+:\d+$/.test(s)) note = amount.wireNote(s)
    else if(/^\d+$/.test(s)) note = amount.mantissaNote(s)
    // one space between the raw unit display and the note (spec: "ㄜx (≈y)")
    return note ? ' ' + note : ''
}

// Message/blob full content: shown bytes hard cap with an explicit
// "+N more bytes" tail (never silently truncated); printable byte runs
// render as text, everything else as hex.
const CONTENT_CAP = 4096 // bytes shown before the tail
const TITLE_CAP = 32768 // raw hex chars kept in the hover title

function moreBytesTail(shown, total) {
    let n = total - shown
    if(n <= 0) return ''
    let tmpl = (tex_trslang && tex_trslang.act_more_bytes) || '… +{n} more bytes'
    return ' ' + tmpl.replace('{n}', '' + n)
}

// Decode act.data of message(0x0401)/blob(0x0402) into a full-content row
// value: printable text (title carries the raw hex) or complete hex, both
// capped at CONTENT_CAP bytes with an explicit tail. null when malformed.
function fullContent(act) {
    let hex = ((act.data === undefined || act.data === null ? '' : act.data + '') + '').trim()
    if(hex.indexOf('0x') == 0 || hex.indexOf('0X') == 0) hex = hex.substring(2)
    if(hex.length == 0 || hex.length % 2 != 0 || /[^0-9a-fA-F]/.test(hex)) return null
    let total = parseInt(hex.length / 2)
    let shown = Math.min(total, CONTENT_CAP)
    let printable = true
    let text = ''
    for(let i = 0; i < shown * 2; i += 2) {
        let c = parseInt(hex.substr(i, 2), 16)
        if(c == 0x0a || c == 0x09 || (c >= 0x20 && c <= 0x7e)) {
            text += String.fromCharCode(c)
        }else{
            printable = false
            break
        }
    }
    let tail = moreBytesTail(shown, total)
    // the hover title always carries the exact raw hex
    let title = '0x' + hex.substring(0, TITLE_CAP) + (hex.length > TITLE_CAP ? '…' : '')
    let val = printable
        ? text + tail
        : '0x' + hex.substring(0, shown * 2) + tail
    return { printable, val, title }
}

function toThousandsStr(v) {
    try {
        return number.toThousands(v)
    }catch(e) {
        return v + ''
    }
}

// A1: hacash wire amount "mantissa:unit" (value = mantissa × 10^(unit-248))
// -> plain decimal HAC string, e.g. "1265415:238" -> "0.0001265415", "165:246" -> "1.65"
function hacAmountText(v) {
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

// A1: parse fee/average response into the reference fee display value.
// The endpoint returns the per-byte pricing purity and, when consumption > 0,
// `feasible` = settlement_amount(purity × consumption): the estimated fee of a
// consumption-sized transaction as a wire amount string. Null on any mismatch.
function feeRateInfo(res) {
    if(!res || typeof res !== 'object' || res.ret != 0) return null
    let fee_text = hacAmountText(res.feasible)
    if(!fee_text) return null
    return { fee_text }
}


// Display field builders ---------------------------------------------------
// field = { lk: lang key suffix, lt: plain label fallback, t: type, ... }
//   t: addr | ptraddr | dias | amt | num | str | hx | chn | lnk | ast

function fld(lk, t, v, opt) {
    return Object.assign({ lk, lt: lk, t, v }, opt || {})
}

function addrField(lk, v, main_address) {
    let p = addrptrfmt(v, main_address)
    if(p.ptr !== undefined) {
        return fld(lk, 'str', '#' + p.ptr)
    }
    if(p.main) {
        return fld(lk, 'main', '')
    }
    return fld(lk, 'addr', p.addr)
}

function diamondsField(lk, names) {
    let list = (names || '') + ''
    list = list.trim()
    if(!list) return fld(lk, 'str', '')
    return fld(lk, 'dias', list)
}

function amtField(lk, v, unit) {
    let f = fld(lk, 'amt', v, { unit: unit || '' })
    // muted "(≈0.32)"-style annotation for HAC wire amounts (raw unit display)
    if(unit == 'HAC') f.note = rawNote(v)
    return f
}

function numField(lk, v, unit) {
    return fld(lk, 'num', toThousandsStr(v) + (unit ? ' ' + unit : ''))
}

// TEX escrow HAC cell: exact decimal via the string-math util (never float
// division) plus the server-built muted annotation
function hacCellField(lk, mantissa) {
    // unified raw-unit presentation from the 1e-8 mantissa source; the
    // muted note is embedded in the combo text
    return fld(lk, 'amtn', amount.comboHtml(mantissa))
}


// action kind registry ------------------------------------------------------

const ACT_NAMES = {
    1: 'act_hac_trs', 13: 'act_hac_trs', 14: 'act_hac_trs',
    10: 'act_sat_trs', 11: 'act_sat_trs', 12: 'act_sat_trs',
    17: 'act_asset_trs', 18: 'act_asset_trs', 19: 'act_asset_trs',
    5: 'act_transfer_diamond', 6: 'act_transfer_diamond',
    7: 'act_transfer_diamond', 8: 'act_transfer_diamond',
    2: 'act_open_channel', 3: 'act_close_channel',
    4: 'act_mining_diamond',
    16: 'act_asset_create',
    22: 'act_tex_exec',
    25: 'act_ast_select', 26: 'act_ast_if',
    32: 'act_insc_push', 33: 'act_insc_clean', 34: 'act_insc_edit',
    35: 'act_insc_move', 36: 'act_insc_drop',
    40: 'act_contract_deploy', 41: 'act_contract_update',
    44: 'act_contract_maincall', 46: 'act_p2sh_prove',
    0x0401: 'act_message', 0x0402: 'act_blob',
    0x0411: 'act_chain_allow', 0x0412: 'act_height_scope',
    0x0413: 'act_balance_floor', 0x0414: 'act_required_signers',
    // legacy (pre-Istanbul mainnet) kinds
    9: 'act_lockbls_create', 15: 'act_lockbls_create',
    20: 'act_height_limit', 29: 'act_height_limit',
    30: 'act_chain_id', 23: 'act_chanassert', 24: 'act_chanassert',
    27: 'act_chanassert',
}

// tex cell labels: cell id -> key in the `transaction` language namespace.
// Mirrors the on-chain TexCell registry (protocol/src/codec/action/tex.rs):
// 1-8 pay/get escrow moves, 11-28 condition cells, 29-36 directed pay/get
// carrying an extra to/from address.
const TEX_CELLS = {
    1: 'tex_pay_hac', 2: 'tex_get_hac',
    3: 'tex_pay_sat', 4: 'tex_get_sat',
    5: 'tex_pay_hacd', 6: 'tex_get_hacd',
    7: 'tex_pay_asset', 8: 'tex_get_asset',
    11: 'tex_cond_hac_max', 12: 'tex_cond_hac_min', 13: 'tex_cond_hac_eq',
    14: 'tex_cond_sat_max', 15: 'tex_cond_sat_min', 16: 'tex_cond_sat_eq',
    17: 'tex_cond_diad_max', 18: 'tex_cond_diad_min', 19: 'tex_cond_diad_eq',
    20: 'tex_cond_asset_max', 21: 'tex_cond_asset_min', 22: 'tex_cond_asset_eq',
    23: 'tex_height_max', 24: 'tex_height_min', 25: 'tex_chain_id',
    26: 'tex_cond_diap_max', 27: 'tex_cond_diap_min', 28: 'tex_cond_diap_eq',
    29: 'tex_pay_hac', 30: 'tex_get_hac',
    31: 'tex_pay_sat', 32: 'tex_get_sat',
    33: 'tex_pay_hacd', 34: 'tex_get_hacd',
    35: 'tex_pay_asset', 36: 'tex_get_asset',
}
const TEX_CELLS_EN = {
    1: 'Pay HAC', 2: 'Get HAC', 3: 'Pay SAT', 4: 'Get SAT',
    5: 'Pay HACD', 6: 'Get HACD', 7: 'Pay Asset', 8: 'Get Asset',
    11: 'HAC Balance ≤', 12: 'HAC Balance ≥', 13: 'HAC Balance =',
    14: 'SAT Balance ≤', 15: 'SAT Balance ≥', 16: 'SAT Balance =',
    17: 'HACD Actual ≤', 18: 'HACD Actual ≥', 19: 'HACD Actual =',
    20: 'Asset ≤', 21: 'Asset ≥', 22: 'Asset =',
    23: 'Height ≤', 24: 'Height ≥', 25: 'Chain ID',
    26: 'HACD Projected ≤', 27: 'HACD Projected ≥', 28: 'HACD Projected =',
    29: 'Pay HAC', 30: 'Get HAC', 31: 'Pay SAT', 32: 'Get SAT',
    33: 'Pay HACD', 34: 'Get HACD', 35: 'Pay Asset', 36: 'Get Asset',
}
// transaction namespace of the language in use, filled by datas()
let tex_trslang = {}


function assetAmtText(ast) {
    if(!ast || typeof ast != 'object') return ''
    return '#' + ast.serial + ' × ' + toThousandsStr(ast.amount)
}

// One labeled display row per TEX cell (structured cells view). HAC amounts
// go through the string-math util with the muted note attached server-side;
// directed cells (29-36) emit a follow-up To/From address row.
function texCellRows(act, main_address, F) {
    for(let i in act.cells) {
        let c = act.cells[i]
        if(!c || typeof c != 'object') continue
        let cid = parseInt(c.cellid || 0)
        let key = TEX_CELLS[cid]
        let lk = key || 'tex_cell'
        let lt = key ? (tex_trslang[key] || TEX_CELLS_EN[cid]) : ('Cell ' + cid)
        let f = null
        if(c.haczhu != undefined) {
            f = hacCellField(lk, c.haczhu)
        }else if(c.satnum != undefined) {
            f = numField(lk, c.satnum, 'SAT')
        }else if(c.satoshi != undefined) {
            f = numField(lk, c.satoshi, 'SAT')
        }else if(c.dianum != undefined) {
            f = numField(lk, c.dianum, 'HACD')
        }else if(c.diamond != undefined) {
            f = numField(lk, c.diamond, 'HACD')
        }else if(c.diamonds != undefined) {
            f = diamondsField(lk, c.diamonds)
        }else if(c.asset != undefined) {
            f = fld(lk, 'str', assetAmtText(c.asset))
        }else if(c.height != undefined) {
            f = fld(lk, 'num', '#' + toThousandsStr(c.height))
        }else if(c.chainid != undefined) {
            f = fld(lk, 'str', '' + c.chainid)
        }
        if(f) {
            f.lt = lt
            F.push(f)
        }
        let dir = c.to !== undefined ? 'to' : (c.from !== undefined ? 'from' : '')
        if(dir) {
            let df = addrField('tex_dir_' + dir, c[dir], main_address)
            df.lt = tex_trslang['tex_dir_' + dir] || (dir == 'to' ? 'To' : 'From')
            F.push(df)
        }
    }
}

// kinds whose structured details open by default: transfers (HAC/SAT/asset/
// diamond), channel open/close, diamond mint, asset create, Deploy / Update /
// MainCall / P2SH, and address-carrying guards (balance floor, signers).
// TEX (22/23) is flagged inside its branch; message/blob, pure-conditional
// guards (chain allow / height scope), AST and legacy kinds stay collapsed.
const OPEN_DEFAULT = new Set([
    1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 16, 17, 18, 19,
    40, 41, 44, 46, 0x0413, 0x0414,
])

// build display structure for one action
// CX: page-level lazy-code collector {map, n: top-level action index} (nullable)
function buildDisplay(one, main_address, trsinfo, depth, CX) {
    depth = depth || 0
    let act = one
    let k = parseInt(act.kind || 0)
    let dsp = {
        kind: k,
        name: ACT_NAMES[k] || '',
        fields: [],
        children: null,
        desc: act.description || '',
        open: false,
        role: '',
    }

    let F = dsp.fields

    // ---- HAC transfers (1/13/14) ----
    if(k == 1 || k == 13 || k == 14) {
        dsp.name = 'act_hac_trs'
        if(k == 1) F.push({ lk: 'act_payment_address', t: 'main', lt: '' })
        else F.push(addrField('act_payment_address', act.from, main_address))
        if(k == 13) F.push({ lk: 'act_received_address', t: 'main', lt: '' })
        else F.push(addrField('act_received_address', act.to, main_address))
        F.push(amtField('act_amount', act.hacash, 'HAC'))

    // ---- SAT transfers (10/11/12) ----
    }else if((k == 10 || k == 11 || k == 12) && act.satoshi != undefined) {
        dsp.name = 'act_sat_trs'
        if(k == 10) F.push({ lk: 'act_payment_address', t: 'main', lt: '' })
        else F.push(addrField('act_payment_address', act.from, main_address))
        if(k == 11) F.push({ lk: 'act_received_address', t: 'main', lt: '' })
        else F.push(addrField('act_received_address', act.to, main_address))
        F.push(amtField('act_amount', act.satoshi, 'SAT'))

    // ---- asset transfers (17/18/19) ----
    }else if(k == 17 || k == 18 || k == 19) {
        dsp.name = 'act_asset_trs'
        if(k == 17) F.push({ lk: 'act_payment_address', t: 'main', lt: '' })
        else F.push(addrField('act_payment_address', act.from, main_address))
        if(k == 18) F.push({ lk: 'act_received_address', t: 'main', lt: '' })
        else F.push(addrField('act_received_address', act.to, main_address))
        F.push(fld('act_asset', 'str', assetAmtText(act.asset)))

    // ---- diamond transfers (5/6/7/8) ----
    }else if(k == 5 || k == 6 || k == 7 || k == 8) {
        dsp.name = 'act_transfer_diamond'
        let names = act.diamonds || act.diamond || ''
        let cnt = (names && typeof names == 'string') ? diamondCount(names) : 1
        F.push(numField('act_count', cnt, 'HACD'))
        F.push(diamondsField('act_diamond_value', names))
        if(k == 5 || k == 7) F.push({ lk: 'act_diamond_from_address', t: 'main', lt: '' })
        else F.push(addrField('act_diamond_from_address', act.from, main_address))
        if(k == 6 || k == 8) F.push({ lk: 'act_diamond_to_address', t: 'main', lt: '' })
        else F.push(addrField('act_diamond_to_address', act.to, main_address))

    // ---- channel open (2) ----
    }else if(k == 2) {
        dsp.name = 'act_open_channel'
        F.push(fld('act_channel_id', 'chn', act.channel_id))
        let lb = act.left_bill || {}
        , rb = act.right_bill || {}
        F.push(addrField('act_addr', act.left_addr || lb.address, main_address))
        F.push(amtField('act_amt', act.left_amt != undefined ? act.left_amt : lb.amount, 'HAC'))
        F.push(addrField('act_addr', act.right_addr || rb.address, main_address))
        F.push(amtField('act_amt', act.right_amt != undefined ? act.right_amt : rb.amount, 'HAC'))

    // ---- channel close (3) ----
    }else if(k == 3 || (k == 12 && act.channel_id)) {
        dsp.name = 'act_close_channel'
        F.push(fld('act_channel_id', 'chn', act.channel_id))

    // ---- diamond mint (4) ----
    }else if(k == 4) {
        dsp.name = 'act_mining_diamond'
        let d = act.d || {}
        let name = act.name || d.diamond
        let miner = act.miner || d.address
        F.push(fld('act_diamond_value', 'dia', name))
        if(d.number != undefined) F.push(numField('act_diamond_number', d.number))
        F.push(addrField('act_diamond_reward_address', miner, main_address))
        if(d.custom_message) {
            // X2: the custom message is attacker-supplied on-chain text; bytesReadable
            // only decodes hex to printable chars, so its output still needs escaping
            F.push(fld('act_diamond_message', 'str', escapeHtml(bytesReadable(d.custom_message, 16))))
        }

    // ---- asset create (16) ----
    }else if(k == 16) {
        dsp.name = 'act_asset_create'
        let mt = act.metadata || {}
        if(mt.serial != undefined && /^\d+$/.test(mt.serial + '')) {
            // raw serial (matches home #assets table and /asset/ detail page), linked to the asset page
            F.push(fld('act_asset_serial', 'ast', mt.serial, { href: mt.serial }))
        }else{
            F.push(numField('act_asset_serial', mt.serial))
        }
        F.push(fld('act_asset_ticket', 'str', escapeHtml(bytesReadable(mt.ticket, 24))))
        F.push(fld('act_asset_name', 'str', escapeHtml(bytesReadable(mt.name, 24))))
        F.push(numField('act_asset_supply', mt.supply))
        F.push(numField('act_asset_decimal', mt.decimal))
        F.push(addrField('act_asset_issuer', mt.issuer, main_address))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))

    // ---- tex cell execute (22, new) / tex cell repeat (23, new) ----
    }else if(k == 22 && act.cells) {
        dsp.name = 'act_tex_exec'
        dsp.open = true
        F.push(addrField('act_tex_addr', act.addr, main_address))
        texCellRows(act, main_address, F)
        let sg = act.sign || {}
        if(sg.publickey) F.push(fld('act_tex_signer', 'hx', sg.publickey))

    }else if(k == 23 && act.cells && act.times != undefined) {
        // TexCellRepeat: same cells as kind 22, applied `times` times by one
        // signature over addr || cells (protocol/src/codec/action/tex.rs)
        dsp.name = 'act_tex_repeat'
        dsp.open = true
        F.push(numField('act_tex_times', act.times))
        F.push(addrField('act_tex_addr', act.addr, main_address))
        texCellRows(act, main_address, F)
        let sg = act.sign || {}
        if(sg.publickey) F.push(fld('act_tex_signer', 'hx', sg.publickey))

    // ---- channel assert (22/23/24/27 legacy pre-Istanbul shapes) ----
    }else if(k == 22 || k == 23 || k == 24 || k == 27) {
        dsp.name = 'act_chanassert'
        if(act.channel_id) F.push(fld('act_channel_id', 'chn', act.channel_id))
        if(!dsp.name) dsp.name = ''
        if(act.assert_address || act.assert_bill) {
            F.push(addrField('act_chanassert_addr', act.assert_address || (act.assert_bill || {}).address, main_address))
        }
        if(act.bill_number != undefined) F.push(numField('act_chanassert_billno', act.bill_number))

    // ---- AST select / if (25/26) ----
    }else if(k == 25 || k == 26) {
        dsp.name = k == 25 ? 'act_ast_select' : 'act_ast_if'
        let kids = []
        if(k == 25) {
            F.push(numField('act_ast_range', (act.exe_min || 0) + ' ~ ' + (act.exe_max || 0)))
            for(let i in (act.actions || [])) {
                kids.push(act.actions[i])
            }
        }else{
            // tag each branch's children so the flattened rows show which
            // side (cond / if / else) they came from
            let pushRole = (list, role) => {
                list = list || []
                for(let i in list) {
                    let c = list[i]
                    if(c && typeof c == 'object') c.__role = role
                    kids.push(c)
                }
            }
            pushRole((act.cond || {}).actions, 'cond')
            pushRole((act.br_if || {}).actions, 'brif')
            pushRole((act.br_else || {}).actions, 'brelse')
        }
        if(depth < 4) {
            dsp.children = []
            for(let i in kids) {
                dsp.children.push(normalizeAction(kids[i], main_address, trsinfo, depth + 1, CX, -1))
            }
        }

    // ---- inscriptions (32~36) ----
    }else if(k == 32) {
        dsp.name = 'act_insc_push'
        F.push(diamondsField('act_diamond_value', act.diamonds))
        F.push(fld('act_insc_content', 'str', escapeHtml(bytesReadable(act.engraved_content, 48))))
        if(act.engraved_type != undefined) F.push(numField('act_insc_type', act.engraved_type))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
    }else if(k == 33) {
        dsp.name = 'act_insc_clean'
        F.push(diamondsField('act_diamond_value', act.diamonds))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
    }else if(k == 34) {
        dsp.name = 'act_insc_edit'
        F.push(fld('act_diamond_value', 'dia', act.diamond))
        F.push(numField('act_insc_index', act.index))
        F.push(fld('act_insc_content', 'str', escapeHtml(bytesReadable(act.engraved_content, 48))))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
    }else if(k == 35 && act.from_diamond) {
        dsp.name = 'act_insc_move'
        F.push(fld('act_diamond_from', 'dia', act.from_diamond))
        F.push(fld('act_diamond_to', 'dia', act.to_diamond))
        F.push(numField('act_insc_index', act.index))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
    }else if(k == 36) {
        dsp.name = 'act_insc_drop'
        F.push(fld('act_diamond_value', 'dia', act.diamond))
        F.push(numField('act_insc_index', act.index))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))

    // ---- contract deploy (40) ----
    }else if(k == 40) {
        dsp.name = 'act_contract_deploy'
        if(trsinfo && trsinfo.contract_address) {
            // contract address links to the contract detail page
            F.push(fld('act_contract_address', 'ctr', trsinfo.contract_address))
        }
        F.push(numField('act_contract_nonce', act.nonce))
        let argv = act.construct_argv
        if(argv && hexBytesLen(argv) > 0) {
            F.push(fld('act_contract_argv', 'hx', argv, { title: argv }))
            F.push(numField('act_contract_argv_size', hexBytesLen(argv), 'Bytes'))
        }
        if(act.marks && hexBytesLen(act.marks) > 0) F.push(fld('act_contract_marks', 'hx', act.marks))
        let c = act.contract || {}
        // libraries / inherits as /contract/ links (protocol caps keep lists small)
        for(let i in (c.library || [])) {
            let a = addrfmt(c.library[i], '')
            if(a) F.push(fld('act_contract_library', 'ctr', a))
        }
        for(let i in (c.inherit || [])) {
            let a = addrfmt(c.inherit[i], '')
            if(a) F.push(fld('act_contract_inherit', 'ctr', a))
        }
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
        // per-function code list (server-side sdk extraction from the tx body;
        // empty on degradation — description stays unaffected)
        if(act.__cx_funcs) {
            dsp.funcs = act.__cx_funcs
            delete act.__cx_funcs
        }

    // ---- contract update (41) ----
    }else if(k == 41) {
        dsp.name = 'act_contract_update'
        let ca = addrptrfmt(act.address, main_address)
        if(ca.ptr !== undefined) {
            F.push(fld('act_contract_address', 'str', '#' + ca.ptr))
        }else if(ca.main) {
            F.push({ lk: 'act_contract_address', t: 'main', lt: '' })
        }else{
            // contract address links to the contract detail page
            F.push(fld('act_contract_address', 'ctr', ca.addr))
        }
        let e = act.edit || {}
        if(e.new_revision != undefined) F.push(numField('act_contract_revision', e.new_revision))
        // library / inherit additions and index replacements as contract links
        for(let i in (e.library_add || [])) {
            let a = addrfmt(e.library_add[i], '')
            if(a) F.push(fld('act_contract_library_add', 'ctr', a))
        }
        for(let i in (e.library_replace_at || [])) {
            let r = e.library_replace_at[i]
            let a = r && addrfmt(r.addr, '')
            if(a) F.push(fld('act_contract_library_re', 'ctr', '#' + (r.idx == undefined ? '?' : r.idx) + ' → ' + a, { href: a }))
        }
        for(let i in (e.inherit_add || [])) {
            let a = addrfmt(e.inherit_add[i], '')
            if(a) F.push(fld('act_contract_inherit_add', 'ctr', a))
        }
        for(let i in (e.inherit_replace_at || [])) {
            let r = e.inherit_replace_at[i]
            let a = r && addrfmt(r.addr, '')
            if(a) F.push(fld('act_contract_inherit_re', 'ctr', '#' + (r.idx == undefined ? '?' : r.idx) + ' → ' + a, { href: a }))
        }
        if(act.marks && hexBytesLen(act.marks) > 0) F.push(fld('act_contract_marks', 'hx', act.marks))
        F.push(amtField('act_protocol_cost', act.protocol_cost, 'HAC'))
        // new/changed functions carried by the edit (same extraction as deploy)
        if(act.__cx_funcs) {
            dsp.funcs = act.__cx_funcs
            delete act.__cx_funcs
        }

    // ---- contract main call (44) ----
    }else if(k == 44) {
        dsp.name = 'act_contract_maincall'
        F.push(numField('act_contract_codeconf', act.codeconf))
        F.push(numField('act_contract_codesize', hexBytesLen(act.codes), 'Bytes'))
        let ct = parseInt(act.codeconf || 0)
        if(CODE_TYPE_NAMES[ct] !== undefined) {
            F.push(fld('act_contract_codetype', 'str', CODE_TYPE_NAMES[ct]))
        }
        // lazy client-side decompile area (browser sdk bridge, expands on click)
        let hex = normHex(act.codes)
        if(hex && CX) {
            let ck = cxKey(CX, 'c')
            dsp.code = { ck: ck, ct: ct, ctname: CODE_TYPE_NAMES[ct] || '', size: hex.length / 2 }
            CX.map[ck] = { ct: ct, hex: hex }
        }

    // ---- p2sh prove (46) ----
    }else if(k == 46) {
        dsp.name = 'act_p2sh_prove'
        F.push(numField('act_contract_codeconf', act.codeconf))
        if(CODE_TYPE_NAMES[parseInt(act.codeconf || 0)] !== undefined) {
            F.push(fld('act_contract_codetype', 'str', CODE_TYPE_NAMES[parseInt(act.codeconf || 0)]))
        }
        // library addresses as /contract/ links
        for(let i in (act.adrlibs || [])) {
            let a = addrfmt(act.adrlibs[i], '')
            if(a) F.push(fld('act_p2sh_adrlib', 'ctr', a))
        }
        let wit = normHex(act.argvkey)
        if(wit) {
            F.push(fld('act_p2sh_argvkey', 'hx', '0x' + wit, { title: '0x' + wit }))
            F.push(numField('act_p2sh_argvsize', wit.length / 2, 'Bytes'))
        }
        for(let i in (act.merkels || [])) {
            let m = act.merkels[i] || {}
            let mh = normHex(m.hash)
            if(!mh) continue
            let posi = (m.posi === 1 || m.posi === '1') ? 'R' : 'L'
            F.push(fld('act_p2sh_merkel', 'str', posi + ' 0x' + mh))
        }
        F.push(numField('act_p2sh_locksize', hexBytesLen(act.lockbox), 'Bytes'))
        // lockbox decompile area (plain code bytes, same lazy client bridge)
        let lbhex = normHex(act.lockbox)
        if(lbhex && CX) {
            let ct = parseInt(act.codeconf || 0)
            let ck = cxKey(CX, 'l')
            dsp.code = { ck: ck, ct: ct, ctname: CODE_TYPE_NAMES[ct] || '', size: lbhex.length / 2 }
            CX.map[ck] = { ct: ct, hex: lbhex }
        }

    // ---- message / blob (0x0401 / 0x0402) ----
    }else if(k == 0x0401) {
        dsp.name = 'act_message'
        let c = fullContent(act)
        if(c) {
            let f = c.printable
                // printable bytes: full text, raw hex kept in the hover title
                ? fld('act_message_data', 'str', escapeHtml(c.val), c.title ? { title: escapeHtml(c.title) } : {})
                // any non-printable byte: complete hex (capped with a tail)
                : fld('act_message_data', 'hx', c.val, c.title ? { title: escapeHtml(c.title) } : {})
            F.push(f)
        }else{
            // malformed data: keep the legacy readable preview
            F.push(fld('act_message_data', 'str', escapeHtml(bytesReadable(act.data, 64))))
        }
    }else if(k == 0x0402) {
        dsp.name = 'act_blob'
        F.push(numField('act_blob_size', hexBytesLen(act.data), 'Bytes'))
        let c = fullContent(act)
        if(c) {
            F.push(fld('act_blob_data', 'hx', c.val, c.title ? { title: escapeHtml(c.title) } : {}))
        }else{
            // malformed data: keep the legacy 128-char preview
            F.push(fld('act_blob_preview', 'hx', (act.data || '').replace(/^0[xX]/, '').substring(0, 128)))
        }

    // ---- guards (0x0411 ~ 0x0414) ----
    }else if(k == 0x0411) {
        dsp.name = 'act_chain_allow'
        let chs = act.chains || []
        if(typeof chs == 'string') chs = chs.split(',').filter(Boolean).map(Number)
        F.push(fld('act_chain_list', 'str', escapeHtml(chs.join(', '))))
    }else if(k == 0x0412) {
        dsp.name = 'act_height_scope'
        let end = act.end || act.end_height || 0
        F.push(numField('act_height_range', (act.start || act.start_height || 0) + ' ~ ' + (end == 0 ? '∞' : end)))
    }else if(k == 0x0413) {
        dsp.name = 'act_balance_floor'
        F.push(addrField('act_addr', act.addr, main_address))
        if(act.hacash && parseFloat(act.hacash) > 0) F.push(amtField('act_amount', act.hacash, 'HAC'))
        if(act.satoshi > 0) F.push(amtField('act_amount', act.satoshi, 'SAT'))
        if(act.diamond > 0) F.push(numField('act_count', act.diamond, 'HACD'))
        let asts = act.assets || []
        if(asts.length) {
            F.push(fld('act_asset', 'str', escapeHtml(asts.map(assetAmtText).join('； '))))
        }
    }else if(k == 0x0414) {
        dsp.name = 'act_required_signers'
        let sgs = act.signers || []
        for(let i in sgs) {
            F.push(addrField('act_chanassert_addr', sgs[i], main_address))
        }
        if(!sgs.length) F.push(numField('act_count', 0))

    // ---- legacy kinds (pre-Istanbul data on mainnet) ----
    }else if(k == 9 || (k == 15 && act.lockbls_id)) {
        dsp.name = 'act_lockbls_create'
        if(act.lockbls_id) F.push(fld('act_lockbls_id', 'str', escapeHtml(act.lockbls_id)))
        if(act.amount != undefined) F.push(amtField('act_lockbls_create_amount', act.amount, 'HAC'))
    }else if(k == 10 && act.lockbls_id) {
        dsp.name = 'act_lockbls_release'
        F.push(fld('act_lockbls_id', 'str', escapeHtml(act.lockbls_id)))
        if(act.amount != undefined) F.push(amtField('act_lockbls_release_amount', act.amount, 'HAC'))
    }else if((k == 20 || k == 29) && (act.start != undefined || act.start_height != undefined)) {
        dsp.name = 'act_height_limit'
        F.push(numField('act_height_range', (act.start_height || act.start || 0) + ' ~ ' + (act.end_height || act.end || 0)))
    }else if(k == 30 && act.chain_id != undefined) {
        dsp.name = 'act_chain_id'
        F.push(numField('act_chain_list', act.chain_id))
    }else if(k == 35 && act.trs_no != undefined) {
        dsp.name = 'act_btcmove'
        F.push(numField('act_btcmove_trsno', act.trs_no))
        if(act.btc_num != undefined) F.push(numField('act_btcmove_btcnum', act.btc_num, 'BTC'))
        if(act.hac_subsidy != undefined) {
            // amtField (not numField) so the raw-unit value carries the muted
            // HAC note like every other HAC amount on this page
            F.push(amtField('act_btcmove_hacsubsidy', act.hac_subsidy, 'HAC'))
        }
        if(act.lockbls_id) F.push(fld('act_btcmove_lockbls', 'str', escapeHtml(act.lockbls_id)))
        F.push(addrField('act_btcmove_address', act.address, main_address))
    }

    if(OPEN_DEFAULT.has(k)) dsp.open = true

    return dsp
}


function normalizeAction(one, main_address, trsinfo, depth, CX, idx) {
    // {action: {...}, description: "..."} wrapper when node descriptions requested
    let desc = ''
    if(one && typeof one == 'object' && one.action && typeof one.action == 'object') {
        desc = one.description || ''
        one = one.action
    }
    let act = Object.assign({}, one || {})
    let k = parseInt(act.kind || 0)

    // legacy address/amount normalization (kept from the original explorer)
    if(k == 1) {
        act.to = addrfmt(act.to, main_address)
    }else if(k == 13) {
        act.from = addrfmt(act.from, main_address)
    }else if(k == 14) {
        act.from = addrfmt(act.from, main_address)
        act.to = addrfmt(act.to, main_address)
    }else if(k == 10) {
        act.to = addrfmt(act.to, main_address)
    }else if(k == 11) {
        act.from = addrfmt(act.from, main_address)
    }else if(k == 12) {
        act.from = addrfmt(act.from, main_address)
        act.to = addrfmt(act.to, main_address)
    }else if(k == 5) {
        act.to = addrfmt(act.to, main_address)
        act.diamonds = act.diamonds || act.diamond || ''
        act.diamond = 1
    }else if(k == 6 || k == 7 || k == 8) {
        if(k == 6) {
            act.from = addrfmt(act.from, main_address)
            act.to = addrfmt(act.to, main_address)
        }else if(k == 7) {
            act.to = addrfmt(act.to, main_address)
        }else{
            act.from = addrfmt(act.from, main_address)
        }
        act.diamonds = act.diamonds || ''
        act.diamond = act.diamond || diamondCount(act.diamonds)
    }else if(k == 2) {
        if(act.left_bill) {
            act.left_addr = act.left_addr || addrfmt(act.left_bill.address, '')
            act.left_amt = act.left_amt || act.left_bill.amount || ''
        }
        if(act.right_bill) {
            act.right_addr = act.right_addr || addrfmt(act.right_bill.address, '')
            act.right_amt = act.right_amt || act.right_bill.amount || ''
        }
    }else if(k == 4) {
        if(act.d) {
            act.name = act.name || act.d.diamond
            act.miner = act.miner || act.d.address
        }
    }else if(k == 22 || k == 23 || k == 24 || k == 27) {
        if(!act.assert_address && act.assert_bill) {
            act.assert_address = addrfmt(act.assert_bill.address, '')
        }
        if(!act.bill_number && act.assert_bill_auto_number != undefined) {
            act.bill_number = act.assert_bill_auto_number
        }
    }else if(k == 29) {
        act.start_height = act.start_height || act.start
        act.end_height = act.end_height || act.end
    }

    act.dsp = buildDisplay(act, main_address, trsinfo, depth || 0, CX && { map: CX.map, n: idx })
    // AST branch role tag (cond / brif / brelse) set by the parent AstIf
    if(act.__role) {
        act.dsp.role = act.__role
        delete act.__role
    }
    if(desc && !act.dsp.desc) act.dsp.desc = desc
    if(act.dsp.desc) act.dsp.desc = escapeHtml(act.dsp.desc)
    return act
}

// Human-friendly tx summary built from the TOP-LEVEL actions only (before
// AST child flattening), so a single top-level MainCall that expands into many
// nested rows is still summarized as one action. Labels come from the
// `transaction` language namespace in use; repeated labels collapse so a plain
// multi-output HAC transfer reads "HAC Pay" rather than "HAC Pay + HAC Pay".
function buildTxSummary(acts, type) {
    let tl = tex_trslang || {}
    let total = acts.length
    let text = ''
    if(total > 0) {
        let labels = []
        let allKnown = true
        for(let i = 0; i < total; i++) {
            let d = acts[i] && acts[i].dsp
            let name = (d && d.name) || ''
            let label = name ? (tl[name] || '') : ''
            if(!label) {
                allKnown = false
                continue
            }
            if(labels.indexOf(label) < 0) labels.push(label)
        }
        if(total == 1) {
            text = labels.length ? labels[0] : (tl.act_other || '')
        }else if(allKnown && labels.length > 0) {
            text = labels.slice(0, 3).join(' + ')
            if(labels.length > 3) {
                // the three shown labels each stand for one top-level action;
                // every other action is covered by the truncation tail
                let more = (tl.trs_more_actions || '+{n} more').replace('{n}', '' + (total - 3))
                text += ' ' + more
            }
        }else{
            let multi = tl.trs_multi_action || 'Multi-action ({n})'
            text = multi.replace('{n}', '' + total)
        }
    }
    let suffix = ''
    if(type !== undefined && type !== null && (type + '').trim() !== '') {
        let pt = tl.trs_protocol_type || '(protocol type {n})'
        suffix = pt.replace('{n}', '' + type)
    }
    return { text: escapeHtml(text), suffix: escapeHtml(suffix) }
}

function normalizeTxDesc(txdesc, CX) {
    if(!txdesc) {
        return null
    }
    let out = Object.assign({}, txdesc)
    let main_address = out.main_address || ''
    if(out.pending && !out.block) {
        out.block = {
            height: 0,
            timestamp: out.timestamp || 0,
        }
    }
    // array-guard: a malformed/partial upstream payload must not throw here
    let acts = (Array.isArray(out.actions) ? out.actions : []).map((one, i) => normalizeAction(one, main_address, out, 0, CX, i))
    // summary reflects the top-level action list before nested AST rows flatten
    let sm = buildTxSummary(acts, out.type)
    out.trs_summary_text = sm.text
    out.trs_summary_suffix = sm.suffix
    // flatten AST nested child actions into indent rows
    let flat = []
    let walk = function(list, depth) {
        for(let i in list) {
            let one = list[i]
            one._depth = depth
            flat.push(one)
            let kids = (one.dsp && one.dsp.children) || []
            if(kids.length) walk(kids, depth + 1)
        }
    }
    walk(acts, 0)
    out.actions = flat
    return out
}



    
exports.components = [
    'html',
    'header',

    'tx',

    'footer',
    'tail',
]


exports.datas = async function(cnf, ctx)
{
    // tex cell labels follow the language in use
    tex_trslang = (ctx.lang && ctx.lang.data && ctx.lang.data.transaction) || {}
    // 
    let hx = ctx.params.hx;
    // params
    let qps = {
        hash: hx,
        action: true,
        description: true, // node canonical description for every action kind
    }
    // confirmed transactions are immutable, so the raw upstream response is
    // cached under the raw hash for 10 minutes. Pending (and not-found)
    // responses carry no `block` marker and canCache keeps them out of the
    // cache: every pending lookup goes straight to the node. Rejections
    // still flow into the existing catch below (upstream unavailable
    // (connection error / timeout / non-json) degrades to null so the page
    // renders its not-found UI with HTTP 200, never a 500)
    let txdesc = await upcache.getOrLoad('tx:' + hx, 600, () => fullnode.query('transaction', qps), {
        canCache: res => !!(res && res.block), // confirmed transactions only
    }).catch(e => {
        console.log('[tx] fullnode transaction unavailable, not-found fallback:', e && e.message || e)
        return null
    });
    // console.log(txdesc)
    let CX = null;
    if(!txdesc || (!txdesc.block && !txdesc.pending)) {
        txdesc = null // not find
    }else{
        // deploy(40)/update(41) function code lives only in the raw tx body
        // (the node action JSON strips code_stuff) — extract it here so the
        // page can offer per-function lazy decompile; any failure just means
        // no code section (description and other fields stay untouched)
        let rawacts = Array.isArray(txdesc.actions) ? txdesc.actions : [];
        let hasContractCode = rawacts.some(one => {
            let a = one && (one.action || one);
            let k = parseInt((a && a.kind) || 0);
            return k == 40 || k == 41;
        });
        CX = { map: {}, n: 0 };
        if(hasContractCode) {
            await extractContractCode(hx, txdesc, CX);
        }
        txdesc = normalizeTxDesc(txdesc, CX)
    }

    // A1: chain head + reference fee rate for existing transactions only.
    // Both queries run in parallel; any failure (upstream hiccup, bad body)
    // degrades that value to null so the page renders without error.
    let latest = null
    , feerate = null
    , confirmations = null
    if(txdesc) {
        let res = await Promise.all([
            fullnode.query('latest').catch(e => null),
            fullnode.query('fee/average', { consumption: 200 }).catch(e => null),
        ])
        latest = (res[0] && res[0].ret == 0 && res[0].height > 0) ? res[0] : null
        feerate = feeRateInfo(res[1])
        if(latest && txdesc.block && txdesc.block.height > 0) {
            let conf = latest.height - txdesc.block.height + 1
            if(conf > 0) confirmations = conf
        }
    }

    // the raw path segment is echoed back in the crumb and <title>
    let hx_esc = escapeHtml(hx)

    // client-side strings for the lazy decompile areas, taken from the
    // language in use (injected with the code map as one JSON payload;
    // "<" escaped so the json script tag can never be broken out of)
    let tl = (ctx.lang && ctx.lang.data && ctx.lang.data.transaction) || {}
    let codesPayload = {
        i: {
            loading: tl.act_code_loading || 'Decompiling…',
            bridge_loading: tl.act_code_bridge_loading || 'Loading decompiler…',
            loading_cache: tl.act_code_loading_cache || 'Loading decompiler from cache…',
            downloading: tl.act_code_downloading || 'Loading decompiler {pct}% ({loaded} / {total})',
            downloading_nopct: tl.act_code_downloading_nopct || 'Loading decompiler ({loaded})',
            initializing: tl.act_code_initializing || 'Initializing decompiler…',
            more: tl.act_code_more || 'Load more',
            degrade: tl.act_code_degrade || 'Decompile unavailable — raw code hex shown',
            load_failed: tl.act_code_load_failed || 'Failed to load decompiler — raw code hex shown',
            retry: tl.act_code_retry || 'Retry',
            rv64: tl.act_code_rv64 || 'RV64IM code: raw hex only (disassembly not supported yet)',
            bytes: tl.act_code_bytes || '{n} bytes',
        },
        m: CX ? CX.map : {},
    }
    let codes_json = JSON.stringify(codesPayload).replace(/</g, '\\u003c')

    let pdata = {
        hx: hx_esc,
        title: hx_esc + " - Tx",
        codes_json: codes_json,
        toThousands: number.toThousands,
        trsinfo: txdesc,
        confirmations: confirmations,
        feerate: feerate,
        // muted HAC annotations for the raw-unit fee rows (wire amounts)
        fee_combo: txdesc ? amount.comboHtml(txdesc.fee) : '',
        fee_got_combo: txdesc ? amount.comboHtml(txdesc.fee_got) : '',
        splitdias(ds) {
            ds = (ds || '') + ''
            let res = [];
            for(let i=0;i<ds.length; i+=6) {
                res.push(ds.substring(i, i+6))
            }
            return res.join(', ')
        }
    }

    return pdata;
}

    
