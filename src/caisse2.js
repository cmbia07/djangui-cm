// Onglet Caisse, enregistré sur le serveur (lot caisse).
// Saisie et correction : le créateur et les 4 du bureau. Lecture : selon le réglage de la page Caisse ;
// chaque membre voit toujours ses propres lignes. Rien n'est effacé : annuler ajoute une ligne d'annulation.
// La caisse ne dépend pas du tour : elle continue d'un tour à l'autre.
let CAIS={r:null,L:null,P:null,C:null,msg:''},CAIF=null,CAIREP=false,CAIAN='';
// Types de lignes : [français, anglais, sens (+1 entre, -1 sort, 0 rien), membre obligatoire].
const CAI_G={solde_depart:['Solde de départ','Opening balance',1,0],entree:['Entrée','Income',1,0],sortie:['Sortie','Expense',-1,0],
fonds:['Fonds de caisse','Cash fund',1,1],rattrapage:['Rattrapage des aides','Aid catch-up',1,1],inscription:['Inscription','Joining fee',1,1],
aide:['Aide versée','Aid paid',-1,1],retour:['Retour en caisse','Aid refund',1,1],sanction:['Sanction','Penalty',1,1],
repas:['Échec repas','Missed meal',1,1],retard:['Retard de cotisation','Late contribution',1,1],controle:['Argent compté (contrôle)','Cash count (check)',0,0],
reste_remettre:['Reste à remettre (reprise)','Still to hand back (import)',0,1]};
const CAI_DU=['sanction','repas','retard'];
const caiNom=g=>dT(CAI_G[g][0],CAI_G[g][1]);
const caiEcrit=r=>!!(SB&&r&&!r.off&&(r.role=='createur'||txBureau(r)));
const caiCreateur=r=>!!(SB&&r&&!r.off&&r.role=='createur');
const caiVoitCorrections=r=>!!(r&&(r.role=='createur'||mesPoste(r)));
const caiAuj=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const caiDate=s=>{const x=String(s||'').slice(0,10).split('-');return x.length==3?x[2]+'/'+x[1]+'/'+x[0]:''};
const caiC=n=>Math.round((+n||0)*100);

async function caiCharger(r){CAIS={r,L:null,P:null,C:null,msg:''};
const lire=t=>SB.from(t).select('*').eq('reunion_id',r.id),[a,b,c]=await Promise.all([lire('caisse_lignes'),lire('caisse_parts'),lire('caisse_corrections')]);
if(CAIS.r!==r)return;const e=a.error||b.error||c.error;
if(e)CAIS.msg=/caisse_/.test(e.message||'')&&/exist|find|schema/.test(e.message||'')||e.code=='42P01'||e.code=='PGRST205'?dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.'):dT('Chargement impossible : ','Loading failed: ')+e.message;
else{CAIS.L=a.data||[];CAIS.P=b.data||[];CAIS.C=c.data||[]}render()}

// Parts d'une aide, au centime, comme le serveur : les centimes restants vont aux premiers participants.
function caiParts(montant,n){const c=caiC(montant);if(!n)return [];const b=Math.floor(c/n),reste=c-b*n;return Array.from({length:n},(_,k)=>(b+(k<reste?1:0))/100)}

