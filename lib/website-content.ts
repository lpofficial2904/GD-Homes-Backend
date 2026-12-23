export const serviceDestinations = [
 {path:'/jaipur/buy',label:'Properties for sale'}, {path:'/jaipur/rent',label:'Rental properties'},
 {path:'/sell-property-in-jaipur',label:'List a property'}, {path:'/jaipur/buy/plots',label:'Land and plots'},
 {path:'/jaipur/buy/flats',label:'Flats and apartments'}, {path:'/jaipur/buy/villas',label:'Villas'},
 {path:'/jaipur/buy/houses',label:'Independent houses'}, {path:'/connect-with-us',label:'Contact / requirements'},
 {path:'/blog',label:'Property guides'}, {path:'/jaipur/properties',label:'All properties'}
] as const;
export type WebsiteService={id:string;label:string;title:string;text:string;href:string;link:string;enabled:boolean};
export type WebsiteFaq={id:string;q:string;a:string};
export const defaultWebsiteServices:WebsiteService[]=[
 {id:'buy',label:'For buyers',title:'Buy property in Jaipur.',text:'Compare property for sale in Jaipur by location, asking price and usable area. Review published homes and plots and enquire about current availability.',href:'/jaipur/buy',link:'Explore properties for sale',enabled:true},
 {id:'rent',label:'For renters',title:'Find a property for rent.',text:'Share your Jaipur locality, monthly budget and move-in plans. Browse current rental listings or send your requirements when no suitable home is published.',href:'/jaipur/rent',link:'Explore rental properties',enabled:true},
 {id:'sell',label:'For owners',title:'Sell or let your property.',text:'List a Jaipur flat, villa, house or plot you own or are authorised to market. Add the actual locality, clear photographs and current asking amount.',href:'/sell-property-in-jaipur',link:'List your property',enabled:true}
];
export const defaultWebsiteFaqs:WebsiteFaq[]=[
 {id:'nearby',q:'How can I find property near me in Jaipur?',a:'Use the location option to order mapped properties near your current position, or choose a locality manually. Open Find Your Home to compare property for sale by type, budget and bedrooms. Confirm the exact address and availability before visiting.'},
 {id:'rent',q:'How can I find a property for rent near me?',a:'Choose Rent and use the location option. Nearby ordering requires an actual saved map pin; manual locality selection is also available. If no rental matches, send your requirements to GD Homes.'},
 {id:'sell',q:'How do I sell or rent out my Jaipur property?',a:'Choose List your property, enter the actual Jaipur locality, select Buy for a sale listing or Rent for a rental listing, then add the asking amount, area, description and authorised photographs. Review before publishing.'},
 {id:'plots',q:'How do I find plots near me?',a:'Choose Land & Plots in Find Your Home, then use your location or select a preferred Jaipur locality. Compare gaj area, per-gaj rate and total asking price. Listings without a saved map pin cannot be reliably ordered by distance.'},
 {id:'areas',q:'Can I enquire about property in Mansarovar, Sanganer or Jhotwara?',a:'Share the Jaipur locality, budget and whether you want to buy, sell or rent. Review current listings first; if none match, send a requirement or list an authorised property. An enquiry does not mean stock is available in every area.'},
 {id:'prices',q:'Are property prices and availability verified?',a:'Prices and facilities are supplied by the advertiser. Confirm the exact property reference, availability, documents and all charges directly before making a decision. Sample listings do not represent available offers.'}
];
function records(raw:string,max:number){let rows:unknown;try{rows=JSON.parse(raw);}catch{throw Error('Use valid website content.');}if(!Array.isArray(rows)||rows.length>max||rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw Error('Use up to '+max+' valid content entries.');return rows as Record<string,unknown>[];}
function text(value:unknown,max:number){if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw Error('Complete content text using up to '+max+' characters.');return value.trim();}
function id(value:unknown){const result=text(value,80);if(!/^[a-z0-9-]+$/.test(result))throw Error('Use a stable lowercase content ID.');return result;}
function unique<T extends {id:string}>(rows:T[]){if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Content entry IDs must be unique.');return rows;}
export function parseWebsiteServices(raw:string):WebsiteService[]{return unique(records(raw,8).map(row=>{if(typeof row.enabled!=='boolean'||!serviceDestinations.some(item=>item.path===row.href))throw Error('Choose a supported service destination and visibility.');return{id:id(row.id),label:text(row.label,60),title:text(row.title,100),text:text(row.text,600),href:row.href as string,link:text(row.link,80),enabled:row.enabled};}));}
export function parseWebsiteFaqs(raw:string):WebsiteFaq[]{return unique(records(raw,12).map(row=>({id:id(row.id),q:text(row.q,200),a:text(row.a,1200)})));}

export const websiteCategoryTypes=['Apartment','Villa','Independent House','Plot'] as const;
export type WebsiteCategory={id:string;type:typeof websiteCategoryTypes[number];name:string;detail:string;enabled:boolean};
export const defaultWebsiteCategories:WebsiteCategory[]=[
 {id:'apartments',type:'Apartment',name:'Apartments',detail:'Elevated city living',enabled:true},
 {id:'villas',type:'Villa',name:'Private villas',detail:'Space to be yourself',enabled:true},
 {id:'houses',type:'Independent House',name:'Independent homes',detail:'A world of your own',enabled:true},
 {id:'plots',type:'Plot',name:'Land & plots',detail:'Build your own dream',enabled:true}
];
export function parseWebsiteCategories(raw:string):WebsiteCategory[]{
 const entries=unique(records(raw,4).map(row=>{
  if(typeof row.enabled!=='boolean'||!websiteCategoryTypes.includes(row.type as WebsiteCategory['type']))throw Error('Choose a supported property category and visibility.');
  return {id:id(row.id),type:row.type as WebsiteCategory['type'],name:text(row.name,60),detail:text(row.detail,160),enabled:row.enabled};
 }));
 if(new Set(entries.map(item=>item.type)).size!==entries.length)throw Error('Each property category may appear only once.');
 return entries;
}
