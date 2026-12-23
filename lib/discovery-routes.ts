import type {Property} from './properties.ts';
import type {SeoConfiguration} from './seo-registry.ts';
import {publicInventory,matchingInventory,contentEligibility} from './seo-policy.ts';
export const discoveryTypes={plots:{type:'Plot',label:'Residential plots'},flats:{type:'Apartment',label:'Flats and apartments'},villas:{type:'Villa',label:'Villas'},houses:{type:'Independent House',label:'Houses'},commercial:{type:'Commercial',label:'Commercial properties'}} as const;
export function discoveryPage(segments:string[],properties:Property[],config:SeoConfiguration){
 if(segments[0]!=='jaipur'||segments.some(part=>!part||!/^[a-z0-9-]+$/.test(part)))return null;
 const parts=segments.slice(1);let area:string|undefined,intent:string|undefined,category:string|undefined;
 if(['properties','buy','rent'].includes(parts[0])){[intent,category]=parts;if(parts.length>2||intent==='properties'&&category)return null;}
 else{area=parts[0];[intent,category]=parts.slice(1);if(parts.length<2||parts.length>3||!['properties','buy','rent'].includes(intent)||intent==='properties'&&category)return null;}
 if(category&&!Object.hasOwn(discoveryTypes,category))return null;
 const location=area?config.locations.find(row=>row.slug===area&&row.approved&&row.kind!=='pincode'):undefined;if(area&&!location)return null;
 const purpose:'Buy'|'Rent'|undefined=intent==='buy'?'Buy':intent==='rent'?'Rent':undefined;
 const type=category?discoveryTypes[category as keyof typeof discoveryTypes]:undefined;
 const inventory=matchingInventory(properties,{purpose,type:type?.type,locality:location?.name});
 const place=location?`${location.name}, Jaipur`:'Jaipur';
 const title=`${type?.label||'Properties'} ${purpose==='Buy'?'for sale':purpose==='Rent'?'for rent':'to buy or rent'} in ${place}`;
 const intro=location?`${location.description} This collection focuses on ${type?.label.toLowerCase()||'listed properties'} ${purpose==='Rent'?'offered for rent':purpose==='Buy'?'offered for sale':'for buying and renting'}. Compare supplied floor areas, asking amounts and individual project details before arranging a viewing.`:`Explore ${type?.label.toLowerCase()||'properties'} ${purpose==='Rent'?'for rent':purpose==='Buy'?'for sale':'to buy or rent'} across Jaipur. Compare actual listing locations, property areas and asking amounts. A project starting price may apply only to its smallest plot; open the property for its full supplied details and contact options.`;
 const path='/'+segments.join('/');
 // New facet combinations are useful search pages, but require an explicit editorial page entry to index.
 const approved=(!category&&!purpose)||!location||config.pages.some(page=>page.path===path&&!page.noindex&&page.description.length>=100&&page.keyword);
 const eligible=contentEligibility({inventoryCount:inventory.length,description:intro,source:location?.source||'GD Homes published Jaipur inventory',approved:!!approved,threshold:config.threshold});
 return{path,title,intro,inventory,purpose,location,type,category,indexable:eligible.indexable,reasons:eligible.reasons};
}
export function discoveryPaths(properties:Property[],config:SeoConfiguration){
 const candidates=[['jaipur','properties'],['jaipur','buy'],['jaipur','rent']];
 for(const intent of ['buy','rent'])for(const type of Object.keys(discoveryTypes))candidates.push(['jaipur',intent,type]);
 for(const location of config.locations.filter(row=>row.approved&&row.kind!=='pincode')){candidates.push(['jaipur',location.slug,'properties'],['jaipur',location.slug,'buy'],['jaipur',location.slug,'rent']);for(const intent of ['buy','rent'])for(const type of Object.keys(discoveryTypes))candidates.push(['jaipur',location.slug,intent,type]);}
 return candidates.map(parts=>discoveryPage(parts,publicInventory(properties),config)).filter(page=>page?.indexable);
}