// Tous les totaux et le contrôle de cohérence, à partir des lignes lues.
function caisseCalc(r,L,P){L=L||[];P=P||[];const annulees=new Set(L.filter(x=>x.annule_id).map(x=>x.annule_id));
const act=L.filter(x=>!x.annule_id&&!annulees.has(x.id)),compte=x=>CAI_G[x.genre]&&(!CAI_DU.includes(x.genre)||x.payee);
const tot={};let solde=0;for(const x of act){if(!CAI_G[x.genre]||!CAI_G[x.genre][2]||!compte(x))continue;const c=caiC(x.montant)*CAI_G[x.genre][2];tot[x.genre]=(tot[x.genre]||0)+Math.abs(c);solde+=c}
const aidesAct=new Set(act.filter(x=>x.genre=='aide').map(x=>x.id)),mb={},m0=id=>mb[id]=mb[id]||{fonds:0,ins:0,partsDu:0,retour:0,rattrapage:0,du:0,paye:0,repris:0,aRemettre:0};
for(const m of r.mem)m0(m.id);
for(const p of P)if(aidesAct.has(p.aide_id))m0(p.membre_id).partsDu+=caiC(p.part);
for(const x of act){if(!x.membre_id)continue;const s=m0(x.membre_id),c=caiC(x.montant);
if(x.genre=='fonds')s.fonds+=c;if(x.genre=='inscription')s.ins+=c;if(x.genre=='retour')s.retour+=c;if(x.genre=='rattrapage')s.rattrapage+=c;if(x.genre=='reste_remettre')s.repris+=c;
if(CAI_DU.includes(x.genre)){if(x.payee)s.paye+=c;else s.du+=c}}
const fondsDu=caiC(r.fo),insDu=caiC(r.ins),rap={fonds:[],ins:[],retour:[],du:[]},ecarts=[];
for(const k in mb)mb[k].aRemettre=Math.max(0,mb[k].repris+mb[k].partsDu-mb[k].retour);
for(const m of r.mem){const s=mb[m.id];
if(fondsDu&&s.fonds<fondsDu)rap.fonds.push({id:m.id,reste:(fondsDu-s.fonds)/100});if(fondsDu&&s.fonds>fondsDu)ecarts.push(dT(`${m.n} a versé plus que le fonds de caisse dû (${f(s.fonds/100)} pour ${f(fondsDu/100)}).`,`${m.n} paid more than the cash fund due (${f(s.fonds/100)} for ${f(fondsDu/100)}).`));
if(insDu&&s.ins<insDu)rap.ins.push({id:m.id,reste:(insDu-s.ins)/100});
const doit=s.repris+s.partsDu;if(s.aRemettre)rap.retour.push({id:m.id,reste:s.aRemettre/100});if(s.retour>doit)ecarts.push(dT(`${m.n} a remis plus que ce qu’il devait (${f(s.retour/100)} pour ${f(doit/100)}).`,`${m.n} handed back more than they owed (${f(s.retour/100)} for ${f(doit/100)}).`));
if(s.du)rap.du.push({id:m.id,reste:s.du/100})}
for(const a of act.filter(x=>x.genre=='aide')){const somme=P.filter(p=>p.aide_id==a.id).reduce((t,p)=>t+caiC(p.part),0);if(somme!==caiC(a.montant))ecarts.push(dT(`Aide du ${caiDate(a.quand)} : les parts (${f(somme/100)}) ne font pas le montant (${f(+a.montant)}).`,`Aid of ${caiDate(a.quand)}: the shares (${f(somme/100)}) do not add up to the amount (${f(+a.montant)}).`))}
const ctl=act.filter(x=>x.genre=='controle').sort((a,b)=>String(b.quand).localeCompare(String(a.quand))||String(b.saisi_le).localeCompare(String(a.saisi_le)))[0];let controle=null;
if(ctl){const avant=act.filter(x=>CAI_G[x.genre]&&CAI_G[x.genre][2]&&compte(x)&&String(x.quand)<=String(ctl.quand)).reduce((t,x)=>t+caiC(x.montant)*CAI_G[x.genre][2],0);controle={quand:ctl.quand,compte:+ctl.montant,calcule:avant/100,ecart:(caiC(ctl.montant)-avant)/100};
if(controle.ecart)ecarts.push(dT(`Argent compté le ${caiDate(ctl.quand)} : ${f(controle.compte)}, la caisse calculée à cette date : ${f(controle.calcule)}. Écart : ${f(controle.ecart)}.`,`Cash counted on ${caiDate(ctl.quand)}: ${f(controle.compte)}, cash box computed at that date: ${f(controle.calcule)}. Difference: ${f(controle.ecart)}.`))}
if(solde<0)ecarts.push(dT(`Le solde est négatif (${f(solde/100)}) : une entrée manque peut-être.`,`The balance is negative (${f(solde/100)}): an entry may be missing.`));
const T={};for(const k in tot)T[k]=tot[k]/100;
return {solde:solde/100,annees:caiAnnees(act,compte),tot:T,fondsVerse:(tot.fonds||0)/100,mb,rap,ecarts,controle,act,annulees}}

