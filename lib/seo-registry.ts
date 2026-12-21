import { areaPages } from './seo-locations.ts';
import { starterGuides } from './seo-guides.ts';
export type SeoLocation={id:string;slug:string;name:string;hindiName:string;parentId:string;kind:'locality'|'road'|'pincode';description:string;aliases:string[];pincodes:string[];source:string;verifiedAt:string;approved:boolean};
export type SeoPage={path:string;title:string;description:string;noindex:boolean;keyword:string};
export type SeoArticle={slug:string;title:string;summary:string;body:string;language:'en'|'hi';sourceUrls:string[];status:'draft'|'published';author:string;updatedAt:string};
export type SeoRedirect={from:string;to:string};
export type SeoConfiguration={threshold:number;locations:SeoLocation[];pages:SeoPage[];articles:SeoArticle[];redirects:SeoRedirect[]};
export const postalSource='https://www.indiapost.gov.in/Financial/DOP_PDFFiles/PostOfficesOnline.pdf';
// Postal office associations only. These are not polygons or proof of a particular property's PIN.
export const verifiedPostalOffices=[{code:'302020',offices:['Mansarovar']},{code:'302021',offices:['Vaishali Nagar']},{code:'302025',offices:['Jagatpura']},{code:'302029',offices:['Sanganer Bazar']},{code:'302017',offices:['Malviya Nagar']},{code:'302019',offices:['Shyam Nagar']},{code:'302037',offices:['Mahindra World City']}];
export function defaultSeoConfiguration():SeoConfiguration {
  return {threshold:75,locations:Object.entries(areaPages).map(([slug,page])=>({id:`jaipur-${slug}`,slug,name:page.name,hindiName:'',parentId:'jaipur',kind:slug.endsWith('-road')?'road':'locality',description:page.focus,aliases:[],pincodes:[],source:'GD Homes existing locality guide and advertiser-supplied listing locations',verifiedAt:'',approved:true})),pages:[],articles:structuredClone(starterGuides),redirects:[]};
}
export function validateSeoConfiguration(input:unknown):SeoConfiguration {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Submit valid SEO configuration.');
  const value=input as Record<string,unknown>;
  const text=(input:unknown,max:number)=>{if(typeof input!=='string'||input.trim().length>max)throw new Error(`Use text up to ${max} characters.`);return input.trim();};
  const rows=(key:string,max:number)=>{const rows=value[key];if(!Array.isArray(rows)||rows.length>max||rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw new Error(`Use up to ${max} valid ${key}.`);return rows as Record<string,unknown>[];};
  const slug=(input:unknown)=>{const result=text(input,100);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result))throw new Error('Use a lowercase slug with letters, numbers and hyphens.');return result;};
  const path=(input:unknown)=>{const result=text(input,300);if(!/^\/(?!\/)[a-z0-9/-]*$/.test(result)||result.includes('..')||/^\/(api|admin|_next)(\/|$)/.test(result))throw new Error('Use a public internal path without queries or fragments.');return result;};
  const strings=(input:unknown,max:number,length=160)=>{if(!Array.isArray(input)||input.length>max)throw new Error(`Use up to ${max} text values.`);return input.map(item=>text(item,length)).filter(Boolean);};
  const https=(input:unknown)=>{const result=text(input,700);try{const url=new URL(result);if(url.protocol==='https:'&&!url.username&&!url.password)return result;}catch{}throw new Error('Reference URLs must use HTTPS.');};
  const locations=rows('locations',100).map(row=>{const name=text(row.name,120),description=text(row.description,5000);if(!name)throw new Error('Location name is required.');const pincodes=strings(row.pincodes,20);if(pincodes.some(code=>!verifiedPostalOffices.some(office=>office.code===code)))throw new Error('Use only supported verified postal-office PINs.');if(!['locality','road','pincode'].includes(String(row.kind)))throw new Error('Choose a supported location type.');return{id:text(row.id,120)||`jaipur-${slug(row.slug)}`,slug:slug(row.slug),name,hindiName:text(row.hindiName||'',120),parentId:'jaipur',kind:row.kind as SeoLocation['kind'],description,aliases:strings(row.aliases,20),pincodes,source:text(row.source,700),verifiedAt:text(row.verifiedAt||'',40),approved:row.approved===true};});
  const pages=rows('pages',100).map(row=>({path:path(row.path),title:text(row.title,180),description:text(row.description,400),noindex:row.noindex===true,keyword:text(row.keyword||'',160)}));
  const articles=rows('articles',50).map(row=>{const article={slug:slug(row.slug),title:text(row.title,180),summary:text(row.summary,400),body:text(row.body,30000),language:row.language==='hi'?'hi' as const:'en' as const,sourceUrls:strings(row.sourceUrls,10,700).map(https),status:row.status==='published'?'published' as const:'draft' as const,author:text(row.author||'',120),updatedAt:text(row.updatedAt||'',40)};if(article.status==='published'&&(!article.title||article.summary.length<60||article.body.length<600||!article.author||!article.sourceUrls.length))throw new Error('Published guides need a title, useful summary, substantive content, author and references.');return article;});
  const redirects=rows('redirects',50).map(row=>({from:path(row.from),to:path(row.to)}));
  for(const [items,key]of[[locations,'slug'],[pages,'path'],[redirects,'from']]as const){if(new Set(items.map(item=>(item as unknown as Record<string,string>)[key])).size!==items.length)throw new Error(`Duplicate ${key} values are not allowed.`);}
  if(new Set(articles.map(article=>`${article.language}:${article.slug}`)).size!==articles.length)throw new Error('Duplicate guide slugs in the same language are not allowed.');
  for(const redirect of redirects){if(redirect.from===redirect.to||redirects.some(other=>other.from===redirect.to))throw new Error('Redirect loops and chains are not allowed.');if(/^\/(?:$|properties(?:\/|$)|jaipur(?:\/|$)|guides(?:\/|$)|hi(?:\/|$)|buy(?:\/|$)|property(?:\/|$)|property-types(?:\/|$)|privacy-policy|listing-information-policy|buy-property|sell-property|rent-property|our-story|connect-with-us|wishlist)/.test(redirect.from))throw new Error('Existing core and property URLs cannot be redirected here.');}
  const threshold=Number(value.threshold);if(!Number.isInteger(threshold)||threshold<75||threshold>100)throw new Error('Indexing threshold must be 75â€“100.');
  return {threshold,locations,pages,articles,redirects};
}
