import { createHash } from 'node:crypto';
export function createSettingsHub(readSettings: () => Promise<unknown>, intervalMs = 1500) {
  const listeners=new Set<(revision:string)=>void>();
  let revision='';let pending:Promise<string>|null=null;let timer:ReturnType<typeof setInterval>|undefined;
  function check():Promise<string> {
    if(pending)return pending;
    pending=readSettings().then(settings=>{
      const next=createHash('sha256').update(JSON.stringify(settings)).digest('hex');
      if(next!==revision){revision=next;listeners.forEach(listener=>listener(next));}
      return next;
    }).finally(()=>{pending=null;});
    return pending;
  }
  return {check,subscribe(listener:(revision:string)=>void){
    listeners.add(listener);if(revision)listener(revision);
    if(!timer){timer=setInterval(()=>{void check().catch(()=>{});},intervalMs);timer.unref?.();}
    void check().catch(()=>{});
    return()=>{listeners.delete(listener);if(!listeners.size&&timer){clearInterval(timer);timer=undefined;}};
  }};
}
