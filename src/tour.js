// Lot A, étape 3, en ligne : bureau du tour, ordre de passage (bénéficiaires du mois), cotisations,
// et retrait d'un membre avec l'accord du bureau. Le serveur vérifie tous les droits ; l'écran n'affiche
// les boutons qu'à ceux que le serveur acceptera.
const POSTES=[['president','Président'],['secretaire','Secrétaire'],['censeur','Censeur'],['tresorier','Trésorier']];
let ORDC=false,ORDA={},COT={cle:'',lignes:null,attente:false,msg:''},VANN=null,RETC=null,RETV={fiche:'',raison:''};

// Numéro du mois d'une date du serveur (AAAA-MM-JJ), compté depuis le début de la réunion.
const e3Idx=(r,s)=>idx(String(s).slice(0,7))-idx(r.d0);
const e3Fiche=(r,id)=>r.mem.find(m=>m.id==id)||(r.anc||[]).find(m=>m.id==id);
const e3Nom=(r,id)=>{const m=e3Fiche(r,id);if(!m)return 'Membre';return m.n+(r.mem.some(x=>x.id==id)?'':' (retiré)')};
// Le nom affiché, suivi du nom réel pour ceux qui le voient.
const e3NomComplet=m=>m.n+(m.nr&&m.nr!==m.n?` (${m.nr})`:'');
// Qui tient quel poste dans le tour en cours.
const e3Postes=r=>{const t=entTour(r),o={};if(!t)return o;for(const p of ((r.lotA||{}).postes||[]))if(p.tour_id==t.id)o[p.poste]=p.membre_id;return o};
// Le créateur, ou le président du tour en cours : ajouter un membre, changer la durée du tour.
const e3Ajoute=r=>{const t=entTour(r),moi=entMoi(r);return !!(SB&&r&&!r.off&&t&&(r.role=='createur'||(moi&&e3Postes(r).president==moi.id)))};
// Dernier mois du tour : la fin de la réunion, ou plus tard si un membre y est placé.
const e3FinIdx=r=>Math.max(periodN(r)-1,...e3Ordre(r).map(x=>e3Idx(r,x.mois)));
const curMoReel=r=>{const n=new Date();return n.getFullYear()*12+n.getMonth()-idx(r.d0)};
const e3Ordre=r=>{const t=entTour(r);return t?((r.lotA||{}).ordre||[]).filter(x=>x.tour_id==t.id):[]};
const e3Benef=(r,m)=>e3Ordre(r).filter(x=>e3Idx(r,x.mois)==m).map(x=>x.membre_id);

// Après une action réussie : on recharge la réunion, en restant sur le même onglet et le même mois.
async function e3Recharger(){const id=R().id,t=tab,m=mo;await sbOuvrir(id);if(R()&&R().id==id&&!ERR){tab=t;mo=m;MOI=S.cur}COT.cle='';render()}
const e3Rpc=(fn,args)=>accAction(async()=>{const {error}=await SB.rpc(fn,args);if(error)throw error;await e3Recharger()});

// ---------------------------------------------------------------- Bureau (onglet Membres)
function bureauSbUI(r){const t=entTour(r);if(!t)return '';const p=e3Postes(r),edit=r.role=='createur'&&t.etat=='preparation'&&!r.off;
return `<h2>Bureau du tour ${t.numero}</h2><div class="c">${POSTES.map(([k,l])=>`<div class="r"><span>${l}</span>${edit
?`<select class="ac" id="poste-${k}" style="width:auto;max-width:62%" onchange="e3Designer('${k}',this.value)"><option value="">— libre —</option>${r.mem.map(m=>`<option value="${m.id}"${p[k]==m.id?' selected':''}>${esc(e3NomComplet(m))}</option>`).join('')}</select>`
:`<b>${p[k]?esc(e3Nom(r,p[k])):'<span class="mu">libre</span>'}</b>`}</div>`).join('')}<div class="mu" style="margin-top:6px">${edit
?'Une même personne peut tenir 2 postes tant que la réunion compte moins de 8 membres.'
:t.etat=='preparation'?'Le créateur désigne le bureau pendant la préparation du tour.':'Le tour a commencé : le bureau est verrouillé 🔒'}</div></div>`}
function e3Designer(p,fiche){return e3Rpc('designer_poste',{r:R().id,p,fiche:fiche||null})}

