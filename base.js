/* ====== BASE DE DONNÉES JOUEURS : lecture, vérification et export de joueurs.csv ====== */
const COLS=['id','nom','poste','rarete',...CLES,'specialite','age','poids','taille','nationalite','photo'];
const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const escH=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/* lit un CSV (séparateur « ; » ou « , », guillemets, UTF-8 ou Excel) */
function parseCSV(txt){
  txt=txt.replace(/^\uFEFF/,'');const l1=txt.split('\n')[0],sep=(l1.match(/;/g)||[]).length>=(l1.match(/,/g)||[]).length?';':',';
  const rows=[];let row=[],cur='',q=false;
  for(let i=0;i<txt.length;i++){const ch=txt[i];
    if(q){if(ch==='"'){if(txt[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
    else if(ch==='"')q=true;else if(ch===sep){row.push(cur);cur=''}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&txt[i+1]==='\n')i++;row.push(cur);cur='';if(row.some(x=>x!==''))rows.push(row);row=[]}else cur+=ch}
  row.push(cur);if(row.some(x=>x!==''))rows.push(row);return rows}
const decoder=buf=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){return new TextDecoder('windows-1252').decode(buf)}};
/* ====== ADAPTATEUR : colonnes de la base (Nom, Poste, Profil, Puissance…) -> joueurs du jeu ====== */
const cleNorm=s=>norm(s).replace(/[^a-z0-9]/g,'');
const ALIAS={id:['id'],nom:['nom','name'],poste:['poste','position'],pu:['puissance'],vi:['vitesse'],te:['technique'],pi:['jeuaupied'],
 pl:['plaquage'],mo:['mobilite'],an:['anticipation'],co:['contest'],me:['melee'],la:['lancerentouche','lancertouche','lancer'],de:['detente'],tb:['tiraubut','tirbut'],
 glob:['noteglobale'],note:['noteattribuee'],profil:['profil'],sp:['specialite'],naiss:['datedenaissance','datenaissance','naissance'],poids:['poids'],taille:['taille'],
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
    age:ageDe(b.naiss),dn:b.naiss,poids:parseInt(b.poids,10)||null,taille:tailleCm(b.taille),nat:b.nat,club:b.club,profil:b.profil,note:b.glob,photo:b.photo})),erreurs}}
function lireJoueurs(txt){const rows=parseCSV(txt);if(!rows.length)return{joueurs:[],erreurs:['Fichier vide.']};
  const head=rows[0];return validerLignes(rows.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]]))),2)}
