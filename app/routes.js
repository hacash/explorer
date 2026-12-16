module.exports = {

    // page view
    '/': 'VIEW:index',
    '/address/:addr': 'VIEW:address',
    '/block/:blkid': 'VIEW:block',
    '/tx/:hx': 'VIEW:tx',
    '/diamond/:diaid': 'VIEW:diamond',
    '/channel/:chid': 'VIEW:channel',
    '/diamond-views/:page': 'VIEW:diaviews',
    '/diamond-views': 'VIEW:diaviews',
    '/asset/:serial': 'VIEW:asset',
    '/contract/:address': 'VIEW:contract',
    '/p2sh': 'VIEW:p2sh',
    '/help': 'VIEW:help',
    


    // api
    '/api/account/balance': 'api/account/balance',
    //
    '/api/total/supply': 'api/total/supply',
    '/api/assets': 'api/assets',
    '/api/contracts': 'api/contracts',
    '/api/asset': 'api/asset',
    '/api/contract': 'api/contract',
    '/api/contract/updates': 'api/contract/updates',
    '/api/contract/sto': 'api/contract/sto',
    '/api/contract/update': 'api/contract/update',
    '/api/p2sh/list': 'api/p2sh',
    '/api/ecosystem/stats': 'api/ecosystem/stats',
    '/api/hashrate/charts': 'api/hashrate/charts',
    '/api/diamond/bidding': 'api/diamond/bidding',
    '/api/diamond/views': 'api/diamond/views',
    '/api/block/recents': 'api/block/recents',
    '/api/block/views': 'api/block/views',
    '/api/block/pools': 'api/block/pools',
    // 'POST:/api/data/save': 'api/data/save',
    '/api/ranking/active': 'api/ranking/active',
    '/api/ranking/top100': 'api/ranking/top100',
    //
    '/api/actlogs/cointrs': 'api/actlogs/cointrs',
    '/api/actlogs/fiopts': 'api/actlogs/fiopts',

    // raw data
    '/api/total/current_circulation_number': 'api/total/current_circulation_number',
    '/api/total/hacd_circulation_number': 'api/total/hacd_circulation_number',
    '/api/total/total_reward_number': 'api/total/total_reward_number',


    // 404 catch-alls: must stay at the end, object key order == registration
    // order, so every specific route above always wins over these
    //
    // unmatched /api/* -> JSON instead of koa's plain-text 404
    '/api/(.*)': 'api/notfound',
    //
    // unmatched pages -> styled 404 view. The group only matches paths whose
    // LAST segment contains no dot: koappx mounts koa-static AFTER the router
    // (no defer), so a plain '/(.*)' catch-all would intercept /jscss/*.css|js,
    // /jslib/*, /font/*, /favicon.ico and break every page's assets. Dotted
    // paths fall through to the static server exactly as they did before.
    '/(.*/[^.]*|[^.]*)': 'VIEW:notfound',

}
    
