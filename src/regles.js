// Règles de la réunion : les conditions fixées par le créateur avant de démarrer le tour, visibles par tous
// les membres ; dates de séance ; repas du mois. Le serveur vérifie tous les droits et enregistre tout d'un coup.
// REG : le brouillon du formulaire. Il reste en mémoire tant qu'il n'est pas enregistré ou abandonné.
let REG=null,REGV=false,REGOK=false,REGO=true,REGN=false,REGE={};

const JOURS=[['Samedi','Saturday',6],['Dimanche','Sunday',0],['Lundi','Monday',1],['Mardi','Tuesday',2],['Mercredi','Wednesday',3],['Jeudi','Thursday',4],['Vendredi','Friday',5]];
const AIDE_L={mariage:['Mariage','Wedding'],naissance:['Naissance','Birth'],dparent:['Décès d’un parent','Death of a parent'],denfant:['Décès d’un enfant','Death of a child'],anniv:['Anniversaire','Birthday']};
const regL=x=>x[LG=='en'?1:0];
const jourNom=j=>regL(JOURS.find(x=>x[2]==j)||['','']);
const regHeure=h=>LG=='en'?h:String(h).replace(':','h');
const regPeut=r=>{const t=entTour(r);return !!(SB&&r&&r.role=='createur'&&!r.off&&t&&t.etat=='preparation')};
// Membres qui n'ont pas encore de montant : le tour ne peut pas démarrer ainsi.
const regSansMontant=r=>r.mode=='libre'?[]:r.mem.filter(m=>!sab(r,m.id)&&!(mamt(r,m)>0));
const regRang=n=>LG=='en'?['1st','2nd','3rd','4th','5th (or last)'][n-1]:['1re','2e','3e','4e','5e (ou dernière)'][n-1];