// Par année : solde d'ouverture, entrées, sorties et solde de fin ; rien n'est remis à zéro.
function caiAnnees(act,compte){const l=act.filter(x=>CAI_G[x.genre]&&CAI_G[x.genre][2]&&compte(x)),ans=l.map(x=>+String(x.quand).slice(0,4));if(!ans.length)return [];
const o=[];let solde=0;for(let a=Math.min(...ans);a<=Math.max(...ans);a++){let e=0,s=0;for(const x of l)if(+String(x.quand).slice(0,4)==a){const c=caiC(x.montant);if(CAI_G[x.genre][2]>0)e+=c;else s+=c}
o.push({annee:a,ouverture:solde/100,entrees:e/100,sorties:s/100,mouvements:(e-s)/100,fin:(solde+e-s)/100});solde+=e-s}return o}
function caiAnnee(a){CAIAN=String(a||'');render()}
function caiAnneesUI(K){if(!K.annees.length)return '';const l=CAIAN?K.annees.filter(x=>String(x.annee)==CAIAN):K.annees;
return `<h2>${dT('Par année','Per year')}</h2><div class="c"><select class="ac" id="caian" onchange="caiAnnee(this.value)"><option value="">${dT('Toutes les années','All years')}</option>${K.annees.map(x=>`<option value="${x.annee}"${String(x.annee)==CAIAN?' selected':''}>${x.annee}</option>`).join('')}</select>
${l.slice().reverse().map(x=>`<div style="margin-top:8px"><b>${x.annee}</b><div class="r"><span>${dT('Solde au 1er janvier','Balance on 1 January')}</span><b>${f(x.ouverture)}</b></div><div class="r"><span>${dT('Entrées','Income')}</span><b>+ ${f(x.entrees)}</b></div><div class="r"><span>${dT('Sorties','Expenses')}</span><b>− ${f(x.sorties)}</b></div><div class="r"><span>${dT('Mouvements de l’année','Net for the year')}</span><b>${f(x.mouvements)}</b></div><div class="r"><span>${dT('Solde au 31 décembre','Balance on 31 December')}</span><b>${f(x.fin)}</b></div></div>`).join('')}
<div class="mu" style="margin-top:6px">${dT('Le solde de fin d’une année est le solde d’ouverture de la suivante.','The closing balance of a year is the opening balance of the next.')}${CAIAN?' '+dT('Les lignes ci-dessous sont celles de '+CAIAN+'.','The lines below are those of '+CAIAN+'.'):''}</div></div>`}

