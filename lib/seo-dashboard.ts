import {propertyPath} from './property-url.ts';
import type { Store } from './store.ts';
import type { SeoConfiguration } from './seo-registry.ts';
import { contentEligibility, matchingInventory, publicInventory, localityUrl } from './seo-policy.ts';
import { hasMapPoint } from './nearby.ts';
export function seoDashboard(data:Store,config:SeoConfiguration){
  const inventory=publicInventory(data.properties);
  const issues:{severity:'Critical'|'High'|'Medium'|'Low';path:string;message:string}[]=[];
  const titles=new Map<string,string>();
  for(const property of inventory){const path=propertyPath(property),title=property.seo?.title||`${property.title} in ${property.locality}, Jaipur`;
    if(titles.has(title))issues.push({severity:'High',path,message:`Duplicate listing title also used at ${titles.get(title)}`});titles.set(title,path);
    if(!property.image)issues.push({severity:'High',path,message:'Missing listing image'});
    if(property.description.trim().length<100)issues.push({severity:'Medium',path,message:'Listing description needs more supplied property details'});
    if(!hasMapPoint(property))issues.push({severity:'Medium',path,message:'No actual map pin: cannot rank this listing by device distance'});
    if(!property.details?.values.pincode)issues.push({severity:'Low',path,message:'Property-specific PIN code is missing; locality PIN will not be inferred'});
  }
  const locations=config.locations.filter(location=>location.kind!=='pincode').map(location=>{const count=matchingInventory(inventory,{locality:location.name}).length;const eligibility=contentEligibility({inventoryCount:count,description:location.description,source:location.source,approved:location.approved,office:location.slug==='narayan-vihar',threshold:config.threshold});if(!eligibility.indexable)issues.push({severity:'Medium',path:localityUrl(location.slug),message:eligibility.reasons.join('; ')});return{...location,count,...eligibility};});
  const landingPages=new Map<string,{leads:number;qualified:number;closed:number}>();
  for(const enquiry of data.enquiries){const source=(enquiry as typeof enquiry&{attribution?:{landingPath?:string}}).attribution?.landingPath||'Unattributed';const value=landingPages.get(source)||{leads:0,qualified:0,closed:0};value.leads++;if(['contacted','site_visit','closed'].includes(enquiry.status||''))value.qualified++;if(enquiry.status==='closed')value.closed++;landingPages.set(source,value);}
  return{generatedAt:new Date().toISOString(),scope:'Stored catalogue/content checks, not a Google ranking or external crawl report',publishedProperties:inventory.length,indexableLocalities:locations.filter(location=>location.indexable).length,locations,issues,keywordMap:config.pages.map(page=>({keyword:page.keyword,path:page.path})),leadSummary:[...landingPages].map(([path,value])=>({path,...value})),accounts:{searchConsole:'Not connected',rankings:'Unavailable without authorized performance data'}};
}
