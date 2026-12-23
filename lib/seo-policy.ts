import type { Property } from './properties.ts';
import { isJaipurCity } from './service-area.ts';
import { matchesLocality } from './property-localities.ts';
export const seoRoutes = { home:'/', buy:'/buy-property-in-jaipur', sell:'/sell-property-in-jaipur', rent:'/rent-property-in-jaipur', properties:'/properties', story:'/our-story', contact:'/connect-with-us', guides:'/guides/jaipur' } as const;
export const propertyUrl = (id:string) => `/properties/${encodeURIComponent(id)}`;
export const localityUrl = (slug:string) => `/jaipur/${encodeURIComponent(slug)}`;
export const pincodeUrl = (code:string) => `/property/jaipur/pincode/${encodeURIComponent(code)}`;
export function publicInventory(properties:Property[]) { return properties.filter(property=>!property.id.startsWith('gd-')&&(!property.availability||property.availability==='available')&&isJaipurCity(property.city)&&(!property.status||property.status==='published')); }
export function matchingInventory(properties:Property[], filters:{locality?:string;pincode?:string;purpose?:string;type?:string}) {
  return publicInventory(properties).filter(property=>(!filters.locality||matchesLocality(property,filters.locality))&&(!filters.pincode||String(property.details?.values.pincode||'')===filters.pincode)&&(!filters.purpose||property.purpose===filters.purpose)&&(!filters.type||property.type===filters.type));
}
export function contentEligibility({inventoryCount,description,source,approved,office=false,threshold=75}:{inventoryCount:number;description:string;source:string;approved:boolean;office?:boolean;threshold?:number}) {
  const reasons:string[]=[];
  if(!approved)reasons.push('Editorial approval required');
  if(!inventoryCount&&!office)reasons.push('No genuine published inventory');
  if(description.trim().length<180)reasons.push('Needs a useful, location-specific introduction');
  if(!source)reasons.push('A data source is required');
  const score=(inventoryCount>0||office?35:0)+(description.trim().length>=180?30:0)+(source?20:0)+(approved?15:0);
  return {score,indexable:reasons.length===0&&score>=Math.max(75,threshold),reasons};
}
export function askingStatistics(properties:Property[],minimumSample=3) {
  const median=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;};
  const groups=new Map<string,Property[]>();
  for(const property of publicInventory(properties)){const key=`${property.purpose}:${property.type}`;groups.set(key,[...(groups.get(key)||[]),property]);}
  return [...groups].map(([category,items])=>{
    const values=items.map(property=>property.price).filter(value=>Number.isFinite(value)&&value>0).sort((a,b)=>a-b);
    const rates=items.map(property=>property.type==='Plot'?property.pricing?.ratePerGaj:property.area>0?property.price/property.area:undefined).filter((value):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>0);
    return {category,sampleSize:values.length,sufficient:values.length>=minimumSample,min:values.length>=minimumSample?values[0]:null,max:values.length>=minimumSample?values.at(-1)!:null,median:values.length>=minimumSample?median(values):null,rateSampleSize:rates.length,medianRate:rates.length>=minimumSample?median(rates):null,rateUnit:items[0]?.type==='Plot'?'per gaj':'per sq.ft',methodology:'Listed total asking amounts within this category, not completed transactions or a market valuation. Plot ranges use the listed minimum total.'};
  });
}
