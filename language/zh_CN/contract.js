module.exports = {

    contract_title: "智能合约",
    contract_intro: "合约概要",

    address: "合约地址",
    deployer: "部署者",
    deploy_height: "部署区块",
    nonce: "Nonce",
    code_size: "代码大小",
    protocol_cost: "协议销毁",

    balance_title: "地址余额",
    bal_hac: "HAC 余额",
    bal_sat: "BTC 余额",
    bal_dia: "钻石数量",

    call_count: "调用次数",
    call_times: " 次",
    last_call: " 次 · 最近调用 高度{h}",

    updates_title: "合约更新",
    update_height: "高度",
    updater: "更新者",
    edit_size: "编辑大小",
    bytes: "字节",

    show_more: "查看更多",
    load_ok: "加载完毕",
    empty: "暂无更新记录",
    degraded: "索引服务暂不可用，稍后自动恢复",

    not_found: "未找到该合约",

    // PH1 phase1: on-chain contract state (code card)
    code_title: "合约代码",
    sto_no_record: "索引中无该合约的部署记录，仅显示链上状态",
    sto_none: "该地址暂无链上合约状态",
    sto_degraded: "合约状态服务暂不可用，稍后自动恢复",
    sto_unavailable: "合约状态服务暂不可用，暂时无法确认该地址是否为合约",
    view_address_page: "查看地址页",

    code_revision: "修订版本",
    code_raw_size: "原始大小",
    code_edition_hash: "版本哈希",
    code_libraries: "依赖库",
    code_inherits: "继承",

    // contract state metas fields
    meta_vrsn: "元数据版本",
    meta_revision: "元数据修订",
    meta_mark: "标记",
    meta_mext: "扩展",

    abstcalls_title: "抽象调用",
    userfuncs_title: "用户函数",
    calcfuncs_title: "计算函数",
    external: "外部",

    decompiling: "反编译中…",
    // staged SDK load progress shown while a function is expanding
    sdk_loading: "加载反编译器中…",
    sdk_loading_cache: "从本地缓存加载反编译器中…",
    sdk_downloading: "加载反编译器中 {pct}% ({loaded} / {total})",
    sdk_downloading_nopct: "加载反编译器中 ({loaded})",
    sdk_initializing: "初始化反编译器中…",
    load_more: "加载更多",
    rv64_hex_only: "RV64 机器码：仅显示原始十六进制",
    sto_bridge_missing: "反编译桥不可用，仅显示原始字节码",
    sto_sdk_load_failed: "反编译加载失败，仅显示原始字节码",
    sto_sdk_error: "反编译失败，仅显示原始字节码",
    sto_empty_code: "节点未返回代码数据",
    sto_more_failed: "加载更多代码失败，仅显示已加载部分",

    // code display / copy / download
    raw_hex: "原始十六进制",
    decompiled: "反编译",
    copy_signature: "复制签名",
    copy_decompiled: "复制反编译",
    copy_hex: "复制原始十六进制",
    copied: "已复制",
    copy_failed: "复制失败",
    download_txt: "下载 .txt",
    download_hex: "下载 .hex",
    wrap_lines: "自动换行",
    wrap_off: "取消换行",
    retry: "重试",
    state_changed: "合约链上状态已变化，请刷新页面",
    reload_page: "刷新页面",
    code_loading: "加载合约代码中…",
    code_fetch_degraded: "合约状态服务暂不可用，无法加载代码",
    code_fetch_failed: "加载合约代码失败",

    // function list filtering / batch controls
    fn_filter_placeholder: "筛选函数…",
    fn_type_all: "全部",
    fn_external_only: "仅外部",
    expand_all: "全部展开",
    collapse_all: "全部收起",
    fn_no_match: "没有匹配的函数",

    // library / inherit relationship panel
    rel_title: "合约依赖关系",
    rel_current: "当前合约",

    // expandable update changes
    upd_details: "详情",
    upd_hide: "收起",
    upd_loading: "加载更新详情中…",
    upd_error: "加载更新详情失败",
    upd_degraded: "更新详情暂不可用，请打开交易链接查看",
    upd_not_found: "索引中未找到该更新详情",
    upd_revision: "修订版本",
    upd_library: "依赖库",
    upd_inherit: "继承",
    upd_added: "新增",
    upd_replaced: "替换",
    upd_no_changes: "本次更新无结构变更",

}
