/* ====== RÈGLES DE DUEL v5.7 : différence de stats, contest, mêlée, touche, jeu au pied sans défense ====== */
(function(){
/* durée du match : 15 actions par mi-temps = 1 action par joueur et par mi-temps */
PAR_MI_TEMPS=15;
$('o-dur').disabled=true; // le choix de durée dans les options est bloqué
// posture qui contre pleinement chaque action (aucune contre le coup de pied)
const CONTRES={Percussion:['pl'],Duel:['mo'],Passe:['an']};
// hors posture : le défenseur joue la stat naturelle de l'action (Percussion=Plaquage, Duel=Mobilité, Passe=Anticipation), réduite par ce coefficient
const NAT_STAT={Percussion:'pl',Duel:'mo',Passe:'an'};
const COEF_HORS={Percussion:.75,Duel:.5,Passe:.5};
const SPE_PTS=1.5,PRESS_PTS=1,GAIN_MAX=40;
const ech=(c,d)=>Math.max(...CLES.map(k=>Math.max(c.st[k],d.st[k])))>10?10:1;
const fmt=x=>Math.round(x*10)/10;

/* plus de notion de défense organisée / désorganisée */
const retarget0=retarget;retarget=function(){retarget0();S.late=false;S.hole=false};
document.head.insertAdjacentHTML('beforeend','<style>#t-state:empty{display:none}</style>');

/* 4 actions contre 3 postures (le Contest ne sert plus qu'à départager) */
delete ATT.PiedPression;delete ATT.Conservation;LIB.PiedTactique='Coup de pied';
POST.splice(0,POST.length,'pl','mo','an');
aiAtt=function(){const w={Percussion:30,Duel:15,Passe:25,PiedTactique:15};
  if(S.pos<25)w.PiedTactique+=40;if(S.pos>75){w.Percussion+=25;w.PiedTactique=0}return pick(w)};

/* comparaison attaque / défense */
const calc=(c,d,a,po)=>{const X=ATT[a],E=ech(c,d),nat=CONTRES[a].includes(po);
  const A=c.st[X.s]+(has(c,a)?SPE_PTS*E:0)-(S.press?PRESS_PTS*E:0);
  const sd=k=>d.st[k]+(has(d,k)?SPE_PTS*E:0);                 // stat + bonus de spécialité
  const sk=nat?po:NAT_STAT[a]; // stat réellement utilisée
  const Dv=sd(sk)*(nat?1:COEF_HORS[a]);
  return{A,Dv,diff:A-Dv,E,nat,sk}};
pAtt=function(A,D,a,po){if(!CONTRES[a])return 95;const r=calc(A,D,a,po);return cl(Math.round(50+5*r.diff/r.E),5,95)}; // indication affichée si l'option % est cochée
const pTirage=k=>{const E=ech(k,k);return cl(Math.round((k.st.tb+(has(k,'tb')?SPE_PTS*E:0))*10/E),5,95)};

/* ---------- écran spécial avec texte d'état libre ---------- */
function ecran2(titre,zone,etat,hint,btns){
  const c=C(),d=D();
  $('c1').innerHTML=card(c,S.ball);$('c2').innerHTML=card(d,other(S.ball));
  $('t-half').textContent=(S.n<PAR_MI_TEMPS?'1re':'2e')+' mi-temps · '+titre;$('t-zone').textContent=zone;
  $('t-state').textContent=etat;$('t-state').className='tag';$('hint').textContent=hint;
  const a=$('acts');a.innerHTML='';
  btns.forEach(([lab,fn])=>{const b=document.createElement('button');b.innerHTML=`<span>${lab}</span><b></b>`;b.onclick=fn;a.appendChild(b)})}

/* ---------- mêlée : les 8 avants (mêlée + puissance), l'attaque = l'équipe qui introduit ---------- */
const pack=t=>S.eq[t].slice(0,8).reduce((s,p)=>s+p.st.me+p.st.pu,0);
const pack_nom=t=>t==='me'?'ton pack':'le pack adverse';
function forceMelee(eq,pos){S.ball=eq;S.pos=pos;S.hole=false;S.pen=true;S.ph='melee';choose();S.ci=1;S.di=1}
function turnMelee(){const me=S.ball==='me';
  ecran2('mêlée',(me?'Mêlée, tu introduis':'Mêlée, introduction adverse')+' · '+(100-S.pos)+' m de l\'en-but','Mêlée',
   'Mêlée + puissance des 8 avants de chaque équipe : le plus fort l\'emporte.',[[me?'Jouer la mêlée':'Voir la mêlée',meleeRes]])}
function meleeRes(){
  if(S.busy||S.end)return;S.busy=true;document.querySelectorAll('#acts button').forEach(b=>b.disabled=true);
  const at=S.ball,df=other(at),A=pack(at),B=pack(df);
  let msg=`Mêlée : ${pack_nom(at)} ${A} contre ${pack_nom(df)} ${B}. `;
  S.pen=false;S.ph=null;S.hole=false;S.press=false;
  if(A>=B)msg+=`${pack_nom(at)} l'emporte : mêlée gagnée. `;
  else{S.ball=df;S.pos=100-S.pos;msg+=`${pack_nom(df)} l'emporte : mêlée perdue, ballon ${df==='me'?'pour toi':'à l\'adversaire'}. `}
  if(Math.random()<.5){S.pen=true;S.ph='pen';msg+='Pénalité sifflée !'}else msg+='Le jeu reprend.';
  choose();suite(msg)}

/* ---------- tir au but et transformation : la stat donne le % ---------- */
turnConv=function(){const me=S.ball==='me',c=C();
  ecran('transformation',me?'Tu tentes la transformation':'L\'adversaire tente la transformation',me?'Seule la stat Tir au but du tireur compte.':'Regarde la transformation adverse.',
   [[me?'Tenter la transformation':'Voir la transformation adverse',pTirage(c),convRes]])};
convRes=function(){
  if(S.busy||S.end)return;S.busy=true;document.querySelectorAll('#acts button').forEach(b=>b.disabled=true);
  const k=C(),ok=R(1,100)<=pTirage(k);S.conv=false;S.ph=null;if(ok)S.sc[S.ball]+=2;
  const msg=`${k.nom} : transformation ${ok?'réussie (+2) !':'manquée.'}`;
  S.ball=other(S.ball);S.pos=50;S.hole=false;S.press=false;S.ax=.5;S.reset=true;S.kick=true;choose();suite(msg)};

/* ---------- pénalité : touche, tir, mêlée ou jeu à la main ---------- */
turnPen=function(){
  if(S.ph==='melee'){turnMelee();return}
  const me=S.ball==='me',c=C(),dist=100-S.pos,E=ech(c,c),gt=cl(Math.round(c.st.pi/2*10/E),1,GAIN_MAX);
  ecran('pénalité',(me?'Pénalité pour toi':'Pénalité contre toi')+' · '+dist+' m des poteaux',me?'Choisis : touche, tir au but, mêlée ou jeu à la main.':'L\'adversaire va décider.',
   me?[['Taper en touche (+'+gt+' m)',null,()=>penRes('touche')],['Tirer au but'+(dist>DIST_MAX?' (trop loin)':''),pTirage(c),()=>penRes('tir'),dist>DIST_MAX],['Mêlée',null,()=>penRes('melee')],['Jouer à la main',null,()=>penRes('main')]]:[['Voir la décision adverse',null,()=>penRes('auto')]])};
penRes=function(ch){
  if(S.busy||S.end)return;S.busy=true;document.querySelectorAll('#acts button').forEach(b=>b.disabled=true);
  const at=S.ball,df=other(at),k=C(),dist=100-S.pos,prev={s:at,i:S.ci};let t=ch,lm=false;
  if(at==='ai')t=dist<=40?'tir':dist<=DIST_MAX?(Math.random()<.5?'tir':'touche'):(Math.random()<.7?'touche':'melee');
  S.pen=false;S.ph=null;S.hole=false;S.press=false;let msg='Pénalité : ';
  if(t==='tir'){const ok=R(1,100)<=pTirage(k);msg+=`${k.nom} tente les poteaux (${dist} m) : `;
    if(ok){S.sc[at]+=3;msg+='réussi (+3) !';S.ball=df;S.pos=50;S.ax=.5;S.reset=true;S.kick=true}
    else{msg+='manqué, renvoi aux 22 m.';S.ball=df;S.pos=22;S.ax=R(30,70)/100}}
  else if(t==='touche'){
    const E=ech(k,k),g=cl(Math.round(k.st.pi/2*10/E),1,GAIN_MAX);S.pos=Math.min(S.pos+g,97);S.ax=Math.random()<.5?.08:.92;
    const ra=S.roles[at],rd=S.roles[df],Ea=S.eq[at],Fd=S.eq[df],
      A=Ea[ra.lanceur].st.la+Math.max(Ea[ra.saut1].st.de,Ea[ra.saut2].st.de),
      B=Math.max(...[rd.saut1,rd.saut2].map(i=>Fd[i].st.an+Fd[i].st.de));
    msg+=`touche trouvée (+${g} m). Lancer de ${Ea[ra.lanceur].nom} : ${fmt(A)} contre ${fmt(B)}. `;
    if(A>=B)msg+='Touche gagnée, le jeu continue.';
    else{S.ball=df;S.pos=100-S.pos;
      if(Math.random()<.5)msg+='Touche perdue, ballon à la défense.';
      else{msg+='Touche pas droite : mêlée, introduction pour la défense.';lm=true}}}
  else if(t==='melee'){msg+='mêlée choisie.';lm=true}
  else msg+='jeu à la main, la défense recule.';
  moveBall(prev,'Pied',S.ax,S.ball==='me'?1-S.pos/100:S.pos/100);
  if(lm)forceMelee(S.ball,S.pos);else{choose();if(t==='main')S.ci=8}
  suite(msg)};

/* ---------- tour de jeu : duel ---------- */
play=function(choice){
  if(S.busy||S.end)return;S.busy=true;document.querySelectorAll('#acts button').forEach(b=>b.disabled=true);
  const me=S.ball==='me',c=C(),d=D();
  const a=me?choice:aiAtt(),po=me?aiDef():choice,X=ATT[a];
  const prev={s:S.ball,i:S.ci},pd=S.ball==='me'?-1:1,cx=slot(prev).x;
  const auPied=!!X.kick;S.auPied=auPied; // lu par duel.js
  const r=auPied?null:calc(c,d,a,po);
  let msg=auPied?`${LIB[a]} — aucune défense possible. `:`${LIB[a]} — ${r.nat?'bonne défense !':'défense inefficace.'} `,flip=false,pass=false,sp=null;
  S.hole=false;S.press=false;
  let nx=cx;if(auPied)nx=R(15,85)/100;else if(r.diff>0)nx=cx+(a==='Percussion'?R(-4,4):(Math.random()<.5?-1:1)*R(10,20))/100;S.ax=cl(nx,.06,.94);
  if(auPied){                                       // coup de pied : stat du botteur ÷ 2, puis ballon à l'adversaire
    const E=ech(c,c),g=Math.max(1,Math.round((c.st[X.s]+(has(c,a)?SPE_PTS*E:0))*5/E)),avant=S.pos;
    S.pos=Math.min(S.pos+g,97);flip=true;
    msg+=`${S.pos-avant} m gagnés au pied, ballon ${me?'à l\'adversaire':'pour toi'}.`;
  }else if(r.diff>0){                               // l'attaque l'emporte : la différence = mètres
    const gain=cl(Math.round(r.diff*10/r.E),1,GAIN_MAX);
    S.pos+=gain;msg+=`${gain} m gagnés.`;pass=a==='Passe';
  }else{                                            // la défense l'emporte : contest
    if(d.st.co>c.st.co){flip=true;msg+='Ballon récupéré par la défense !'}
    else if(Math.random()<.5){sp='pen';msg+='Faute de la défense : pénalité !'}
    else{sp='melee';msg+='En-avant : mêlée, introduction pour la défense.'}
  }
  const tryNow=!flip&&!sp&&S.pos>=100,ey=tryNow?(pd<0?.02:.98):(S.ball==='me'?1-S.pos/100:S.pos/100);moveBall(prev,a,S.ax,ey);
  if(tryNow){S.reset=true;S.sc[S.ball]+=5;S.pen=false;S.ph=null;msg=`${c.nom} : ESSAI ! (+5) Place à la transformation.`;S.pos=98;pass=false;S.conv=true;choose()}
  else if(sp==='pen'){S.pen=true;S.ph='pen';choose()}
  else if(sp==='melee')forceMelee(other(S.ball),100-S.pos);
  else if(flip){S.ball=other(S.ball);S.pos=100-S.pos;choose()}
  else choose(pass);
  S.n++;suite(msg);
};

/* ---------- règles consultables (bouton) ---------- */
document.head.insertAdjacentHTML('beforeend','<style>#regles summary{cursor:pointer;list-style:none;display:inline-block;padding:6px 16px;border:2px solid #b89b4a;border-radius:999px;background:linear-gradient(#f6efd8,#e1d6b5);color:#1b2326;font-weight:600;font-size:13px}#regles summary::-webkit-details-marker{display:none}#regles .rg{margin-top:8px;padding:8px 14px;background:#0006;border-radius:10px;text-align:left;line-height:1.45}#regles .rg p{margin:4px 0}</style>');
const sec=document.querySelector('#s-match>section'),lg=document.createElement('details');
lg.id='regles';lg.style.cssText='order:9;max-width:70ch;font-size:12.5px;text-align:center';
lg.innerHTML='<summary>ℹ️ Règles du duel</summary><div class="rg">'+
 '<p><b>Postures qui contrent</b> : 💥 Percussion ↔ 🧱 Plaquage · ⚡ Duel ↔ 🌀 Mobilité · 🏉 Passe ↔ 👁️ Anticipation.</p>'+
 '<p><b>🦶 Coup de pied</b> : aucune défense. Mètres gagnés = stat de jeu au pied ÷ 2 (bonus ★ compris), puis le ballon passe à l\'adversaire.</p>'+
 '<p><b>Mauvaise posture</b> : la défense joue quand même la stat qui contre l\'action, réduite (Plaquage ×0,75, autres ×0,5).</p>'+
 '<p><b>Résultat</b> : attaque plus forte = mètres gagnés ; défense plus forte = ballon récupéré si son Contest est supérieur, sinon pénalité ou en-avant.</p></div>';
sec.appendChild(lg);
})();
