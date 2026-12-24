export function websiteSecurityHeaders(admin=false){
 // Cached/PPR pages emit inline bootstrap and streamed payload scripts. Per-request
 // nonces require fully dynamic rendering, so this monitoring policy permits those
 // scripts. The separate enforced policy below keeps its existing protections.
 const csp=["default-src 'self'","base-uri 'self'","object-src 'none'",`frame-ancestors ${admin?"'none'":"'self'"}`,"form-action 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''} https://www.googletagmanager.com https://www.google-analytics.com`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:","font-src 'self' data:","connect-src 'self' https://*.google-analytics.com https://www.googletagmanager.com https://api.gdhomes.in https://maps.googleapis.com https://api.bigdatacloud.net https://api-bdc.io", "frame-src https://www.google.com https://maps.google.com https://www.youtube.com https://www.youtube-nocookie.com"].join('; ');
 return [{key:'Content-Security-Policy-Report-Only',value:csp},{key:'Content-Security-Policy',value:`object-src 'none'; base-uri 'self'; frame-ancestors ${admin?"'none'":"'self'"}`},...(process.env.ENABLE_HTTPS_HSTS==='true'?[{key:'Strict-Transport-Security',value:'max-age=31536000'}]:[])];
}
