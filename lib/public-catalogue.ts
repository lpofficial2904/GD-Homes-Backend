import type { Property } from './properties.ts';
import { readStore } from './store.ts';
import { storageMode } from './storage-config.ts';
import { isJaipurCity } from './service-area.ts';
export async function readPublicProperties():Promise<Property[]>{
  if(storageMode()==='mongodb'){
    const {getMongoDatabase}=await import('./mongodb.ts');
    const rows=await(await getMongoDatabase()).collection('properties').find({$or:[{status:'published'},{status:{$exists:false}}]},{projection:{_id:0,_order:0}}).toArray();
    return(rows as unknown as Property[]).filter(property=>isJaipurCity(property.city));
  }
  return(await readStore()).properties.filter(property=>isJaipurCity(property.city)&&(!property.status||property.status==='published'));
}
