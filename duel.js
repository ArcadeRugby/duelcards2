/* ====== DUEL DE CARTES v2 : interface 100 % cartes, sans terrain ====== */
(function(){
const TOUTES=[...Array(15).keys()],ATTS=['pu','vi','te','pi'],DEFS=['pl','mo','an','de'],AFF=[...ATTS,...DEFS];
const IC={Percussion:'💥',Duel:'⚡',Passe:'🏉',Conservation:'🛡️',PiedTactique:'🦶',PiedPression:'🎯',pl:'🧱',mo:'🌀',an:'👁️',co:'✊',de:'🦘'};
const coul=s=>s==='me'?(typeof COULEUR_ME==='string'?COULEUR_ME:'#2f6fe4'):'#d9473b';
const rc=p=>(typeof RARETES!=='undefined'&&RARETES[p.rar])?RARETES[p.rar].c:null;
OPT.pct=false;$('o-pct').checked=false;

/* ---------- style ---------- */
const st=document.createElement('style');st.textContent=`
#s-match.on{display:block;max-width:1100px;padding:10px;min-height:100vh;background:radial-gradient(ellipse at 50% 35%,#2b5143,#0f1b1e 75%)}
#cv{display:none}
#s-match>section{display:flex;flex-direction:column;align-items:center;gap:10px}
#s-match .info{justify-content:center;margin:0}
#opp,#hl{display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center;font-size:12px;opacity:.9}
.bk{width:26px;height:38px;border-radius:4px;border:1px solid #5d7a74;background:repeating-linear-gradient(45deg,#2a4a44 0 6px,#305550 6px 12px)}.bk.off{opacity:.2}
#gauge{width:min(580px,100%);display:flex;align-items:center;gap:8px;font-size:11px}
.gt{position:relative;flex:1;height:12px;border-radius:6px;border:1px solid #ffffff55;background:linear-gradient(90deg,#2f6fe4 0 5%,#2d5a3a 5% 22%,#3d8c4b 22% 78%,#2d5a3a 78% 95%,#d9473b 95%)}
.gt::after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:#fff8}
.gt b{position:absolute;top:50%;transform:translate(-50%,-50%);font-size:20px;transition:left .6s;z-index:1}
#s-match .duel{display:flex;gap:clamp(8px,3vw,28px);align-items:center;justify-content:center;margin:0!important}
#s-match .duel>div{width:auto}
#mid{font:800 28px Georgia,serif;color:#ffd166;text-shadow:0 2px 8px #000}
.cb{width:clamp(110px,26vw,170px);aspect-ratio:5/7;border-radius:12px;border:4px solid var(--c,#999);background:linear-gradient(160deg,#f7f1de,#ddd3b4);color:#1b2326;padding:5px;display:flex;flex-direction:column;gap:3px;position:relative;box-shadow:0 8px 20px #0009;animation:pop .35s both;text-align:left}
.cb.att{box-shadow:0 0 0 3px #ffd166,0 0 26px #ffd16688}
.cb .rb{font:700 11px system-ui;color:#fff;background:var(--s);border-radius:5px;padding:1px 6px;text-align:center}
.cb .pm{flex:1;min-height:0;width:100%;max-width:none;aspect-ratio:auto;object-fit:cover;border-radius:7px}
.cb .nm{font:700 13px Georgia,serif;line-height:1.1}.cb .ps{font-size:11px;opacity:.8}.cb .sp{font-size:10px;font-weight:700;color:#8a5a00}
.cb .no{position:absolute;top:30px;left:9px;z-index:1;background:#1b2326;color:#fff;border-radius:50%;width:24px;height:24px;display:grid;place-items:center;font:700 12px system-ui}
.cb.back{background:repeating-linear-gradient(45deg,#2a4a44 0 10px,#305550 10px 20px);border-color:#5d7a74;align-items:center;justify-content:center;font:800 64px Georgia,serif;color:#ffffff88}
@keyframes pop{from{opacity:0;transform:translateY(14px) scale(.9)}to{opacity:1;transform:none}}
#log{width:min(640px,100%);margin:0;text-align:center;min-height:2.6em;font-size:14px;background:#0006;border-radius:10px;padding:8px 12px}
#hint{text-align:center;font-size:14px;margin:0;max-width:60ch}
#acts{width:min(640px,100%);margin:0;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
#acts button{border-radius:999px;border:2px solid #b89b4a;background:linear-gradient(#f6efd8,#e1d6b5);justify-content:center;gap:8px}
#hand{display:flex;gap:8px;overflow-x:auto;padding:18px 6px 8px;width:100%}
.hc{flex:none;width:92px;aspect-ratio:5/7;border:3px solid var(--c);border-radius:9px;padding:3px;background:#f3efe4;color:#1b2326;display:flex;flex-direction:column;justify-content:flex-start;gap:2px;text-align:left;font-weight:400;line-height:1.1;position:relative;transition:transform .15s}
.hc:first-child{margin-left:auto}.hc:last-child{margin-right:auto}
.hc .pm{flex:1;min-height:0;width:100%;max-width:none;aspect-ratio:auto;object-fit:cover;border-radius:5px}
.hc b{font:700 11px Georgia,serif}.hc small{font-size:9.5px;opacity:.75}
.hc .no{position:absolute;top:5px;left:5px;z-index:1;background:#1b2326;color:#fff;border-radius:50%;width:19px;height:19px;display:grid;place-items:center;font:700 10px system-ui}
.hc:hover:not(:disabled){transform:translateY(-10px)}.hc.sel{transform:translateY(-16px);box-shadow:0 0 0 3px #ffd166}
.hc:disabled{opacity:.35;filter:grayscale(.7)}
`;document.head.appendChild(st);

/* ---------- structure de l'écran ---------- */
const sec=document.querySelector('#s-match>section'),mk=(id,o)=>{const e=document.createElement('div');e.id=id;e.style.order=o;sec.appendChild(e);return e};
mk('opp',0);sec.querySelector('.info').style.order=1;
const gz=mk('gauge',2);gz.innerHTML='<span>Ton en-but</span><div class="gt"><b id="gb">🏉</b></div><span>En-but adverse</span>';
sec.querySelector('.duel').style.order=3;mk('hl',7);mk('hand',8);
$('log').style.order=4;$('hint').style.order=5;$('acts').style.order=6;
const mid=document.createElement('div');mid.id='mid';mid.textContent='VS';mid.style.order=1;$('c2').before(mid);

/* ---------- cartes ---------- */
card=function(p,side,role){const r=role||(side===S.ball?'att':'def');
  return `<div class="cb ${r==='att'?'att':''}" style="--c:${rc(p)||coul(side)};--s:${coul(side)}"><div class="rb">${r==='att'?'⚔️ Attaque':'🛡️ Défense'}</div><span class="no">${p.num}</span>${avatar(p,'pm')}<div class="nm">${p.nom}</div><div class="ps">${p.poste}</div>${p.sp?`<div class="sp">★ ${p.sp}</div>`:''}</div>`};
const ph=t=>`<div class="cb back" ${t==='?'?'':'style="font-size:15px"'}>${t}</div>`;

/* rotation : une carte jouée se repose jusqu'à ce que les 15 aient servi */
const dispo=side=>{if(!S.used)S.used={me:new Set(),ai:new Set()};
  let l=TOUTES.filter(i=>!S.used[side].has(i));if(!l.length){S.used[side].clear();l=TOUTES.slice()}return l};
const tirage=(side,ks)=>{const w={};dispo(side).forEach(i=>{w[i]=1+ks.reduce((s,k)=>s+S.eq[side][i].st[k],0)});return +pick(w)};

/* ---------- mises à jour de l'écran ---------- */
const ordre=b=>{const m=b==='me';$('c1').style.order=m?0:2;$('c2').style.order=m?2:0};
function jauge(){const my=S.ball==='me'?S.pos:100-S.pos;$('gb').style.left=cl(my,2,98)+'%'}
function mains(){const n=dispo('me').length,o=dispo('ai').length;
  $('opp').innerHTML=`<span>Adversaire · ${o}/15 cartes prêtes</span>`+TOUTES.map(i=>`<i class="bk${S.used.ai.has(i)?' off':''}"></i>`).join('');
  $('hl').textContent=$('hand').children.length?`Ta main · ${n}/15 cartes prêtes`:''}
function maj(){jauge();mains();ordre(S.ball)}
function cacherMain(){$('hand').innerHTML='';$('hl').textContent=''}
function afficherMain(onPick,sel){
  const h=$('hand'),ok=dispo('me');h.innerHTML='';
  S.eq.me.forEach((p,i)=>{const b=document.createElement('button');b.className='hc'+(i===sel?' sel':'');b.style.setProperty('--c',rc(p)||coul('me'));
    b.disabled=!ok.includes(i);b.title=AFF.map(k=>STATS[k]+' '+p.st[k]).join(' · ');
    b.innerHTML=`<span class="no">${p.num}</span>${avatar(p,'pm')}<b>${p.nom}</b><small>${p.poste}</small>`;
    b.onclick=()=>{if(!S.busy&&!S.end)onPick(i)};h.appendChild(b)});mains()}
function entete(){const me=S.ball==='me',zp=ZONES.find(z=>S.pos<=z[0])[1];
  $('t-half').textContent=(S.n<PAR_MI_TEMPS?'1re':'2e')+' mi-temps · action '+(S.n%PAR_MI_TEMPS+1)+'/'+PAR_MI_TEMPS;
  $('t-zone').textContent=(me?'Tu attaques':'Tu défends')+' · '+zp+' · '+(100-S.pos)+' m de l\'en-but';
  $('t-state').textContent='';$('t-state').className='tag'}

/* ----- tu attaques : carte puis action, défenseur adverse caché ----- */
function choisirAtt(i){S.ci=i;if(!S.diOK){S.di=tirage('ai',POST);S.diOK=true}actionsAtt()}
function actionsAtt(){const c=C();
  $('c1').innerHTML=card(c,'me','att');$('c2').innerHTML=ph('?');afficherMain(choisirAtt,S.ci);
  $('hint').textContent=c.nom+' porte le ballon : choisis une action. Tu peux encore changer de carte.';
  const a=$('acts');a.innerHTML='';
  Object.keys(ATT).forEach(k=>{const b=document.createElement('button');
    b.innerHTML=`<span>${IC[k]} ${LIB[k]}${has(c,k)?' ★':''}</span><b>${OPT.pct?Math.round(POST.reduce((s,po)=>s+pAtt(c,D(),k,po),0)/POST.length)+' %':''}</b>`;
    b.onclick=()=>play(k);a.appendChild(b)})}

/* ----- tu défends : tu vois l'attaquant, tu choisis ton défenseur et ta posture ----- */
function choisirDef(i){S.di=i;actionsDef()}
function actionsDef(){const c=C(),d=D();
  $('c1').innerHTML=card(c,'ai','att');$('c2').innerHTML=card(d,'me','def');afficherMain(choisirDef,S.di);
  $('hint').textContent=d.nom+' défend face à '+c.nom+' : choisis ta posture. Tu peux encore changer de défenseur.';
  const a=$('acts');a.innerHTML='';
  POST.forEach(po=>{const b=document.createElement('button'),
    pct=100-Math.round(Object.keys(ATT).reduce((s,k)=>s+pAtt(c,d,k,po),0)/Object.keys(ATT).length);
    b.innerHTML=`<span>${IC[po]} ${STATS[po]}${has(d,po)?' ★':''}</span><b>${OPT.pct?pct+' %':''}</b>`;
    b.onclick=()=>play(po);a.appendChild(b)})}

/* ====== REMPLACEMENT DU TOUR NORMAL ====== */
const turnBase=turn,playBase=play;
turn=function(){
  if(S.conv||S.pen||S.kick){cacherMain();turnBase();maj();return} // phases spéciales : logique inchangée
  retarget();entete();S.diOK=false;$('acts').innerHTML='';
  if(S.ball==='me'){
    $('c1').innerHTML=ph('Ta carte');$('c2').innerHTML=ph('?');
    $('hint').textContent='Tu as le ballon : choisis la carte qui attaque.';afficherMain(choisirAtt,-1);
  }else{
    S.ci=tirage('ai',ATTS);$('c1').innerHTML=card(C(),'ai','att');$('c2').innerHTML=ph('Ta carte');
    $('hint').textContent='L\'adversaire attaque avec '+C().nom+' : choisis le défenseur qui lui fait face.';afficherMain(choisirDef,-1);
  }
  maj();
};
play=function(choice){
  if(S.busy||S.end)return;
  const c=C(),d=D(),b0=S.ball,ci=S.ci,di=S.di;
  cacherMain();S.auPied=false;playBase(choice);
  dispo('me');S.used[b0].add(ci);
  $('c1').innerHTML=card(c,b0,'att');
  if(S.auPied){ // coup de pied : pas de duel, le défenseur ne se fatigue pas
    $('c2').innerHTML=ph('Pas de défense');
  }else{
    S.used[other(b0)].add(di);
    $('c2').innerHTML=card(d,other(b0),'def'); // la carte cachée est révélée
    $('log').textContent='Duel : '+c.nom+' (attaque) contre '+d.nom+' (défense). '+$('log').textContent;
  }
  ordre(b0);jauge();mains();
};
/* l'IA choisit sa posture selon les stats de son défenseur */
aiDef=function(){const d=D();return pick({pl:10+3*d.st.pl,mo:10+3*d.st.mo,an:10+3*d.st.an})};
})();
