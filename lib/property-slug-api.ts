import {validSlug,resolvePropertyPath,propertyPath} from './property-url.ts';
import {storageMode} from './storage-config.ts';
import {readPublicProperties} from './public-catalogue.ts';
import {readSiteSettings} from './site-settings.ts';
import {companyDealer} from './company-contact.ts';
import type {Property} from './properties.ts';
import {z} from 'zod';
const slugRoute=z.array(z.string().max(100).refine(validSlug)).length(4);
export async function publicPropertyBySlug(segments:string[]){
 if(!slugRoute.safeParse(segments).success)return {status:400,error:'Invalid property URL.'};
 const path='/'+segments.join('/');let property:Property|undefined;
 if(storageMode()==='mongodb'){
  const{getMongoDatabase}=await import('./mongodb.ts');
  property=await(await getMongoDatabase()).collection('properties').findOne({'route.canonicalPath':path,$or:[{status:'published'},{status:{$exists:false}}]},{projection:{_id:0,_order:0}}) as unknown as Property|undefined;
 }
 // Compatibility for installations that have not applied the additive migration.
 property??=resolvePropertyPath(await readPublicProperties(),segments);
 if(!property||property.availability&&property.availability!=='available')return{status:404,error:'Property not found.'};
 return{status:200,property:{...property,dealer:companyDealer(property.dealer,await readSiteSettings())},canonicalPath:propertyPath(property)};
}
