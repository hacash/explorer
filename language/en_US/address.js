module.exports = {

    address: "Address",
    address_intro: "Summary",

    tag_contract: "Contract",
    tag_scriptmh: "ScriptMH (P2SH)",
    scriptmh_hint: `This is a ScriptMH (P2SH) script address, proven on chain by a P2SHScriptProve transaction. <a href="/p2sh">View the P2SH script list →</a>`,
    // Top switch entry on the address page for contract-format addresses
    // (version byte 1): no auto-redirect — the address page keeps its
    // balance/transfers/holdings and the reader picks the view
    switch_contract: "Open contract page",

    addr_copy: "Copy address",
    addr_copied: "Copied",

    hac_amt: "HAC balance",
    btc_amt: "BTC balance",
    dia_amt: "Diamond balance",
    miner_dia_num: "Diamonds mined",
    miner_blk_rwd: "Block reward",
    miner_fee_use: "Tx Fee",
    first_seen: "First seen (indexer)",

    trsamt: "Transfer",
    notcoinbase: "Excl. coinbase",
    all: "All",
    in: "Receive",
    out: "Send",
    block: "Block",
    addr: "Addr",
    from: "From",
    to: "To",
    amount: "Amount",
    time: "Time",

    show_trs_btn: "View transfers",

    dia_check: "Diamonds",
    dia_load_all: "Load all",
    dia_input_ph: "HACD names, comma separated, max 200",
    check_diamonds_visual: "View HACD visualizations by name",
    check: "View",

    assets_title: "HIP-20 assets",
    asset_name: "Asset",
    asset_amount: "Balance",
    asset_serial: "Serial",

    // Issuer-balance notes (HIP-20 one-time issuance): shown as muted small
    // text under the balance when the viewed address is the asset's issuer;
    // {link} in the contract variant is replaced client-side with the
    // contract-code anchor
    asset_issuer_note_contract: "This asset was first issued by this contract address: a HIP-20 asset is issued only once, and the full initial supply is credited to the issuer at the issuance height. This balance is under contract control and generally does not circulate freely. {link}",
    asset_issuer_note_script: "This asset was first issued by this script address: a HIP-20 asset is issued only once, and the full initial supply is credited to the issuer at the issuance height. This balance is script-controlled and generally does not circulate freely.",
    asset_issuer_note_normal: "This asset was first issued by this address: a HIP-20 asset is issued only once, and the full initial supply is credited to the issuer at the issuance height. This balance may never have circulated — check the issuer's announcements for details.",
    asset_issuer_view_code: "View contract code",

    contract_title: "Contract",
    contract_nonce: "Nonce",
    contract_code_size: "Code size",
    contract_deployer: "Deployer",
    contract_detail: "Contract details",
    contract_calls: "Calls",
    contract_last_call: "Last call at block",
    contract_address: "Contract address",
    contract_state: "On-chain state",
    contract_state_present: "Present",
    contract_state_none: "No on-chain contract state for this address",
    contract_state_unavailable: "Contract state service temporarily unavailable",
    contract_revision: "Revision",
    contract_state_size: "State size",
    contract_edition_hash: "Edition hash",
    contract_libraries: "Libraries",
    contract_inherits: "Inherits",
    contract_abstcalls: "Abstract calls",
    contract_userfuncs: "User functions",

    cha_check: "Operation",
    cha_notes: "Open amounts",
    cha_type: "Type",
    cha_open: "Channel open",
    cha_close: "Channel close",
    check_operate_action_logs: "View operation log",

    load_ok: "Load complete",
    show_more: "Show More",


}