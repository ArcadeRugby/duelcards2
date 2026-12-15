/* ====== MENU v3 : Tirage de cartes, Gestion d'équipe, Match direct, Options ====== */
(function(){
/* adversaire : 15 joueurs tirés dans la base (plus de communs que de légendaires) */
const teamBase=team;
team=function(){const base=teamBase();
  return POSTES.map(([n],i)=>{const l=POOL.filter(j=>j.num===n);if(!l.length)return base[i];
    const w={};l.forEach((j,k)=>w[k]=(RARETES[j.rar]||{w:10}).w);const j=l[+pick(w)];return{...j,num:n,st:{...j.st}}})};

/* tirage de booster : si une rareté n'a aucun joueur dans la base, on tire dans tout le pool */
tirer=function(n){const o=[];for(let i=0;i<n;i++){let t=Math.random()*100,r='commun';
  for(const q in RARETES)if((t-=RARETES[q].w)<0){r=q;break}
  let l=POOL.filter(c=>c.rar===r);if(!l.length)l=POOL;o.push(l[R(0,l.length-1)])}return o};

/* attend la base, crée la collection si besoin, la réinitialise si ses joueurs n'existent plus dans la base */
async function pret(){
  await PRET;
  let c=CAR||charge();const ids=new Set(POOL.map(p=>p.id));
  if(c&&c.cartes&&c.cartes.some(id=>!ids.has(id))){alert('Ta base de joueurs a changé : ta collection est réinitialisée (nouveaux boosters de départ).');c=null}
  if(!c)c={club:{nom:'Mon équipe',couleur:COULEURS[0]},cartes:[],depart:BOOSTER.depart,boosters:0};
  CAR=c;COULEUR_ME=c.club.couleur;sauve();return c}

/* menu : ordre et libellés */
const bCar=$('b-car'),bMatch=$('b-match'),bTeam=document.querySelector('#s-menu [data-go="team"]');
bCar.textContent='Tirage de cartes';bMatch.textContent='Match direct';bMatch.before(bTeam);
bCar.onclick=async()=>{await pret();go('car')};
bTeam.onclick=async()=>{const c=await pret();if(c.depart>0){go('car');return}sel=-1;go('xv')};
bMatch.onclick=async()=>{const c=await pret();if(c.depart>0){go('car');return}
  MODE='carriere';COULEUR_ME=c.club.couleur;XV=buildXV();ROLES=getRoles();go('match');init()};

/* écran Tirage de cartes */
const hubBase=hub;
hub=function(){hubBase();
  $('c-titre').textContent='Tirage de cartes';$('c-xv').style.display='none';$('c-play').style.display='none';
  $('c-reset').textContent='Recommencer ma collection';
  $('c-info').textContent+=` · Base : ${SOURCE_BASE} (${POOL.length} joueurs)`+(SOURCE_BASE!=='Supabase'&&ERREUR_SUPABASE?' — Supabase : '+ERREUR_SUPABASE:'')};
$('c-reset').onclick=async()=>{if(confirm('Effacer ta collection et recommencer ?')){try{localStorage.removeItem(CLE)}catch(e){}CAR=null;await pret();go('car')}};

/* navigation : retour au menu depuis la composition, fin de match, abandon */
const bx=document.querySelector('#s-xv [data-go="car"]');if(bx){bx.dataset.go='menu';bx.textContent='← Menu'}
const finBase=fin;
fin=function(msg){finBase(msg);const b=$('acts').querySelector('button');if(b&&MODE==='carriere')b.textContent='Retour au tirage de cartes'};
$('b-quit').onclick=()=>{if(S&&!S.end&&!confirm('Quitter le match en cours ?'))return;if(S)S.end=true;go('menu')};
window.pret=pret;  
})();