// ---------------------------------------------------------------- Les règles en clair
// Une liste de [titre, texte] : sert à l'écran, au règlement proposé et à l'écran « J'accepte ».
function regLignes(r){const l=[],fr=r.fr||{},ln=r.ln||{},bk=r.bk||{},aj=(a,b,v)=>l.push([dT(a,b),v]);
if(r.mode=='libre')aj('Cotisation','Contribution',dT('montant libre','free amount')+(r.cmin>0?dT(`, au moins ${f(r.cmin)}`,`, at least ${f(r.cmin)}`):''));
else if(r.mode=='par_membre'){const autres=r.mem.some(m=>!sab(r,m.id)&&nomPoids(r,m)==null);
aj('Cotisation par mois','Monthly contribution',[r.dn?dT(`Un nom : ${r.mt>0?f(r.mt):'à fixer'} par mois`,`One name: ${r.mt>0?f(r.mt):'to be set'} per month`):dT(`Montant habituel : ${r.mt>0?f(r.mt):'à fixer'} par mois`,`Usual amount: ${r.mt>0?f(r.mt):'to be set'} per month`),
r.dn?dT(`Demi-nom : ${f(r.dm)} par mois ; deux demi-noms se partagent un mois à parts égales`,`Half name: ${f(r.dm)} per month; two half names share a month equally`):'',
autres?dT('Certains membres ont un autre montant, fixé avant le lancement','Some members have another amount, set before the launch'):''].filter(Boolean).join('\n'))}
else aj('Cotisation par mois','Monthly contribution',r.mt>0?f(r.mt)+dT(' par membre',' per member'):dT('à fixer','to be set'));
if(r.mv&&r.mode!='libre')aj('Changement de montant','Change of amount',dT('possible pendant le tour, à partir d’un mois à venir, décidé par le bureau avec une raison','possible during the round, from an upcoming month, decided by the committee with a reason'));
if(nomsActifs(r))aj('Durée du tour','Length of the round',r.dur=='noms'?dT('calculée d’après le nombre de noms : un mois par nom entier','calculated from the number of names: one month per whole name'):dT('fixée par le créateur','set by the creator'));
if(r.rp>0)aj('Repas','Meal',f(r.rp)+dT(' par membre et par mois',' per member per month'));
const s=r.mem.filter(m=>sab(r,m.id));if(s.length)aj('Année sabbatique','Sabbatical year',s.map(m=>m.n).join(', '));
if((r.jr||[]).length)aj('Séances','Sessions',dT(`${regRang(r.rang)} semaine du mois : `,`${regRang(r.rang)} week of the month: `)+r.jr.map(x=>`${dT(jourNom(x.j).toLowerCase(),jourNom(x.j))} ${dT('à','at')} ${regHeure(x.h)}`).join(dT(' ou ',' or ')));
const am=[];if(fr.lb>0)am.push(f(fr.lb)+dT(' si l’argent et le membre sont en retard',' if both the money and the member are late'));
if(fr.lh>0)am.push(f(fr.lh)+dT(' par heure si seul le membre est en retard',' per hour if only the member is late'));
if(am.length)aj('Amende de retard','Late fine',am.join('\n')+dT('\nAnnulée si l’argent est envoyé et l’excuse donnée avant la séance','\nCancelled if the money is sent and an excuse given before the session'));
if(fr.abs>0)aj('Amende d’absence','Absence fine',f(fr.abs)+dT(' si elle n’est pas justifiée',' if not justified'));
if(fr.co)aj('Absences répétées','Repeated absences',dT(`${f(fr.ca)} à partir de ${fr.cn} séances manquées de suite sans raison`,`${f(fr.ca)} from ${fr.cn} sessions in a row missed without reason`));
if(fr.cot>0)aj('Cotisation non payée','Unpaid contribution',f(fr.cot)+dT(' d’amende, et la cotisation reste due',' fine, and the contribution is still due'));
const ai=Object.keys(AIDE_L).filter(k=>r.ai[k]&&r.ai[k].on);if(ai.length)aj('Aides','Aid',ai.map(k=>`${regL(AIDE_L[k])} : ${r.ai[k].a>0?f(r.ai[k].a):dT('montant à fixer','amount to be set')}`).join('\n'));
if(r.ins>0)aj('Inscription à la caisse','Joining fee',f(r.ins)+dT(' par membre',' per member'));
if(r.fo>0)aj('Fonds de caisse','Reserve fund',f(r.fo)+dT(' par membre, à compléter après chaque aide',' per member, topped up after each aid'));
if(ln.on)aj('Prêts','Loans',dT(`${ln.mois} mois au plus, intérêt de ${ln.taux} %`,`${ln.mois} months at most, ${ln.taux}% interest`));
if(bk.on)aj('Banque de la réunion','Group bank',dT(`intérêt de ${bk.t} % par mois de dépôt`,`${bk.t}% interest per month of deposit`));
const vi=visLignes(r);if(vi)aj('Pages réservées','Restricted pages',vi);
if(r.vl&&r.vl.on)aj('Avis sur la réception','Reception feedback',r.vl.anon?dT('oui, anonyme','yes, anonymous'):dT('oui','yes'));
return l}
const regListeUI=r=>regLignes(r).map(([a,b])=>`<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><div class="mu">${esc(a)}</div><div style="white-space:pre-line">${esc(b)}</div></div>`).join('');
const regTexte=r=>regLignes(r).map(([a,b])=>`• ${a} : ${b.replace(/\n/g,' ; ')}`).join('\n');