/* exporte en CSV (ouvrable dans Excel / Google Sheets) */
function versCSV(pool){const q=v=>{v=v==null?'':String(v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  return '\uFEFF'+[COLS.join(';')].concat(pool.map(p=>[p.id,p.nom,p.num,RARETES[p.rar].n,...CLES.map(k=>p.st[k]),p.sp,p.age,p.poids,p.taille,p.nat,p.photo].map(q).join(';'))).join('\r\n')+'\r\n'}
/* tableau poste x rareté (alerte si un poste n'a aucun joueur commun) */
function tableBilan(pool){const RK=Object.keys(RARETES);
  return '<div class="wrap"><table><tr><th>Poste</th>'+RK.map(k=>`<th>${RARETES[k].n}</th>`).join('')+'<th>Total</th></tr>'+POSTES.map(([n,p])=>{const l=pool.filter(j=>j.num===n);
   return `<tr><td>${n} ${p}</td>`+RK.map(k=>{const c=l.filter(j=>j.rar===k).length;return `<td${k==='commun'&&!c?' style="color:#ff8a7e;font-weight:700"':''}>${c}</td>`}).join('')+`<td>${l.length}</td></tr>`}).join('')+'</table></div>'}
/* photo du joueur, ou silhouette avec initiales si l'image est absente */
function ph(p){const ini=String(p.nom||'?').split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase(),col=(RARETES[p.rar]||{c:'#9aa5a1'}).c;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#2a4a44"/><circle cx="100" cy="78" r="36" fill="${col}" opacity=".55"/><ellipse cx="100" cy="190" rx="68" ry="58" fill="${col}" opacity=".55"/><text x="100" y="118" font-family="Georgia,serif" font-size="46" font-weight="700" fill="#fff" text-anchor="middle">${ini.replace(/[<&]/g,'')}</text></svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg).replace(/'/g,'%27')}
/* adresse de base du projet Supabase : tolère un « / » final ou un « /rest/v1 » collé par erreur */
const baseSupabase=()=>{const S=typeof SUPABASE!=='undefined'?SUPABASE:null;return S&&S.url?String(S.url).trim().replace(/\/+$/,'').replace(/\/rest\/v1$/,'').replace(/\/+$/,''):''};
/* table Supabase lue par le jeu (seuls les joueurs avec une note globale, donc avec des stats, sont chargés) */
const TABLE_JOUEURS='joueurs_v2';
const photoDef=p=>baseSupabase()?baseSupabase()+'/storage/v1/object/public/photos/'+encodeURIComponent(p.id)+'.jpg':ph(p);
const avatar=(p,cls)=>`<img class="${cls}" src="${escH(p.photo||photoDef(p))}" alt="${escH(p.nom)}" title="${escH(p.nom)}" onerror="this.onerror=null;this.src='${ph(p)}'">`;
/* chargement au démarrage : Supabase si configuré, sinon joueurs.csv, sinon base générée automatiquement */
let SOURCE_BASE='génération automatique',ERREURS_BASE=[],ERREUR_SUPABASE='';
/* une clé secrète (sb_secret_… ou JWT service_role) ne doit jamais être utilisée dans le navigateur */
const cleSecrete=K=>{if(/^sb_secret_/.test(K))return true;try{return JSON.parse(atob(K.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role'}catch(e){return false}};
async function depuisSupabase(){const U=baseSupabase(),K=(typeof SUPABASE!=='undefined'&&SUPABASE.key?String(SUPABASE.key).trim():'');if(!U||!K)return null;
  if(cleSecrete(K))throw new Error('La clé collée dans supabase-config.js est une clé SECRÈTE. Elle ne doit jamais figurer dans le jeu : remplace-la par la clé publique (« publishable » ou « anon ») et révoque la clé secrète dans Supabase.');
  const h={apikey:K};if(!K.startsWith('sb_'))h.Authorization='Bearer '+K;let tout=[];
  for(let off=0;;off+=1000){const r=await fetch(`${U}/rest/v1/${TABLE_JOUEURS}?select=*&note_globale=not.is.null&order=id&limit=1000&offset=${off}`,{headers:h});
    if(!r.ok){let d='';try{d=(await r.text()).slice(0,300)}catch(e){}throw new Error('HTTP '+r.status+(d?' — '+d:''))}const p=await r.json();tout=tout.concat(p);if(p.length<1000)break}
  return validerLignes(tout,1)}
async function depuisCSV(){const r=await fetch('joueurs.csv',{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return lireJoueurs(decoder(await r.arrayBuffer()))}
const complet=res=>res&&POSTES.every(p=>res.joueurs.some(j=>j.num===p[0]));
const PRET=(async()=>{let res=null,src='';
  try{res=await depuisSupabase();src='Supabase';if(!res)ERREUR_SUPABASE='Le fichier supabase-config.js est vide ou introuvable : adresse ou clé manquante.'}catch(e){ERREUR_SUPABASE=String(e.message||e);console.warn('Supabase indisponible :',ERREUR_SUPABASE);res=null}
  if(!complet(res)){if(res){ERREUR_SUPABASE='La table « '+TABLE_JOUEURS+' » a été lue mais ne contient pas au moins un joueur valide par poste ('+res.joueurs.length+' valide(s), '+res.erreurs.length+' problème(s)).'+(res.joueurs.length+res.erreurs.length===0?' Elle est vide, ou la règle de lecture publique manque.':' Premier problème : '+(res.erreurs[0]||''));console.warn('Supabase :',ERREUR_SUPABASE)}res=null;
    try{res=await depuisCSV();src='joueurs.csv'}catch(e){console.info('joueurs.csv non chargé ('+(e.message||e)+')');res=null}}
  if(res){ERREURS_BASE=res.erreurs;if(res.erreurs.length)console.warn(src+' : '+res.erreurs.length+' problème(s)',res.erreurs.slice(0,10));
    if(complet(res)){POOL.splice(0,POOL.length,...res.joueurs);SOURCE_BASE=src}else console.warn(src+' ignoré : il faut au moins un joueur valide par poste.')}})();
