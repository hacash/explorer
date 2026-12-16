module.exports = {

    transaction: "Transaction",

    // collapsible structured details of one action
    act_details: "Details",
    // explicit truncation tail for message/blob full content
    act_more_bytes: "… +{n} more bytes",

    // tex cell labels (cell id registry in the viewer)
    tex_pay_hac: "Pay HAC",
    tex_get_hac: "Get HAC",
    tex_pay_sat: "Pay SAT",
    tex_get_sat: "Get SAT",
    tex_pay_hacd: "Pay HACD",
    tex_get_hacd: "Get HACD",
    tex_pay_asset: "Pay Asset",
    tex_get_asset: "Get Asset",
    tex_cond_hac_max: "HAC Balance ≤",
    tex_cond_hac_min: "HAC Balance ≥",
    tex_cond_hac_eq: "HAC Balance =",
    tex_cond_sat_max: "SAT Balance ≤",
    tex_cond_sat_min: "SAT Balance ≥",
    tex_cond_sat_eq: "SAT Balance =",
    tex_cond_diad_max: "HACD Actual ≤",
    tex_cond_diad_min: "HACD Actual ≥",
    tex_cond_diad_eq: "HACD Actual =",
    tex_cond_asset_max: "Asset Balance ≤",
    tex_cond_asset_min: "Asset Balance ≥",
    tex_cond_asset_eq: "Asset Balance =",
    tex_height_max: "Height ≤",
    tex_height_min: "Height ≥",
    tex_chain_id: "Chain ID",
    tex_cond_diap_max: "HACD Projected ≤",
    tex_cond_diap_min: "HACD Projected ≥",
    tex_cond_diap_eq: "HACD Projected =",
    tex_dir_to: "To",
    tex_dir_from: "From",

    belong_block: "Block",
    block_height: "Block Height",
    timestamp: "Timestamp",
    status: "Status",
    pending: "Pending",
    confirmed: "Confirmed",
    confirmations: "Confirmations",
    fee_rate_reference: "Reference Fee (200 Bytes)",
    reference_value: "Reference value",
    action_count: "Action Count",
    actions: "Actions",
    trs_intro: "Transaction summary",
    trs_summary: "Summary",
    trs_protocol_type: " (protocol type {n})",
    trs_multi_action: "Multi-action ({n})",
    trs_more_actions: "+{n} more",
    trs_hash: "Hash",
    trs_main_address: "Main Address",
    trs_fee: "User fee",
    trs_fee_miner_got: "Miner fee",

    act_hac_trs: "HAC Pay",
    act_payment_address: "From",
    act_received_address: "To",

    act_amount: "Amount",
    act_open_channel: "Open Settlement Channel",
    act_channel_id: "Channel ID",
    act_addr: "Address",
    act_amt: "Amount",
    act_close_channel: "Close Settlement Channel",
    act_mining_diamond: "Mint Diamond",
    act_diamond_value: "Name",
    act_diamond_reward_address: "Reward Address",
    act_other: "Other",

    act_transfer_diamond: "Transfer diamonds",
    act_count: "Count",
    act_diamond_from_address: "From",
    act_diamond_to_address: "To",

    act_btcmove: "BTC Move",
    act_btcmove_trsno: "Transfer no.",
    act_btcmove_btcnum: "BTC amount",
    act_btcmove_hacsubsidy: "HAC subsidy",
    act_btcmove_lockbls: "Lock contract",
    act_btcmove_address: "Equity account",

    act_sat_trs: "SAT Pay",

    act_lockbls_id: "Lock contract",
    act_lockbls_release: "HAC lock release",
    act_lockbls_release_amount: "Release amount",
    act_lockbls_create: "HAC lock create",
    act_lockbls_create_amount: "Lock amount",


    // ---- asset ----
    act_asset_trs: "Asset Transfer",
    act_asset: "Asset",
    act_asset_create: "Asset Create",
    act_asset_serial: "Serial",
    act_asset_ticket: "Ticket",
    act_asset_name: "Name",
    act_asset_supply: "Supply",
    act_asset_decimal: "Decimals",
    act_asset_issuer: "Issuer",

    act_protocol_cost: "Protocol burn",

    // ---- tex settlement ----
    act_tex_exec: "TEX Cell Execute",
    act_tex_repeat: "TEX Cell Repeat",
    act_tex_times: "Repeat Times",
    act_tex_addr: "Signer",
    act_tex_signer: "Publickey",

    // ---- ast ----
    act_ast_select: "AST Select",
    act_ast_if: "AST If-Else",
    act_ast_range: "Execute Range",
    act_ast_cond: "Condition",
    act_ast_brif: "If Branch",
    act_ast_brelse: "Else Branch",

    // ---- inscription ----
    act_insc_push: "Inscribe HACD",
    act_insc_clean: "Clean Inscription",
    act_insc_edit: "Edit Inscription",
    act_insc_move: "Move Inscription",
    act_insc_drop: "Drop Inscription",
    act_insc_content: "Content",
    act_insc_type: "Type",
    act_insc_index: "Index",
    act_diamond_from: "From HACD",
    act_diamond_to: "To HACD",

    // ---- diamond mint ----
    act_diamond_number: "Number",
    act_diamond_message: "Message",

    // ---- contract ----
    act_contract_deploy: "Deploy Contract",
    act_contract_update: "Update Contract",
    act_contract_maincall: "Contract Main Call",
    act_contract_address: "Contract",
    act_contract_nonce: "Nonce",
    act_contract_revision: "Revision",
    act_contract_codeconf: "CodeConf",
    act_contract_codesize: "Code Size",
    act_contract_codetype: "Code Type",
    act_contract_argv: "Construct Argv",
    act_contract_argv_size: "Argv Size",
    act_contract_marks: "Marks",
    act_contract_library: "Library",
    act_contract_inherit: "Inherit",
    act_contract_library_add: "Library Added",
    act_contract_library_re: "Library Replaced",
    act_contract_inherit_add: "Inherit Added",
    act_contract_inherit_re: "Inherit Replaced",
    act_contract_funcs: "Functions",

    // ---- contract code decompile areas (client-side lazy wasm bridge) ----
    act_code_title: "Code",
    act_code_loading: "Decompiling…",
    act_code_bridge_loading: "Loading decompiler…",
    act_code_loading_cache: "Loading decompiler from cache…",
    act_code_downloading: "Loading decompiler {pct}% ({loaded} / {total})",
    act_code_downloading_nopct: "Loading decompiler ({loaded})",
    act_code_initializing: "Initializing decompiler…",
    act_code_more: "Load more",
    act_code_degrade: "Decompile unavailable — raw code hex shown",
    act_code_load_failed: "Failed to load decompiler — raw code hex shown",
    act_code_retry: "Retry",
    act_code_rv64: "RV64IM code: raw hex only (disassembly not supported yet)",
    act_code_bytes: "{n} bytes",
    act_func_abst: "hook",
    act_func_user: "func",
    act_func_calc: "calc",
    act_func_ext: "external",

    // ---- p2sh ----
    act_p2sh_prove: "P2SH Script Prove",
    act_p2sh_locksize: "Lock script size",
    act_p2sh_adrlib: "Library",
    act_p2sh_argvkey: "Witness",
    act_p2sh_argvsize: "Witness Size",
    act_p2sh_merkel: "Merkel Step",

    // ---- message / blob ----
    act_message: "Tx Message",
    act_message_data: "Data",
    act_blob: "Tx Blob",
    act_blob_size: "Size",
    act_blob_preview: "Preview",
    act_blob_data: "Data (hex)",

    // ---- guards ----
    act_chain_allow: "Chain Allow",
    act_chain_list: "Chain IDs",
    act_height_scope: "Height Scope",
    act_height_range: "Height Range",
    act_balance_floor: "Balance Floor",
    act_required_signers: "Required Signers",

    // ---- legacy ----
    act_height_limit: "Submit Height Limit",
    act_chain_id: "Test/Fork Chain ID",
    act_chanassert: "Channel Assert",
    act_chanassert_addr: "Assert Address",
    act_chanassert_billno: "Bill Number",




}