// ---------------------------------------------------------------- Envoyer les règles aux membres
// Le créateur et le bureau. Un message prêt pour le groupe WhatsApp, et un message personnel pour chacun.
const regNotifie=r=>!!(SB&&r&&!r.off&&(r.role=='createur'||txBureau(r)));
function regMessage(r,m){const t=(r.reglement||'').trim(),max=1500,o=m&&e3Ordre(r).find(x=>x.membre_id==m.id),a=m?mamt(r,m):0;
return `${dT('Bonjour','Hello')}${m?' '+m.n:dT(' à tous',' everyone')} 👋\n\n📜 ${dT(`Voici les règles de la réunion « ${r.n} »`,`Here are the rules of the group “${r.n}”`)} :\n\n${regTexte(r)}`
+(t?`\n\n${dT('Règlement','Rules text')} :\n${t.length>max?t.slice(0,max)+dT('…\n(La suite est dans l’application.)','…\n(The rest is in the app.)'):t}`:'')
+(m&&a>0?`\n\n${dT('Votre cotisation','Your contribution')} : ${f(a)}`:'')+(o?`\n${dT('Votre mois','Your month')} : ${mlab(e3Idx(r,o.mois),LG)}`:'')
+`\n\n${dT('Vous retrouvez ces règles dans l’application Djangui CM, avec votre lien personnel.','You can find these rules in the Djangui CM app, with your personal link.')}`}
function regEnvoiUI(r){if(!regNotifie(r))return '';
if(!REGN)return `<button class="ac" style="margin:8px 0" onclick="REGN=true;render()">📣 ${dT('Envoyer les règles aux membres','Send the rules to members')}</button> `;
const moi=entMoi(r),l=r.mem.filter(m=>!moi||m.id!=moi.id);
return `<div style="margin:10px 0;padding-top:8px;border-top:2px solid var(--ac)"><b>📣 ${dT('Envoyer les règles aux membres','Send the rules to members')}</b><div class="mu" style="margin:4px 0 8px">${dT('Le message est déjà écrit. Rien ne part tout seul : vous l’envoyez vous-même dans WhatsApp.','The message is already written. Nothing is sent automatically: you send it yourself in WhatsApp.')}</div>
<a class="wa" href="https://wa.me/?text=${encodeURIComponent(regMessage(r,null))}" target="_blank" rel="noopener">${dT('Choisir le groupe WhatsApp','Choose the WhatsApp group')}</a><button class="ac g" onclick="regCopier()">${REGE.copie?dT('Copié ✓','Copied ✓'):dT('Copier','Copy')}</button>
<div class="mu" style="margin-top:12px">${dT('Ou un message personnel, avec la cotisation et le mois de chacun :','Or a personal message, with each person’s contribution and month:')}</div>
${l.map(m=>`<div class="r"><span>${esc(m.n)}${REGE[r.id+m.id]?` <span class="ok">✓ ${dT('ouvert','opened')}</span>`:''}</span>${m.t?`<a class="wa" style="margin:0" href="${esc(waTo(r,m,regMessage(r,m)))}" target="_blank" rel="noopener" onclick="regOuvert('${m.id}')">WhatsApp</a>`:`<span class="mu">${dT('Pas de numéro','No number')}</span>`}</div>`).join('')}<button class="ac g" style="margin-top:8px" onclick="REGN=false;render()">${dT('Fermer','Close')}</button></div>`}
async function regCopier(){try{await navigator.clipboard.writeText(regMessage(R(),null));REGE.copie=true}catch(e){ERR=dT('Copie impossible sur cet appareil.','Copying is not possible on this device.')}render();setTimeout(()=>{REGE.copie=false},4000)}
// Le lien s'ouvre d'abord ; l'écran est redessiné juste après.
function regOuvert(id){REGE[R().id+id]=true;setTimeout(render,300)}

// Dans l'application : un membre est prévenu quand les règles ou le règlement ont changé depuis sa dernière lecture.
// La lecture est notée sur son appareil.
const regVersion=r=>{let n=0;for(const c of (r.reglement||''))n=(n*31+c.codePointAt(0))|0;return (r.rle||'')+'|'+n};
const regCle=r=>'djcmregles-'+r.id;
function regNouveau(r){if(!r.rle||r.role=='createur')return false;try{return localStorage.getItem(regCle(r))!==regVersion(r)}catch(e){return false}}
function regLu(){const r=R();try{localStorage.setItem(regCle(r),regVersion(r))}catch(e){}render()}

// En haut des onglets Mois et Membres : les règles, ouvertes au départ, pour tout le monde.
function regCarteUI(r){const p=regPeut(r),t=entTour(r);
return `${REGOK?`<div class="c" style="border-left-color:var(--pr)"><b>✅ ${dT('Règles enregistrées.','Rules saved.')}</b></div>`:''}${p&&!r.rle?`<div class="c" style="border-left-color:var(--pr)"><b>📜 ${dT('Fixez les règles de votre réunion','Set your group’s rules')}</b><div class="mu" style="margin:4px 0 8px">${dT('Cotisations, repas, amendes, aides, jours de séance : à faire avant de démarrer le tour.','Contributions, meal, fines, aid, session days: to be done before starting the round.')}</div><button class="ac" onclick="regOuvrir()">${dT('Fixer les règles','Set the rules')}</button></div>`:''}
${regNouveau(r)?`<div class="c" style="border-left-color:var(--pr)"><b>🔔 ${dT('Les règles de la réunion ont été fixées ou modifiées.','The group rules have been set or changed.')}</b><div class="mu" style="margin:4px 0 8px">${dT('Lisez-les ci-dessous, puis confirmez.','Read them below, then confirm.')}</div><button class="ac" onclick="regLu()">${dT('J’ai lu les règles','I have read the rules')}</button></div>`:''}<div class="c" style="padding:4px 12px"><details style="margin:0"${REGO?' open':''}><summary onclick="REGO=!REGO">📜 ${dT('Règles de la réunion','Group rules')}</summary>${regListeUI(r)}${regEnvoiUI(r)}${p?`<button class="ac g" style="margin:8px 0" onclick="regOuvrir()">${dT('Modifier les règles','Change the rules')}</button>`:`<div class="mu" style="margin:8px 0">${t&&t.etat!='preparation'?dT('Le tour a commencé : ces règles sont verrouillées 🔒','The round has started: these rules are locked 🔒'):dT('Le créateur peut encore les changer avant le démarrage du tour.','The creator can still change them before the round starts.')}</div>`}</details></div>`}