// ---------------------------------------------------------------- Écran
function caisseServeurUI(r){let h='';
if(CAIS.r!==r)caiCharger(r);
if(CAIS.msg)return `<div class="c" style="border-left-color:var(--rd)">⚠️ ${esc(CAIS.msg)}</div>`;
if(!CAIS.L)return `<div class="c"><span class="mu">${dT('Chargement…','Loading…')}</span></div>`;
const K=caisseCalc(r,CAIS.L,CAIS.P),ecrit=caiEcrit(r),voit=pageVue(r,'caisse'),moi=entMoi(r);
if(!voit)return caiMesLignesUI(r,K,moi);
h+=`<div class="c"><div class="mu">${dT('Solde de la caisse','Cash box balance')}</div><div class="big">${f(K.solde)}</div><div class="mu">${dT('Fonds de caisse réellement versé','Cash fund actually paid')} : ${f(K.fondsVerse)}. ${dT('La caisse continue d’un tour à l’autre : rien n’est remis à zéro.','The cash box carries over from one round to the next: nothing is reset.')}</div></div>`;
h+=`<h2>${dT('Totaux','Totals')}</h2><div class="c">${Object.keys(CAI_G).filter(g=>K.tot[g]).map(g=>`<div class="r"><span>${caiNom(g)}</span><b>${CAI_G[g][2]<0?'− ':'+ '}${f(K.tot[g])}</b></div>`).join('')||`<span class="mu">${dT('Aucune ligne pour l’instant.','No line yet.')}</span>`}</div>`;
h+=`<h2>${dT('Contrôle','Check')}</h2><div class="c">${K.ecarts.length?K.ecarts.map(x=>`<div class="no">⚠️ ${esc(x)}</div>`).join(''):`✅ ${dT('Aucun écart trouvé.','No difference found.')}`}${K.controle?'':`<div class="mu" style="margin-top:4px">${dT('Saisissez « Argent compté » pour comparer la caisse réelle au solde calculé.','Enter “Cash count” to compare the real cash with the computed balance.')}</div>`}</div>`;
if(ecrit||mesPoste(r))h+=caiRappelsUI(r,K);
if(ecrit)h+=caiSaisieUI(r);
h+=caiAnneesUI(K);
h+=caiParMembreUI(r,K);
h+=caiLignesUI(r,CAIAN?CAIS.L.filter(x=>String(x.quand).slice(0,4)==CAIAN):CAIS.L,K,ecrit);
return h}

function caiMesLignesUI(r,K,moi){if(!moi)return '';const L=CAIS.L.filter(x=>x.membre_id==moi.id),s=K.mb[moi.id]||{};
return `<h2>${dT('Mes lignes de caisse','My cash box lines')}</h2><div class="c">${caiResumeMembre(r,s)}</div>`+caiLignesUI(r,L,K,false)}
function caiResumeMembre(r,s){const l=[];if(+r.fo)l.push([dT('Fonds de caisse','Cash fund'),f(s.fonds/100)+' / '+f(+r.fo)]);if(+r.ins)l.push([dT('Inscription','Joining fee'),f(s.ins/100)+' / '+f(+r.ins)]);
if(s.repris||s.partsDu||s.retour){l.push([dT('Reste à remettre','Still to hand back'),f((s.aRemettre||0)/100)]);if(s.retour)l.push([dT('Retours en caisse déjà payés','Aid refunds already paid'),f(s.retour/100)])}if(s.rattrapage)l.push([dT('Rattrapage des aides','Aid catch-up'),f(s.rattrapage/100)]);
if(s.du||s.paye)l.push([dT('Sanctions dues','Penalties due'),f(s.du/100)]);
return l.map(([a,b])=>`<div class="r"><span>${a}</span><b>${b}</b></div>`).join('')||`<span class="mu">${dT('Rien pour l’instant.','Nothing yet.')}</span>`}

function caiRappelsUI(r,K){const bloc=(t,l)=>l.length?`<div style="margin-top:6px"><b>${t}</b>${l.map(x=>`<div class="r"><span>${esc(e3Nom(r,x.id))}</span><b>${dT('reste','left')} ${f(x.reste)}</b></div>`).join('')}</div>`:'';
const h=bloc(dT('Fonds de caisse à compléter','Cash fund to complete'),K.rap.fonds)+bloc(dT('Inscription à payer','Joining fee to pay'),K.rap.ins)+bloc(dT('Reste à remettre','Still to hand back'),K.rap.retour)+bloc(dT('Sanctions non payées','Unpaid penalties'),K.rap.du);
return `<h2>🔔 ${dT('Rappels pour le bureau','Reminders for the board')}</h2><div class="c">${h||`✅ ${dT('Tout est à jour.','Everything is up to date.')}`}${+r.fo?'':`<div class="mu" style="margin-top:4px">${dT('Le montant du fonds de caisse par membre n’est pas fixé dans les règles.','The cash fund per member is not set in the rules.')}</div>`}</div>`}

