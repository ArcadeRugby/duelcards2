/* ====== RÈGLES DE DUEL v4 : posture qui contre + comparaison de stats ====== */
(function(){
const CONTRES={Percussion:'pl',Duel:'mo',Passe:'an',Conservation:'co',PiedTactique:'an'};
const SPE_PTS=1.5,TROU_PTS=1.5,PRESS_PTS=1; // bonus/malus en points de stat (échelle de 10)
const VOL={Percussion:'Plaquage dominant : ballon perdu !',Duel:'La course est coupée : ballon récupéré !',Passe:'Interception !',
 Conservation:'Ballon récupéré au sol, turnover !',PiedTactique:'Coup de pied contré et récupéré par la défense !'};
const ech=(c,d)=>Math.max(...CLES.map(k=>Math.max(c.st[k],d.st[k])))>10?10:1;
const fmt=x=>Math.round(x*10)/10;

/* un seul coup de pied */
delete ATT.PiedPression;LIB.PiedTactique='Coup de pied';
aiAtt=function(){const w={Percussion:30,Duel:15,Passe:25,Conservation:10,PiedTactique:15};
  if(S.pos<25)w.PiedTactique+=40;if(S.pos>75){w.Percussion+=25;w.PiedTactique=0}return pick(w)};

play=function(choice){
  if(S.busy||S.end)return;S.busy=true;document.querySelectorAll('#acts button').forEach(b=>b.disabled=true);
  const me=S.ball==='me',c=C(),d=D();
  const a=me?choice:aiAtt(),po=me?aiDef():choice,X=ATT[a];
  const prev={s:S.ball,i:S.ci},pd=S.ball==='me'?-1:1,cx=slot(prev).x,E=ech(c,d);
  const A=c.st[X.s]+(has(c,a)?SPE_PTS*E:0)-(S.press?PRESS_PTS*E:0),
        Dv=d.st[po]+(has(d,po)?SPE_PTS*E:0)-(dis()?TROU_PTS*E:0);
  const contre=CONTRES[a]===po,m=MATRICE[X.s][po];
  let msg=`${c.nom} : ${LIB[a]} — la défense choisit « ${STATS[po]} ». Stats : ${STATS[X.s]} ${fmt(A)} contre ${STATS[po]} ${fmt(Dv)}. `,flip=false,pass=false;
  let nx=cx;if(X.kick)nx=R(15,85)/100;else if(!contre)nx=cx+(a==='Percussion'?R(-4,4):(Math.random()<.5?-1:1)*R(10,20))/100;S.ax=cl(nx,.06,.94);
  S.press=false;
  if(contre){
    S.hole=false;msg+='Posture adaptée : aucune avancée. ';
    if(Dv>A){flip=true;msg+=VOL[a]}else msg+='Le ballon reste à l\'attaque.';
  }else{
    const f=cl(1+m/20+0.06*(A-Dv)/E,.5,1.5),gain=Math.max(1,Math.round(R(...X.g)*f));
    if(X.kick){S.pos=Math.min(S.pos+gain,97);flip=true;msg+=`Réussi : ${gain} m gagnés au pied.`}
    else{S.pos+=gain;msg+=`Réussi : +${gain} m.`;S.hole=(po==='co'||po==='an');if(S.hole)msg+=' La défense est désorganisée !';if(a==='Conservation')S.hole=false;pass=a==='Passe';
      if(po==='co'&&R(1,100)<=PEN_CHANCE){S.pen=true;msg+=' Faute de la défense dans le regroupement : pénalité !'}}
  }
  const tryNow=!flip&&S.pos>=100,ey=tryNow?(pd<0?.02:.98):(S.ball==='me'?1-S.pos/100:S.pos/100);moveBall(prev,a,S.ax,ey);
  if(tryNow){S.reset=true;S.sc[S.ball]+=5;S.pen=false;msg=`${c.nom} : ESSAI ! (+5) Place à la transformation.`;S.pos=98;S.hole=false;pass=false;S.conv=true;choose()}
  else if(flip){S.ball=other(S.ball);S.pos=100-S.pos;S.hole=false;choose()}
  else choose(pass);
  S.n++;suite(msg);
};

const sec=document.querySelector('#s-match>section'),lg=document.createElement('div');
lg.style.cssText='order:5;font-size:11.5px;opacity:.8;text-align:center;max-width:70ch';
lg.innerHTML='<b>Contres</b> : 💥 Percussion ↔ 🧱 Plaquage · ⚡ Duel ↔ 🌀 Mobilité · 🏉 Passe ↔ 👁️ Anticipation · 🛡️ Conservation ↔ ✊ Contest · 🦶 Coup de pied ↔ 👁️ Anticipation.<br>Bonne posture = pas d\'avancée ; si sa stat dépasse la tienne, il récupère le ballon.';
sec.appendChild(lg);
})();
