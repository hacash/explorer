module.exports = {
    debug: false,

    http_port: 8009,
    watch_restart_timeout: 0,

    // appended as ?v= to the /jscss bundle URLs: bump on every deploy that
    // changes component js or templates, or returning visitors keep their
    // cached bundle against the new templates (a mismatched pair can leave
    // v-cloak on the page and hide it entirely)
    page_version: 20261216,

    fullnode_api_url: 'http://127.0.0.1:8081',
    hascan_api_url: 'http://127.0.0.1:8081',

}