function caiParMembreUI(r,K){if(!r.mem.length)return '';return `<h2>${dT('Par membre','Per member')}</h2>`+r.mem.map(m=>`<div class="c"><b>${esc(m.n)}</b>${caiResumeMembre(r,K.mb[m.id]||{})}</div>`).join('')}

// ---------------------------------------------------------------- Saisie
function caiOuvrir(g){CAIF={g,edit:null};ERR='';render()}
function caiFermer(){CAIF=null;ERR='';render()}
function caiReprise(on){CAIREP=!!on;CAIF=null;render()}
function caiMembreSelect(r,id,val,vide){const l=r.mem.concat(CAIREP?(r.anc||[]):[]);return `<select class="ac" id="${id}">${vide?`<option value="">${dT('— aucun —','— none —')}</option>`:''}${l.map(m=>`<option value="${m.id}"${m.id==val?' selected':''}>${esc(m.n)}</option>`).join('')}</select>`}
function caiSaisieUI(r){const cr=caiCreateur(r),gs=['entree','sortie','fonds','inscription','rattrapage','aide','retour','sanction','repas','retard','controle','reste_remettre'].concat(cr&&CAIREP?['solde_depart']:[]);
let h=`<h2>${dT('Saisir','Enter')}</h2><div class="c">`;
if(cr)h+=`<label style="display:flex;gap:8px;align-items:flex-start;margin-bottom:8px"><input type="checkbox" class="ac" style="width:auto;margin-top:3px" ${CAIREP?'checked':''} onchange="caiReprise(this.checked)"> <span>📦 ${dT('Reprise des archives : saisir les anciennes lignes (solde de départ, fonds, retours, sanctions, inscriptions). Elles seront marquées « Reprise des archives ».','Archive import: enter past lines (opening balance, fund, refunds, penalties, joining fees). They will be marked “Archive import”.')}</span></label>`;
if(!CAIF||!CAIF.g)h+=`<div style="display:flex;flex-wrap:wrap;gap:6px">${gs.map(g=>`<button class="ac g" onclick="caiOuvrir('${g}')">+ ${caiNom(g)}</button>`).join('')}</div>`;
else h+=caiFormUI(r);
return h+'</div>'}
function caiFormUI(r,l){const g=l?l.genre:CAIF.g,G=CAI_G[g],aide=g=='aide'&&!l,cr=caiCreateur(r),rep=l?l.reprise:CAIREP||g=='reste_remettre';
let h=`<b>${l?'✏️ '+dT('Corriger','Correct')+' : ':''}${caiNom(g)}</b>${rep?` <span class="mu">📦 ${dT('Reprise des archives','Archive import')}</span>`:''}
<div class="mu">${dT('Date','Date')}</div><input class="ac" type="date" id="caiq" value="${esc(l?String(l.quand).slice(0,10):caiAuj())}" max="${caiAuj()}">`;
if(G[3])h+=`<div class="mu">${g=='aide'?dT('Bénéficiaire','Beneficiary'):dT('Membre','Member')}</div>`+(l&&g=='aide'?`<div><b>${esc(e3Nom(r,l.membre_id))}</b></div><input type="hidden" id="caim" value="${l.membre_id}">`:caiMembreSelect(r,'caim',l&&l.membre_id,false)+(aide?'':''));
else if(g=='entree'||g=='sortie')h+=`<div class="mu">${dT('Membre (facultatif)','Member (optional)')}</div>`+caiMembreSelect(r,'caim',l&&l.membre_id,true);
h+=`<div class="mu">${dT('Motif','Reason')}</div><input class="ac" id="caio" maxlength="200" value="${esc(l?l.motif:'')}" placeholder="${g=='aide'?dT('Ex. : mariage, naissance, deuil','E.g. wedding, birth, bereavement'):''}">
<div class="mu">${g=='controle'?dT('Argent compté dans la caisse','Cash counted in the box'):dT('Montant','Amount')}</div><input class="ac" type="number" inputmode="decimal" step="0.01" min="0" id="caia" value="${l?esc(String(+l.montant)):''}">`;
if(g=='reste_remettre'&&!l)h+=`<div class="mu" style="margin-top:6px">${dT('Ce que le membre doit encore remettre pour compléter son fonds après des aides déjà versées. Ce n’est pas de l’argent reçu : le solde ne change pas. Chaque « Retour en caisse » le diminue.','What the member still has to hand back to complete their fund after aid already paid. It is not money received: the balance does not change. Each “Aid refund” reduces it.')}</div>`;
if(!l&&CAI_DU.includes(g))h+=`<label style="display:flex;gap:8px;margin-top:6px"><input type="checkbox" class="ac" style="width:auto" id="caip"> <span>${dT('Déjà payée','Already paid')}</span></label>`;
if(aide){const el=r.mem.filter(m=>!sab(r,m.id));h+=`<div class="mu" style="margin-top:6px">${dT('Participants (le bénéficiaire ne paie pas sa part)','Participants (the beneficiary does not pay a share)')}</div>
${r.mem.map(m=>`<label style="display:flex;gap:8px"><input type="checkbox" class="ac" style="width:auto" id="caipa-${m.id}" ${el.includes(m)?'checked':''} ${cr?'':'disabled'}> <span>${esc(m.n)}${sab(r,m.id)?' 🌴':''}</span></label>`).join('')}
<div class="mu">${cr?dT('Décochez un membre pour l’exclure de cette aide. Le bénéficiaire est retiré d’office.','Untick a member to leave them out of this aid. The beneficiary is removed automatically.'):dT('Seul le créateur peut exclure des participants.','Only the creator can leave participants out.')} ${dT('Part de chacun : montant ÷ nombre de participants, au centime ; les centimes restants vont aux premiers inscrits, pour que le total tombe juste.','Each share: amount ÷ number of participants, to the cent; leftover cents go to the earliest members so the total is exact.')}</div>`}
if(l)h+=`<div class="mu" style="margin-top:6px">${dT('Raison de la correction (obligatoire)','Reason for the correction (required)')}</div><input class="ac" id="cair" maxlength="500">`;
return h+`<div style="margin-top:8px"><button class="ac" onclick="${l?`caiCorriger('${l.id}')`:'caiEnregistrer()'}">${dT('Enregistrer','Save')}</button> <button class="ac g" onclick="caiFermer()">${dT('Annuler','Cancel')}</button></div>`}