// ---------------------------------------------------------------- Le formulaire du créateur
function regBrouillon(r){const fr=r.fr,n=x=>+x>0?String(x):'',d={id:r.id,dv:r.dv,mode:r.mode||'fixe',mt:n(r.mt),min:n(r.cmin),rp:n(r.rp),ins:n(r.ins),fo:n(r.fo),
abs:n(fr.abs),lb:n(fr.lb),lh:n(fr.lh),cot:n(fr.cot),co:fr.co,cn:String(fr.cn),ca:n(fr.ca),rang:String(r.rang||3),jr:{},ai:{},lnon:r.ln.on,lnmois:String(r.ln.mois),lntaux:n(r.ln.taux),bkon:r.bk.on,bkt:n(r.bk.t),vlon:r.vl.on,vlanon:r.vl.anon,mv:!!r.mv,dn:!!r.dn,dm:n(r.dm),dur:r.dur||'main',vis:{...VIS_DEF,...(r.vis||{})},mem:{}};
for(const x of r.jr||[])d.jr[x.j]=x.h;
for(const k in AIDE_L)d.ai[k]={on:!!(r.ai[k]&&r.ai[k].on),a:n((r.ai[k]||{}).a)};
for(const m of r.mem)d.mem[m.id]={c:m.mm==null?'':String(m.mm),s:sab(r,m.id)};return d}
// Le brouillon gardé en mémoire ne doit jamais écraser un changement fait entre-temps sur le serveur :
// si les règles ont changé, on repart d'elles ; pour chaque membre, une valeur changée sur le serveur l'emporte.
function regOuvrir(){const r=R();if(!regPeut(r))return;const neuf=regBrouillon(r),sans=d=>JSON.stringify({...d,mem:0});
if(!REG||REG.id!=r.id||REG.base!==sans(neuf)){REG=neuf;REG.base=sans(regBrouillon(r));REG.mbase=JSON.parse(JSON.stringify(neuf.mem))}
else{const av=REG.mbase,m={};for(const k in neuf.mem)m[k]=REG.mem[k]&&av[k]&&JSON.stringify(av[k])==JSON.stringify(neuf.mem[k])?REG.mem[k]:{...neuf.mem[k]};REG.mem=m;REG.mbase=neuf.mem}
REGV=true;REGOK=false;tab='mem';DEMC=false;ERR='';render();try{window.scrollTo(0,0)}catch(e){}}
function regFermer(){REG=null;REGV=false;ERR='';render()}
// Écrire dans un champ ne redessine pas l'écran ; cocher une option, si.
function regMettre(k,x){REG[k]=x}
function regOption(k,x){REG[k]=x;render()}
function regJour(j,on){if(on)REG.jr[j]=j==0?'15:30':'18:30';else delete REG.jr[j];render()}
// Le modèle remplit les options principales ; les montants propres à la réunion restent à écrire.
function regModele(){Object.assign(REG,{dv:'EUR',mode:'par_membre',lb:'50',lh:'5',rang:'3',jr:{6:'18:30',0:'15:30'}});render()}

