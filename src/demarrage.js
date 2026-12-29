// Lot D : démarrer le tour (verrouillage de la réunion). Le serveur refait tous les contrôles ;
// l'écran montre ce qui manque et ne propose le bouton qu'au créateur.
let DEMC=false,DEMOK=false;
const dT=(fr,en)=>LG=='en'?en:fr;
const DEM_POSTES={president:['Président','President'],secretaire:['Secrétaire','Secretary'],censeur:['Censeur','Censor'],tresorier:['Trésorier','Treasurer']};

// Les contrôles avant démarrage, les mêmes que ceux du serveur (controle_demarrage).
function demControles(r){const t=entTour(r),p=e3Postes(r),actif=id=>r.mem.some(m=>m.id==id);
const places=new Set(e3Ordre(r).map(x=>x.membre_id).filter(actif)),oublies=r.mem.filter(m=>!sab(r,m.id)&&!places.has(m.id));
const libres=POSTES.map(([k])=>k).filter(k=>!p[k]||!actif(p[k]));
const sans=regSansMontant(r);
return {t,p,places:places.size,oublies,libres,sans,ok:!sans.length&&!!t&&t.etat=='preparation'&&!libres.length&&!oublies.length&&places.size>=2}}

const demLigne=(ok,txt)=>`<div class="r"><span>${ok?'✅':'❌'} ${txt}</span></div>`;

// Onglet Membres : état du tour, et pour le créateur la liste de contrôle et le bouton.
function demarrageUI(r){const t=entTour(r);if(!t)return '';
if(t.etat!='preparation'){const d=t.verrouille_le?new Date(t.verrouille_le).toLocaleDateString(LOC()):'';
return `${DEMOK?`<div class="c" style="border-left-color:var(--pr)"><b>✅ ${dT('Le tour a démarré. La réunion est verrouillée.','The round has started. The group is locked.')}</b></div>`:''}<div class="c"><b>🔒 ${dT(`Tour ${t.numero} démarré`,`Round ${t.numero} started`)}${d?' · '+esc(d):''}</b><div class="mu">${dT('Le bureau, l’ordre de passage, le règlement et les montants ne changent plus.','The board, the order of turns, the rules and the amounts can no longer change.')}</div><div class="mu" style="margin-top:4px">${dT('Pour modifier après le lancement : accord des 4 du bureau (bientôt).','To change anything after the launch: agreement of the 4 board members (coming soon).')}</div></div>`}
const c=demControles(r),crea=r.role=='createur'&&!r.off;
if(!crea)return `<h2>${dT('Démarrage du tour','Starting the round')}</h2><div class="c"><span class="mu">${dT('Le tour n’a pas encore démarré. Le créateur le démarrera quand le bureau et l’ordre de passage seront prêts.','The round has not started yet. The creator will start it when the board and the order of turns are ready.')}</span></div>`;
const nomP=k=>DEM_POSTES[k][LG=='en'?1:0];
return `<h2>${dT(`Démarrer le tour ${t.numero}`,`Start round ${t.numero}`)}</h2><div class="c"><div class="mu" style="margin-bottom:6px">${dT('Le démarrage verrouille la réunion. Avant, il faut :','Starting locks the group. Before that, you need:')}</div>`
+demLigne(!c.libres.length,c.libres.length?dT('Bureau incomplet : ','Board incomplete: ')+c.libres.map(nomP).join(', ')+dT(' à désigner',' to be appointed'):dT('Bureau complet (4 postes)','Board complete (4 positions)'))
+demLigne(!c.oublies.length,c.oublies.length?dT('Pas encore placé(s) dans l’ordre de passage : ','Not yet placed in the order of turns: ')+c.oublies.map(m=>esc(m.n)).join(', '):dT('Tous les membres sont placés dans l’ordre de passage','All members are placed in the order of turns'))
+demLigne(c.places>=2,dT(`Au moins 2 membres dans l’ordre de passage (${c.places} aujourd’hui)`,`At least 2 members in the order of turns (${c.places} today)`))
+demLigne(!c.sans.length,c.sans.length?dT('Cotisation à fixer dans les règles pour : ','Contribution to be set in the rules for: ')+c.sans.map(m=>esc(m.n)).join(', '):dT('Cotisation fixée pour chaque membre','Contribution set for every member'))
+(c.ok?`<button class="ac" style="margin-top:8px" onclick="demOuvrir()">🔒 ${dT('Démarrer le tour…','Start the round…')}</button>`
:`<div class="mu" style="margin-top:6px">${dT('Le bouton « Démarrer le tour » apparaîtra quand tout sera prêt.','The “Start the round” button will appear when everything is ready.')}</div>`)+'</div>'}

