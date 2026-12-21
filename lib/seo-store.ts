import { mkdir, readFile, writeFile, rename, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { storageMode } from './storage-config.ts';
import { defaultSeoConfiguration, validateSeoConfiguration, type SeoConfiguration } from './seo-registry.ts';
export async function readSeoConfiguration():Promise<SeoConfiguration> {
  if(storageMode()==='mongodb'){
    const {getMongoDatabase}=await import('./mongodb.ts');
    const row=await(await getMongoDatabase()).collection<{_id:string;value:SeoConfiguration}>('seo_settings').findOne({_id:'public'});
    return row?.value?validateSeoConfiguration(row.value):defaultSeoConfiguration();
  }
  try{return validateSeoConfiguration(JSON.parse(await readFile(path.join(process.cwd(),'data/seo-settings.json'),'utf8')));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;return defaultSeoConfiguration();}
}
let queue:Promise<unknown>=Promise.resolve();
export function saveSeoConfiguration(input:unknown,actor:string){
  const value=validateSeoConfiguration(input);
  const operation=queue.then(async()=>{
    const previous=await readSeoConfiguration(),at=new Date().toISOString();
    value.articles=value.articles.map(article=>{const before=previous.articles.find(item=>item.slug===article.slug&&item.language===article.language);return {...article,updatedAt:JSON.stringify({...article,updatedAt:''})===JSON.stringify(before?{...before,updatedAt:''}:null)?before!.updatedAt:at};});
    const change={id:crypto.randomUUID(),at,actor,before:previous,after:value};
    if(storageMode()==='mongodb'){
      const {getMongoDatabase}=await import('./mongodb.ts');const db=await getMongoDatabase();
      await db.collection('seo_changes').insertOne(change);
      await db.collection<{_id:string;value:SeoConfiguration;updatedAt:string}>('seo_settings').updateOne({_id:'public'},{$set:{value,updatedAt:at}},{upsert:true});
    }else{
      const directory=path.join(process.cwd(),'data');await mkdir(directory,{recursive:true});
      await appendFile(path.join(directory,'seo-changes.ndjson'),JSON.stringify(change)+'\n','utf8');
      const file=path.join(directory,'seo-settings.json');await writeFile(file+'.tmp',JSON.stringify(value,null,2),'utf8');await rename(file+'.tmp',file);
    }
    return value;
  });queue=operation.catch(()=>{});return operation;
}
export async function seoChangeHistory(){
  if(storageMode()==='mongodb'){const{getMongoDatabase}=await import('./mongodb.ts');return(await getMongoDatabase()).collection('seo_changes').find({},{projection:{_id:0,id:1,at:1,actor:1}}).sort({at:-1}).limit(30).toArray();}
  try{return(await readFile(path.join(process.cwd(),'data/seo-changes.ndjson'),'utf8')).trim().split('\n').filter(Boolean).slice(-30).reverse().map(line=>{const{id,at,actor}=JSON.parse(line);return{id,at,actor};});}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return [];throw error;}
}
