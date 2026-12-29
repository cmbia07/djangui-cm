// Qui voit quoi, et « Ma situation ».
// Le serveur décide seul de ce que chacun peut lire (voit_page, pages_visibles) ; l'écran ne fait que suivre.
// Toujours visibles par tous, sans réglage : cotisations et repas, ordre de passage, calendrier, comptes rendus.
// Pages réservables : [clé, nom, nom anglais, responsable, responsable anglais].
const VIS_PAGES=[['caisse','Caisse et banque','Cash box and bank','trésorier','treasurer'],
['amendes','Amendes','Fines','censeur','censor'],
['aides','Aides','Aid','trésorier','treasurer'],
['prets','Prêts','Loans','trésorier','treasurer'],
['telephones','Liste des téléphones','Phone list','secrétaire','secretary'],
['historique','Historique des changements','Change history','secrétaire','secretary']];
// Par défaut, rien ne change : les téléphones et l'historique étaient déjà réservés au bureau.
const VIS_DEF={caisse:'tous',amendes:'tous',aides:'tous',prets:'tous',telephones:'bureau',historique:'bureau'};
// L'historique garde les noms réels : il n'est jamais ouvert à tous.
const visNiveaux=p=>p=='historique'?['bureau','responsable']:['tous','bureau','responsable'];
const visPage=p=>VIS_PAGES.find(x=>x[0]==p);
function visNom(n,p){const x=visPage(p);return n=='tous'?dT('Tous les membres','All members')
:n=='bureau'?dT('Bureau seulement (avec le créateur)','Committee only (with the creator)')
:dT(`Responsable seulement : ${x[3]}, avec le président et le créateur`,`Person in charge only: ${x[4]}, with the president and the creator`)}
const visNiveau=(r,p)=>((r&&r.vis)||VIS_DEF)[p]||VIS_DEF[p];
// Sans réponse du serveur (mise à jour pas encore reçue), on ne cache rien : le serveur reste le seul juge.
const pageVue=(r,p)=>!(r&&r.pv&&r.pv[p]===false);
// Le message affiché à la place d'une page réservée.
function visReserveUI(r,p){const x=visPage(p);return `<div class="c" style="border-left-color:var(--ac)"><b>🔒 ${dT(x[1],x[2])} : ${dT('page réservée','restricted page')}</b><div class="mu">${esc(visNom(visNiveau(r,p),p))}. ${dT('Vos propres chiffres restent dans « Ma situation ».','Your own figures stay in “My situation”.')}</div></div>`}

// Dans les règles en clair : seulement les pages qui ne sont pas ouvertes à tous.
function visLignes(r){const l=VIS_PAGES.filter(x=>visNiveau(r,x[0])!='tous').map(x=>`${dT(x[1],x[2])} : ${visNom(visNiveau(r,x[0]),x[0]).toLowerCase()}`);return l.join('\n')}

// Dans le formulaire des règles : un choix par page.
function visFormUI(d){return `<h2>🔒 ${dT('Qui voit quoi','Who sees what')}</h2><div class="c"><div class="mu">${dT('Restent toujours visibles par tous les membres : les cotisations, l’ordre de passage, le calendrier et les comptes rendus de séance. Chacun voit aussi sa propre situation.','Always visible to all members: contributions, the order of turns, the calendar and the session minutes. Everyone also sees their own situation.')}</div>`
+VIS_PAGES.map(x=>`<div class="mu" style="margin-top:10px">${dT(x[1],x[2])}</div><select class="ac" id="regv-${x[0]}" onchange="REG.vis['${x[0]}']=this.value">${visNiveaux(x[0]).map(n=>`<option value="${n}"${d.vis[x[0]]==n?' selected':''}>${esc(visNom(n,x[0]))}</option>`).join('')}</select>`).join('')+`</div>`}

