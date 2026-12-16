module.exports = {

    transaction: "交易",

    // 折叠的结构化详情
    act_details: "详情",
    // message/blob 完整内容的显式截断尾注
    act_more_bytes: "… 还有 {n} 字节",

    // tex 单元格标签
    tex_pay_hac: "支付 HAC",
    tex_get_hac: "获得 HAC",
    tex_pay_sat: "支付 SAT",
    tex_get_sat: "获得 SAT",
    tex_pay_hacd: "支付 HACD",
    tex_get_hacd: "获得 HACD",
    tex_pay_asset: "支付资产",
    tex_get_asset: "获得资产",
    tex_cond_hac_max: "HAC 余额 ≤",
    tex_cond_hac_min: "HAC 余额 ≥",
    tex_cond_hac_eq: "HAC 余额 =",
    tex_cond_sat_max: "SAT 余额 ≤",
    tex_cond_sat_min: "SAT 余额 ≥",
    tex_cond_sat_eq: "SAT 余额 =",
    tex_cond_diad_max: "实际 HACD ≤",
    tex_cond_diad_min: "实际 HACD ≥",
    tex_cond_diad_eq: "实际 HACD =",
    tex_cond_asset_max: "资产余额 ≤",
    tex_cond_asset_min: "资产余额 ≥",
    tex_cond_asset_eq: "资产余额 =",
    tex_height_max: "高度 ≤",
    tex_height_min: "高度 ≥",
    tex_chain_id: "链ID",
    tex_cond_diap_max: "预计 HACD ≤",
    tex_cond_diap_min: "预计 HACD ≥",
    tex_cond_diap_eq: "预计 HACD =",
    tex_dir_to: "接收地址",
    tex_dir_from: "来源地址",

    belong_block: "所属区块",
    block_height: "区块高度",
    timestamp: "时间戳",
    status: "状态",
    pending: "待确认",
    confirmed: "已确认",
    confirmations: "确认数",
    fee_rate_reference: "参考费率（200 字节）",
    reference_value: "参考值",
    action_count: "操作数量",
    actions: "操作列表",
    trs_intro: "交易概要",
    trs_summary: "概要",
    trs_protocol_type: "（协议类型 {n}）",
    trs_multi_action: "多操作（{n}）",
    trs_more_actions: "另有 {n} 项",
    trs_hash: "哈希",
    trs_main_address: "主地址",
    trs_fee: "支付手续费",
    trs_fee_miner_got: "矿工所得手续费",

    act_hac_trs: "HAC 转账",
    act_payment_address: "支付",
    act_received_address: "收款",
    act_amount: "金额",

    act_open_channel: "开启结算通道",
    act_channel_id: "通道 ID",
    act_addr: "地址",
    act_amt: "金额",
    act_close_channel: "关闭结算通道",
    act_mining_diamond: "挖出钻石",
    act_diamond_value: "字面值",
    act_diamond_reward_address: "奖励地址",
    act_other: "其它",

    act_transfer_diamond: "转移钻石",
    act_count: "数量",
    act_diamond_from_address: "来源地址",
    act_diamond_to_address: "接收地址",

    act_btcmove: "比特币转移",
    act_btcmove_trsno: "交易序号",
    act_btcmove_btcnum: "比特币数量",
    act_btcmove_hacsubsidy: "HAC 增发数量",
    act_btcmove_lockbls: "锁仓合约地址",
    act_btcmove_address: "权益账户",

    act_sat_trs: "SAT 转账",

    act_lockbls_id: "锁仓合约地址",
    act_lockbls_release: "HAC 线性锁仓释放",
    act_lockbls_release_amount: "释放金额",
    act_lockbls_create: "HAC 线性锁仓合约创建",
    act_lockbls_create_amount: "总锁入金额",


    // ---- asset ----
    act_asset_trs: "资产转账",
    act_asset: "资产",
    act_asset_create: "发行资产",
    act_asset_serial: "资产编号",
    act_asset_ticket: "标识符",
    act_asset_name: "名称",
    act_asset_supply: "发行量",
    act_asset_decimal: "精度",
    act_asset_issuer: "发行地址",

    act_protocol_cost: "协议销毁",

    // ---- tex settlement ----
    act_tex_exec: "TEX 结算单元执行",
    act_tex_repeat: "TEX 结算单元重复执行",
    act_tex_times: "重复次数",
    act_tex_addr: "签名地址",
    act_tex_signer: "签名公钥",

    // ---- ast ----
    act_ast_select: "AST 选择执行",
    act_ast_if: "AST 条件分支",
    act_ast_range: "执行数量",
    act_ast_cond: "条件",
    act_ast_brif: "如果分支",
    act_ast_brelse: "否则分支",

    // ---- inscription ----
    act_insc_push: "HACD 铭刻",
    act_insc_clean: "HACD 铭文清除",
    act_insc_edit: "HACD 铭文编辑",
    act_insc_move: "HACD 铭文移动",
    act_insc_drop: "HACD 铭文删除",
    act_insc_content: "铭文内容",
    act_insc_type: "内容类型",
    act_insc_index: "铭文序号",
    act_diamond_from: "源钻石",
    act_diamond_to: "目标钻石",

    // ---- diamond mint ----
    act_diamond_number: "钻石编号",
    act_diamond_message: "自定义消息",

    // ---- contract ----
    act_contract_deploy: "部署智能合约",
    act_contract_update: "更新智能合约",
    act_contract_maincall: "合约主代码调用",
    act_contract_address: "合约地址",
    act_contract_nonce: "Nonce",
    act_contract_revision: "新版本号",
    act_contract_codeconf: "代码配置",
    act_contract_codesize: "代码大小",
    act_contract_codetype: "代码类型",
    act_contract_argv: "构造参数",
    act_contract_argv_size: "构造参数大小",
    act_contract_marks: "标记",
    act_contract_library: "库合约",
    act_contract_inherit: "继承合约",
    act_contract_library_add: "新增库合约",
    act_contract_library_re: "替换库合约",
    act_contract_inherit_add: "新增继承合约",
    act_contract_inherit_re: "替换继承合约",
    act_contract_funcs: "函数列表",

    // ---- contract code decompile areas (client-side lazy wasm bridge) ----
    act_code_title: "代码",
    act_code_loading: "反编译中…",
    act_code_bridge_loading: "加载反编译器中…",
    act_code_loading_cache: "从本地缓存加载反编译器中…",
    act_code_downloading: "加载反编译器中 {pct}% ({loaded} / {total})",
    act_code_downloading_nopct: "加载反编译器中 ({loaded})",
    act_code_initializing: "初始化反编译器中…",
    act_code_more: "加载更多",
    act_code_degrade: "反编译不可用，显示原始代码 hex",
    act_code_load_failed: "反编译加载失败，显示原始代码 hex",
    act_code_retry: "重试",
    act_code_rv64: "RV64IM 代码：仅原始 hex（暂不支持反汇编）",
    act_code_bytes: "{n} 字节",
    act_func_abst: "钩子",
    act_func_user: "函数",
    act_func_calc: "计算",
    act_func_ext: "外部",

    // ---- p2sh ----
    act_p2sh_prove: "P2SH 脚本证明",
    act_p2sh_locksize: "锁定脚本大小",
    act_p2sh_adrlib: "库地址",
    act_p2sh_argvkey: "见证数据",
    act_p2sh_argvsize: "见证数据大小",
    act_p2sh_merkel: "默克尔步",

    // ---- message / blob ----
    act_message: "交易消息",
    act_message_data: "内容",
    act_blob: "数据块",
    act_blob_size: "数据大小",
    act_blob_preview: "数据预览",
    act_blob_data: "数据（十六进制）",

    // ---- guards ----
    act_chain_allow: "允许的链 ID",
    act_chain_list: "链 ID",
    act_height_scope: "高度范围限制",
    act_height_range: "高度范围",
    act_balance_floor: "余额下限校验",
    act_required_signers: "附加签名要求",

    // ---- legacy ----
    act_height_limit: "提交高度限制",
    act_chain_id: "测试/分叉链 ID",
    act_chanassert: "提交通道仲裁",
    act_chanassert_addr: "主张地址",
    act_chanassert_billno: "对账序号",




}
