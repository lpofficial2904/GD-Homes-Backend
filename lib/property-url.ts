import type {Property} from './properties.ts';
export type PropertyRoute={slug:string;citySlug:string;areaSlug:string;propertyTypeSlug:string;canonicalPath:string;previousPaths:string[]};
export function urlSlug(value:string){return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'');}
const reserved=new Set(['api','admin','properties','buy','rent','sell','blog','guides','_next','wishlist']);
export function validSlug(value:string){return value===urlSlug(value)&&!!value&&!reserved.has(value);}
export function typeSlug(type:string){return ({Plot:'plots',Apartment:'flats',Villa:'villas',House:'houses','Independent House':'houses',Commercial:'commercial'} as Record<string,string>)[type]||urlSlug(type)||'properties';}
export function propertyKey(property:Pick<Property,'id'|'reference'>){return urlSlug(property.reference||property.id);}
export function generatedRoute(p:Property):PropertyRoute{
 const name=p.details?.values.projectName||p.title.replace(/\s*[-|]\s*\d.*$/,'');
 const slug=urlSlug(String(name))||'property',citySlug=urlSlug(p.city),areaSlug=urlSlug(p.locality),propertyTypeSlug=typeSlug(p.type);
 return {slug,citySlug,areaSlug,propertyTypeSlug,canonicalPath:'/'+[citySlug,areaSlug,propertyTypeSlug,slug].join('/'),previousPaths:[]};
}
export function propertyPath(property:Property){return property.route?.canonicalPath||generatedRoute(property).canonicalPath;}
export function assignPropertyRoutes(properties:Property[]){
 const occupied=new Set(properties.flatMap(p=>p.route?[p.route.canonicalPath,...p.route.previousPaths]:[]));
 for(const p of [...properties].sort((a,b)=>(a.reference||a.id).localeCompare(b.reference||b.id))){if(p.route)continue;
 const route=generatedRoute(p);if(!validSlug(route.citySlug)||!validSlug(route.areaSlug))continue;
 const base=route.canonicalPath;let number=2;while(occupied.has(route.canonicalPath))route.canonicalPath=base+'-'+number++;
 route.slug=route.canonicalPath.split('/').at(-1)!;occupied.add(route.canonicalPath);p.route=route;
 }return properties;
}
export function changePropertySlug(p:Property,slug:string,others:Property[]){
 if(!validSlug(slug))throw Error('Use a non-reserved lowercase property slug, up to 100 characters.');
 assignPropertyRoutes([p]);if(!p.route)throw Error('City and area are required for the property URL.');
 const next='/'+[p.route.citySlug,p.route.areaSlug,p.route.propertyTypeSlug,slug].join('/');
 if(others.some(other=>other.id!==p.id&&(propertyPath(other)===next||other.route?.previousPaths.includes(next))))throw Error('This property URL is already in use.');
 if(next!==p.route.canonicalPath){p.route.previousPaths=[...new Set([...p.route.previousPaths,p.route.canonicalPath])].filter(path=>path!==next);p.route.slug=slug;p.route.canonicalPath=next;}
}
export function resolvePropertyPath(properties:Property[],segments:string[]){
 assignPropertyRoutes(properties);const path='/'+segments.join('/');
 if(segments.length===1)return properties.find(p=>p.id===segments[0]);
 if(segments.length===3&&segments[2].includes('--'))return properties.find(p=>propertyKey(p)===segments[2].split('--').at(-1));
 return properties.find(p=>propertyPath(p)===path||p.route?.previousPaths.includes(path));
}