// ---------------------------------------------------------------- Postes et pôles
// Chaque poste du bureau a sa couleur. Une action faite hors de son pôle est marquée « hors pôle ».
const POSTE_L={president:['Président','President'],secretaire:['Secrétaire','Secretary'],censeur:['Censeur','Censor'],tresorier:['Trésorier','Treasurer']};
// Une couleur par poste (mêmes couleurs partout : caisse, historique, comptes rendus), définie dans styles.css
// pour le fond clair et le fond sombre. La couleur n'est jamais seule : une lettre et le nom du poste l'accompagnent.
const POSTE_C={president:'var(--po-president)',secretaire:'var(--po-secretaire)',censeur:'var(--po-censeur)',tresorier:'var(--po-tresorier)',createur:'var(--po-createur)'};
const POSTE_LETTRE={president:'P',secretaire:'S',censeur:'C',tresorier:'T',createur:'★'};
const posteCourt=p=>p=='createur'?dT('créateur','creator'):p&&POSTE_L[p]?dT(POSTE_L[p][0].toLowerCase(),POSTE_L[p][1].toLowerCase()):'';
const pastilleUI=p=>p&&POSTE_LETTRE[p]?`<span class="po po-${p}" aria-hidden="true">${POSTE_LETTRE[p]}</span>`:'';
// « Arnaud, trésorier », précédé de la pastille du poste.
const auteurUI=(nom,p)=>{const t=posteCourt(p);return pastilleUI(p)+'<b>'+esc(nom||'—')+'</b>'+(t?', '+t:'')};
// Poste actuel d'un compte (historique) : le premier poste du bureau, sinon créateur, sinon rien.
function posteDuCompte(r,u){if(!r||!u)return null;const moi=r.mem.find(m=>m.u==u),o=e3Postes(r),p=moi&&['president','secretaire','censeur','tresorier'].find(k=>o[k]==moi.id);return p||(u==r.ou?'createur':null)}
const posteNom=p=>p&&POSTE_L[p]?dT(...POSTE_L[p]):dT('Créateur','Creator');
// Le poste de la personne connectée ; avec plusieurs postes, celui du pôle demandé d'abord.
function mesPoste(r,pole='secretaire'){const moi=entMoi(r),o=e3Postes(r),l=Object.keys(o).filter(p=>moi&&o[p]==moi.id);return l.includes(pole)?pole:(['president','secretaire','censeur','tresorier'].find(p=>l.includes(p))||null)}
function horsPoleUI(p,pole){return p===pole?'':` <span style="color:${p&&POSTE_C[p]||'var(--mu)'};font-weight:600">· ${dT('hors pôle','outside their role')}</span>`}
// Sous chaque compte rendu : qui l'a écrit, son poste, quand. Le pôle des comptes rendus est le secrétariat.
function crAuteurUI(meta){if(!meta||!meta.a)return '';const p=meta.p||null,c=POSTE_C[p||'createur'],hors=SB&&p!=='secretaire';
return `<div class="mu" style="margin-top:6px${hors?`;border-left:4px solid ${c};padding-left:8px`:''}">✏️ ${SB?pastilleUI(p||'createur'):''}<b>${esc(meta.a)}</b>${SB?` (${esc(posteNom(p))})`:''}, ${fT(meta.ts)}${SB?horsPoleUI(p,'secretaire'):''}</div>`}

