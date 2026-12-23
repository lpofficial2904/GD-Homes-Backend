import 'dotenv/config';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {readStore,updateStore} from '../lib/store.ts';
import {assignPropertyRoutes} from '../lib/property-url.ts';
const rollback=process.argv.indexOf('--rollback');
if(rollback>=0){
 const backup=JSON.parse(await readFile(process.argv[rollback+1],'utf8'));
 await updateStore(data=>{for(const saved of backup){const p=data.properties.find(p=>p.id===saved.id);if(!p)continue;if(JSON.stringify(p.route)!==JSON.stringify(saved.after))throw Error('A newer route edit exists; rollback stopped.');if(saved.before)p.route=saved.before;else delete p.route;}});
 console.log('Only saved route fields restored; properties and relationships retained.');
}else{
 const data=await readStore(),before=new Map(data.properties.map(p=>[p.id,p.route]));assignPropertyRoutes(data.properties);
 const invalid=data.properties.filter(p=>!p.route).map(p=>({id:p.id,reason:'Missing or reserved city/area'}));
 const changes=data.properties.filter(p=>JSON.stringify(before.get(p.id))!==JSON.stringify(p.route)).map(p=>({id:p.id,before:before.get(p.id)||null,after:p.route}));
 console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'dry-run',changes:changes.length,invalid},null,2));
 if(process.argv.includes('--apply')){
  if(invalid.length)throw Error('Correct invalid records before applying.');
  await mkdir('data/backups',{recursive:true});const file='data/backups/property-urls-'+Date.now()+'.json';await writeFile(file,JSON.stringify(changes,null,2));
  await updateStore(current=>{assignPropertyRoutes(current.properties);});console.log('Route fields saved. Private rollback file: '+file);
 }
}
process.exit(0);