const regNb=(k,val,maj)=>`<input class="ac" id="reg-${k}" type="number" inputmode="decimal" min="0" step="any" value="${esc(val)}" placeholder="0" oninput="${maj||`regMettre('${k}',this.value)`}">`;
const regCase=(txt,on,maj)=>`<label style="display:flex;gap:10px;align-items:center;margin:10px 0"><input class="ac" type="checkbox" style="width:22px;height:22px;flex:none;margin:0" ${on?'checked':''} onchange="${maj}"><span>${txt}</span></label>`;
const regT=(fr,en)=>`<div class="mu" style="margin-top:10px">${dT(fr,en)}</div>`;
function regFormUI(r){const d=REG,mon=CUR[d.dv]||'',modes=[['fixe',dT('Même montant pour tous','Same amount for everyone')],['par_membre',dT('Un montant par membre','One amount per member')],['libre',dT('Montant libre','Free amount')]];
return `<h2>📜 ${dT('Règles de la réunion','Group rules')}</h2><div class="c"><div class="mu">${dT('Laissez vide ce que votre réunion n’utilise pas. Vous pourrez tout changer jusqu’au démarrage du tour, ensuite les règles seront verrouillées.','Leave empty what your group does not use. You can change everything until the round starts; then the rules are locked.')}</div><button class="ac g" style="margin-top:8px" onclick="regModele()">${dT('Appliquer le modèle Djangui','Apply the Djangui template')}</button><div class="mu" style="margin-top:4px">${dT('Euro, un montant par membre, retard 50 € ou 5 € par heure, 3e week-end du mois.','Euro, one amount per member, late 50 € or 5 € per hour, 3rd weekend of the month.')}</div></div>

<h2>${dT('Cotisation','Contribution')}</h2><div class="c">${regT('Monnaie','Currency')}<select class="ac" onchange="regOption('dv',this.value)">${Object.entries(CN).map(([k,x])=>`<option value="${k}"${k==d.dv?' selected':''}>${x}</option>`).join('')}</select>
${regT('Façon de cotiser','Way of contributing')}<select class="ac" id="reg-mode" onchange="regOption('mode',this.value)">${modes.map(([k,x])=>`<option value="${k}"${k==d.mode?' selected':''}>${x}</option>`).join('')}</select>
${d.mode=='libre'?regT(`Minimum par mois, en ${mon} (facultatif)`,`Monthly minimum, in ${mon} (optional)`)+regNb('min',d.min):(d.mode=='fixe'?regT(`Montant par mois, en ${mon}`,`Monthly amount, in ${mon}`):regT(d.dn?`Montant d’un nom entier par mois, en ${mon}`:`Montant habituel par mois, en ${mon}`,d.dn?`Amount of a whole name per month, in ${mon}`:`Usual monthly amount, in ${mon}`))+regNb('mt',d.mt)+(d.mode=='par_membre'?regCase(dT('Demi-noms autorisés (deux demi-noms se partagent un mois à parts égales)','Half names allowed (two half names share a month equally)'),d.dn,"regOption('dn',this.checked)")+(d.dn?regT(`Montant d’un demi-nom par mois, en ${mon}`,`Amount of a half name per month, in ${mon}`)+regNb('dm',d.dm):''):'')+regT('Durée du tour','Length of the round')+`<select class="ac" id="reg-dur" onchange="regMettre('dur',this.value)"><option value="noms"${d.dur=='noms'?' selected':''}>${dT('Calculée d’après les noms (un mois par nom entier)','Calculated from the names (one month per whole name)')}</option><option value="main"${d.dur!='noms'?' selected':''}>${dT('Fixée à la main par le créateur','Set by hand by the creator')}</option></select>`+regCase(dT('Les montants peuvent changer pendant le tour (le bureau les change à partir d’un mois à venir, avec une raison)','Amounts may change during the round (the committee changes them from an upcoming month, with a reason)'),d.mv,"regMettre('mv',this.checked)")}
${regT(`Repas par membre et par mois, en ${mon}`,`Meal per member per month, in ${mon}`)}${regNb('rp',d.rp)}</div>

<h2>${dT('Membres','Members')}</h2><div class="c">${d.mode=='par_membre'?`<div class="mu">${dT('Écrivez un montant seulement pour ceux qui ne paient pas le montant habituel.','Write an amount only for those who do not pay the usual amount.')}</div>`:''}<div class="mu">${dT('Année sabbatique : le membre ne cotise pas et ne reçoit pas ce tour, mais il paie le repas. Elle se change avec le bouton de chaque membre, dans la liste des membres (onglet Membres).','Sabbatical year: the member does not contribute or receive this round, but still pays the meal. It is changed with each member’s button, in the member list (Members tab).')}</div>
${r.mem.map(m=>{const x=d.mem[m.id]||{c:'',s:false};return `<div class="r"><b style="flex:1 1 ${d.mode=='par_membre'&&!x.s?'100%':'40%'}">${esc(e3NomComplet(m))}</b>${d.mode=='par_membre'&&!x.s?`<input class="ac" id="regm-${m.id}" type="number" inputmode="decimal" min="0" step="any" style="width:auto;flex:1;min-width:0;margin:0" value="${esc(x.c)}" placeholder="${dT('Montant habituel','Usual amount')}" aria-label="${dT('Montant de','Amount for')} ${esc(m.n)}" oninput="REG.mem['${m.id}'].c=this.value">`:''}${x.s?`<span class="mu">🌴 ${dT('Année sabbatique','Sabbatical year')}</span>`:''}</div>`}).join('')||`<div class="mu" style="margin-top:8px">${dT('Aucun membre pour l’instant. Enregistrez ces règles, inscrivez vos membres, puis revenez fixer leurs montants.','No members yet. Save these rules, add your members, then come back to set their amounts.')}</div>`}</div>

<h2>${dT('Séances','Sessions')}</h2><div class="c">${regT('Semaine du mois','Week of the month')}<select class="ac" id="reg-rang" onchange="regMettre('rang',this.value)">${[1,2,3,4,5].map(k=>`<option value="${k}"${k==+d.rang?' selected':''}>${regRang(k)}</option>`).join('')}</select>${regT('Jours possibles, avec l’heure','Possible days, with the time')}${JOURS.map(x=>{const j=x[2],h=d.jr[j];return `<div style="display:flex;align-items:center;gap:10px"><span style="flex:1">${regCase(regL(x),h!=null,`regJour(${j},this.checked)`)}</span>${h!=null?`<input class="ac" type="time" style="width:auto" value="${esc(h)}" aria-label="${regL(x)}" onchange="REG.jr[${j}]=this.value">`:''}</div>`}).join('')}</div>

<h2>${dT('Amendes','Fines')}</h2><div class="c">${regT(`Retard, argent et membre en retard, en ${mon}`,`Late, both money and member, in ${mon}`)}${regNb('lb',d.lb)}${regT(`Retard, membre seul, par heure, en ${mon}`,`Late, member only, per hour, in ${mon}`)}${regNb('lh',d.lh)}${regT(`Absence non justifiée, en ${mon}`,`Unjustified absence, in ${mon}`)}${regNb('abs',d.abs)}${regT(`Cotisation non payée dans le mois, en ${mon}`,`Contribution not paid within the month, in ${mon}`)}${regNb('cot',d.cot)}${regCase(dT('Amende pour plusieurs absences de suite sans raison','Fine for several absences in a row without reason'),d.co,"regOption('co',this.checked)")}${d.co?regT('À partir de combien de séances de suite (2 au moins)','From how many sessions in a row (at least 2)')+regNb('cn',d.cn)+regT(`Montant, en ${mon}`,`Amount, in ${mon}`)+regNb('ca',d.ca):''}</div>

<h2>${dT('Aides et caisse','Aid and cash box')}</h2><div class="c"><div class="mu">${dT('Cochez les aides de votre réunion et fixez leur montant.','Tick your group’s aid types and set their amounts.')}</div>${Object.keys(AIDE_L).map(k=>regCase(regL(AIDE_L[k]),d.ai[k].on,`REG.ai['${k}'].on=this.checked;render()`)+(d.ai[k].on?regNb('ai-'+k,d.ai[k].a,`REG.ai['${k}'].a=this.value`):'')).join('')}${regT(`Inscription versée à la caisse par membre, en ${mon}`,`Joining fee per member, in ${mon}`)}${regNb('ins',d.ins)}${regT(`Fonds de caisse par membre, en ${mon}`,`Reserve fund per member, in ${mon}`)}${regNb('fo',d.fo)}</div>

<h2>${dT('Options','Options')}</h2><div class="c">${regCase(dT('Prêts aux membres','Loans to members'),d.lnon,"regOption('lnon',this.checked)")}${d.lnon?regT('Durée la plus longue, en mois (1 à 60)','Longest period, in months (1 to 60)')+regNb('lnmois',d.lnmois)+regT('Intérêt sur le montant prêté, en %','Interest on the amount lent, in %')+regNb('lntaux',d.lntaux):''}${regCase(dT('Banque : garder sa part avec intérêts','Bank: keep your share with interest'),d.bkon,"regOption('bkon',this.checked)")}${d.bkon?regT('Intérêt par mois de dépôt, en %','Interest per month of deposit, in %')+regNb('bkt',d.bkt):''}${regCase(dT('Avis des membres sur la réception','Members’ feedback on the reception'),d.vlon,"regOption('vlon',this.checked)")}${d.vlon?regCase(dT('Avis anonymes','Anonymous feedback'),d.vlanon,"regMettre('vlanon',this.checked)"):''}</div>

${visFormUI(d)}

<div class="c"><button class="ac" onclick="regEnregistrer()">${dT('Enregistrer les règles','Save the rules')}</button> <button class="ac g" onclick="regFermer()">${dT('Annuler','Cancel')}</button><div class="mu" style="margin-top:8px">${dT('Pour une condition particulière à votre réunion, écrivez-la ensuite dans le Règlement, onglet Membres.','For any condition specific to your group, write it afterwards in the Rules text, Members tab.')}</div></div>`}

