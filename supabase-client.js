// js/supabase-client.js
// Ένα ενιαίο, γενικό interface πάνω από τον πίνακα `tododata`.
// Κάθε "κατάστημα" δεδομένων (todos, notes, market) έχει το δικό του row id
// αλλά μοιράζονται όλα την ίδια λογική fetch/patch/post.

const SUPA_URL = 'https://odtbtugzilxsfqxlpofq.supabase.co';
const SUPA_KEY = 'sb_publishable_ch-7C1ihpZRrxEhXFqV1xA_hXPwq61S';


let session, refreshing, timer, leaving=false;
const key='todo.auth.refresh.v2',legacyKey='todo.auth.refresh.v1';
// An empty value records explicit logout and blocks migration from stale tabs.
if(localStorage.getItem(key)===null && sessionStorage.getItem(legacyKey))
  localStorage.setItem(key,sessionStorage.getItem(legacyKey));
sessionStorage.removeItem(legacyKey);
window.addEventListener('storage',e=>{
 if(e.storageArea===localStorage && (e.key===key || e.key===null) && !hasSession()){
   leaving=true;session=null;clearTimeout(timer);
   document.body.classList.add('locked');location.reload();
 }
});
const exclusive=fn=>navigator.locks ? navigator.locks.request(key,fn) : fn();
export function hasSession(){return !!localStorage.getItem(key)}
export function restore(){return renew()}
const owner='15bf2893-b196-4e8e-b1b1-b178a812e0b9';
async function grant(type,body){
 const r=await fetch(SUPA_URL+'/auth/v1/token?grant_type='+type,{method:'POST',headers:{apikey:SUPA_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000),cache:'no-store'});
 const next=await r.json();
 if(leaving || (type==='refresh_token' && body.refresh_token!==localStorage.getItem(key)))throw Error('Session changed');
 if(!r.ok||next.user?.id!==owner||!next.access_token||!next.refresh_token){
   if(r.ok||[400,401,403].includes(r.status)) localStorage.setItem(key,'');
   throw Error('Denied');
 }
 if(!leaving)localStorage.setItem(key,next.refresh_token);
 session=next;
 clearTimeout(timer);
 timer=setTimeout(()=>renew().catch(()=>location.reload()),Math.max(1000,(next.expires_in-60)*1000));
}
function renew(){return refreshing??=exclusive(()=>{
 const token=localStorage.getItem(key);
 if(!token||leaving)throw Error('Signed out');
 return grant('refresh_token',{refresh_token:token});
}).finally(()=>refreshing=null)}
export const login=(email,password)=>exclusive(()=>grant('password',{email,password}));
async function request(path,opts={}){
 if(!session||(!hasSession()&&!leaving))throw Error('Locked');
 if(!leaving && session.expires_at*1000<Date.now()+30000)await renew();
 const r=await fetch(SUPA_URL+path,{...opts,cache:'no-store',headers:{...opts.headers,apikey:SUPA_KEY,Authorization:'Bearer '+session.access_token}});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r;
}
export async function logout(){leaving=true;localStorage.setItem(key,'');clearTimeout(timer);try{await request('/auth/v1/logout?scope=local',{method:'POST',signal:AbortSignal.timeout(4500)})}finally{location.reload()}}
export async function supaGet(id){
 const rows=await (await request('/rest/v1/tododata?id=eq.'+id+'&select=data')).json();
 return rows[0]?.data??null;
}
export async function supaSet(id,data,initial=false){
 await request('/rest/v1/tododata?on_conflict=id',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution='+(initial?'ignore':'merge')+'-duplicates'},body:JSON.stringify({id,data})});
}
const photos=new Map(), base='/storage/v1/object/', legacy=SUPA_URL+base+'public/todo/';
function file(value){
 const name=value.startsWith(legacy)?value.slice(legacy.length):value;
 if(!/^task-[a-z0-9_-]+\.jpg$/i.test(name))throw Error('Invalid image');
 return name;
}
export function isLegacyBase64Photo(v){return /^data:image\/(jpeg|png|webp|gif);base64,/i.test(v)}
export async function displayPhoto(img,value){
 try{
 if(isLegacyBase64Photo(value)){img.src=value;return}
 const name=file(value);
 if(!photos.has(name)) photos.set(name,request(base+'authenticated/todo/'+name).then(r=>r.blob()).then(b=>URL.createObjectURL(b)).catch(e=>{photos.delete(name);throw e}));
 img.src=await photos.get(name);
 }catch{img.alt='Η φωτογραφία δεν φορτώθηκε'}
}
export async function uploadPhoto(id,url){
 const blob=await (await fetch(url)).blob(),name='task-'+crypto.randomUUID()+'.jpg';
 await request(base+'todo/'+name,{method:'POST',body:blob,headers:{'Content-Type':blob.type,'cache-control':'max-age=0'}});
 return name;
}
export async function deletePhoto(value){
 try{await request(base+'todo',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:[file(value)]})})}catch{}
}
