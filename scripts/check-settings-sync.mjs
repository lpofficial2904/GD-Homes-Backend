import { mkdir, writeFile } from 'node:fs/promises';
const origin='http://127.0.0.1:3002';
const headers={Origin:'http://localhost:3002','X-Admin-Request':'1','Content-Type':'application/json'};
// Use the existing authorized operator credentials from the local environment.
import dotenv from 'dotenv';
dotenv.config({quiet:true});
if(!process.env.SETTINGS_CHECK_PASSWORD)throw new Error('Set SETTINGS_CHECK_PASSWORD for this local check.');
const login=await fetch(origin+'/api/admin/login',{method:'POST',headers,body:JSON.stringify({username:process.env.SETTINGS_CHECK_USER||'admin',password:process.env.SETTINGS_CHECK_PASSWORD})});
if(!login.ok)throw new Error('Admin login failed.');
const cookie=login.headers.get('set-cookie').split(';')[0];
const controller=new AbortController();let reader,oldValue,marker,changed=false;
const request=(method='GET',body)=>fetch(origin+'/api/admin/site-settings',{method,headers:{...headers,Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})});
try {
  const response=await request();const original=await response.json();if(!response.ok)throw new Error('Settings read failed.');
  oldValue=original.footerEyebrow;marker=oldValue+' [sync check]';
  await mkdir('data/backups/settings-sync-check',{recursive:true});await writeFile('data/backups/settings-sync-check/before.json',JSON.stringify(original,null,2),{mode:0o600});
  const stream=await fetch('http://127.0.0.1:3000/api/catalogue-events',{signal:controller.signal});if(!stream.ok)throw new Error('Website event stream unavailable.');
  reader=stream.body.getReader();const decoder=new TextDecoder();let buffer='';
  async function settingsEvent(){
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{for(;;){const index=buffer.indexOf('\n\n');if(index>=0){const event=buffer.slice(0,index);buffer=buffer.slice(index+2);if(event.startsWith('event: settings\n'))return JSON.parse(event.split('\ndata: ')[1]).revision;continue;}const chunk=await reader.read();if(chunk.done)throw new Error('Event stream ended');buffer+=decoder.decode(chunk.value,{stream:true});}}
    finally{clearTimeout(timeout);}
  }
  const initial=await settingsEvent();
  const saved=await request('PUT',{footerEyebrow:marker});if(!saved.ok)throw new Error((await saved.json()).error);changed=true;
  if((await (await request()).json()).footerEyebrow!==marker)throw new Error('Database read-back mismatch');
  const next=await settingsEvent();if(next===initial)throw new Error('Settings revision did not update');
  const website=await fetch('http://127.0.0.1:3000/api/site-settings',{cache:'no-store'});if((await website.json()).footerEyebrow!==marker)throw new Error('Website settings did not update');
  console.log('Admin partial save, database read-back, website API and live settings event all verified.');
}finally{
  controller.abort();await reader?.cancel().catch(()=>{});
  if(changed){const current=await (await request()).json();if(current.footerEyebrow===marker){const result=await request('PUT',{footerEyebrow:oldValue});if(!result.ok)throw new Error('Restore failed; original value is in private backup.');console.log('Temporary verification change restored.');}else console.log('A newer edit was preserved.');}
  await fetch(origin+'/api/admin/logout',{method:'POST',headers:{...headers,Cookie:cookie}});
}
