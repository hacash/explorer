module.exports = {

    address: "地址",
    address_intro: "地址概要",

    tag_contract: "合约",
    tag_scriptmh: "ScriptMH (P2SH)",
    scriptmh_hint: `这是一个 ScriptMH (P2SH) 脚本地址，由链上 P2SHScriptProve 交易证明。<a href="/p2sh">查看 P2SH 脚本列表 →</a>`,
    // 合约格式地址（版本字节 1）地址页顶部的切换入口：不做自动跳转，
    // 地址页的余额/转账/持仓照常可用，由读者自行选择查看维度
    switch_contract: "切换到合约页",

    addr_copy: "复制地址",
    addr_copied: "已复制",

    hac_amt: "HAC 余额",
    btc_amt: "BTC 余额",
    dia_amt: "钻石余额",
    miner_dia_num: "挖出钻石数量",
    miner_blk_rwd: "共获得区块奖励",
    miner_fee_use: "消耗手续费",
    first_seen: "首次记录时间（索引）",

    trsamt: "转账",
    notcoinbase: "不含 Coinbase",
    all: "全部",
    in: "收款",
    out: "付款",
    block: "区块",
    addr: "地址",
    from: "来源",
    to: "接收",
    amount: "金额",
    time: "时间",

    show_trs_btn: "查看转账记录",

    dia_check: "钻石",
    dia_load_all: "加载全部",
    dia_input_ph: "钻石名称，逗号分隔，最多 200 枚",
    check_diamonds_visual: "通过钻石名称查看钻石可视化",
    check: "查看",

    assets_title: "HIP-20 资产",
    asset_name: "资产",
    asset_amount: "余额",
    asset_serial: "序号",

    // 发行方余额注释（HIP-20 一次性发行）：当前地址即该资产的发行方时，
    // 显示在余额下方的小字说明；contract 变体的 {link} 由客户端替换为
    // 「查看合约代码」锚链接
    asset_issuer_note_contract: "该资产由本合约地址首次发行：HIP-20 资产为一次性发行，初始量在发行时全额计入发行方地址。此余额由合约代码控制，一般不会自由流通。{link}",
    asset_issuer_note_script: "该资产由本脚本地址首次发行：HIP-20 资产为一次性发行，初始量在发行时全额计入发行方地址。此余额由脚本控制，一般不会自由流通。",
    asset_issuer_note_normal: "该资产由本地址首次发行：HIP-20 资产为一次性发行，初始量在发行时全额计入发行方地址。此余额可能尚未流通，流通情况请查阅发行方公告。",
    asset_issuer_view_code: "查看合约代码",

    contract_title: "合约",
    contract_nonce: "Nonce",
    contract_code_size: "代码大小",
    contract_deployer: "部署者",
    contract_detail: "查看合约详情",
    contract_calls: "调用次数",
    contract_last_call: "最近调用区块",
    contract_address: "合约地址",
    contract_state: "链上状态",
    contract_state_present: "存在",
    contract_state_none: "该地址暂无链上合约状态",
    contract_state_unavailable: "合约状态服务暂不可用",
    contract_revision: "修订版本",
    contract_state_size: "状态大小",
    contract_edition_hash: "版本哈希",
    contract_libraries: "依赖库",
    contract_inherits: "继承",
    contract_abstcalls: "抽象调用",
    contract_userfuncs: "用户函数",

    cha_check: "金融操作",
    cha_notes: "开启金额",
    cha_type: "类型",
    cha_open: "开启通道",
    cha_close: "关闭通道",
    check_operate_action_logs: "查看金融操作记录",


    load_ok: "加载完毕",
    show_more: "查看更多",

}