// ---------------------------------------------------------------- Ma situation
// Les chiffres viennent de ma_situation(), qui ne renvoie que ceux du membre connecté.
let MS={r:null,lignes:null,msg:''};
async function msCharger(r){MS={r,lignes:null,msg:''};const {data,error}=await SB.rpc('ma_situation',{r:r.id});if(MS.r!==r)return;
if(error)MS.msg=error.code=='PGRST202'?dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.'):dT('Chargement impossible : ','Loading failed: ')+error.message;
else MS.lignes=data||[];render()}
function maSituationUI(r){const moi=entMoi(r),t=entTour(r);let h=`<h2>🙋 ${dT('Ma situation','My situation')}</h2>`;
if(!moi)return h+`<div class="c"><span class="mu">${dT('Vous n’avez pas encore de fiche dans cette réunion.','You do not have a member record in this group yet.')}</span></div>`;
if(!t)return h+`<div class="c"><span class="mu">${dT('Aucun tour en cours.','No round in progress.')}</span></div>`;
if(MS.r!==r)msCharger(r);
if(MS.msg)return h+`<div class="c" style="border-left-color:var(--rd)">⚠️ ${esc(MS.msg)}</div>`;
if(!MS.lignes)return h+`<div class="c"><span class="mu">${dT('Chargement…','Loading…')}</span></div>`;
const L=MS.lignes.map(x=>({...x,j:e3Idx(r,x.mois),du:+x.cotisation_due||0,v:+x.cotisation_versee||0,rd:+x.repas_du||0,rv:+x.repas_verse||0})),now=curMoReel(r),reste=x=>Math.max(0,Math.round((x.du-x.v)*100)/100);
const sab=L.some(x=>x.sabbatique),verse=L.reduce((s,x)=>s+x.v,0),resteAuj=L.filter(x=>x.j<=now).reduce((s,x)=>s+reste(x),0),resteTour=L.reduce((s,x)=>s+reste(x),0);
const repasAuj=L.filter(x=>x.j<=now).reduce((s,x)=>s+Math.max(0,x.rd-x.rv),0),recoit=L.filter(x=>x.recoit);
h+=`<div class="c"><b>${esc(moi.n)}</b>`
+(sab?`<div style="margin-top:6px">🌴 ${dT('Année sabbatique : vous ne cotisez pas et ne recevez pas ce tour.','Sabbatical year: you do not contribute or receive this round.')}</div>`
:`<div class="r"><span>${dT('Mon mois de réception','My receiving month')}</span><b>${recoit.length?recoit.map(x=>'⭐ '+mlab(x.j,LG)).join(', '):dT('pas encore fixé','not set yet')}</b></div>
<div class="r"><span>${dT('Déjà versé','Already paid')}</span><b>${f(verse)}</b></div>
<div class="r"><span>${dT('Reste à verser à ce jour','Left to pay to date')}</span><b class="${resteAuj>0?'no':'ok'}">${f(resteAuj)}</b></div>
<div class="r"><span>${dT('Reste pour tout le tour','Left for the whole round')}</span><b>${f(resteTour)}</b></div>`)
+(L.some(x=>x.rd>0)?`<div class="r"><span>${dT('Repas restant à payer à ce jour','Meals left to pay to date')}</span><b class="${repasAuj>0?'no':'ok'}">${f(repasAuj)}</b></div>`:'')+`</div>`;
h+=`<h2>${dT('Mes cotisations, mois par mois','My contributions, month by month')}</h2><div class="c">`+L.map(x=>{const e=sab?`<span class="mu">🌴</span>`
:x.v>=x.du&&x.du>0?`<span class="ok">${dT('À jour','Paid')} ✓ ${f(x.v)}</span>`
:x.v>0?`<span style="color:var(--ac);font-weight:600">${dT('Versé','Paid')} ${f(x.v)} · ${dT('manque','missing')} ${f(reste(x))}</span>`
:x.j>now?`<span class="mu">${dT('à venir','upcoming')} · ${f(x.du)}</span>`:`<span class="no">${dT('dû','due')} ${f(x.du)}</span>`;
return `<div class="r"><span>${x.recoit?'⭐ ':''}${mlab(x.j,LG)}</span>${e}</div>`}).join('')+`</div>`;
h+=`<h2>${dT('Mes amendes','My fines')}</h2><div class="c"><span class="mu">${dT('Les amendes ne sont pas encore enregistrées.','Fines are not saved yet.')}</span></div>`;
h+=`<h2>${dT('Calendrier des séances','Session calendar')}</h2><div class="c">`+(L.filter(x=>(r.sd||{})[x.j]).map(x=>`<div class="r"><span>${mlab(x.j,LG)}</span><b>${fmtSd(r,x.j)}</b></div>`).join('')||`<span class="mu">${dT('Aucune date annoncée pour l’instant.','No date announced yet.')}</span>`)+`</div>`;
const O=e3Ordre(r).slice().sort((a,b)=>String(a.mois).localeCompare(String(b.mois))||e3Nom(r,a.membre_id).localeCompare(e3Nom(r,b.membre_id)));
h+=`<h2>${dT('Ordre de passage','Order of turns')}</h2><div class="c">`+(O.map(x=>`<div class="r"><span>${mlab(e3Idx(r,x.mois),LG)}</span>${x.membre_id==moi.id?`<b class="ok">⭐ ${esc(e3Nom(r,x.membre_id))}</b>`:`<span>${esc(e3Nom(r,x.membre_id))}</span>`}</div>`).join('')||`<span class="mu">${dT('L’ordre de passage n’est pas encore fait.','The order of turns is not set yet.')}</span>`)+`</div>`;
return h}
