// ╔═══ §10.2 ─── LOCK-SYSTEM (Passwort für das Feintuning) ────────────╗
//     SHA-256-Hash. Das Zahnrad öffnet die Einstellungen ohne Passwort;
//     das Schloss sitzt nur vor dem Feintuning (Regler, Neuberechnen,
//     Einblenden), weil nur das in die Liga schreibt.
// ╚═════════════════════════════════════════════════════════════════════════╝
const SETTINGS_HASH='03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';
let settingsUnlocked=false;

// Nach dem Entsperren steht das Feintuning unter den übrigen Einstellungen;
// die Seite fährt zu ihm, statt oben stehen zu bleiben.
function _zumFeintuning(){
  const f=document.getElementById('feintuning');
  if(f) window.scrollTo(0, Math.max(0, f.getBoundingClientRect().top + window.scrollY - 76));
}
// Dieselbe Frage wie jede andere der App (`bestaetigen`, [§C27]). Vorher war
// es ein eigenes Fenster mit eigenen Knöpfen, und die Zurück-Taste kannte es
// nicht: sie wechselte dahinter den Reiter, und das Fenster blieb stehen.
async function openSettingsLock(){
  if(!settingsUnlocked) settingsUnlocked=await bestaetigen({ic:'lock',titel:'Feintuning',
    text:'Die Regler der Elo-Formel sind mit einem Passwort geschützt.',ja:'Öffnen',
    feld:{typ:'password',platz:'Passwort',falsch:'Falsches Passwort',pruef:_passwortStimmt}});
  if(!settingsUnlocked)return;
  tab='settings';_renderNachEingabe();_zumFeintuning();
}
async function _passwortStimmt(pw){
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pw));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('')===SETTINGS_HASH;
}

document.getElementById('settingsBtn').onclick=()=>_nebenReiter('settings');

// Recap-Button: nur sichtbar wenn es archivierte Saisons gibt
(function setupRecapBtn(){
  const btn=document.getElementById('recapBtn');
  if(!btn)return;
  // updateRecapBtn wird auch nach Saison-Archivierung aufgerufen
  window._updateRecapBtn=function(){
    const past=seasons.filter(s=>s.id!==currentSeason().id);
    btn.style.visibility=past.length?'visible':'hidden';
  };
  btn.onclick=()=>{
    const past=seasons.filter(s=>s.id!==currentSeason().id);
    if(!past.length)return;
    // Jüngste vergangene Saison zeigen
    showSeasonRecap(past[0]);
  };
})();

// Positionsverlauf-Button: nur sichtbar wenn die aktuelle Saison ≥1 Match hat.
// Auto-Update nach loadAll & nach jeder Match-Eingabe (via persistRecalc).
(function setupPosHistBtn(){
  const btn=document.getElementById('posHistBtn');
  if(!btn)return;
  window._updatePosHistBtn=function(){
    const has = matchesInSeason(currentSeason().id).length > 0;
    btn.style.visibility = has ? 'visible' : 'hidden';
  };
  btn.onclick = () => showPositionHistory();
})();
document.getElementById('logoHome').onclick=()=>{tab='ranking';period='season';ligaSeasonId=null;ligaSicht='spieler';rekKammer='';chronikJahr='';chronikNur='';einblickOffen='';closeSheet(true);_renderNachEingabe();window.scrollTo(0,0);};
document.getElementById('fab').onclick=()=>_nebenReiter('match');

