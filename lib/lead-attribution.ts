export type LeadAttribution={landingPath?:string;conversionPath?:string;referrerHost?:string;utmSource?:string;utmMedium?:string;utmCampaign?:string};
// Deliberately excludes query strings, fragments, full referrers, click IDs and coordinates.
export function sanitizeAttribution(input:unknown):LeadAttribution|undefined {
 if(!input||typeof input!=='object'||Array.isArray(input))return;
 const raw=input as Record<string,unknown>,out:LeadAttribution={};
 for(const key of ['landingPath','conversionPath'] as const){const value=raw[key];if(typeof value==='string'&&/^\/(?!\/)[a-zA-Z0-9/_-]{0,299}$/.test(value)&&!/^\/(api|admin)(\/|$)/.test(value))out[key]=value;}
 const host=raw.referrerHost;if(typeof host==='string'&&host.length<=200&&/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(host))out.referrerHost=host.toLowerCase();
 for(const key of ['utmSource','utmMedium','utmCampaign'] as const){const value=raw[key];if(typeof value==='string'&&/^[a-zA-Z0-9_. -]{1,80}$/.test(value)&&!/[0-9]{7,}/.test(value))out[key]=value;}
 return Object.keys(out).length?out:undefined;
}