// ---------------------------------------------------------------- Ordre de passage (onglet Calendrier)
// Onglet Ordre : en haut les membres sans mois, puis chaque mois avec ses membres.
// Pendant la préparation, le créateur ou le bureau placent, changent, échangent ou retirent (ORDA : l'action ouverte).
function ordreUI(r){const t=entTour(r);if(!t)return '<div class="c"><span class="mu">Aucun tour en cours.</span></div>';
const o=e3Ordre(r),moi=entMoi(r),d=Math.max(0,e3Idx(r,t.debut)),edit=txPrepare(r)&&!r.off,fige=t.etat!='preparation'&&!r.off&&(r.role=='createur'||txBureau(r));
const fin=Math.max(periodN(r)-1,...o.map(x=>e3Idx(r,x.mois))),mois=Array.from({length:Math.max(0,fin-d+1)},(_,k)=>d+k);
const mien=moi&&o.find(x=>x.membre_id==moi.id),places=new Set(o.map(x=>x.membre_id)),reste=r.mem.filter(m=>!sab(r,m.id)&&!places.has(m.id)),sabs=r.mem.filter(m=>sab(r,m.id));
const opt=(sel)=>mois.map(j=>`<option value="${j}"${j==sel?' selected':''}>${mlab(j,LG)}</option>`).join('');
let h=`<h2>Ordre de passage — tour ${t.numero}</h2>`;h+=dureeUI(r);
if(moi)h+=`<div class="c" style="border-left-color:var(--ac)">${mien?`⭐ Votre mois : <b>${mlab(e3Idx(r,mien.mois),'fr')}</b>`:'<span class="mu">Vous n’avez pas encore de mois.</span>'}</div>`;
if(t.etat!='preparation')h+=`<div class="c" style="border-left-color:var(--mu)">🔒 ${dT('L’ordre est figé. Un changement demandera l’accord du bureau (bientôt).','The order is locked. A change will require the committee’s agreement (coming soon).')}</div>`;
// Les membres sans mois
if(edit){h+=`<h2>${dT('Pas encore placés','Not placed yet')} (${reste.length})</h2><div class="c">`+(reste.map(m=>`<div class="r"><b>${esc(m.n)}</b><span style="display:flex;gap:6px;flex-wrap:wrap"><select class="ac" id="ord-${m.id}" style="width:auto;margin:0"><option value="">${dT('Mois…','Month…')}</option>${opt(-1)}</select><button class="ac" onclick="e3PlacerSur('${m.id}')">${dT('Placer sur un mois','Place on a month')}</button></span></div>`).join('')||`<span class="mu">${dT('Tous les membres ont un mois.','Every member has a month.')}</span>`)
+(sabs.length?`<div class="mu" style="margin-top:6px">🌴 ${dT('En année sabbatique, pas dans l’ordre','On sabbatical, not in the order')} : ${sabs.map(m=>esc(m.n)).join(', ')}</div>`:'')+'</div>'}
// Les mois
h+=`${edit?`<h2>${dT('Les mois','The months')}</h2>`:''}<div class="c">${mois.map(j=>{const b=e3Benef(r,j);let l=`<div class="r"${edit||fige?' style="border:0"':''}><span>${mlab(j,'fr')}</span><b>${b.length?b.map(id=>(moi&&id==moi.id?'⭐ ':'')+esc(e3Nom(r,id))).join(' + '):'<span class="mu">—</span>'}</b></div>`;
l+=nomsMoisUI(r,j,b);if(edit||fige)l+=b.map(id=>ordreActionsUI(r,id,j,o,opt,!edit)).join('');
return edit||fige?`<div style="border-bottom:1px solid var(--bd);padding-bottom:4px">${l}</div>`:l}).join('')}</div>`;
if(t.etat=='en_cours'&&e3Ajoute(r)&&reste.length)h+=`<h2>${dT('Membres sans mois','Members without a month')}</h2><div class="c"><div class="mu">${dT('Donnez-leur un mois à venir, avec la raison. Ils devront régulariser les mois déjà passés.','Give them an upcoming month, with the reason. They will have to catch up on past months.')}</div>${reste.map(m=>`<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><b>${esc(m.n)}</b><select class="ac" id="pn-${m.id}"><option value="">${dT('Mois de réception…','Receiving month…')}</option>${accMoisLibres(r).map(j=>`<option value="${j}">${mlab(j,LG)}${j>e3FinIdx(r)?dT(' (mois ajouté à la fin)',' (month added at the end)'):''}</option>`).join('')}</select><input class="ac" id="pr-${m.id}" placeholder="${dT('Raison (obligatoire)','Reason (required)')}"><button class="ac" onclick="e3PlacerNouveau('${m.id}')">${dT('Placer','Place')}</button></div>`).join('')}</div>`;
if(reste.length&&!edit)h+=`<div class="mu">Pas encore placé${reste.length>1?'s':''} : ${reste.map(m=>esc(m.n)).join(', ')}</div>`;
if(edit)h+=`<div class="c"><button class="ac${ORDC?'':' g'}" onclick="e3Tirer()">${ORDC?'Confirmer : remplacer l’ordre par un tirage au sort':'🎲 Tirer au sort'}</button>${ORDC?'<div class="mu">Le tirage remplace tout l’ordre actuel : un membre par mois, à partir du début du tour.</div>':''}</div>`;
else if(t.etat=='preparation')h+='<div class="mu">L’ordre est préparé par le créateur ou le bureau.</div>';
return h}
// Dans l'onglet Membres, pendant la préparation : où en est l'ordre, et le lien pour le refaire.
function ordreLienUI(r){const t=entTour(r);if(!t||t.etat!='preparation'||!txPrepare(r)||r.off)return '';const p=new Set(e3Ordre(r).map(x=>x.membre_id)),n=r.mem.filter(m=>!sab(r,m.id)&&!p.has(m.id)).length;
return `<h2>${dT('Ordre de passage','Order of turns')}</h2><div class="c"><div>${dT(`${p.size} membre(s) placé(s)${n?`, ${n} pas encore placé(s)`:''}.`,`${p.size} member(s) placed${n?`, ${n} not placed yet`:''}.`)}</div><button class="ac" style="margin-top:8px" onclick="go('cal')">🗓️ ${dT('Refaire l’ordre de passage','Edit the order of turns')}</button></div>`}
// Les boutons d'un membre placé. Après le démarrage, ils restent visibles mais grisés.
function ordreActionsUI(r,id,j,o,opt,gris){const m=e3Fiche(r,id),n=esc(e3Nom(r,id)),autres=o.filter(x=>x.membre_id!=id&&e3Idx(r,x.mois)!=j);
const btn=(txt,act,cls)=>gris?`<button class="${cls||'g'}" disabled>${txt}</button>`:`<button class="ac ${cls||'g'}" onclick="${act}">${txt}</button>`;
let l=`<div class="r" style="border:0;padding:2px 0 2px 12px;flex-wrap:wrap"><span class="mu">${n}</span><span style="display:flex;gap:6px;flex-wrap:wrap">${btn(dT('Changer le mois','Change month'),`ORDA={id:'${id}',a:'mois'};render()`)}${btn(dT('Échanger avec…','Swap with…'),`ORDA={id:'${id}',a:'ech'};render()`)}${btn(dT('Retirer de l’ordre','Remove from order'),`e3Placer('${id}','')`,'x')}</span></div>`;
if(gris||!m||ORDA.id!=id)return l;
if(ORDA.a=='mois')l+=`<div class="r" style="border:0;padding-left:12px"><select class="ac" id="ord-${id}" style="width:auto;margin:0">${opt(j)}</select><span><button class="ac" onclick="e3Placer('${id}',v('ord-${id}'))">${dT('Valider','Confirm')}</button> <button class="ac g" onclick="ORDA={};render()">${dT('Annuler','Cancel')}</button></span></div>`;
if(ORDA.a=='ech')l+=autres.length?`<div class="r" style="border:0;padding-left:12px"><select class="ac" id="ech-${id}" style="width:auto;margin:0">${autres.map(x=>`<option value="${x.membre_id}">${esc(e3Nom(r,x.membre_id))} (${mlab(e3Idx(r,x.mois),LG)})</option>`).join('')}</select><span><button class="ac" onclick="e3Echanger('${id}',v('ech-${id}'))">${dT('Échanger','Swap')}</button> <button class="ac g" onclick="ORDA={};render()">${dT('Annuler','Cancel')}</button></span></div>`
:`<div class="mu" style="padding-left:12px">${dT('Aucun autre membre placé sur un autre mois.','No other member placed on another month.')}</div>`;
return l}
// La durée du tour : affichée à tous ; le créateur et le président la changent.
function dureeUI(r){const t=entTour(r),d=Math.max(0,e3Idx(r,t.debut)),f=e3FinIdx(r),n=f-d+1,p=e3Ajoute(r);
return `<div class="c"><b>📆 ${dT('Durée du tour','Length of the round')}</b><div style="margin-top:4px">${dT(`De ${mlab(d,LG)} à ${mlab(f,LG)} : ${n} mois`,`From ${mlab(d,LG)} to ${mlab(f,LG)}: ${n} months`)}</div>${p?`<div class="seg" style="margin-top:8px;flex-wrap:wrap"><button class="ac" onclick="e3Fin(${f+1})">+ ${dT('1 mois','1 month')}</button><button class="ac g" onclick="e3Fin(${f-1})">− ${dT('1 mois','1 month')}</button></div><div class="mu" style="margin-top:8px">${dT('Ou choisissez le dernier mois :','Or choose the last month:')}</div><input class="ac" type="month" id="finm" value="${txMois(r,f).slice(0,7)}" onchange="e3Fin(null)"><div class="mu" style="margin-top:4px">${dT('Le tour ne peut pas finir avant le mois du dernier bénéficiaire.','The round cannot end before the last beneficiary’s month.')}</div>`:''}</div>`}
function e3Fin(j){const r=R(),m=j==null?(v('finm')?v('finm')+'-01':''):txMois(r,j);if(!m)return;return e3Rpc('changer_fin',{r:r.id,fin:m})}
function e3PlacerNouveau(id){const r=R(),j=v('pn-'+id),raison=v('pr-'+id);if(j===''){ERR=dT('Choisissez le mois.','Choose the month.');render();return}if(raison.length<3){ERR=dT('Écrivez la raison.','Write the reason.');render();return}
return e3Rpc('placer_nouveau',{r:r.id,fiche:id,m:txMois(r,+j),raison})}
function e3Placer(fiche,j){const r=R();ORDA={};return e3Rpc('placer_ordre',{r:r.id,fiche,m:j===''?null:txMois(r,+j)})}
function e3PlacerSur(fiche){const j=v('ord-'+fiche);if(j===''){ERR=dT('Choisissez le mois.','Choose the month.');render();return}return e3Placer(fiche,j)}
function e3Echanger(a,b){const r=R();ORDA={};if(!b)return;return accAction(async()=>{const {error}=await SB.rpc('echanger_ordre',{r:r.id,a,b});
if(error)throw error.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.')}:error;await e3Recharger()})}
function e3Tirer(){if(!ORDC){ORDC=true;render();return}ORDC=false;return e3Rpc('tirer_ordre',{r:R().id})}

// ---------------------------------------------------------------- Cotisations (onglet Mois)
const cotCle=(r,m)=>r.id+'|'+m;
async function cotCharger(r,m){const cle=cotCle(r,m);COT={cle,lignes:null,attente:true,msg:''};
const {data,error}=await SB.rpc('cotisations_du_mois',{r:r.id,m:txMois(r,m)});if(COT.cle!==cle)return;
COT.attente=false;if(error)COT.msg='Chargement impossible : '+error.message;else COT.lignes=data||[];render()}
const cotVersements=(r,m,id,nature='cotisation')=>{const t=entTour(r),d=txMois(r,m);return ((r.lotA||{}).versements||[]).filter(x=>x.tour_id==(t&&t.id)&&String(x.mois).slice(0,10)==d&&x.membre_id==id&&x.nature==nature&&!x.annule_le)};
// Un versement déjà enregistré, avec son annulation en deux temps (raison obligatoire).
function versementUI(vv){return VANN==vv.id
?`<div class="c" style="margin:4px 0"><div class="mu">Annuler le versement de ${f(+vv.montant_verse)} : écrivez la raison.</div><input class="ac" id="cotr-${vv.id}" placeholder="Raison (obligatoire)"><button class="ac x" onclick="cotAnnulerOk('${vv.id}')">Confirmer l’annulation</button> <button class="ac g" onclick="VANN=null;render()">Garder</button></div>`
:`<div class="r"><span class="mu">Versement de ${f(+vv.montant_verse)}</span><button class="ac x" onclick="VANN='${vv.id}';render()">Annuler</button></div>`}
function moisSbUI(r){const t=entTour(r);if(!t)return '<div class="c"><span class="mu">Aucun tour en cours.</span></div>';
const b=e3Benef(r,mo);
let h=`<div class="c"><b>Bénéficiaire${b.length>1?'s':''} du mois</b><div style="margin-top:4px">${b.length?b.map(id=>esc(e3Nom(r,id))).join(' + '):'<span class="mu">Personne n’est encore prévu ce mois-ci (onglet Calendrier).</span>'}</div></div>`;
if(mo<e3Idx(r,t.debut))return h+'<div class="c"><span class="mu">Ce mois est avant le début du tour.</span></div>';
const cle=cotCle(r,mo);if(COT.cle!==cle)cotCharger(r,mo);
if(COT.msg)return h+`<div class="c" style="border-left-color:var(--rd)">⚠️ ${esc(COT.msg)}</div>`;
if(!COT.lignes)return h+'<div class="c"><span class="mu">Chargement des cotisations…</span></div>';
const bur=txBureau(r)&&!r.off,L=COT.lignes,du=L.reduce((s,x)=>s+(x.sabbatique?0:+x.du),0),vs=L.reduce((s,x)=>s+(+x.verse),0);
h+=`<div class="c"><div class="mu">${ML()[mo]} : cotisations collectées</div><div class="big">${f(vs)}</div><div class="mu">sur ${f(du)} attendus</div></div><h2>Cotisations</h2><div class="c">`;
h+=L.map(x=>{const m=e3Fiche(r,x.membre_id);if(!m)return '';const verse=+x.verse,manque=+x.manque;
const etat=x.sabbatique?'<span class="mu">🌴 Année sabbatique : ne cotise pas</span>'
:!(+x.du>0)&&!verse&&r.mode!='libre'?'<span class="no">Montant à fixer</span>'
:x.paye?`<span class="ok">À jour ✓ ${f(verse)}</span>`
:verse>0?`<span style="color:var(--ac);font-weight:600">Versé ${f(verse)} · manque ${f(manque)}</span>`
:`<span class="mu">Pas encore cotisé · dû ${f(+x.du)}</span>`;
let l=`<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><div class="r"><span><b>${esc(m.n)}</b></span>${etat}</div>`;
if(bur&&!x.sabbatique){if(!x.paye||!(+x.du>0)&&!verse)l+=`<div class="r"><input class="ac" id="cotm-${m.id}" type="number" inputmode="decimal" min="0" step="any" style="width:auto;flex:1" value="${manque>0?manque:+x.du||''}" aria-label="Montant versé par ${esc(m.n)}"><button class="ac" style="width:auto" onclick="cotVerser('${m.id}')">Cotisé</button></div>`;
for(const vv of cotVersements(r,mo,m.id))l+=versementUI(vv)}
return l+'</div>'}).join('')||'<span class="mu">Aucun membre.</span>';
h+='</div>';
if(du<=0&&regPeut(r)&&r.mode!='libre'&&L.length)h+='<div class="mu">Fixez d’abord les montants dans les règles de la réunion, en haut de cette page.</div>';
if(!bur)h+='<div class="mu">Seuls les membres du bureau enregistrent les cotisations.</div>';
return h}
function cotVerser(id){const r=R(),montant=+v('cotm-'+id);if(!(montant>0)){ERR='Écrivez le montant versé.';render();return}
return e3Rpc('enregistrer_versement',{r:r.id,fiche:id,m:txMois(r,mo),montant})}
function cotAnnulerOk(vid){const raison=v('cotr-'+vid);if(raison.length<3){ERR='Écrivez la raison de l’annulation.';render();return}VANN=null;return e3Rpc('annuler_versement',{r:R().id,versement:vid,raison})}

// ---------------------------------------------------------------- Montants qui changent pendant le tour (onglet Mois)
// Seulement si la réunion l'a choisi dans ses règles. Tout le monde voit les changements ; le bureau et le créateur les font.
const mtPeut=r=>{const t=entTour(r);return !!(r.mv&&r.mode!='libre'&&t&&t.etat=='en_cours'&&!r.off&&(txBureau(r)||r.role=='createur'))};
function montantsUI(r){const t=entTour(r);if(!r.mv||r.mode=='libre'||!t||t.etat=='preparation')return '';
const ch=[];for(const m of r.mem)for(const e of m.h||[])ch.push({m,e});ch.sort((a,b)=>a.e.m-b.e.m||a.m.n.localeCompare(b.m.n));
let h=`<h2>💶 ${dT('Changements de montant','Changes of amount')}</h2><div class="c">`;
h+=ch.length?ch.map(({m,e})=>`<div class="r"><span>${esc(m.n)}</span><b>${f(e.a)} ${dT('à partir de','from')} ${mlab(e.m,LG)}</b></div>`).join(''):`<div class="mu">${dT('Aucun changement pour l’instant : chacun cotise son montant habituel.','No change so far: everyone pays their usual amount.')}</div>`;
if(mtPeut(r)){const d=Math.max(curMoReel(r),e3Idx(r,t.debut)),fin=e3FinIdx(r),mois=[];for(let j=d;j<=fin;j++)mois.push(j);
h+=`<div class="mu" style="margin-top:10px">${dT('Changer le montant d’un membre à partir d’un mois à venir. Les mois d’avant gardent l’ancien montant.','Change a member’s amount from an upcoming month. Earlier months keep the old amount.')}</div>
<select class="ac" id="mtf"><option value="">${dT('Membre…','Member…')}</option>${r.mem.filter(m=>!sab(r,m.id)).map(m=>`<option value="${m.id}">${esc(m.n)} (${f(mamt(r,m,d))})</option>`).join('')}</select>
<select class="ac" id="mtm">${mois.map(j=>`<option value="${j}">${dT('À partir de','From')} ${mlab(j,LG)}</option>`).join('')}</select>
<input class="ac" id="mta" type="number" inputmode="decimal" min="0" step="any" placeholder="${dT('Nouveau montant par mois','New monthly amount')}">
<input class="ac" id="mtr" placeholder="${dT('Raison (obligatoire)','Reason (required)')}">
<button class="ac" onclick="mtChanger()">${dT('Changer le montant','Change the amount')}</button>`}
return h+'</div>'}
function mtChanger(){const r=R(),fiche=v('mtf'),j=v('mtm'),montant=+String(v('mta')).replace(',','.'),raison=v('mtr');
if(!fiche){ERR=dT('Choisissez le membre.','Choose the member.');render();return}
if(!(montant>0)){ERR=dT('Écrivez le nouveau montant.','Write the new amount.');render();return}
if(raison.length<3){ERR=dT('Écrivez la raison.','Write the reason.');render();return}
return e3Rpc('changer_montant',{r:r.id,fiche,m:txMois(r,+j),montant,raison})}

// ---------------------------------------------------------------- Retrait d'un membre (onglet Membres)
const e3Votants=(r,cible)=>[...new Set(Object.values(e3Postes(r)).filter(id=>id&&id!=cible&&r.mem.some(m=>m.id==id)))];
const e3Expiree=d=>Date.parse(d.limite_le)<=Date.now();
function e3Reste(d){const s=Math.max(0,Date.parse(d.limite_le)-Date.now())/3600000;return s>=48?`reste ${Math.floor(s/24)} jours`:`reste ${Math.ceil(s)} h`}
// Pendant la préparation, le créateur supprime directement dans la liste des membres (supprimerUI) :
// cette partie n'apparaît alors que s'il reste une demande du bureau en cours.
function retraitUI(r){const t=entTour(r);if(!t||(e3PeutSupprimer(r)&&!((r.lotA||{}).retraits||[]).some(d=>d.etat=='en_attente')))return '';const bur=txBureau(r),crea=r.role=='createur';if(!bur&&!crea)return '';
const L=r.lotA||{},dem=L.retraits||[],rep=L.reponses||[],moi=entMoi(r),p=e3Postes(r);
const complet=POSTES.every(([k])=>p[k]&&r.mem.some(m=>m.id==p[k]));
const ouvertes=dem.filter(d=>d.etat=='en_attente'),fermees=dem.filter(d=>d.etat!='en_attente').slice(-3).reverse();
let h=`<h2>Retirer un membre</h2><div class="c"><div class="mu">Il faut l’accord de toutes les personnes du bureau : une voix par personne, sans le membre concerné. Au premier refus, ou sans tous les accords en 7 jours, la demande est refusée.</div>`;
for(const d of ouvertes){const vot=e3Votants(r,d.membre_id),ok=rep.filter(x=>x.demande_id==d.id&&x.accord).map(x=>x.membre_id),deja=moi&&rep.some(x=>x.demande_id==d.id&&x.membre_id==moi.id),exp=e3Expiree(d);
h+=`<div class="c" style="border-left-color:var(--ac);margin-top:8px"><b>Retrait de ${esc(e3Nom(r,d.membre_id))}</b><div class="mu">Demandé par ${esc(e3Nom(r,d.demande_par))} : ${esc(d.raison)}</div>
<div class="mu">Accords : ${vot.filter(id=>ok.includes(id)).length} sur ${vot.length}${vot.length?' ('+vot.map(id=>esc(e3Nom(r,id))+(ok.includes(id)?' ✓':' …')).join(', ')+')':''} · ${exp?'délai dépassé : la demande est refusée':e3Reste(d)}</div>
${!exp&&moi&&vot.includes(moi.id)&&!deja&&!r.off?`<div class="seg" style="margin-top:6px"><button class="ac" onclick="e3Repondre('${d.id}',true)">D’accord</button><button class="ac x" onclick="e3Repondre('${d.id}',false)">Refuser</button></div>`:''}${deja?'<div class="mu">Vous avez répondu.</div>':''}</div>`}
for(const d of fermees)h+=`<div class="mu" style="margin-top:6px">${d.etat=='acceptee'?'✓ Retrait accordé':'✕ Retrait refusé'} : ${esc(e3Nom(r,d.membre_id))} (${esc(d.raison)})</div>`;
if(bur&&!r.off){if(!complet)h+='<div class="mu" style="margin-top:8px">Les 4 postes du bureau doivent être attribués pour demander un retrait.</div>';
else{const cibles=r.mem.filter(m=>(!moi||m.id!=moi.id)&&!ouvertes.some(d=>d.membre_id==m.id));
if(cibles.length)h+=`<div style="margin-top:8px"><select class="ac" id="ret-fiche" onchange="RETV.fiche=this.value"><option value="">Choisir le membre</option>${cibles.map(m=>`<option value="${m.id}"${RETV.fiche==m.id?' selected':''}>${esc(m.n)}</option>`).join('')}</select><input class="ac" id="ret-raison" placeholder="Raison (obligatoire)" maxlength="500" value="${esc(RETV.raison)}" oninput="RETV.raison=this.value"><button class="ac${RETC=='dem'?' x':''}" onclick="e3Demander()">${RETC=='dem'?'Confirmer la demande de retrait':'Demander le retrait'}</button></div>`}}
return h+'</div>'}
function e3Demander(){const fiche=RETV.fiche,raison=(RETV.raison||'').trim();if(!fiche){ERR='Choisissez le membre.';render();return}if(raison.length<3){ERR='Écrivez la raison du retrait.';render();return}
if(RETC!='dem'){RETC='dem';ERR='';render();return}RETC=null;RETV={fiche:'',raison:''};return e3Rpc('demander_retrait',{r:R().id,fiche,raison})}
function e3Repondre(d,accord){return e3Rpc('repondre_retrait',{r:R().id,demande:d,accord})}

// ---------------------------------------------------------------- Suppression par le créateur, avant le démarrage
const e3PeutSupprimer=r=>{const t=entTour(r);return !!(SB&&r.role=='createur'&&!r.off&&t&&t.etat=='preparation')};
let SUPOK='';
// Dans la ligne de chaque membre, sauf sa propre fiche : un bouton, puis une confirmation qui dit ce qui va se passer.
// ---------------------------------------------------------------- Année sabbatique (liste des membres)
// Le créateur, pendant la préparation : un bouton par membre, autant de fois qu'il veut. Le serveur l'inscrit dans l'historique.
// Année sabbatique et montant d'un membre : le créateur ou le bureau, avant le lancement, avec une raison.
let SABR=null,MTMB=null;
const e3PeutPreparer=r=>!!(SB&&r&&!r.off&&txPrepare(r));
const e3Pas=e=>e.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.')}:e;
function sabBoutonUI(r,m){if(!e3PeutPreparer(r))return '';const s=sab(r,m.id),lib=s?'↩️ '+dT('Remettre à la cotisation','Back to contributing'):'🌴 '+dT('En année sabbatique','Sabbatical year');
if(SABR==m.id)return `<span style="display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%"><input class="ac" id="sabr-${m.id}" maxlength="500" placeholder="${dT('Raison (obligatoire)','Reason (required)')}"><button class="ac" onclick="e3Sabbatique('${m.id}',${!s})">${dT('Confirmer','Confirm')} : ${lib}</button><button class="ac g" onclick="SABR=null;render()">${dT('Annuler','Cancel')}</button></span>`;
return `<button class="ac ${s?'':'g'}" onclick="e3Sabbatique('${m.id}',${!s})">${lib}</button>`+montantMembreUI(r,m)}
// Sans raison : ouvre le champ de la raison ; avec la raison : enregistre.
function e3Sabbatique(id,on,raison){const r=R();if(raison===undefined){if(SABR!==id){SABR=id;MTMB=null;ERR='';render();return}raison=v('sabr-'+id)}
raison=String(raison||'').trim();if(raison.length<3){ERR=dT('Écrivez la raison.','Write the reason.');render();return}
return accAction(async()=>{const {error}=await SB.rpc('changer_sabbatique',{r:r.id,fiche:id,sabbatique:on,raison});if(error)throw e3Pas(error);SABR=null;await e3Recharger()})}
function montantMembreUI(r,m){if(r.mode!='par_membre'||sab(r,m.id))return '';
if(MTMB!=m.id)return `<button class="ac g" onclick="MTMB='${m.id}';SABR=null;ERR='';render()">💶 ${dT('Montant','Amount')}</button>`;
const a=+mbase(r,m)||0,k=a==+r.mt?'n':r.dn&&a==+r.dm?'d':'a';
return `<span style="display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%"><select class="ac" id="mtmc-${m.id}"><option value="n"${k=='n'?' selected':''}>${dT('Nom entier','Whole name')} (${f(r.mt)})</option>${r.dn?`<option value="d"${k=='d'?' selected':''}>${dT('Demi-nom','Half name')} (${f(r.dm)})</option>`:''}<option value="a"${k=='a'?' selected':''}>${dT('Autre montant','Other amount')}</option></select><input class="ac" id="mtma-${m.id}" type="number" inputmode="decimal" min="0" step="any" value="${k=='a'?esc(String(a)):''}" placeholder="${dT('Autre montant','Other amount')}"><input class="ac" id="mtmr-${m.id}" maxlength="500" placeholder="${dT('Raison (obligatoire)','Reason (required)')}"><button class="ac" onclick="e3Montant('${m.id}')">${dT('Changer le montant','Change the amount')}</button><button class="ac g" onclick="MTMB=null;render()">${dT('Annuler','Cancel')}</button></span>`}
function e3Montant(id){const r=R(),c=v('mtmc-'+id),raison=v('mtmr-'+id).trim();let montant=null;
if(c=='d')montant=+r.dm;else if(c=='a'){montant=+String(v('mtma-'+id)).replace(',','.');if(!(montant>0)){ERR=dT('Indiquez le montant.','Enter the amount.');render();return}}
if(raison.length<3){ERR=dT('Écrivez la raison.','Write the reason.');render();return}
return accAction(async()=>{const {error}=await SB.rpc('changer_montant_membre',{r:r.id,fiche:id,montant,raison});if(error)throw e3Pas(error);MTMB=null;await e3Recharger()})}
function supprimerUI(r,m){if(!e3PeutSupprimer(r)||(m.u&&m.u===ME))return '';
if(RETC!='del-'+m.id)return `<button class="ac x" onclick="e3Supprimer('${m.id}')">🗑️ ${dT('Supprimer','Delete')}</button>`;
const verse=((r.lotA||{}).versements||[]).some(x=>x.membre_id==m.id&&!x.annule_le);
return `<div class="c" style="border-left-color:var(--rd);margin:6px 0"><b>${dT('Supprimer','Delete')} ${esc(m.n)} ?</b><div class="mu" style="margin:4px 0 8px">${dT('Cette personne quitte la réunion, l’ordre de passage et le bureau, et perd son accès.','This person leaves the group, the order of turns and the board, and loses access.')}${verse?' '+dT('Ses versements restent dans l’historique.','Their payments stay in the history.'):''}</div><button class="ac" style="background:var(--rd)" onclick="e3Supprimer('${m.id}')">${dT('Oui, supprimer','Yes, delete')}</button> <button class="ac g" onclick="RETC=null;render()">${dT('Annuler','Cancel')}</button></div>`}
function e3Supprimer(id){SUPOK='';if(RETC!='del-'+id){RETC='del-'+id;ERR='';render();return}RETC=null;const r=R(),nom=(r.mem.find(x=>x.id==id)||{}).n||'';
return accAction(async()=>{const {error}=await SB.rpc('supprimer_membre',{r:r.id,fiche:id});
if(error)throw error.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu cette mise à jour.','The server has not received this update yet.')}:error;SUPOK=nom;await e3Recharger()})}
