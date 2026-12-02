import {supaGet,supaSet} from './supabase-client.js?v=remember4';
import {setSyncStatus} from './ui.js?v=remember4';
const dirty=new Set(),flushers=[];
window.addEventListener('beforeunload',e=>{if(dirty.size){e.preventDefault();e.returnValue=true}});
export const flushAll=()=>Promise.all(flushers.map(f=>f()));
export function createSyncStore({rowId,localKey}){
 let pending,running,timer;
 async function load(){
   let raw=await supaGet(rowId);
   const old=localStorage.getItem(localKey);
   if(old){
     // Preserve divergent copies privately before removing plaintext from this browser.
     if(raw===null){await supaSet(rowId,old,true);raw=await supaGet(rowId)}
     if(raw===null)throw Error('Migration failed');
     if(raw!==old){
       const backup=-Number('0x'+crypto.randomUUID().replaceAll('-','').slice(0,13));
       const archive=JSON.stringify({source:localKey,data:old});
       await supaSet(backup,archive,true);
       if(await supaGet(backup)!==archive)throw Error('Backup failed');
     }
     if(localStorage.getItem(localKey)===old)localStorage.removeItem(localKey);
   }
   for(let i=0;i<2 && typeof raw==='string';i++)raw=JSON.parse(raw);
   setSyncStatus('ok','Συγχρονισμένο ✓');return raw;
 }
 async function flushNow(){
   clearTimeout(timer);
   if(running){await running;return flushNow()}
   if(pending===undefined)return;
   const snapshot=pending;
   running=supaSet(rowId,snapshot);
   try{await running;if(pending===snapshot){pending=undefined;dirty.delete(rowId)}
     if(!dirty.size)setSyncStatus('ok','Συγχρονισμένο ✓');
   }catch(e){setSyncStatus('err','Δεν αποθηκεύτηκε · επανάληψη');timer=setTimeout(auto,5000);throw e}
   finally{running=null}
   if(pending!==undefined)return flushNow();
 }
 function auto(){flushNow().catch(()=>{})}
 function save(data){pending=JSON.stringify(data);dirty.add(rowId);setSyncStatus('loading','Αποθήκευση…');clearTimeout(timer);timer=setTimeout(auto,300)}
 flushers.push(flushNow);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)auto()});
 return {load,save,flushNow};
}