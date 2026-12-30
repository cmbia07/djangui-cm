// Assistant « Lancer la réunion » (créateur, pendant la préparation), sur un seul écran :
// 1. la période (mois de début et de fin), 2. la méthode de classement, 3. l'aperçu de l'ordre,
// 4. la liste de contrôle, puis un seul bouton : classement, démarrage du tour et verrouillage d'un coup.
// Le serveur refait tous les contrôles (lancer_reunion, puis demarrer_tour) et enregistre exactement l'aperçu.
let LANC=null;
const LAN_M=[['sort','🎲 Au sort','🎲 Random draw'],['garder','📌 Garder l’ordre actuel et compléter les mois libres','📌 Keep the current order and fill the free months'],['alpha','🔤 Ordre alphabétique','🔤 Alphabetical order']];
const lanPeut=r=>{const t=entTour(r);return !!(SB&&r&&r.role=='createur'&&!r.off&&t&&t.etat=='preparation')};
function lanOuvrir(){LANC={methode:'sort',perm:null};DEMC=false;DEMOK=false;REGV=false;ERR='';tab='mem';render();try{window.scrollTo(0,0)}catch(e){}}
function lanFermer(){LANC=null;ERR='';render()}
function lanMethode(k){LANC.methode=k;render()}
function lanRetirer(){LANC.perm=null;render()}
function lanMelanger(ids){const a=ids.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Les mois de la période, à partir du début du tour.
// En durée calculée, la fin proposée = le début + un mois par nom entier.
function lanFinProposee(r){if(r.dur!='noms'||!nomsActifs(r))return r.d1;const d=nomsInfo(r).duree;if(!d)return r.d1;const [y,m]=r.d0.split('-').map(Number),k=y*12+m-1+d-1;return Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0')}
function lanMois(r){const t=entTour(r),d=Math.max(0,e3Idx(r,t.debut)),f=periodN(r)-1;return Array.from({length:Math.max(0,f-d+1)},(_,k)=>d+k)}
// L'ordre obtenu avec la méthode choisie : seuls les membres actifs hors année sabbatique.
function lanApercu(r,methode){const el=r.mem.filter(m=>!sab(r,m.id)),mois=lanMois(r),o=e3Ordre(r),l=[];let reste=[];
if(methode=='garder'){const pris=new Set();
for(const m of el){const x=o.find(y=>y.membre_id==m.id),j=x?e3Idx(r,x.mois):-1;if(x&&mois.includes(j)){l.push({id:m.id,j});pris.add(j)}else reste.push(m)}
// Un demi-nom sans mois rejoint d'abord un mois où un demi-nom est seul ; les autres vont sur les mois libres, deux demi-noms ensemble.
const seul=j=>{const x=l.filter(y=>y.j==j);return x.length==1&&r.dn&&nomPoids(r,e3Fiche(r,x[0].id))==.5};
for(const m of reste.slice()){if(r.dn&&nomPoids(r,m)==.5){const j=[...pris].find(seul);if(j!=null){l.push({id:m.id,j});reste=reste.filter(y=>y!==m)}}}
const libres=mois.filter(j=>!pris.has(j)),pl=nomsPlaces(r,reste.map(m=>m.id));pl.forEach((p,k)=>{if(k<libres.length)p.forEach(id=>l.push({id,j:libres[k]}))});reste=pl.slice(libres.length).flat().map(id=>e3Fiche(r,id))}
else{let ids;
if(methode=='alpha')ids=el.slice().sort((a,b)=>a.n.localeCompare(b.n,LOC(),{sensitivity:'base'})||String(a.id).localeCompare(String(b.id))).map(m=>m.id);
else{const p=LANC&&LANC.perm,ok=p&&p.length==el.length&&el.every(m=>p.includes(m.id));if(!ok&&LANC)LANC.perm=lanMelanger(el.map(m=>m.id));ids=LANC?LANC.perm:el.map(m=>m.id)}
const pl=nomsPlaces(r,ids);pl.forEach((p,k)=>{if(k<mois.length)p.forEach(id=>l.push({id,j:mois[k]}))});reste=pl.slice(mois.length).flat().map(id=>e3Fiche(r,id))}
l.sort((a,b)=>a.j-b.j);return {l,reste,el,mois}}
// La liste de contrôle : celle du démarrage, l'ordre venant de l'aperçu.
function lanControles(r,a){const c=demControles(r);return {c,ok:!c.libres.length&&!c.sans.length&&a.el.length>=2&&!a.reste.length&&!!c.t&&c.t.etat=='preparation'}}

// Dans l'onglet Membres : l'entrée de l'assistant, en haut, pour le créateur.
function lanCarteUI(r){if(!lanPeut(r))return '';
return `<div class="c" style="border-left-color:var(--pr)"><b>🚀 ${dT('Lancer la réunion','Launch the group')}</b><div class="mu" style="margin:4px 0 8px">${dT('Un seul écran : la période, le classement, l’aperçu, puis le lancement.','One screen: the period, the order, the preview, then the launch.')}</div><button class="ac" onclick="lanOuvrir()">${dT('Ouvrir l’assistant','Open the assistant')}</button></div>`}

function lanUI(r){const t=entTour(r),a=lanApercu(r,LANC.methode),{c,ok}=lanControles(r,a),nomP=k=>DEM_POSTES[k][LG=='en'?1:0],sabs=r.mem.filter(m=>sab(r,m.id));
const n=periodN(r),de=mlab(0,LG),fin=mlab(n-1,LG),parMois={};for(const x of a.l)(parMois[x.j]=parMois[x.j]||[]).push(x.id);
return `<h2>🚀 ${dT('Lancer la réunion','Launch the group')}</h2>
<div class="c"><div class="mu">${dT('Choisissez la période et le classement, vérifiez l’aperçu, puis lancez. Le lancement place les membres, démarre le tour et verrouille la réunion en une seule fois.','Choose the period and the order, check the preview, then launch. The launch places the members, starts the round and locks the group in one go.')}</div><button class="ac g" style="margin-top:8px" onclick="lanFermer()">← ${dT('Retour','Back')}</button></div>
<h2>1. ${dT('Période','Period')}</h2><div class="c"><div class="mu">${dT('Mois de début','Start month')}</div><input class="ac" type="month" id="lan-d0" value="${esc(r.d0)}"><div class="mu">${dT('Mois de fin','End month')}</div><input class="ac" type="month" id="lan-d1" value="${esc(lanFinProposee(r))}"><button class="ac g" onclick="lanPeriode()">${dT('Enregistrer la période','Save the period')}</button>
<div class="mu" style="margin-top:6px">${dT(`Aujourd’hui : de ${de} à ${fin}, ${n} mois. Les mois hors de la période ne sont pas affichés.`,`Now: from ${de} to ${fin}, ${n} months. Months outside the period are not shown.`)}</div></div>
${nomsResumeUI(r)}
<h2>2. ${dT('Classement','Order')}</h2><div class="c">${LAN_M.map(([k,fr,en])=>`<button class="ac${LANC.methode==k?'':' g'}" style="margin:4px 0;display:block;width:100%;text-align:left" onclick="lanMethode('${k}')">${LANC.methode==k?'● ':'○ '}${dT(fr,en)}</button>`).join('')}
${LANC.methode=='sort'?`<button class="ac g" style="margin-top:6px" onclick="lanRetirer()">🎲 ${dT('Tirer à nouveau','Draw again')}</button>`:''}
<div class="mu" style="margin-top:6px">${dT(`Seuls les membres actifs hors année sabbatique sont classés (${a.el.length}).`,`Only active members not on sabbatical are placed (${a.el.length}).`)}${sabs.length?' 🌴 '+dT('En année sabbatique','On sabbatical')+' : '+sabs.map(m=>esc(m.n)).join(', '):''}</div></div>
<h2>3. ${dT('Aperçu de l’ordre','Preview of the order')}</h2><div class="c">${a.mois.map(j=>`<div class="r"><span>${mlab(j,LG)}</span><b>${(parMois[j]||[]).map(id=>esc(e3Nom(r,id))).join(' + ')||'<span class="mu">—</span>'}</b></div>${nomsMoisUI(r,j,parMois[j]||[])}`).join('')}
${a.reste.length?`<div class="no" style="margin-top:6px">${dT(`Pas de mois pour : ${a.reste.map(m=>esc(m.n)).join(', ')}. Allongez la période, ou placez plusieurs membres sur un même mois dans l’onglet Ordre, puis choisissez « Garder l’ordre actuel ».`,`No month for: ${a.reste.map(m=>esc(m.n)).join(', ')}. Make the period longer, or place several members on one month in the Order tab, then choose “Keep the current order”.`)}</div>`:''}</div>
<h2>4. ${dT('Avant de lancer','Before launching')}</h2><div class="c">`
+demLigne(!c.libres.length,c.libres.length?dT('Bureau incomplet : ','Board incomplete: ')+c.libres.map(nomP).join(', ')+dT(' à désigner',' to be appointed'):dT('Bureau complet (4 postes)','Board complete (4 positions)'))
+demLigne(!c.sans.length,c.sans.length?dT('Cotisation à fixer dans les règles pour : ','Contribution to be set in the rules for: ')+c.sans.map(m=>esc(m.n)).join(', '):dT('Cotisation fixée pour chaque membre','Contribution set for every member'))
+demLigne(a.el.length>=2,dT(`Au moins 2 membres à classer (${a.el.length})`,`At least 2 members to place (${a.el.length})`))
+demLigne(!a.reste.length,a.reste.length?dT('Des membres n’ont pas de mois dans l’aperçu','Some members have no month in the preview'):dT('Chaque membre a un mois dans l’aperçu','Every member has a month in the preview'))
+`</div>
<div class="c"><div class="mu">🔒 ${dT('Après le lancement : le bureau, l’ordre de passage, la période et les règles ne changent plus. Pour modifier après le lancement : accord des 4 du bureau (bientôt).','After the launch: the board, the order of turns, the period and the rules no longer change. To change anything after the launch: agreement of the 4 board members (coming soon).')}</div>
${ok?`<label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" class="ac" id="lanok" style="width:auto;margin-top:3px"> <span>${dT('J’ai vérifié l’aperçu. Je comprends que le lancement verrouille la réunion.','I have checked the preview. I understand the launch locks the group.')}</span></label>
<button class="ac" style="margin-top:8px" onclick="lanLancer()">🚀 ${dT('Lancer la réunion','Launch the group')}</button>`:`<div class="mu" style="margin-top:6px">${dT('Le bouton « Lancer la réunion » apparaîtra quand tout sera prêt.','The “Launch the group” button will appear when everything is ready.')}</div>`} <button class="ac g" style="margin-top:8px" onclick="lanFermer()">${dT('Annuler','Cancel')}</button></div>`}

const lanErreur=e=>e&&e.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.')}:e;
function lanPeriode(){const d0=v('lan-d0'),d1=v('lan-d1');
if(!/^\d{4}-\d{2}$/.test(d0)||!/^\d{4}-\d{2}$/.test(d1)){ERR=dT('Choisissez un mois de début et un mois de fin.','Choose a start month and an end month.');render();return}
if(d1<d0){ERR=dT('Le mois de fin doit être après le mois de début.','The end month must be after the start month.');render();return}
const r=R();return accAction(async()=>{const {error}=await SB.rpc('changer_periode',{r:r.id,debut:d0+'-01',fin:d1+'-01'});if(error)throw lanErreur(error);LANC.perm=null;await e3Recharger();mo=0})}
async function lanLancer(){const k=document.getElementById('lanok');
if(!k||!k.checked){ERR=dT('Cochez la case pour confirmer que vous avez vérifié l’aperçu.','Tick the box to confirm you have checked the preview.');render();return}
const r=R(),a=lanApercu(r,LANC.methode);if(!lanControles(r,a).ok)return;
const ordre=a.l.map(x=>({fiche:x.id,mois:txMois(r,x.j)}));
await accAction(async()=>{const {error}=await SB.rpc('lancer_reunion',{r:r.id,methode:LANC.methode,ordre});if(error)throw lanErreur(error);LANC=null;DEMOK=true;await e3Recharger()})}