// Prépare l'envoi. Une valeur incorrecte est signalée avant d'appeler le serveur.
function regPaquet(){const d=REG;let faux='';const nb=(x,nom)=>{const t=String(x==null?'':x).trim().replace(',','.');if(t==='')return 0;const n=+t;if(!(n>=0)||!isFinite(n)){faux=faux||nom;return 0}return Math.round(n*100)/100},ent=(x,nom,a,b)=>{const n=+x;if(!Number.isInteger(n)||n<a||n>b)faux=faux||nom;return n};
const am=dT('une amende','a fine'),o={monnaie:d.dv,mode:d.mode,cotisation:nb(d.mt,dT('la cotisation','the contribution')),minimum:nb(d.min,dT('le minimum','the minimum')),repas:nb(d.rp,dT('le repas','the meal')),inscription:nb(d.ins,dT('l’inscription','the joining fee')),fonds:nb(d.fo,dT('le fonds de caisse','the reserve fund')),
amende_absence:nb(d.abs,am),amende_retard_fixe:nb(d.lb,am),amende_retard_heure:nb(d.lh,am),amende_cotisation:nb(d.cot,am),consecutives:!!d.co,consecutives_seuil:d.co?ent(d.cn,dT('le nombre d’absences de suite','the number of absences in a row'),2,60):2,amende_consecutive:d.co?nb(d.ca,am):0,
rang:+d.rang,jours:JOURS.filter(x=>d.jr[x[2]]!=null).map(x=>({j:x[2],h:d.jr[x[2]]})),
prets:!!d.lnon,pret_duree:d.lnon?ent(d.lnmois,dT('la durée des prêts','the loan period'),1,60):3,pret_taux:d.lnon?nb(d.lntaux,dT('l’intérêt des prêts','the loan interest')):0,banque:!!d.bkon,banque_taux:d.bkon?nb(d.bkt,dT('l’intérêt de la banque','the bank interest')):0,avis:!!d.vlon,avis_anonyme:!!(d.vlon&&d.vlanon),variables:!!(d.mv&&d.mode!='libre'),visibilite:{...d.vis},aides:{},membres:{}};
if(o.jours.some(x=>!/^\d{2}:\d{2}$/.test(x.h)))faux=faux||dT('l’heure d’une séance','a session time');
for(const k in d.ai)o.aides[k]={on:d.ai[k].on,a:nb(d.ai[k].a,dT('le montant d’une aide','an aid amount'))};
for(const id in d.mem){const c=String(d.mem[id].c).trim();o.membres[id]={montant:c===''?null:nb(c,dT('le montant d’un membre','a member’s amount'))}}
const noms={demi:!!(d.dn&&d.mode=='par_membre'),demi_montant:d.dn&&d.mode=='par_membre'?nb(d.dm,dT('le montant d’un demi-nom','the half-name amount')):0,duree:d.mode=='libre'?'main':(d.dur=='noms'?'noms':'main')};
if(noms.demi&&!(noms.demi_montant>0))faux=faux||dT('le montant d’un demi-nom','the half-name amount');
return {o,faux,noms}}
function regEnregistrer(){const {o,faux,noms}=regPaquet();if(faux){ERR=dT('Vérifiez ','Please check ')+faux+'.';render();try{window.scrollTo(0,0)}catch(e){}return}
return accAction(async()=>{const r=R(),{error}=await SB.rpc('enregistrer_regles',{r:r.id,regles:JSON.stringify(o)});
if(error)throw error.code=='PGRST202'?{message:dT('Le serveur n’a pas encore reçu la mise à jour des règles.','The server has not received the rules update yet.')}:error;
// Noms et demi-noms : enregistrés à part. Sans la mise à jour du serveur, seul un réglage par défaut passe.
if(noms.demi!==!!r.dn||noms.duree!==(r.dur||'main')||(noms.demi&&noms.demi_montant!==+r.dm)){const x=await SB.rpc('enregistrer_noms',{r:r.id,demi:noms.demi,demi_montant:noms.demi_montant,duree:noms.duree});
if(x.error)throw x.error.code=='PGRST202'?{message:dT('Règles enregistrées, sauf les noms et demi-noms : le serveur n’a pas encore reçu cette mise à jour.','Rules saved, except names and half names: the server has not received this update yet.')}:x.error}
REG=null;REGV=false;REGOK=true;await e3Recharger();try{window.scrollTo(0,0)}catch(e){}})}