// Dans « Ma situation » : le fonds et le reste à remettre du membre connecté (ses propres lignes).
function caiMaSituationUI(r){const moi=entMoi(r);if(!SB||!moi)return '';if(CAIS.r!==r)caiCharger(r);if(!CAIS.L)return '';
const s=caisseCalc(r,CAIS.L,CAIS.P).mb[moi.id]||{};if(!(+r.fo||+r.ins||s.repris||s.partsDu||s.retour||s.du||s.rattrapage))return '';
return `<h2>💰 ${dT('Ma caisse','My cash box')}</h2><div class="c">${caiResumeMembre(r,s)}</div>`}
const caiErreur=e=>e&&e.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.')}:e;
const caiRpc=(fn,args)=>accAction(async()=>{const {error}=await SB.rpc(fn,args);if(error)throw caiErreur(error);CAIF=null;await caiCharger(R())});
function caiLire(){const q=v('caiq'),a=+String(v('caia')).replace(',','.');
if(!/^\d{4}-\d{2}-\d{2}$/.test(q)){ERR=dT('Choisissez une date.','Choose a date.');render();return null}
if(!(a>=0)||!String(v('caia')).trim()){ERR=dT('Indiquez un montant.','Enter an amount.');render();return null}
const el=document.getElementById('caim');return {quand:q,montant:a,membre:(el&&el.value)||null,motif:v('caio')}}
function caiEnregistrer(){const r=R(),g=CAIF.g,x=caiLire();if(!x)return;
if(g=='aide'){const parts=r.mem.filter(m=>{const k=document.getElementById('caipa-'+m.id);return k&&k.checked&&m.id!=x.membre}).map(m=>m.id);
return caiRpc('caisse_aide',{r:r.id,quand:x.quand,beneficiaire:x.membre,motif:x.motif,montant:x.montant,participants:parts,reprise:CAIREP})}
const p=document.getElementById('caip');
return caiRpc('caisse_ajouter',{r:r.id,genre:g,quand:x.quand,membre:x.membre,motif:x.motif,montant:x.montant,payee:p?!!p.checked:true,reprise:CAIREP})}
function caiModifier(id){CAIF={edit:id,annul:null};ERR='';render()}
function caiAnnulerOuvrir(id){CAIF={edit:null,annul:id};ERR='';render()}
function caiCorriger(id){const x=caiLire();if(!x)return;const raison=v('cair').trim();
if(raison.length<3){ERR=dT('Indiquez la raison de la correction.','Give the reason for the correction.');render();return}
return caiRpc('caisse_corriger',{r:R().id,ligne:id,quand:x.quand,membre:x.membre,motif:x.motif,montant:x.montant,raison})}
function caiAnnuler(id){const raison=v('caiar').trim();
if(raison.length<3){ERR=dT('Indiquez la raison de l’annulation.','Give the reason for the cancellation.');render();return}
return caiRpc('caisse_annuler',{r:R().id,ligne:id,raison})}
function caiPayer(id,on){if(on)return caiRpc('caisse_payer',{r:R().id,ligne:id,payee:true});
const raison=v('caipr-'+id).trim();if(raison.length<3){ERR=dT('Indiquez la raison : la ligne revient à « non payée ».','Give the reason: the line goes back to “unpaid”.');render();return}
return caiRpc('caisse_payer',{r:R().id,ligne:id,payee:false,raison})}