// Écran de confirmation : ce qui sera figé, ce qui reste possible, et une case à cocher.
function demConfirmUI(r){const c=demControles(r),t=c.t,o=e3Ordre(r).filter(x=>r.mem.some(m=>m.id==x.membre_id)),mois=o.map(x=>e3Idx(r,x.mois));
const de=mois.length?mlab(Math.min(...mois),LG):'',a=mois.length?mlab(Math.max(...mois),LG):'';
return `<h2>${dT(`Démarrer le tour ${t.numero} ?`,`Start round ${t.numero}?`)}</h2>
<div class="c" style="border-left-color:var(--rd)"><b>${dT('Ce choix est définitif.','This cannot be undone.')}</b><div class="mu">${dT('Après le démarrage, la réunion est verrouillée pour tout le tour.','After the start, the group is locked for the whole round.')}</div></div>
<div class="c"><b>${dT('Bureau','Board')}</b>${POSTES.map(([k])=>`<div class="r"><span>${DEM_POSTES[k][LG=='en'?1:0]}</span><b>${esc(e3Nom(r,c.p[k]))}</b></div>`).join('')}
<div style="margin-top:8px"><b>${dT('Ordre de passage','Order of turns')}</b></div><div class="mu">${dT(`${c.places} membre(s) placé(s), de ${de} à ${a}.`,`${c.places} member(s) placed, from ${de} to ${a}.`)}</div></div>
<div class="c"><b>📜 ${dT('Relisez les règles','Read the rules again')}</b>${regListeUI(r)}</div>
<div class="c"><b>🔒 ${dT('Ne changeront plus','Will no longer change')}</b><div class="mu">${dT('Le bureau, l’ordre de passage, le règlement, les règles de confidentialité, la date de début et toutes les règles de la réunion (monnaie, cotisations, repas, amendes, aides, jours de séance et options).','The board, the order of turns, the rules text, the privacy rules, the start date and all group rules (currency, contributions, meal, fines, aid, session days and options).')}</div>
<div style="margin-top:8px"><b>✅ ${dT('Restent possibles','Still possible')}</b></div><div class="mu">${dT('Enregistrer les cotisations, écrire les comptes rendus, envoyer les liens WhatsApp et gérer les codes PIN, retirer un membre avec l’accord du bureau.','Recording contributions, writing minutes, sending WhatsApp links and managing PINs, removing a member with the board’s agreement.')}</div></div>
<div class="c"><label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" class="ac" id="demok" style="width:auto;margin-top:3px"> <span>${dT('J’ai compris : le démarrage verrouille la réunion et ne peut pas être annulé.','I understand: starting locks the group and cannot be undone.')}</span></label>
<button class="ac" style="margin-top:8px" onclick="demConfirmer()">${dT('Confirmer le démarrage','Confirm the start')}</button> <button class="ac g" style="margin-top:8px" onclick="demAnnuler()">${dT('Annuler','Cancel')}</button></div>`}

function demOuvrir(){DEMC=true;DEMOK=false;ERR='';render();try{window.scrollTo(0,0)}catch(e){}}
function demAnnuler(){DEMC=false;ERR='';render()}
async function demConfirmer(){const k=document.getElementById('demok');
if(!k||!k.checked){ERR=dT('Cochez la case « J’ai compris » pour confirmer.','Tick the “I understand” box to confirm.');render();return}
const r=R();let ok=false;await accAction(async()=>{const {error}=await SB.rpc('demarrer_tour',{r:r.id});if(error)throw error;ok=true;DEMC=false;DEMOK=true;await e3Recharger()});
if(!ok){DEMC=false;render()}}

// Écrans qui ne sont pas encore reliés au serveur : rien n'y est enregistré.
function pasEnregistreUI(quoi){return `<div class="c" style="border-left-color:var(--ac)"><b>🚧 ${dT('Pas encore enregistré','Not saved yet')}</b><div class="mu">${quoi}</div></div>`}
function caisseSbUI(){return pasEnregistreUI(dT('La caisse, les amendes, les aides et les prêts ne sont pas encore enregistrés sur le serveur. Rien ne peut être saisi ici pour l’instant : tenez-les à part (cahier ou tableur) en attendant.','The cash box, fines, aid and loans are not saved on the server yet. Nothing can be entered here for now: keep track of them separately (notebook or spreadsheet) in the meantime.'))}
function resumeSbUI(){return pasEnregistreUI(dT('Seules les notes de séance sont enregistrées. Les montants de ce résumé (entrées, amendes, aides, présences) ne le sont pas encore et restent à zéro.','Only the session notes are saved. The amounts in this summary (entries, fines, aid, attendance) are not saved yet and stay at zero.'))}
