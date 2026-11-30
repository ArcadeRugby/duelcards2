/* ====== ADAPTATEUR : colonnes de la base (Nom, Poste, Profil, Puissance…) -> joueurs du jeu ====== */
const cleNorm=s=>norm(s).replace(/[^a-z0-9]/g,'');
const ALIAS={id:['id'],nom:['nom','name'],poste:['poste','position'],pu:['puissance'],vi:['vitesse'],te:['technique'],pi:['jeuaupied'],
 pl:['plaquage'],mo:['mobilite'],an:['anticipation'],co:['contest'],me:['melee'],la:['lancerentouche','lancer'],de:['detente'],tb:['tiraubut'],
 glob:['noteglobale'],note:['noteattribuee'],profil:['profil'],sp:['specialite'],naiss:['datedenaissance','naissance'],poids:['poids'],taille:['taille'],
 nat:['nationalite'],club:['clubactuel','club'],photo:['photo'],rar:['rarete']};
const flt=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(x)?NaN:x};
const tailleCm=v=>{const x=flt(v);return isNaN(x)?null:Math.round(x<3?x*100:x)};
function posteNum(txt,alt){const t=norm(txt),m=t.match(/^(?:n|no|numero)?\s*°?\s*(\d{1,2})$/);
  if(m){const n=+m[1];return n>=1&&n<=15?n:0}
  if(/talon|hooker/.test(t))return 2;
  if(/pilier|prop/.test(t))return /gauche|loose/.test(t)?1:/droit|tight/.test(t)?3:[1,3][alt('p')];
  if(/ouvert|ouvreur|fly/.test(t))return 10;
  if(/demi/.test(t)&&/melee/.test(t))return 9;
  if(/(2|deux|second)\w*\s*ligne|lock|cadenas/.test(t))return [4,5][alt('d')];
  if(/ligne/.test(t)&&/centre/.test(t))return 8;
  if(/(numero|n)\s*°?\s*8\b|huit/.test(t))return 8;
  if(/ligne|flanker|back row/.test(t))return [6,7][alt('t')];
  if(/ailier|wing/.test(t))return [11,14][alt('a')];
  if(/centre/.test(t))return [12,13][alt('c')];
  if(/arriere|full/.test(t))return 15;
  return 0}
function ageDe(v){v=String(v==null?'':v).trim();if(!v)return null;let d=null,m;
  if(m=v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))d=new Date(+m[1],+m[2]-1,+m[3]);
  else if(m=v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/))d=new Date(+m[3],+m[2]-1,+m[1]);
  else if(/^\d{5}$/.test(v))d=new Date(Date.UTC(1899,11,30)+(+v)*864e5);
  if(!d||isNaN(d))return null;const n=new Date();let a=n.getFullYear()-d.getFullYear();
  if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--;return a>=14&&a<=60?a:null}
/* lignes = objets dont les clés sont les en-têtes de colonnes (Supabase ou CSV) */
function validerLignes(lignes,debut){
  const erreurs=[],bruts=[],ids=new Set(),tick={},alt=g=>(tick[g]=(tick[g]||0)+1)%2,rmap={},smap={};
  Object.keys(RARETES).forEach(k=>{rmap[norm(k)]=k;rmap[norm(RARETES[k].n)]=k});Object.keys(SPEC).forEach(k=>smap[norm(k)]=k);
  if(lignes.length){const present=new Set(Object.keys(lignes[0]).map(cleNorm)),manq=['id','nom','poste',...CLES].filter(k=>!ALIAS[k].some(a=>present.has(a)));
    if(manq.length)return{joueurs:[],erreurs:['Colonnes manquantes : '+manq.map(k=>STATS[k]||k).join(', ')+'. Colonnes trouvées : '+Object.keys(lignes[0]).join(', ')]}}
  lignes.forEach((row,n)=>{const L=n+debut,r={};for(const k in row)r[cleNorm(k)]=row[k];
    const g=k=>{for(const a of ALIAS[k])if(a in r&&r[a]!=null&&String(r[a]).trim()!=='')return String(r[a]).trim();return ''};
    const errs=[],err=m=>errs.push(`Ligne ${L} : ${m}`);
    const id=g('id'),nom=g('nom'),num=posteNum(g('poste'),alt),po=POSTES.find(p=>p[0]===num);
    if(!id)err('identifiant vide');else if(ids.has(id))err('identifiant en double ('+id+')');
    if(!nom)err('nom vide');if(!po)err('poste non reconnu « '+g('poste')+' »');
    const st={};CLES.forEach(k=>{const v=g(k)===''?1:flt(g(k));if(isNaN(v))err(`stat « ${STATS[k]} » invalide « ${g(k)} »`);st[k]=v});
    if(errs.length){erreurs.push(...errs);return}
    ids.add(id);
    bruts.push({id,nom,num,po,st,sp:g('sp'),rar:g('rar'),glob:flt(g('glob')),note:flt(g('note')),naiss:g('naiss'),poids:g('poids'),taille:g('taille'),nat:g('nat'),club:g('club'),photo:g('photo'),profil:g('profil')})});
  /* stats sur 100 -> sur 10 */
  let max=0;bruts.forEach(b=>CLES.forEach(k=>{if(b.st[k]>max)max=b.st[k]}));const div=max>10?10:1;
  bruts.forEach(b=>CLES.forEach(k=>{b.st[k]=Math.min(10,Math.max(1,Math.round(b.st[k]/div*10)/10))}));
  /* rareté calculée par poste d'après la note globale (ou, à défaut, la note attribuée ou le total des stats) */
  const sc=b=>!isNaN(b.glob)?b.glob:!isNaN(b.note)?b.note:CLES.reduce((s,k)=>s+b.st[k],0);
  const wt=Object.keys(RARETES).sort((a,b)=>RARETES[a].w-RARETES[b].w),tot=wt.reduce((s,k)=>s+RARETES[k].w,0),rare={};
  for(let n=1;n<=15;n++){const l=bruts.filter(b=>b.num===n).sort((a,b)=>sc(b)-sc(a));
    l.forEach((b,i)=>{let cum=0;const f=(i+.5)/l.length*tot;for(const k of wt){cum+=RARETES[k].w;if(f<=cum){rare[b.id]=k;break}}})}
  return{joueurs:bruts.map(b=>({id:b.id,nom:b.nom,num:b.num,poste:b.po[1],st:b.st,sp:smap[norm(b.sp)]||b.po[3],rar:rmap[norm(b.rar)]||rare[b.id],
    age:ageDe(b.naiss),poids:parseInt(b.poids,10)||null,taille:tailleCm(b.taille),nat:b.nat,club:b.club,profil:b.profil,note:b.glob,photo:b.photo})),erreurs}}
function lireJoueurs(txt){const rows=parseCSV(txt);if(!rows.length)return{joueurs:[],erreurs:['Fichier vide.']};
  const head=rows[0];return validerLignes(rows.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]]))),2)}