// ---------------------------------------------------------------- Lignes
function caiLignesUI(r,L,K,ecrit){const cor=caiVoitCorrections(r)?CAIS.C:[],ord=L.slice().sort((a,b)=>String(b.quand).localeCompare(String(a.quand))||String(b.saisi_le).localeCompare(String(a.saisi_le)));
return `<h2>${dT('Lignes de caisse','Cash box lines')}</h2>`+(ord.length?ord.map(x=>caiLigneUI(r,x,K,ecrit,cor)).join(''):`<div class="c"><span class="mu">${dT('Aucune ligne.','No line.')}</span></div>`)}
function caiLigneUI(r,x,K,ecrit,cor){const G=CAI_G[x.genre]||['?','?',0,0],annulee=K.annulees.has(x.id),an=!!x.annule_id,du=CAI_DU.includes(x.genre)&&!x.payee,sg=G[2]>0?'+ ':G[2]<0?'− ':'';
const auteur=x.saisi_par||x.saisi_poste?auteurUI(x.saisi_par?e3Nom(r,x.saisi_par):'—',x.saisi_poste):'';
const parts=x.genre=='aide'?(CAIS.P||[]).filter(p=>p.aide_id==x.id):[];
let h=`<div class="c"${annulee||an?' style="opacity:.7"':''}><div class="r"><span>${caiDate(x.quand)} · <b>${an?'↩️ '+dT('Annulation','Cancellation')+' : ':''}${caiNom(x.genre)}</b>${x.membre_id?' · '+esc(e3Nom(r,x.membre_id)):''}</span><b${annulee||an?' style="text-decoration:line-through"':''}>${sg}${f(+x.montant)}</b></div>`;
if(x.motif)h+=`<div class="mu">${esc(x.motif)}</div>`;
if(parts.length){const v0=parts.map(p=>+p.part),mn=Math.min(...v0),mx=Math.max(...v0);h+=`<div class="mu">${dT(`Partagée entre ${parts.length} participant(s) : ${mn==mx?f(mn):f(mn)+' ou '+f(mx)} chacun`,`Shared between ${parts.length} participant(s): ${mn==mx?f(mn):f(mn)+' or '+f(mx)} each`)}</div>`}
h+=`<div class="mu">${dT('Saisi par','Entered by')} ${auteur||'—'}${x.reprise?` · 📦 ${dT('Reprise des archives','Archive import')}`:''}${x.modifiee_le?` · ✏️ ${dT('modifiée','modified')}`:''}${annulee?` · ${dT('annulée','cancelled')}`:''}${du?` · ⏳ ${dT('non payée','unpaid')}`:CAI_DU.includes(x.genre)&&!an?` · ✅ ${dT('payée','paid')}`:''}</div>`;
if(an&&x.raison)h+=`<div class="mu">${dT('Raison','Reason')} : ${esc(x.raison)}</div>`;
for(const c of cor.filter(c=>c.ligne_id==x.id).sort((a,b)=>String(a.quand).localeCompare(String(b.quand))))h+=caiCorrectionUI(r,c);
const ok=ecrit&&!annulee&&!an&&(!x.reprise||x.genre=='reste_remettre'||caiCreateur(r));
if(ok&&CAIF&&CAIF.edit==x.id)h+=`<div style="margin-top:8px">${caiFormUI(r,x)}</div>`;
else if(ok&&CAIF&&CAIF.annul==x.id)h+=`<div class="mu" style="margin-top:6px">${dT('Raison de l’annulation (obligatoire). La ligne reste visible, barrée, avec une ligne d’annulation.','Reason for cancelling (required). The line stays visible, crossed out, with a cancellation line.')}</div><input class="ac" id="caiar" maxlength="500"><button class="ac" onclick="caiAnnuler('${x.id}')">${dT('Confirmer l’annulation','Confirm the cancellation')}</button> <button class="ac g" onclick="caiFermer()">${dT('Retour','Back')}</button>`;
else if(ok){h+=`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"><button class="ac g" onclick="caiModifier('${x.id}')">✏️ ${dT('Corriger','Correct')}</button><button class="ac g" onclick="caiAnnulerOuvrir('${x.id}')">↩️ ${dT('Annuler la ligne','Cancel the line')}</button>`;
if(CAI_DU.includes(x.genre))h+=x.payee?`<input class="ac" id="caipr-${x.id}" maxlength="500" placeholder="${dT('Raison pour revenir à « non payée »','Reason to set back to “unpaid”')}"><button class="ac g" onclick="caiPayer('${x.id}',false)">${dT('Non payée','Unpaid')}</button>`:`<button class="ac" onclick="caiPayer('${x.id}',true)">✅ ${dT('Payée','Paid')}</button>`;
h+='</div>'}
return h+'</div>'}
function caiCorrectionUI(r,c){const a=c.avant||{},n=c.apres||{},qui=c.auteur||c.auteur_poste?auteurUI(c.auteur?e3Nom(r,c.auteur):'—',c.auteur_poste):'',d=[];
if(n.annulee)d.push(dT('ligne annulée','line cancelled'));
else{if(+a.montant!==+n.montant)d.push(dT('montant','amount')+' '+f(+a.montant)+' → '+f(+n.montant));if(String(a.quand)!==String(n.quand))d.push(dT('date','date')+' '+caiDate(a.quand)+' → '+caiDate(n.quand));
if((a.motif||'')!==(n.motif||''))d.push(dT('motif','reason')+' « '+esc(a.motif||'')+' » → « '+esc(n.motif||'')+' »');if((a.membre_id||'')!==(n.membre_id||''))d.push(dT('membre','member')+' '+esc(a.membre_id?e3Nom(r,a.membre_id):'—')+' → '+esc(n.membre_id?e3Nom(r,n.membre_id):'—'));
if(a.payee!==n.payee)d.push(n.payee?dT('payée','paid'):dT('non payée','unpaid'))}
return `<div class="mu" style="margin-top:4px;border-left:3px solid var(--ac);padding-left:6px">✏️ ${dT('Modifiée le','Modified on')} ${fT(c.quand)} ${dT('par','by')} ${qui||'—'} : ${d.join(', ')}. ${dT('Raison','Reason')} : ${esc(c.raison)}</div>`}
