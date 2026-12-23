import {initialPropertyFilters,type PropertyFilters} from './property-filters.ts';
const keys={bedrooms:'bhk',furnishing:'furnishing',listedBy:'listedBy',parking:'parking',minimum:'minPrice',maximum:'maxPrice',sort:'sort'} as const;
export function filtersFromQuery(query:string):PropertyFilters{
 const params=new URLSearchParams(query),result={...initialPropertyFilters};
 const choices={bedrooms:['Any','0','1','2','3','4+'],furnishing:['Any','Unfurnished','Semi furnished','Fully furnished'],listedBy:['Any','Owner','Agent','Builder'],parking:['Any','Available','No parking'],sort:['recommended','low','high']};
 for(const key of Object.keys(keys) as (keyof PropertyFilters)[]){const value=params.get(keys[key]);if(value===null)continue;if(key==='minimum'||key==='maximum'){if(/^\d{1,12}$/.test(value))result[key]=value;}else if(choices[key].includes(value))result[key]=value;}
 return result;
}
export function queryWithFilters(query:string,filters:PropertyFilters){const params=new URLSearchParams(query);for(const key of Object.keys(keys) as (keyof PropertyFilters)[]){if(filters[key]===initialPropertyFilters[key])params.delete(keys[key]);else params.set(keys[key],filters[key]);}params.delete('page');return params;}
