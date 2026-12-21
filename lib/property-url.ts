type UrlProperty={id:string;reference?:string;title:string;city?:string;locality:string};
export function urlSlug(value:string){return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,120).replace(/-+$/,'');}
export function propertyKey(property:UrlProperty){return urlSlug(property.reference||property.id);}
export function propertyPath(property:UrlProperty){return `/properties/${urlSlug(property.city||'Jaipur')}/${urlSlug(property.locality)||'city'}/${urlSlug(property.title)||'property'}--${propertyKey(property)}`;}
export function resolvePropertyPath<T extends UrlProperty>(properties:T[],segments:string[]){
 if(segments.length===1)return properties.find(property=>property.id===segments[0]);
 if(segments.length!==3)return;
 const key=segments[2].split('--').at(-1);
 return properties.find(property=>propertyKey(property)===key);
}
