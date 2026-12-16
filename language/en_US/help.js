module.exports = {

    title: "Guide",
    crumb: "Guide",

    hero_title: "Hacash Explorer Guide",
    hero_lead: "New to Hacash? This page explains what the explorer shows, how to search for anything on chain, and how to read the numbers and action details you will see.",
    jump_overview: "What is Hacash",
    jump_search: "Search syntax",
    jump_amounts: "Reading amounts",
    jump_tx: "Transactions",
    jump_contracts: "Contracts & P2SH",
    jump_glossary: "Glossary",

    sec_overview: "What is Hacash?",
    overview_p1: "Hacash is a proof-of-work blockchain network built around HAC, its main coin, and HACD, collectible proof-of-work diamonds. HAC pays fees and block rewards; HACD is a scarce, transferable asset with its own visual layer.",
    overview_p2: "This explorer is a read-only window into the chain: blocks and transactions, addresses and balances, diamonds and their visualizations, Layer2 settlement channels, HIP-20 assets, smart contracts and P2SH scripts.",
    pages: [
        { name: "Dashboard", href: "/", desc: "Chain overview, latest blocks and transactions, supply and ecosystem statistics." },
        { name: "HACD Visualization", href: "/#hacdvs", desc: "Diamond auctions, recent diamonds and their generated artwork." },
        { name: "Layer2 Channels", href: "/#ly2ch", desc: "Settlement channel counts, deposits and interest on the home page." },
        { name: "HIP-20 Assets", href: "/#assets", desc: "Tokens issued on Hacash, with supply, issuer and serial links." },
        { name: "Smart Contracts", href: "/#contracts", desc: "Deployed contracts, recent calls and links to contract pages." },
        { name: "P2SH Scripts", href: "/p2sh", desc: "Advanced script addresses discovered by the indexer, with first proof transactions." },
    ],
    link_open: "Open",

    sec_search: "Search syntax",
    search_lead: "Use the search box in the header on any page (or the large search box on the home page). Paste a height, hash, address, diamond name or asset serial and press Enter or click Search. The explorer detects the target type automatically.",
    col_target: "Target",
    col_example: "Example",
    col_result: "Result",
    search_rows: [
        { target: "Block height", example: "808272", result: "/block/808272", note: "Any positive whole number." },
        { target: "Block hash", example: "64 hex chars starting with 0000", result: "/block/&lt;hash&gt;", note: "Full 64-character block hashes (PoW hashes begin with 0000)." },
        { target: "Transaction hash", example: "64 hex chars", result: "/tx/&lt;hash&gt;", note: "Any other 64-character hexadecimal string." },
        { target: "Wallet / contract address", example: "Base58 address (31-34 chars)", result: "/address/&lt;addr&gt; or /contract/&lt;addr&gt;", note: "The explorer probes the contract index and opens the contract page if one exists; otherwise it opens the address page. P2SH script addresses open the address page directly." },
        { target: "HACD diamond name", example: "AYUNMN", result: "/diamond/AYUNMN", note: "Six-letter diamond names. Longer diamond lists open the visualization list; #123 also opens a diamond by number." },
        { target: "Asset serial", example: "#a1025", result: "/asset/1025", note: "Prefix with # and a: #a&lt;serial&gt;." },
        { target: "Layer2 channel ID", example: "32 hex chars", result: "/channel/&lt;id&gt;", note: "Channel IDs are 32 hexadecimal characters." },
    ],
    search_tip: "Tip: spaces inside a query are ignored, so \"408 272\" is treated as 408272. Invalid or unsupported targets show a short alert instead of navigating.",

    sec_amounts: "Reading amounts",
    amounts_lead: "Hacash amounts can appear in two forms. Raw-unit combo amounts look like ㄜ&lt;m&gt;:&lt;u&gt; (&lt;decimal&gt;): the part after ㄜ is the node's exact mantissa:unit representation, and the muted parentheses show the same value as decimal HAC.",
    amount_combo_label: "Raw-unit combo",
    amount_combo_example: "ㄜ165:246 (1.65)",
    amount_combo_desc: "1.65 HAC. The parentheses are added by the explorer for readability; the raw form stays visible.",
    amount_decimal_label: "Already decimal",
    amount_decimal_example: "1.65 HAC",
    amount_decimal_desc: "Some fields (for example supply statistics) are already decimal HAC and are shown as N HAC.",
    amount_markers_label: "Reading the muted note",
    amount_markers: [
        "≈ means the value in parentheses is rounded to two decimal places; hover it to see the full precision in the title tooltip.",
        "&lt;0.01 means a tiny non-zero amount (dust), smaller than one hundredth of a HAC.",
        "SAT, BTC and HACD are separate units and are never mixed with HAC amounts.",
    ],
    amount_note: "You do not need to decode mantissa:unit yourself — use the parenthesized decimal value for everyday reading.",

    sec_tx: "Transactions & actions",
    tx_lead: "A transaction can contain one or more actions. On the transaction page:",
    tx_items: [
        { title: "Action summary", desc: "Every action shows its protocol kind and a short human-readable description. Expand Details to inspect the action's fields, addresses, amounts, diamonds, channels and asset references." },
        { title: "Contract code", desc: "Deploy and update actions carry contract bytecode. Expand a function or code block to decompile it in your browser using the bundled WASM SDK: bytecode is shown as assembly, IR as fitsh, and RV64IM code as raw hex only. If decompilation fails, the page degrades gracefully to raw code hex." },
        { title: "Fees and timing", desc: "The header rows show the block, confirmations, timestamp, fee, miner fee and the reference fee rate for the transaction's size." },
    ],

    sec_contracts: "Contracts & P2SH",
    contracts_lead: "Beyond ordinary payments, Hacash supports programmable on-chain logic:",
    contract_items: [
        { title: "Contract pages", desc: "A contract page shows the contract address, deployer, creation and update transactions, on-chain state and update history, plus links to deploy/update transactions. Search a contract address to reach it automatically." },
        { title: "P2SH scripts", desc: "P2SH script addresses are carriers of advanced scripts such as time locks, channels and lending templates. The P2SH page lists discovered scripts newest first, with the first proof transaction and block height when known." },
    ],

    sec_glossary: "Glossary",
    glossary: [
        { term: "HAC", def: "The main proof-of-work coin: pays fees, block rewards and channel interest." },
        { term: "HACD", def: "Scarce proof-of-work diamonds; collectible, transferable and visualizable on-chain assets." },
        { term: "SAT / BTC", def: "Bitcoin satoshis moved through Hacash's trustless BTC bridge protocol." },
        { term: "Channel", def: "A Layer2 settlement channel that locks HAC on chain and settles payments off chain." },
        { term: "HIP-20 Asset", def: "A token standard for issuing and transferring assets on Hacash, identified by a serial number." },
        { term: "Contract", def: "On-chain programmable code that can be deployed, updated and called with actions." },
        { term: "P2SH", def: "Pay-to-Script-Hash: an address type carrying an advanced locking script or template." },
        { term: "TEX", def: "Hacash's cell-based settlement action system: pay/get and conditional cells executed against a TEX escrow (TexCellExecute / TexCellRepeat)." },
    ],

}
