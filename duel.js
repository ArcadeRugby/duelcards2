/* ====== DUEL DE CARTES : choix des cartes à chaque tour ====== */
(function(){
const TOUTES=[...Array(15).keys()],ATTS=['pu','vi','te','pi'],DEFS=['pl','mo','an','co'],AFF=[...ATTS,...DEFS];
const coul=()=>typeof COULEUR_ME==='string'?COULEUR_ME:'#2f6fe4';
OPT.pct=false;$('o-pct').checked=false; // pas de % prédictifs

/* cartes disponibles (rotation : une carte jouée se repose jusqu'à ce que les 15 aient servi) */
const dispo=side=>{if(!S.used)S.used={me:new Set(),ai:new Set()};
  let l=TOUTES.filter(i=>!S.used[side].has(i));if(!l.length){S.used[side].clear();l=TOUTES.slice()}return l};
const tirage=(side,ks)=>{const w={};dispo(side).forEach(i=>{w[i]=1+ks.reduce((s,k)=>s+S.eq[side][i].st[k],0)});return +pick(w)};

/* affichage */
const ph=(side,t)=>`<div class="card ${side}" style="text-align:center"><div class="pm" style="display:flex;align-items:center;justify-content:center;font-size:${t==='?'?56:16}px;background:#d8d2c2">${t}</div></div>`;
function cacherMain(){const h=$('hand');if(h)h.innerHTML=''}
function afficherMain(onPick,sel){
  let h=$('hand');if(!h){h=document.createElement('div');h.id='hand';h.className='slots';h.style.marginTop='10px';$('acts').before(h)}
  const ok=dispo('me');h.innerHTML='';
  S.eq.me.forEach((p,i)=>{const b=document.createElement('button');b.className='slot'+(i===sel?' sel':'');b.style.setProperty('--c',coul());
    b.disabled=!ok.includes(i);
    b.innerHTML=`<b>${p.num} · ${p.nom}</b><br><small>${p.poste}${p.sp?' · '+p.sp:''}${b.disabled?' · au repos':''}</small><br><small>${AFF.map(k=>k+' '+p.st[k]).join(' ')}</small>`;
    b.onclick=()=>{if(!S.busy&&!S.end)onPick(i)};h.appendChild(b)})}
function entete(){const me=S.ball==='me',zp=ZONES.find(z=>S.pos<=z[0])[1];
  $('t-half').textContent=(S.n<PAR_MI_TEMPS?'1re':'2e')+' mi-temps · action '+(S.n%PAR_MI_TEMPS+1)+'/'+PAR_MI_TEMPS;
  $('t-zone').textContent=(me?'Tu attaques':'Tu défends')+' · '+zp+' · '+(100-S.pos)+' m de l\'en-but';
  $('t-state').textContent=dis()?'Défense désorganisée':'Défense organisée';$('t-state').className='tag'+(dis()?' warn':'')}
/* les joueurs choisis se placent autour du ballon */
function placer(c,d){const dA=S.ball==='me'?-1:1;
  if(c){const p=dots.find(q=>q.s===S.ball&&q.i===S.ci);if(p){p.tx=p.lx=ball.tx;p.ty=p.ly=ball.ty}}
  if(d){const p=dots.find(q=>q.s!==S.ball&&q.i===S.di);if(p){p.tx=p.lx=ball.tx;p.ty=p.ly=ball.ty+dA*.04}}
  ring={c:c?{s:S.ball,i:S.ci}:null,d:d?{s:other(S.ball),i:S.di}:null}}

/* ----- tu attaques : carte puis action, défenseur adverse caché ----- */
function choisirAtt(i){S.ci=i;if(!S.diOK){S.di=tirage('ai',DEFS);S.diOK=true}placer(true,false);actionsAtt()}
function actionsAtt(){const c=C();
  $('c1').innerHTML=card(c,'me');$('c2').innerHTML=ph('ai','?');
  afficherMain(choisirAtt,S.ci);
  $('hint').textContent=c.nom+' porte le ballon : choisis une action (la carte adverse est cachée). Tu peux encore changer de carte.';
  const a=$('acts');a.innerHTML='';
  Object.keys(ATT).forEach(k=>{const b=document.createElement('button');
    b.innerHTML=`<span>${LIB[k]}${has(c,k)?' ★':''}</span><b>${OPT.pct?Math.round(POST.reduce((s,po)=>s+pAtt(c,D(),k,po),0)/POST.length)+' %':''}</b>`;
    b.onclick=()=>play(k);a.appendChild(b)})}

/* ----- tu défends : tu vois l'attaquant, tu choisis ton défenseur et ta posture ----- */
function choisirDef(i){S.di=i;placer(true,true);actionsDef()}
function actionsDef(){const c=C(),d=D();
  $('c1').innerHTML=card(c,'ai');$('c2').innerHTML=card(d,'me');
  afficherMain(choisirDef,S.di);
  $('hint').textContent=d.nom+' défend face à '+c.nom+' : choisis ta posture (l\'action adverse est inconnue). Tu peux encore changer de défenseur.';
  const a=$('acts');a.innerHTML='';
  POST.forEach(po=>{const b=document.createElement('button'),
    pct=100-Math.round(Object.keys(ATT).reduce((s,k)=>s+pAtt(c,d,k,po),0)/Object.keys(ATT).length);
    b.innerHTML=`<span>${STATS[po]}${has(d,po)?' ★':''}</span><b>${OPT.pct?pct+' %':''}</b>`;
    b.onclick=()=>play(po);a.appendChild(b)})}

/* ====== REMPLACEMENT DU TOUR NORMAL ====== */
const turnBase=turn,playBase=play;
turn=function(){
  if(S.conv||S.pen||S.kick){cacherMain();turnBase();return} // phases spéciales inchangées
  retarget();entete();S.diOK=false;dispo('me');
  $('acts').innerHTML='';
  if(S.ball==='me'){
    ring={c:null,d:null};
    $('c1').innerHTML=ph('me','Ta carte');$('c2').innerHTML=ph('ai','?');
    $('hint').textContent='Tu as le ballon : choisis la carte (le joueur) qui attaque.';
    afficherMain(choisirAtt,-1);
  }else{
    S.ci=tirage('ai',ATTS);placer(true,false);
    $('c1').innerHTML=card(C(),'ai');$('c2').innerHTML=ph('me','Ta carte');
    $('hint').textContent='L\'adversaire attaque avec '+C().nom+' : choisis le défenseur qui lui fait face.';
    afficherMain(choisirDef,-1);
  }
};
play=function(choice){
  if(S.busy||S.end)return;
  const c=C(),d=D(),b0=S.ball,ci=S.ci,di=S.di;
  cacherMain();playBase(choice);
  dispo('me');S.used[b0].add(ci);S.used[other(b0)].add(di);
  $('c1').innerHTML=card(c,b0);$('c2').innerHTML=card(d,other(b0)); // la carte cachée est révélée
  $('log').textContent='Duel : '+c.nom+' (attaque) contre '+d.nom+' (défense). '+$('log').textContent;
};
/* l'IA choisit sa posture selon les stats de sa carte défenseur */
aiDef=function(){const d=D();return pick({pl:10+3*d.st.pl,mo:10+3*d.st.mo,an:10+3*d.st.an,co:10+3*d.st.co})};
})();