// Dans le Règlement : écrit les conditions à la suite du texte, que le créateur relit avant d'enregistrer.
function regVersReglement(){const el=document.getElementById('entregl');if(!el)return;const t=(el.value||'').trim();el.value=(t?t+'\n\n':'')+dT('Conditions de la réunion','Group conditions')+'\n'+regTexte(R())}

// ---------------------------------------------------------------- Dates de séance (onglet Calendrier)
const seaPeut=r=>!r.off&&(txBureau(r)||txPrepare(r));
function seancesUI(r){const t=entTour(r);if(!t)return '';const p=seaPeut(r),d=Math.max(0,e3Idx(r,t.debut)),fin=Math.max(periodN(r)-1,...e3Ordre(r).map(x=>e3Idx(r,x.mois))),mois=Array.from({length:Math.max(0,fin-d+1)},(_,k)=>d+k),l=p?mois:mois.filter(j=>(r.sd||{})[j]);
return `<h2>${dT('Dates des séances','Session dates')}</h2><div class="c">${p&&(r.jr||[]).length?`<div class="mu">${dT('Calculer les dates à venir à partir des règles. Elles remplacent les dates déjà écrites ; vous pouvez ensuite corriger chaque mois.','Work out the coming dates from the rules. They replace dates already written; you can then correct each month.')}</div><div class="seg" style="margin:6px 0;flex-wrap:wrap">${r.jr.map(x=>`<button class="ac g" onclick="e3Rpc('generer_seances',{r:R().id,j:${+x.j}})">${jourNom(x.j)}</button>`).join('')}</div>`:''}${p&&!(r.jr||[]).length?`<div class="mu">${dT('Choisissez les jours de séance dans les règles pour calculer toutes les dates d’un coup.','Choose the session days in the rules to work out all dates at once.')}</div>`:''}
${l.map(j=>p?`<div class="r"><span style="flex:1 1 100%">${mlab(j,LG)}</span><input class="ac" type="date" id="sead-${j}" style="width:auto;flex:1;margin:0" value="${(r.sd||{})[j]||''}" aria-label="${dT('Date','Date')} ${mlab(j,LG)}" onchange="seaFixer(${j})"><input class="ac" type="time" id="seah-${j}" style="width:auto;margin:0" value="${(r.sh||{})[j]||''}" aria-label="${dT('Heure','Time')} ${mlab(j,LG)}" onchange="seaFixer(${j})"></div>`:`<div class="r"><span>${mlab(j,LG)}</span><b>${fmtSd(r,j)}</b></div>`).join('')||`<span class="mu">${dT('Aucune date annoncée pour l’instant.','No date announced yet.')}</span>`}</div>`}
function seaFixer(j){const r=R(),jour=v('sead-'+j),h=v('seah-'+j);if(!jour&&h)return;return e3Rpc('fixer_seance',{r:r.id,m:txMois(r,j),jour:jour||null,heure:jour?h:null})}

