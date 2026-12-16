const fullnode = koappx.model('fullnode');

const TXID_RE = /^[0-9a-fA-F]{64}$/;

// chain base58-ish address string from a raw string or {address}/{addr} object
function extractAddr(v) {
    if(typeof v == 'string') {
        let s = v.trim();
        return s;
    }
    if(v && typeof v == 'object' && !Array.isArray(v)) {
        if(typeof v.address == 'string') return v.address.trim();
        if(typeof v.addr == 'string') return v.addr.trim();
    }
    return '';
}

function normAddrList(list) {
    if(!Array.isArray(list)) return [];
    let out = [];
    for(let i = 0; i < list.length; i++) {
        let a = extractAddr(list[i]);
        if(a) out.push(a);
    }
    return out;
}

function normReplaceAt(list) {
    if(!Array.isArray(list)) return [];
    let out = [];
    for(let i = 0; i < list.length; i++) {
        let r = list[i];
        if(!r || typeof r != 'object' || Array.isArray(r)) continue;
        let rawIdx = r.idx;
        let idx = NaN;
        if(typeof rawIdx == 'number') {
            idx = rawIdx;
        }else if(typeof rawIdx == 'string' && /^\d+$/.test(rawIdx.trim())) {
            idx = parseInt(rawIdx.trim(), 10);
        }
        if(!Number.isInteger(idx) || idx < 0) continue;
        let addr = extractAddr(r.addr !== undefined ? r.addr : r.address);
        if(!addr) continue;
        out.push({ idx: idx, addr: addr });
    }
    return out;
}

// fncnf bit 0x80 = external (vm FnConf::External); accepts int or "0x80" hex
// (mirrors app/viewer/tx.js funcExternal)
function normHex(v) {
    let s = (v === undefined || v === null ? '' : v + '').trim();
    if(s.indexOf('0x') == 0 || s.indexOf('0X') == 0) s = s.substring(2);
    return /^[0-9a-fA-F]*$/.test(s) ? s.toLowerCase() : '';
}

function funcExternal(v) {
    if(v === undefined || v === null) return false;
    if(typeof v == 'number') return (v & 128) != 0;
    let s = (v + '').trim();
    if(/^\d+$/.test(s)) return (parseInt(s) & 128) != 0;
    let hex = normHex(s);
    if(hex.length > 0 && hex.length <= 2) return (parseInt(hex, 16) & 128) != 0;
    return false;
}

function normSign(v) {
    if(typeof v == 'string') return v;
    if(typeof v == 'number' || typeof v == 'boolean') return String(v);
    return '';
}

function normFuncs(list) {
    if(!Array.isArray(list)) return [];
    let out = [];
    for(let i = 0; i < list.length; i++) {
        let f = list[i];
        if(!f || typeof f != 'object' || Array.isArray(f)) continue;
        out.push({
            sign: normSign(f.sign),
            external: funcExternal(f.fncnf),
        });
    }
    return out;
}

// collect kind 41 actions from top-level/nested action containers only
// (never descends into code_stuff / pmdf / arbitrary blobs)
function findKind41(actions, out, depth) {
    if(!Array.isArray(actions) || depth > 8) return;
    for(let i = 0; i < actions.length; i++) {
        let item = actions[i];
        if(!item || typeof item != 'object') continue;
        let act = (item.action && typeof item.action == 'object') ? item.action : item;
        if(!act || typeof act != 'object') continue;
        if(parseInt(act.kind || 0) == 41) {
            out.push(act);
            if(out.length >= 1) return;
        }
        if(Array.isArray(act.actions)) findKind41(act.actions, out, depth + 1);
        if(out.length) return;
        if(act.cond && Array.isArray(act.cond.actions)) findKind41(act.cond.actions, out, depth + 1);
        if(out.length) return;
        if(act.br_if && Array.isArray(act.br_if.actions)) findKind41(act.br_if.actions, out, depth + 1);
        if(out.length) return;
        if(act.br_else && Array.isArray(act.br_else.actions)) findKind41(act.br_else.actions, out, depth + 1);
        if(out.length) return;
    }
}

function buildChanges(act) {
    let edit = (act.edit && typeof act.edit == 'object') ? act.edit : {};
    let revision = null;
    if(edit.new_revision !== undefined && edit.new_revision !== null) {
        let n = typeof edit.new_revision == 'number'
            ? edit.new_revision
            : parseInt(edit.new_revision, 10);
        if(Number.isFinite(n)) revision = n;
    }
    let p = act.protocol_cost;
    let protocol_cost = (typeof p == 'string' || typeof p == 'number') ? p : '';
    let address = typeof act.address == 'string' ? act.address : '';
    let marks = typeof act.marks == 'string' ? act.marks : '';
    return {
        revision: revision,
        address: address,
        marks: marks,
        protocol_cost: protocol_cost,
        library_add: normAddrList(edit.library_add),
        library_replace_at: normReplaceAt(edit.library_replace_at),
        inherit_add: normAddrList(edit.inherit_add),
        inherit_replace_at: normReplaceAt(edit.inherit_replace_at),
        abstcalls: normFuncs(edit.abstcalls),
        userfuncs: normFuncs(edit.userfuncs),
        calcfuncs: normFuncs(edit.calcfuncs),
    };
}

function negNotFound(txid) {
    return { txid: txid, found: false, degraded: false, height: 0, address: '', changes: null };
}

function degradedResult(txid) {
    return { txid: txid, found: false, degraded: true, height: 0, address: '', changes: null };
}

module.exports = async function(cnf, ctx){

    let q = ctx.query || {};
    let txid = q.txid;
    if(txid === undefined || txid === null) {
        ctx.apiError('txid required');
        return;
    }
    if(typeof txid != 'string') {
        ctx.apiError('txid format invalid');
        return;
    }
    txid = txid.trim();
    if(!txid) {
        ctx.apiError('txid required');
        return;
    }
    if(txid.indexOf('0x') == 0 || txid.indexOf('0X') == 0) {
        txid = txid.substring(2);
    }
    if(!TXID_RE.test(txid)) {
        ctx.apiError('txid format invalid');
        return;
    }
    txid = txid.toLowerCase();

    let tx = null;
    try {
        tx = await fullnode.query('transaction', { hash: txid, action: true, description: true });
    } catch(e) {
        return ctx.apiData(degradedResult(txid));
    }

    if(!tx || typeof tx != 'object') {
        return ctx.apiData(degradedResult(txid));
    }
    if(tx.ret !== 0) {
        let err = tx.err || tx.error;
        if(typeof err == 'string' && /not found/i.test(err)) {
            return ctx.apiData(negNotFound(txid));
        }
        return ctx.apiData(degradedResult(txid));
    }

    let found = [];
    findKind41(tx.actions, found, 0);
    if(!found.length) {
        return ctx.apiData(negNotFound(txid));
    }

    let changes = buildChanges(found[0]);
    let height = 0;
    if(tx.block && tx.block.height !== undefined && tx.block.height !== null) {
        let h = parseInt(tx.block.height, 10);
        if(Number.isFinite(h) && h >= 0) height = h;
    }
    ctx.apiData({
        txid: txid,
        found: true,
        degraded: false,
        height: height,
        address: changes.address,
        main_address: typeof tx.main_address == 'string' ? tx.main_address : '',
        changes: changes,
    });
}
