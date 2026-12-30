// Noms et demi-noms. Rien n'est écrit en dur : tout vient des règles de la réunion.
// Un membre au montant d'un nom entier (la cotisation habituelle) compte 1 ; au montant d'un demi-nom
// (si la réunion les autorise) 0,5 ; en année sabbatique 0. Un autre montant ne compte pas : il est signalé.
// La durée calculée du tour = le nombre de noms entiers (14,5 noms : 14 mois, et une alerte).
const nomsActifs=r=>!!(r&&r.mode&&r.mode!='libre');
const nomsVoitNoms=r=>!!(r&&(r.role=='createur'||txBureau(r)));
const nomsNb=x=>(+x).toLocaleString(LOC(),{maximumFractionDigits:1});
function nomPoids(r,m){if(sab(r,m.id))return 0;const a=+mbase(r,m)||0,n=+r.mt||0,d=+r.dm||0;
if(n>0&&a==n)return 1;if(r.dn&&d>0&&a==d)return .5;return null}
function nomsInfo(r){const demis=[],hors=[];let total=0;
for(const m of r.mem){const p=nomPoids(r,m);if(p==null)hors.push(m);else{total+=p;if(p==.5)demis.push(m)}}
const entiers=Math.floor(total+1e-9);return {total,entiers,duree:entiers,demis,hors,impair:Math.abs(total-entiers)>1e-9}}
const nomsListe=(r,l)=>nomsVoitNoms(r)?' : '+l.map(m=>esc(m.n)).join(', '):'';

// Le total, la durée et les alertes (onglet Mois et assistant « Lancer la réunion »).
function nomsResumeUI(r){if(!nomsActifs(r))return '';const x=nomsInfo(r),n=periodN(r);
let h=`<div class="c"><b>🧮 ${dT('Noms','Names')}</b><div class="r"><span>${dT('Total de noms','Total names')}</span><b>${nomsNb(x.total)}</b></div><div class="r"><span>${dT('Durée du tour (un mois par nom entier)','Length of the round (one month per whole name)')}</span><b>${dT(`${x.duree} mois`,`${x.duree} months`)}</b></div>`;
h+=`<div class="mu">${r.dur=='noms'?dT('Durée calculée d’après les noms.','Length calculated from the names.'):dT('Durée fixée à la main par le créateur','Length set by hand by the creator')+dT(` : ${n} mois.`,`: ${n} months.`)}${r.dn?' '+dT(`Un nom : ${f(r.mt)}, un demi-nom : ${f(r.dm)}.`,`One name: ${f(r.mt)}, half a name: ${f(r.dm)}.`):''}</div>`;
if(x.impair)h+=`<div class="no" style="margin-top:6px">⚠️ ${dT(`Le total n’est pas un nombre entier (${nomsNb(x.total)}) : un demi-nom n’a pas de partenaire. La durée compte ${x.duree} mois.`,`The total is not a whole number (${nomsNb(x.total)}): a half name has no partner. The length counts ${x.duree} months.`)}${nomsVoitNoms(r)?`<div class="mu">${dT('Demi-noms','Half names')}${nomsListe(r,x.demis)}</div>`:''}</div>`;
if(x.hors.length)h+=`<div class="no" style="margin-top:6px">⚠️ ${dT(`${x.hors.length} membre(s) à un autre montant : ne compte(nt) pas dans les noms`,`${x.hors.length} member(s) with another amount: not counted in the names`)}${nomsListe(r,x.hors)}</div>`;
if(r.dur=='noms'&&x.duree&&x.duree!==n)h+=`<div class="mu" style="margin-top:6px">${dT(`La période actuelle compte ${n} mois : réglez-la sur ${x.duree} mois dans l’assistant « Lancer la réunion ».`,`The current period has ${n} months: set it to ${x.duree} months in the “Launch the group” assistant.`)}</div>`;
return h+'</div>'}

// La cagnotte d'un mois : les cotisations dues ce mois-là par les membres hors année sabbatique.
const nomsCagnotte=(r,j)=>r.mem.filter(m=>!sab(r,m.id)).reduce((s,m)=>s+(+mamt(r,m,j)||0),0);
// Sous chaque mois de l'ordre : qui passe et combien il reçoit ; alerte si le mois mélange mal.
function nomsMoisUI(r,j,ids){if(!nomsActifs(r)||!ids.length)return '';const p=ids.map(id=>{const m=r.mem.find(x=>x.id==id);return m?nomPoids(r,m):null}),c=nomsCagnotte(r,j),dm=p.filter(x=>x==.5).length,en=p.filter(x=>x==1).length;
let t='',al='';
if(p.some(x=>x==null))al=dT('Un membre de ce mois a un autre montant (ni nom entier ni demi-nom).','A member of this month has another amount (neither a whole nor a half name).');
else if(ids.length==1&&en==1)t=dT(`Nom entier : reçoit ${f(c)}`,`Whole name: receives ${f(c)}`);
else if(ids.length==2&&dm==2)t=dT(`Deux demi-noms : ${f(Math.round(c*50)/100)} chacun`,`Two half names: ${f(Math.round(c*50)/100)} each`);
else if(ids.length==1&&dm==1)al=dT('Un seul demi-nom ce mois-ci : il lui manque un partenaire.','Only one half name this month: it needs a partner.');
else if(en>=2)al=dT('Deux noms entiers sur le même mois.','Two whole names on the same month.');
else if(en&&dm)al=dT('Ce mois mélange un nom entier et un demi-nom.','This month mixes a whole name and a half name.');
else al=dT('Plus de deux demi-noms sur le même mois.','More than two half names on the same month.');
return al?`<div class="no" style="font-size:14px">⚠️ ${al}</div>`:`<div class="mu">${t}</div>`}

// Pour l'assistant : groupe l'ordre en « places » d'un mois (un nom entier, ou deux demi-noms ensemble).
function nomsPlaces(r,ids){const pl=[];let attente=null;
for(const id of ids){const m=r.mem.find(x=>x.id==id),p=m&&nomsActifs(r)&&r.dn?nomPoids(r,m):1;
if(p==.5){if(attente){attente.push(id);attente=null}else{attente=[id];pl.push(attente)}}else pl.push([id])}
return pl}
