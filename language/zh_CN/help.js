module.exports = {

    title: "指南",
    crumb: "指南",

    hero_title: "Hacash 浏览器指南",
    hero_lead: "刚接触 Hacash？本页说明浏览器展示了什么、如何在链上查询任何内容，以及如何看懂页面上的金额和交易动作详情。",
    jump_overview: "什么是 Hacash",
    jump_search: "搜索语法",
    jump_amounts: "金额阅读",
    jump_tx: "交易与动作",
    jump_contracts: "合约与 P2SH",
    jump_glossary: "名词解释",

    sec_overview: "什么是 Hacash？",
    overview_p1: "Hacash 是一个以工作量证明（PoW）为基础的公链网络，核心包括主币 HAC 与具有收藏属性的 PoW 钻石 HACD。HAC 用于支付手续费和区块奖励；HACD 是稀缺、可转让的资产，并拥有独立的可视化图层。",
    overview_p2: "本浏览器是只读的链上窗口：可查看区块与交易、地址与余额、钻石及可视化、二层结算通道、HIP-20 资产、智能合约和 P2SH 脚本。",
    pages: [
        { name: "仪表盘", href: "/", desc: "链上总览、最新区块与交易、供应量与生态统计。" },
        { name: "HACD 视觉", href: "/#hacdvs", desc: "钻石竞价、最新钻石及其生成的图像。" },
        { name: "二层通道", href: "/#ly2ch", desc: "首页上的结算通道数量、存入量与利息。" },
        { name: "HIP-20 资产", href: "/#assets", desc: "在 Hacash 上发行的资产，含供应量、发行方和序号链接。" },
        { name: "智能合约", href: "/#contracts", desc: "已部署的合约、近期调用及合约页面链接。" },
        { name: "P2SH 脚本", href: "/p2sh", desc: "索引器发现的高级脚本地址，以及首次证明交易。" },
    ],
    link_open: "打开",

    sec_search: "搜索语法",
    search_lead: "在任意页面顶部的搜索框（或首页的大搜索框）输入内容，按回车或点击查询即可。浏览器会自动识别目标类型。",
    col_target: "目标",
    col_example: "示例",
    col_result: "跳转结果",
    search_rows: [
        { target: "区块高度", example: "808272", result: "/block/808272", note: "任意正整数。" },
        { target: "区块哈希", example: "以 0000 开头的 64 位十六进制", result: "/block/&lt;hash&gt;", note: "完整的 64 位区块哈希（PoW 哈希通常以 0000 开头）。" },
        { target: "交易哈希", example: "64 位十六进制", result: "/tx/&lt;hash&gt;", note: "其他任意 64 位十六进制字符串。" },
        { target: "钱包 / 合约地址", example: "Base58 地址（31-34 位）", result: "/address/&lt;addr&gt; 或 /contract/&lt;addr&gt;", note: "浏览器会先在合约索引中探测：存在合约则打开合约页，否则打开地址页；P2SH 脚本地址直接打开地址页。" },
        { target: "HACD 钻石名", example: "AYUNMN", result: "/diamond/AYUNMN", note: "6 字母钻石名；更长的钻石列表会打开可视化列表；#123 也可按编号打开钻石。" },
        { target: "资产序号", example: "#a1025", result: "/asset/1025", note: "以 #a 加序号的形式输入。" },
        { target: "二层通道 ID", example: "32 位十六进制", result: "/channel/&lt;id&gt;", note: "通道 ID 为 32 位十六进制字符。" },
    ],
    search_tip: "提示：查询内容中的空格会被忽略，例如“408 272”会按 408272 处理。无效或暂不支持的目标会弹出简短提示，不会跳转。",

    sec_amounts: "金额阅读",
    amounts_lead: "Hacash 金额可能以两种形式显示。原始单位组合格式形如 ㄜ&lt;m&gt;:&lt;u&gt; (&lt;decimal&gt;)：ㄜ 之后是节点给出的精确尾数:单位表示，后面较淡的括号里是换算成十进制 HAC 的同一数值。",
    amount_combo_label: "原始单位组合",
    amount_combo_example: "ㄜ165:246 (1.65)",
    amount_combo_desc: "即 1.65 HAC。括号内容由浏览器补充以便阅读，同时保留原始表示。",
    amount_decimal_label: "已是十进制",
    amount_decimal_example: "1.65 HAC",
    amount_decimal_desc: "部分字段（例如供应量统计）本身就是十进制 HAC，会显示为 N HAC。",
    amount_markers_label: "看懂括号里的标注",
    amount_markers: [
        "≈ 表示括号内的数值四舍五入到两位小数；将鼠标悬停其上，可在提示中查看完整精度。",
        "&lt;0.01 表示极小的非零金额（粉尘），小于百分之一 HAC。",
        "SAT、BTC 和 HACD 是独立单位，不会与 HAC 金额混用。",
    ],
    amount_note: "日常阅读直接看括号里的十进制数值即可，无需自己解码尾数:单位。",

    sec_tx: "交易与动作",
    tx_lead: "一笔交易可以包含一个或多个动作。在交易页面上：",
    tx_items: [
        { title: "动作摘要", desc: "每个动作都会显示协议类型和简短说明。展开“详情”可查看该动作的字段、地址、金额、钻石、通道和资产引用。" },
        { title: "合约代码", desc: "部署和更新动作会携带合约字节码。展开函数或代码块即可在浏览器内通过内置 WASM SDK 反编译：字节码显示为汇编，IR 显示为 fitsh，RV64IM 仅显示原始十六进制。反编译失败时会自动降级为原始代码十六进制。" },
        { title: "手续费与时间", desc: "页面顶部行会显示所属区块、确认数、时间戳、手续费、矿工手续费，以及按交易大小估算的参考费率。" },
    ],

    sec_contracts: "合约与 P2SH",
    contracts_lead: "除了普通支付，Hacash 还支持可编程的链上逻辑：",
    contract_items: [
        { title: "合约页面", desc: "合约页展示合约地址、部署者、创建与更新交易、链上状态和更新历史，并提供部署/更新交易链接。在搜索框输入合约地址即可自动跳转。" },
        { title: "P2SH 脚本", desc: "P2SH 脚本地址是锁仓、通道、借贷等高级脚本模板的链上载体。P2SH 页面按首次发现时间倒序列出已发现的脚本，并在已知时显示首次证明交易和区块高度。" },
    ],

    sec_glossary: "名词解释",
    glossary: [
        { term: "HAC", def: "以 PoW 挖出的主币，用于支付手续费、区块奖励和通道利息。" },
        { term: "HACD", def: "稀缺的 PoW 钻石，可在链上收藏、转让并进行可视化。" },
        { term: "SAT / BTC", def: "通过 Hacash 无信任 BTC 跨链协议转移的比特币聪。" },
        { term: "通道", def: "二层结算通道：在链上锁定 HAC，在链下完成支付结算。" },
        { term: "HIP-20 资产", def: "在 Hacash 上发行和转让资产的代币标准，以序号标识。" },
        { term: "合约", def: "可部署、更新并通过动作调用的链上可编程代码。" },
        { term: "P2SH", def: "支付到脚本哈希：承载高级锁定脚本或模板的地址类型。" },
        { term: "TEX", def: "Hacash 的单元格（cell）结算动作体系：通过 TexCellExecute / TexCellRepeat 对 TEX 托管执行支付/获取与条件单元格。" },
    ],

}
