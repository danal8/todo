// js/app.js — Entry point. Συνδέει todos/notes/market και τα κοινά UI utilities.

import { initLightbox } from './ui.js?v=remember4';
import { initTodos, render as renderTodos } from './todos.js?v=quicktime1';
import { initNotes, renderFabInto as renderNotesFab } from './notes.js?v=remember4';
import { initMarket, renderFabInto as renderMarketFab } from './market.js?v=remember4';

// Καθαρίζουμε τυχόν παλιό service worker (από προηγούμενη PWA προσπάθεια) χωρίς να αγγίξουμε δεδομένα.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then(regs => regs.forEach(reg => reg.unregister()))
    .catch(() => {});
}

// Τα modules notes/market δεν ξέρουν τίποτα για το todos.js — απλά εκθέτουν
// renderFabInto(row, onToggle) ώστε το todos.js να μπορεί να τα ενσωματώσει
// στη γραμμή λιστών χωρίς κυκλική εξάρτηση.
window.__todoExtraButtons = (row) => {
  renderNotesFab(row, renderTodos);
  renderMarketFab(row, renderTodos);
};

async function boot() {
  initLightbox();
  await Promise.all([initNotes(), initMarket()]);
  await initTodos(); // τελευταίο, ώστε τα __todoExtraButtons να είναι έτοιμα όταν γίνει το πρώτο render
}

import {login,logout,hasSession,restore} from './supabase-client.js?v=remember4';
import {flushAll} from './sync-store.js?v=remember4';
const $=id=>document.getElementById(id);
$('reveal').onclick=()=>{
 const visible=$('password').type==='password';
 $('password').type=visible?'text':'password';
 $('reveal').setAttribute('aria-label',visible?'Απόκρυψη κωδικού':'Εμφάνιση κωδικού');
};
$('enter').disabled=false;
$('signin').onsubmit=async e=>{
 e.preventDefault();
 $('enter').disabled=true;
 $('message').textContent='';
 try{await login($('email').value.trim(),$('password').value)}
 catch{ $('message').textContent='Η σύνδεση απέτυχε. Έλεγξε τα στοιχεία σου και τη σύνδεση στο διαδίκτυο.';$('enter').disabled=false;return }
 $('signin').reset();
 await openTodo();
};
async function openTodo(){
 $('signin').style.display='none'; $('restoring').hidden=false;
 try{await boot();document.body.classList.remove('locked');renderTodos()}
 catch{document.body.classList.add('locked');$('restoring').textContent='Δεν φορτώθηκαν τα δεδομένα. Κάνε ανανέωση και δοκίμασε ξανά.'}
};
$('exit').onclick=async()=>{
 document.body.classList.add('locked');
 try{await flushAll()}catch{if(!confirm('Υπάρχουν μη αποθηκευμένες αλλαγές. Αποσύνδεση χωρίς αποθήκευση;')){document.body.classList.remove('locked');return}}
 await logout();
};
window.addEventListener('pagehide',()=>document.body.classList.add('locked'));
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});


function showLogin(message=''){
 $('message').textContent=message;
 $('restoring').hidden=true;
 $('signin').style.display='';
}
if(hasSession()){
 restore().then(openTodo).catch(()=>{
   if(hasSession()) $('restoring').textContent='Δεν ήταν δυνατή η επανασύνδεση. Δοκίμασε ανανέωση.';
   else showLogin('Η σύνδεση έληξε.');
 });
}else showLogin();