// ---------------------------------------------------------------- Repas du mois (onglet Mois)
// Tous les membres paient le repas, même en année sabbatique.
function repasUI(r){const t=entTour(r);if(!(r.rp>0)||!t||mo<e3Idx(r,t.debut))return '';const bur=txBureau(r)&&!r.off;let total=0;
const l=r.mem.map(m=>{const vs=cotVersements(r,mo,m.id,'repas'),a=vs.reduce((s,x)=>s+(+x.montant_verse),0),reste=Math.max(0,Math.round((r.rp-a)*100)/100);total+=a;
return `<div style="padding:8px 0;border-bottom:1px solid var(--bd)"><div class="r" style="border:0;padding:0"><b>${esc(m.n)}</b>${reste<=0?`<span class="ok">${dT('Repas payé','Meal paid')} ✓ ${f(a)}</span>`:bur?`<button class="ac" onclick="repasVerser('${m.id}',${reste})">${dT('Payer','Pay')} ${f(reste)}</button>`:`<span class="mu">${dT('reste','left')} ${f(reste)}</span>`}</div>${bur?vs.map(versementUI).join(''):''}</div>`}).join('');
return `<h2>${dT('Repas','Meal')}</h2><div class="c"><div class="mu">${dT('Payé','Paid')} : <b>${f(total)}</b> ${dT('sur','out of')} ${f(r.rp*r.mem.length)}</div>${l}</div>`}
function repasVerser(id,montant){const r=R();return e3Rpc('enregistrer_versement',{r:r.id,fiche:id,m:txMois(r,mo),montant,nature:'repas'})}
