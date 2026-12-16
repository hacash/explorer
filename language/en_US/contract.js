module.exports = {

    contract_title: "Contract",
    contract_intro: "Contract summary",

    address: "Address",
    deployer: "Deployer",
    deploy_height: "Deployed at Block",
    nonce: "Nonce",
    code_size: "Code Size",
    protocol_cost: "Protocol Cost",

    balance_title: "Address Balance",
    bal_hac: "HAC Amount",
    bal_sat: "BTC Amount",
    bal_dia: "Diamond Amount",

    call_count: "Call Count",
    call_times: " times",
    last_call: " times · last call at height {h}",

    updates_title: "Contract Updates",
    update_height: "Height",
    updater: "Updater",
    edit_size: "Update size",
    bytes: "Bytes",

    show_more: "Show More",
    load_ok: "load complete",
    empty: "No contract updates yet",
    degraded: "Index service temporarily unavailable, it will recover automatically",

    not_found: "Contract not found",

    // PH1 phase1: on-chain contract state (code card)
    code_title: "Contract Code",
    sto_no_record: "No deploy record in the explorer index; showing on-chain state only",
    sto_none: "No on-chain contract state for this address",
    sto_degraded: "Contract state service temporarily unavailable, it will recover automatically",
    sto_unavailable: "Contract state service temporarily unavailable; unable to confirm whether this address has a contract",
    view_address_page: "View address page",

    code_revision: "Revision",
    code_raw_size: "Raw Size",
    code_edition_hash: "Edition Hash",
    code_libraries: "Libraries",
    code_inherits: "Inherits",

    // contract state metas fields
    meta_vrsn: "Meta Version",
    meta_revision: "Meta Revision",
    meta_mark: "Mark",
    meta_mext: "Extension",

    abstcalls_title: "Abstract Calls",
    userfuncs_title: "User Functions",
    calcfuncs_title: "Calc Functions",
    external: "external",

    decompiling: "Decompiling…",
    // staged SDK load progress shown while a function is expanding
    sdk_loading: "Loading decompiler…",
    sdk_loading_cache: "Loading decompiler from cache…",
    sdk_downloading: "Loading decompiler {pct}% ({loaded} / {total})",
    sdk_downloading_nopct: "Loading decompiler ({loaded})",
    sdk_initializing: "Initializing decompiler…",
    load_more: "Load more",
    rv64_hex_only: "RV64 machine code: raw hex only",
    sto_bridge_missing: "Decompiler bridge unavailable; showing raw bytecode",
    sto_sdk_load_failed: "Failed to load decompiler; showing raw bytecode",
    sto_sdk_error: "Decompiler failed; showing raw bytecode",
    sto_empty_code: "No code data returned by the node",
    sto_more_failed: "Failed to load more code; partial result shown",

    // code display / copy / download
    raw_hex: "Raw Hex",
    decompiled: "Decompiled",
    copy_signature: "Copy signature",
    copy_decompiled: "Copy decompiled",
    copy_hex: "Copy raw hex",
    copied: "Copied",
    copy_failed: "Copy failed",
    download_txt: "Download .txt",
    download_hex: "Download .hex",
    wrap_lines: "Wrap Lines",
    wrap_off: "No wrap",
    retry: "Retry",
    state_changed: "Contract state changed on chain; reload the page",
    reload_page: "Reload Page",
    code_loading: "Loading contract code…",
    code_fetch_degraded: "Contract state service temporarily unavailable; unable to load code",
    code_fetch_failed: "Failed to load contract code",

    // function list filtering / batch controls
    fn_filter_placeholder: "Filter functions…",
    fn_type_all: "All",
    fn_external_only: "External only",
    expand_all: "Expand all",
    collapse_all: "Collapse all",
    fn_no_match: "No matching functions",

    // library / inherit relationship panel
    rel_title: "Contract Relationships",
    rel_current: "Current contract",

    // expandable update changes
    upd_details: "Details",
    upd_hide: "Hide",
    upd_loading: "Loading update details…",
    upd_error: "Failed to load update details",
    upd_degraded: "Update details temporarily unavailable; open the transaction link",
    upd_not_found: "Update details not found in the index",
    upd_revision: "Revision",
    upd_library: "Libraries",
    upd_inherit: "Inherits",
    upd_added: "Added",
    upd_replaced: "Replaced",
    upd_no_changes: "No structural changes in this update",

}
