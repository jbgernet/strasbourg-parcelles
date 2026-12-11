const D=/*DATA*/null;
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
const fmt0=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
const cls=['--c1','--c2','--c3','--c4','--c5'];
const RAMP={Logement:['#eef3fb','#bcd0ec','#7ea6d6','#4874b3','#244a85'],'Bâti':['#f6efe6','#e6c9a3','#cf9c63','#a96a35','#6e3f1c'],'Ménages':['#f3eef8','#d4c3e6','#ab92cf','#7b62ad','#4b357f'],
 'Mobilité':['#edf7e6','#b5e0b7','#69bfae','#2b8e9c','#1b4f7a'],'Énergie':['#fdf3e1','#f6d08f','#eea24f','#d06b2a','#8f3b17'],'Revenus':['#eaf5ec','#b2dbb7','#6cb67f','#2f8a52','#13562f'],'DPE':['#fbeceb','#f1b9b3','#e2807a','#c34a4a','#7f2229']};
const rampOf=k=>RAMP[byK[k].t]||cls.map(css);
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const byK=Object.fromEntries(D.ind.map(i=>[i.k,i]));
let cur=null, sel=D.feats[0].code;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function fv(v,u){
  if(v===null||v===undefined||v==='') return '—';
  const n=+v; const s=Math.abs(n)>=1000?fmt0.format(n):fmt.format(n);
  if(u==='%') return s+' %';
  if(u==='€') return s+' €';
  return u? s+' '+u : s;
}
function isOld(y){const m=String(y).match(/\d{4}/);return m&&+m[0]<=2016}

/* ===== Quartiers (IRIS) ===== */
const lat0=48.58, kx=Math.cos(lat0*Math.PI/180);
let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
function each(c,f){ if(typeof c[0]==='number') f(c); else c.forEach(x=>each(x,f)); }
D.feats.forEach(ft=>each(ft.geom,p=>{const x=p[0]*kx,y=-p[1];minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);}));
const SW=600, sc=SW/(maxx-minx), SH=Math.round((maxy-miny)*sc);
const PJ=p=>[((p[0]*kx-minx)*sc).toFixed(1),((-p[1]-miny)*sc).toFixed(1)];
const svg=document.getElementById('map');
svg.setAttribute('viewBox',`-6 -6 ${SW+12} ${SH+12}`);
const NS='http://www.w3.org/2000/svg';
function pathOf(g){return g.map(poly=>poly.map(r=>'M'+r.map(p=>PJ(p).join(',')).join('L')+'Z').join('')).join('');}
const shapes={};
D.feats.forEach(ft=>{
  const p=document.createElementNS(NS,'path');
  p.setAttribute('d',pathOf(ft.geom));p.setAttribute('class','q');p.setAttribute('tabindex','0');p.setAttribute('role','button');
  p.addEventListener('click',()=>select(ft.code));
  p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(ft.code);}});
  const t=document.createElementNS(NS,'title');p.appendChild(t);
  svg.appendChild(p);shapes[ft.code]={p,t};
});
const selEl=document.getElementById('ind'), chips=document.getElementById('chips');
D.themes.forEach(th=>{
  const og=document.createElement('optgroup');og.label=th;
  D.ind.filter(i=>i.t===th).forEach(i=>{const o=document.createElement('option');o.value=i.k;o.textContent=`${i.n} (${i.y})`;og.appendChild(o);});
  selEl.appendChild(og);
  const b=document.createElement('button');b.className='chip';b.textContent=th;b.dataset.t=th;
  b.addEventListener('click',()=>{const first=D.ind.find(i=>i.t===th);setInd(first.k);});
  chips.appendChild(b);
});
selEl.addEventListener('change',()=>setInd(selEl.value));
const step=d=>{const i=D.ind.findIndex(x=>x.k===cur);setInd(D.ind[(i+d+D.ind.length)%D.ind.length].k);};
document.getElementById('prev').onclick=()=>step(-1);
document.getElementById('next').onclick=()=>step(1);
function breaks(vals){const s=[...vals].sort((a,b)=>a-b);if(!s.length)return[];const q=f=>s[Math.min(s.length-1,Math.floor(f*(s.length)))];return [q(.2),q(.4),q(.6),q(.8)];}
const nil=v=>v===null||v===undefined||v==='';
function setInd(k){
  cur=k;const I=byK[k];selEl.value=k;
  try{localStorage.setItem('sxb_ind',k);}catch(e){}
  chips.querySelectorAll('.chip').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===I.t));
  document.getElementById('t-map').textContent=I.n;
  document.getElementById('m-map').innerHTML=`${I.u?('Unité : '+I.u+' · '):''}Année : <span class="${isOld(I.y)?'old':''}">${I.y}</span>`;
  const vals=D.feats.map(f=>f.v[k]).filter(v=>!nil(v)).map(Number);
  const br=breaks(vals);
  const RP=rampOf(k);const colorOf=v=>{if(nil(v))return css('--nodata');let i=0;while(i<br.length&&+v>br[i])i++;return RP[i];};
  D.feats.forEach(f=>{const s=shapes[f.code];s.p.style.fill=colorOf(f.v[k]);s.t.textContent=`${f.nom} : ${fv(f.v[k],I.u)}`;s.p.setAttribute('aria-label',`${f.nom} : ${fv(f.v[k],I.u)}`);});
  const lg=document.getElementById('legend');lg.innerHTML='';
  if(vals.length){const mn=Math.min(...vals),mx=Math.max(...vals);const edges=[mn,...br,mx];
    for(let i=0;i<5;i++){if(i>0&&edges[i]===edges[i+1]&&edges[i]===edges[i-1])continue;
      const sp=document.createElement('span');sp.innerHTML=`<i class="sw" style="background:${RP[i]}"></i>${fv(edges[i],'')} – ${fv(edges[i+1],'')}`;lg.appendChild(sp);}}
  const nd=D.feats.length-vals.length;
  if(nd){const sp=document.createElement('span');sp.innerHTML=`<i class="sw" style="background:${css('--nodata')}"></i>pas de donnée (${nd})`;lg.appendChild(sp);}
  const rk=document.getElementById('rank');rk.innerHTML='';
  const mx=vals.length?Math.max(...vals.map(Math.abs)):1;
  [...D.feats].sort((a,b)=>{const x=a.v[k],y=b.v[k];const ex=nil(x),ey=nil(y);if(ex&&ey)return 0;if(ex)return 1;if(ey)return -1;return y-x;})
   .forEach(f=>{const li=document.createElement('li');li.tabIndex=0;if(f.code===sel)li.className='sel';
     const v=f.v[k];const w=nil(v)?0:Math.max(2,Math.abs(v)/mx*100);
     li.innerHTML=`<div class="name"><b>${esc(f.nom)}${f.typ==='A'?' <span class="tag">activité</span>':''}</b><div class="bar" style="width:${w}%;background:${colorOf(v)}"></div></div><div class="val">${fv(v,I.u)}</div>`;
     li.onclick=()=>select(f.code);li.onkeydown=e=>{if(e.key==='Enter')select(f.code);};rk.appendChild(li);});
  renderSheet();
}
function select(code){
  sel=code;
  Object.entries(shapes).forEach(([c,s])=>s.p.classList.toggle('sel',+c===code));
  const s=shapes[code];if(s)svg.appendChild(s.p);
  setInd(cur);
}
function renderSheet(){
  const f=D.feats.find(x=>x.code===sel);if(!f)return;
  document.getElementById('t-sheet').textContent=`Fiche : ${f.nom}`;
  document.getElementById('m-sheet').textContent=`IRIS ${f.ic}${f.typ==='A'?' · IRIS d’activité':''} · cliquez sur une ligne pour la cartographier`;
  const g=document.getElementById('sheet');g.innerHTML='';
  D.themes.forEach(th=>{const box=document.createElement('div');box.className='grp';box.innerHTML=`<h3>${th}</h3>`;
    D.ind.filter(i=>i.t===th).forEach(i=>{const r=document.createElement('div');r.className='row';r.tabIndex=0;if(i.k===cur)r.style.color=css('--accent');
      r.innerHTML=`<span>${i.n} <small class="${isOld(i.y)?'old':''}">${i.y}</small></span><span class="v">${fv(f.v[i.k],i.u)}</span>`;
      r.onclick=()=>{setInd(i.k);window.scrollTo({top:0,behavior:'smooth'});};r.onkeydown=e=>{if(e.key==='Enter')r.onclick();};box.appendChild(r);});
    g.appendChild(box);});
}
let start='rev_med';try{const s=localStorage.getItem('sxb_ind');if(s&&byK[s])start=s;}catch(e){}
cur=start;select(sel);

/* ===== Tabs ===== */
function route(){
  const v=location.hash==='#quartiers'?'quartiers':'parcelles';
  document.getElementById('view-parcelles').hidden=v!=='parcelles';
  document.getElementById('view-quartiers').hidden=v!=='quartiers';
  document.getElementById('tab-parcelles').setAttribute('aria-selected',v==='parcelles');
  document.getElementById('tab-quartiers').setAttribute('aria-selected',v==='quartiers');
  if(v==='parcelles')initParcels();
}
window.addEventListener('hashchange',route);

/* ===== Parcel layers ===== */
let M=null,PD=null,I={};const g=(o,k)=>o.p[I[k]];
const ncls=(v,tab)=>{if(v===null||v===undefined)return null;let c=tab[0][1];for(const [t,col] of tab)if(v>=t)c=col;return c;};
const numLegend=(tab,u)=>tab.map(([t,c],i)=>[c,tab[i+1]?`${fmt0.format(t)}–${fmt0.format(tab[i+1][0])} ${u}`:`≥ ${fmt0.format(t)} ${u}`]);
const NOISE=[[0,'#3a9a5b'],[50,'#c6e07a'],[55,'#f3e27a'],[60,'#f5b75d'],[65,'#ea7f45'],[70,'#d24a3a'],[75,'#6b1446']];
const band=v=>v===null||v===undefined?'—':(v===0?'< 50 dB':(v>=75?'≥ 75 dB':`${v}–${v+5} dB`));
NOISE.leg=()=>NOISE.map(([t,c])=>[c,band(t)]);
const mid=v=>v===null||v===undefined?null:(v===0?47.5:v+2.5);
const ECART=[[0,'#e8e3d6'],[5,'#c9d8c5'],[10,'#94c2a6'],[15,'#5fa38a'],[20,'#2f7f73'],[25,'#14555a']];
const ORI=['N','NE','E','SE','S','SO','O','NO'];
const ORIC=['#4a6fa5','#6aa0c7','#e6c35c','#f0a04b','#e0603c','#c9485b','#8f5aa8','#5b5f9e'];
const ORIL=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'];
const degL=m=>m?ORIL.filter((x,k)=>(m>>k)&1).join(', '):'';
const EMP=[[0,'#e8f1e4'],[40,'#c4dcc0'],[60,'#9cc3a7'],[75,'#6c9c8c'],[90,'#3f6f6a']];
const LIB=[[0,'#f1ece0'],[15,'#d8e6c2'],[40,'#a9d08e'],[80,'#6fb36a'],[150,'#2f8a4c']];
const FAC=[[0,'#efe9f3'],[5,'#d2c4e2'],[7,'#a993cc'],[10,'#7d64ad'],[15,'#4e3a87']];
const LG=[[1,'#e3eaf5'],[2,'#b9cbe8'],[5,'#85a3d4'],[10,'#5579b8'],[30,'#2d4f8e']];
const ETG=[[1,'#efe9f3'],[2,'#d6c8e6'],[3,'#b8a3d6'],[4,'#9479c0'],[6,'#6a52a3'],[9,'#3f2f78']];
const YR=[[0,'#7a3b2a'],[1919,'#b8693c'],[1946,'#d9a160'],[1971,'#e8cf9a'],[1991,'#a9cfe8'],[2006,'#4f97c9']];
const YRL=['avant 1919','1919–1945','1946–1970','1971–1990','1991–2005','2006 et après'];
const DPEC=['#009c6d','#52b153','#a5cc74','#f4e70f','#f0b50f','#eb8235','#d7221f'],LET='ABCDEFG';
const dpeMed=a=>{if(!a)return null;const n=a.reduce((x,y)=>x+y,0);if(!n)return null;let c=0;for(let i=0;i<7;i++){c+=a[i];if(c>=n/2)return i;}return null;};
const INON={'04':['bleu clair','zone urbanisée inondable, aléa faible : construction possible sous prescriptions',1],'05':['bleu clair hachurée','zone urbanisée inondable, aléa faible, prescriptions particulières',1],'02':['rouge clair','zone non urbanisée inondable : construction très limitée',2],'06':['bleu foncé hachurée','centre urbain inondable, aléa fort : évolution encadrée',3],'03':['orange','zone urbanisée inondable, aléa fort : pas de construction nouvelle',4],'01':['rouge foncé','zone non urbanisée, aléa fort à très fort : inconstructible',5],'07':['zone de sécurité','arrière de digue : interdiction stricte',6]};
const INC=['#e9ece8','#a9cfe8','#f0a3a3','#4f7fc0','#f0a04b','#c0392b','#5a2330'];
const NAP={'23':['jaune','nappe non débordante : en crue centennale la nappe reste sous le terrain ; sous-sols à adapter',1],'24':['jaune clair','nappe non débordante, et règles inondation (débordement de cours d’eau)',2],'21':['verte','nappe débordante : en crue centennale la nappe dépasse le terrain ; sous-sols très contraints',3],'22':['vert clair','nappe débordante, et règles inondation (débordement de cours d’eau)',4]};
const NAC=['#e9ece8','#efe39a','#e2c85a','#7fbf7a','#3f8f5a'];
const PLUC={U:'#e8b48a',AUc:'#e7d27a',AUs:'#efe7b8',A:'#c9dd8a',N:'#7fb77e',PSMV:'#b07aa1'};
const PLUL={U:'urbaine (U)',AUc:'à urbaniser (AUc)',AUs:'à urbaniser plus tard (AUs)',A:'agricole (A)',N:'naturelle (N)',PSMV:'plan de sauvegarde (PSMV)'};
const HT=[[0,'#efe9f3'],[6,'#d6c8e6'],[10,'#b8a3d6'],[15,'#9479c0'],[20,'#6a52a3'],[30,'#3f2f78']];
const DIST=[[0,'#2f8a4c'],[50,'#7fbf6a'],[100,'#d9d36a'],[200,'#e89a4c'],[400,'#c2473a']];
const NV=[[0,'#f3efe2'],[18000,'#e0e3c0'],[22000,'#a9cf9a'],[26000,'#5fa38a'],[30000,'#2f7f73'],[35000,'#14555a']];
const PCT=[[0,'#f3efe2'],[20,'#dfe7c7'],[40,'#a9cf9a'],[60,'#5fa38a'],[80,'#2f7f73']];
const SOC=[[0,'#f3efe2'],[10,'#f1d9b5'],[25,'#e8a96b'],[50,'#cf6f3c'],[75,'#9b3d22']];
const ENF=[[0,'#f3efe2'],[8,'#e6dcef'],[11,'#c4b0dc'],[14,'#9a7fc2'],[17,'#6a4fa0']];
const car=(o,i)=>{const c=g(o,'car');return c===null||c===undefined?null:M.car[c][i];};
const pluT=o=>{const z=g(o,'plu');return z===null?'PSMV':M.plu[z][2];};
const solK=o=>g(o,'sis')!==null?3:(g(o,'casias')?2:(g(o,'cas50')>0?1:0));
const SOLC=['#e9ece8','#f1cf6b','#e07b39','#7a2f2f'],SOLL=['aucun site recensé à moins de 50 m','ancien site industriel (CASIAS) à moins de 50 m','ancien site industriel (CASIAS) sur la parcelle','secteur d’information sur les sols (SIS)'];
const PL=[
 {id:'nv',grp:'Voisinage',n:'Niveau de vie',d:'Niveau de vie moyen par habitant du carreau de 200 m — INSEE Filosofi 2021',v:o=>car(o,1),col:v=>ncls(v,NV),leg:()=>numLegend(NV,'€/an')},
 {id:'pr',grp:'Voisinage',n:'Ménages propriétaires',d:'Part des ménages propriétaires de leur logement, carreau de 200 m — INSEE Filosofi 2021',v:o=>car(o,2),col:v=>ncls(v,PCT),leg:()=>numLegend(PCT,'%')},
 {id:'ls',grp:'Voisinage',n:'Logements sociaux',d:'Part des logements sociaux, carreau de 200 m — INSEE Filosofi 2021',v:o=>car(o,3),col:v=>ncls(v,SOC),leg:()=>numLegend(SOC,'%')},
 {id:'ef',grp:'Voisinage',n:'Enfants de 0 à 10 ans',d:'Part des 0–10 ans dans la population, carreau de 200 m — INSEE Filosofi 2021',v:o=>car(o,5),col:v=>ncls(v,ENF),leg:()=>numLegend(ENF,'%')},
 {id:'lg',grp:'Urbanisme',n:'Logements',d:'Nombre de logements des bâtiments de la parcelle — BD TOPO (IGN), indicatif',v:o=>g(o,'log'),col:v=>v===0?'#f1ece0':ncls(v,LG),leg:()=>[['#f1ece0','aucun (non résidentiel)'],['#e3eaf5','1'],['#b9cbe8','2–4'],['#85a3d4','5–9'],['#5579b8','10–29'],['#2d4f8e','30 et plus']]},
 {id:'et',grp:'Urbanisme',n:'Étages',d:'Nombre d’étages du plus haut bâtiment de la parcelle — BD TOPO (IGN)',v:o=>g(o,'etg'),col:v=>ncls(v,ETG),leg:()=>[[ETG[0][1],'1'],[ETG[1][1],'2'],[ETG[2][1],'3'],[ETG[3][1],'4–5'],[ETG[4][1],'6–8'],[ETG[5][1],'9 et plus']]},
{id:'ht',grp:'Urbanisme',n:'Hauteur',d:'Hauteur du plus haut bâtiment de la parcelle, en mètres — BD TOPO (IGN)',v:o=>g(o,'haut'),col:v=>ncls(v,HT),leg:()=>numLegend(HT,'m')},
 {id:'an',grp:'Urbanisme',n:'Année de construction',d:'Année du plus ancien bâtiment de la parcelle — BD TOPO (IGN), indicative',v:o=>g(o,'annee'),col:v=>ncls(v,YR),leg:()=>YR.map(([t,c],i)=>[c,YRL[i]])},
 {id:'of',grp:'Urbanisme',n:'Orientation de la façade principale',d:'Direction vers laquelle regarde la façade principale du bâtiment : côté rue si elle donne sur la rue, sinon sa plus longue façade dégagée',v:o=>g(o,'fpo'),col:v=>v===null||v===undefined?null:ORIC[v],leg:()=>ORI.map((x,i)=>[ORIC[i],ORIL[i]])},
 {id:'em',grp:'Urbanisme',n:'Emprise bâtie',d:'Part de la parcelle couverte par des bâtiments',v:o=>g(o,'emp'),col:v=>ncls(v,EMP),leg:()=>numLegend(EMP,'%')},
 {id:'li',grp:'Urbanisme',n:'Espace non bâti',d:'Surface de la parcelle sans bâtiment (jardin, cour, allée)',v:o=>g(o,'libre'),col:v=>ncls(v,LIB),leg:()=>numLegend(LIB,'m²')},
 {id:'fa',grp:'Urbanisme',n:'Largeur sur rue',d:'Longueur de limite de la parcelle donnant sur l’espace public (rue, place, quai)',v:o=>g(o,'fac'),col:v=>v?ncls(v,FAC):'#f4f1ea',leg:()=>[['#f4f1ea','pas d’accès direct'],...numLegend(FAC,'m').slice(1)]},
 {id:'ag',grp:'Urbanisme',n:'Parcelles d’angle',d:'Parcelle bordée par l’espace public sur deux côtés formant un angle',v:o=>g(o,'angle'),col:v=>v===1?'#c9485b':(v===0?'#d9ddd8':null),leg:()=>[['#c9485b','angle'],['#d9ddd8','pas d’angle']]},
 {id:'pz',grp:'Urbanisme',n:'Zone du PLUi',d:'Type de zone du plan local d’urbanisme intercommunal — la fiche donne la zone exacte',v:o=>pluT(o),col:v=>PLUC[v],leg:()=>Object.keys(PLUC).map(k=>[PLUC[k],PLUL[k]])},
 {id:'mh',grp:'Urbanisme',n:'Monuments historiques',d:'Monument classé ou inscrit, ou périmètre des abords (avis de l’architecte des Bâtiments de France)',v:o=>g(o,'mh'),col:v=>['#e9ece8','#e3a9b9','#8e2c48'][v],leg:()=>[['#e9ece8','hors protection'],['#e3a9b9','abords d’un monument'],['#8e2c48','monument historique']]},
 {id:'dp',grp:'Énergie',n:'DPE (étiquette médiane)',d:'Étiquette énergie médiane des DPE de logements de la parcelle, 2021–2026 — ADEME',v:o=>dpeMed(g(o,'dpe')),col:v=>v===null?null:DPEC[v],leg:()=>[...LET].map((l,i)=>[DPEC[i],l])},
 {id:'in',grp:'Risques',n:'Inondation (débordement)',d:'Zone du PPRI la plus contraignante qui touche la parcelle — Eurométropole',v:o=>{const z=g(o,'inon');return z?INON[z][2]:0;},col:v=>INC[v],leg:()=>[[INC[0],'hors zone'],[INC[1],'bleu clair (aléa faible, urbanisé)'],[INC[2],'rouge clair'],[INC[3],'bleu foncé hachurée (centre, aléa fort)'],[INC[4],'orange (aléa fort)'],[INC[5],'rouge foncé'],[INC[6],'zone de sécurité (digue)']]},
 {id:'np',grp:'Risques',n:'Remontée de nappe',d:'Zone de remontée de nappe du PPRI — Eurométropole',v:o=>{const z=g(o,'nappe');return z?NAP[z][2]:0;},col:v=>NAC[v],leg:()=>[[NAC[0],'hors zone'],[NAC[1],'jaune : non débordante'],[NAC[2],'jaune clair'],[NAC[3],'verte : débordante'],[NAC[4],'vert clair']]},
 {id:'so',grp:'Risques',n:'Sols pollués',d:'Anciens sites industriels (CASIAS) et secteurs d’information sur les sols (SIS) — Géorisques',v:o=>solK(o),col:v=>SOLC[v],leg:()=>SOLC.map((c,i)=>[c,SOLL[i]])},
 {id:'jr',grp:'Bruit',n:'Jour, côté rue',d:'Lden (24 h), route et fer — classe la plus bruyante qui touche la parcelle',v:o=>g(o,'jmax'),col:v=>ncls(v,NOISE)},
 {id:'jc',grp:'Bruit',n:'Jour, côté calme',d:'Lden (24 h), route et fer — classe la moins bruyante qui touche la parcelle',v:o=>g(o,'jmin'),col:v=>ncls(v,NOISE)},
 {id:'nr',grp:'Bruit',n:'Nuit, côté rue',d:'Ln (22 h–6 h), route et fer — classe la plus bruyante',v:o=>g(o,'nmax'),col:v=>ncls(v,NOISE)},
 {id:'nc',grp:'Bruit',n:'Nuit, côté calme',d:'Ln (22 h–6 h), route et fer — classe la moins bruyante',v:o=>g(o,'nmin'),col:v=>ncls(v,NOISE)},
 {id:'ec',grp:'Bruit',n:'Écart rue / calme',d:'Différence en dB entre le côté rue et le côté calme, le jour',v:o=>{const a=g(o,'jmax'),b=g(o,'jmin');return a===null?null:(mid(a)-mid(b));},col:v=>ncls(v,ECART),leg:()=>ECART.map(([t,c],i)=>[c,ECART[i+1]?`${t}–${ECART[i+1][0]-5} dB`:`≥ ${t} dB`])},
 {id:'fe',grp:'Bruit',n:'Fer et tram, jour',d:'Lden (24 h) du seul bruit ferroviaire (trains et tram) — classe la plus bruyante',v:o=>g(o,'fl'),col:v=>ncls(v,NOISE)},
 {id:'cy',grp:'Proximité',n:'Aménagement cyclable',d:'Distance jusqu’à la piste, bande, voie verte ou vélorue la plus proche — Eurométropole',v:o=>g(o,'cyd'),col:v=>ncls(v,DIST),leg:()=>numLegend(DIST,'m')},
 {id:'vp',grp:'Proximité',n:'Stationnement vélo',d:'Distance jusqu’à l’arceau ou abri vélo public le plus proche — Eurométropole',v:o=>g(o,'vpd'),col:v=>ncls(v,DIST),leg:()=>numLegend(DIST,'m')}
];
const LBY=Object.fromEntries(PL.map(L=>[L.id,L]));
let openG=null;const lastIn={};let pk='nv',psel=null,pinit=false,calmOnly=false;
try{const s=localStorage.getItem('sxb_layer');if(s&&LBY[s])pk=s;}catch(e){}
const pc=document.getElementById('pmap'),ctx=pc.getContext('2d');
let view={s:1,tx:0,ty:0},base=null,dpr=1;
const isCalm=o=>g(o,'jmin')===0&&g(o,'nmin')===0;
let ADR=null;
function initParcels(){
  if(pinit)return;pinit=true;
  const ch=document.getElementById('pchips');
  const ps=document.getElementById('psel');let og=null,lg0=null;PL.forEach(L=>{if(L.grp!==lg0){lg0=L.grp;og=document.createElement('optgroup');og.label=L.grp;ps.appendChild(og);}const o=document.createElement('option');o.value=L.id;o.textContent=L.n;og.appendChild(o);});ps.onchange=()=>{pk=ps.value;pRender();};
  const gt=document.getElementById('pgroups');[...new Set(PL.map(L=>L.grp))].forEach(G=>{const b=document.createElement('button');b.className='gtab';b.textContent=G;b.dataset.g=G;
    b.onclick=()=>{openG=G;const L=PL.find(L=>L.grp===G&&L.id===lastIn[G])||PL.find(L=>L.grp===G);pk=L.id;pRender();};gt.appendChild(b);});
document.getElementById('streets').onchange=()=>draw();
  Promise.all([fetch('parcelles_geo.json').then(r=>r.json()),fetch('parcelles.json').then(r=>r.json())]).then(([G,A])=>{
    M=A.meta;M.cols.forEach((c,i)=>I[c]=i);
    PD=A.rows.map((p,i)=>{let a=1e9,b=1e9,c=-1e9,e=-1e9,sx=0,sy=0,n=0;
      const R=G.p[i].map(fl=>{const r=new Float32Array(fl.length);let x=0,y=0;for(let k=0;k<fl.length;k+=2){x+=fl[k];y+=fl[k+1];const X=x/10,Y=y/10;r[k]=X;r[k+1]=Y;if(X<a)a=X;if(X>c)c=X;if(Y<b)b=Y;if(Y>e)e=Y;}return r;});
      if(R[0])for(let k=0;k<R[0].length;k+=2){sx+=R[0][k];sy+=R[0][k+1];n++;}
      return {i,p,R,S:R.map(r=>dpRing(r,4)),bb:[a,b,c,e],c:[sx/n,sy/n],road:p[I.voie]===1};});
    base={x0:0,y0:0,w:G.w,h:G.h};
    let a=1e9,b=1e9,c=-1e9,e=-1e9;PD.forEach(o=>{if(o.bb[0]<a)a=o.bb[0];if(o.bb[1]<b)b=o.bb[1];if(o.bb[2]>c)c=o.bb[2];if(o.bb[3]>e)e=o.bb[3];});base={x0:a,y0:b,w:c-a,h:e-b};
    document.getElementById('ploading').remove();
    {const bad=Object.entries(M.src||{}).filter(([k,v])=>!v.ok).map(([k])=>k.replace(/\.(geo)?json(\.gz)?|\.csv(\.gz)?/,'').replace(/_/g,' '));
     document.getElementById('majnote').textContent=`Données mises à jour le ${frDate(M.maj)}, automatiquement chaque mois ; les DPE de la fiche sont interrogés en direct.`+(bad.length?` Sources non rafraîchies cette fois (copie précédente conservée) : ${bad.join(', ')}.`:'');}
    resize();pRender();renderTray();buildAdr();
  }).catch(err=>{console.error(err);const l=document.getElementById('ploading');if(l)l.textContent='Impossible de charger les parcelles. Rechargez la page.';});
  window.addEventListener('resize',resize);
}
let fitted=false;function resize(){if(!base)return;const ow=pc.width,oh=pc.height;dpr=window.devicePixelRatio||1;const r=pc.getBoundingClientRect();const nw=Math.round(r.width*dpr),nh=Math.round(r.height*dpr);if(fitted&&nw===ow&&nh===oh)return;pc.width=nw;pc.height=nh;
  if(!fitted){fitted=true;fit();return;}
  const cx=(ow/2-view.tx)/view.s,cy=(oh/2-view.ty)/view.s;view.s*=nw/ow;view.tx=nw/2-cx*view.s;view.ty=nh/2-cy*view.s;draw();}
function fit(){const W=pc.width,H=pc.height,s=Math.min(W/base.w,H/base.h)*0.97;view={s,tx:(W-base.w*s)/2-base.x0*s,ty:(H-base.h*s)/2-base.y0*s};draw();}
function pRender(){
  const L=LBY[pk];try{localStorage.setItem('sxb_layer',pk);}catch(e){}
  openG=L.grp;lastIn[L.grp]=pk;
  document.querySelectorAll('#pgroups .gtab').forEach(b=>b.setAttribute('aria-selected',b.dataset.g===openG));
  const ch=document.getElementById('pchips');ch.innerHTML='';PL.filter(x=>x.grp===openG).forEach(x=>{const b=document.createElement('button');b.className='chip';b.textContent=x.n;b.setAttribute('aria-pressed',x.id===pk);b.onclick=()=>{pk=x.id;pRender();};ch.appendChild(b);});document.getElementById('psel').value=pk;
  document.getElementById('t-pmap').textContent=L.n;document.getElementById('m-pmap').textContent=L.d;
  const lg=document.getElementById('plegend');lg.innerHTML='';
  (L.leg?L.leg():NOISE.leg()).forEach(([c,t])=>lg.insertAdjacentHTML('beforeend',`<span><i class="sw" style="background:${c}"></i>${t}</span>`));
  lg.insertAdjacentHTML('beforeend',`<span><i class="sw" style="background:${css('--nodata')}"></i>pas de donnée</span><span><i class="sw" style="background:${css('--road')}"></i>voirie</span>`);
  if(PD){const nd=css('--nodata'),rd=css('--road');for(const o of PD)o.col=o.road?rd:(L.col(L.v(o))||nd);}
  draw();if(psel)card(psel);
}
function dpRing(r,tol){const n=r.length/2;if(n<=4)return r;const X=i=>r[2*(i%n)],Y=i=>r[2*(i%n)+1];const keep=new Uint8Array(n+1);keep[0]=keep[n]=1;
  let far=0,fd=-1;for(let i=1;i<n;i++){const d=(X(i)-X(0))**2+(Y(i)-Y(0))**2;if(d>fd){fd=d;far=i;}}keep[far]=1;const st=[[0,far],[far,n]];
  while(st.length){const [a,b]=st.pop();if(b<=a+1)continue;const ax=X(a),ay=Y(a),dx=X(b)-ax,dy=Y(b)-ay,l=Math.hypot(dx,dy)||1;let m=-1,md=0;
    for(let i=a+1;i<b;i++){const d=Math.abs(dx*(Y(i)-ay)-dy*(X(i)-ax))/l;if(d>md){md=d;m=i;}}if(md>tol){keep[m]=1;st.push([a,m],[m,b]);}}
  const out=[];for(let i=0;i<n;i++)if(keep[i])out.push(r[2*i],r[2*i+1]);return out.length>=6?new Float32Array(out):r;}
let raf=0,rafQ=0,idleT=0,snap=null,lastWheel=0;const snapC=document.createElement('canvas'),sctx=snapC.getContext('2d');
const interacting=()=>ptr.size>0||performance.now()-lastWheel<160;
function draw(){if(!PD)return;
  if(snap&&interacting()){if(!rafQ)rafQ=requestAnimationFrame(()=>{rafQ=0;quick();});clearTimeout(idleT);idleT=setTimeout(()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;drawNow();});},170);return;}
  if(raf)return;raf=requestAnimationFrame(()=>{raf=0;drawNow();});}
function quick(){const W=pc.width,H=pc.height,k=view.s/snap.s;ctx.clearRect(0,0,W,H);ctx.fillStyle=css('--bg');ctx.fillRect(0,0,W,H);ctx.drawImage(snapC,view.tx-snap.tx*k,view.ty-snap.ty*k,W*k,H*k);}
function ringPath(c,r,s,tx,ty){c.moveTo(r[0]*s+tx,r[1]*s+ty);for(let k=2;k<r.length;k+=2)c.lineTo(r[k]*s+tx,r[k+1]*s+ty);c.closePath();}
let OV=null,ovVer=0;
function paint(c,s,tx,ty,W,H){
  const fine=s>0.5*dpr,lod=s<0.3;
  c.fillStyle=css('--road');c.fillRect(0,0,W,H);
  const buckets=new Map();
  for(const o of PD){if(o.road)continue;const b=o.bb;if(b[2]*s+tx<0||b[0]*s+tx>W||b[3]*s+ty<0||b[1]*s+ty>H)continue;
    const dim=!o.road&&((calmOnly&&!isCalm(o))||(zoneSet&&!zoneSet.has(o)));const key=dim?o.col+'|d':o.col;
    let arr=buckets.get(key);if(!arr){arr=[];buckets.set(key,arr);}arr.push(o);}
  c.lineJoin='round';c.strokeStyle=css('--surface');c.lineWidth=Math.max(.3*dpr,Math.min(1.2*dpr,s*0.12));
  for(const [key,arr] of buckets){const d=key.endsWith('|d');c.globalAlpha=d?0.15:1;c.fillStyle=d?key.slice(0,-2):key;c.beginPath();
    let n=0;for(const o of arr){const b=o.bb;const w=(b[2]-b[0])*s,h=(b[3]-b[1])*s;
      if(w<1.5&&h<1.5)c.rect(b[0]*s+tx,b[1]*s+ty,Math.max(1,w),Math.max(1,h));
      else for(const r of (lod?o.S:o.R))ringPath(c,r,s,tx,ty);
      if(++n%300===0){c.fill();if(fine)c.stroke();c.beginPath();}}
    c.fill();if(fine)c.stroke();}
  c.globalAlpha=1;
}
function overview(){
  const key=pk+'|'+calmOnly+'|'+ovVer;if(OV&&OV.key===key)return OV;
  const ow=1500,s0=ow/base.w,oh=Math.ceil(base.h*s0);const cv=OV&&OV.cv||document.createElement('canvas');cv.width=ow;cv.height=oh;
  const tx0=-base.x0*s0,ty0=-base.y0*s0;paint(cv.getContext('2d'),s0,tx0,ty0,ow,oh);
  OV={cv,s:s0,tx:tx0,ty:ty0,key};return OV;
}
function drawNow(){
  const W=pc.width,H=pc.height;ctx.clearRect(0,0,W,H);
  const {s,tx,ty}=view;
  const ov=overview();
  if(s<ov.s*1.6){const k=s/ov.s;ctx.fillStyle=css('--road');ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=true;ctx.drawImage(ov.cv,tx-ov.tx*k,ty-ov.ty*k,ov.cv.width*k,ov.cv.height*k);}
  else paint(ctx,s,tx,ty,W,H);
  ctx.globalAlpha=1;
  if(psel){
    const path=new Path2D();let sx=0,sy=0,n=0;
    for(const r of psel.R){ringPath(path,r,s,tx,ty);for(let k=0;k<r.length;k+=2){sx+=r[k]*s+tx;sy+=r[k+1]*s+ty;n++;}}
    ctx.save();ctx.fillStyle='rgba(20,24,22,0.18)';ctx.fillRect(0,0,W,H);ctx.restore();
    ctx.fillStyle=psel.col||css('--nodata');ctx.fill(path);
    ctx.lineJoin='round';ctx.lineWidth=8*dpr;ctx.strokeStyle='#ffffff';ctx.stroke(path);
    ctx.lineWidth=3.5*dpr;ctx.strokeStyle='#e0157a';ctx.stroke(path);
    const cx=sx/n,cy=sy/n,R=16*dpr;
    ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.lineWidth=6*dpr;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.stroke();
    ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.lineWidth=3*dpr;ctx.strokeStyle='#e0157a';ctx.stroke();
  }
  const poly=lasso||zone;if(poly&&poly.length>1){ctx.save();ctx.beginPath();poly.forEach(([x,y],i)=>{const X=x*s+tx,Y=y*s+ty;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});if(!lasso)ctx.closePath();ctx.lineWidth=5*dpr;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.stroke();ctx.lineWidth=2.5*dpr;ctx.setLineDash(lasso?[6*dpr,4*dpr]:[]);ctx.strokeStyle='#e0157a';ctx.stroke();ctx.restore();}
  drawStreets();
  if(snapC.width!==W||snapC.height!==H){snapC.width=W;snapC.height=H;}sctx.clearRect(0,0,W,H);sctx.drawImage(pc,0,0);snap={s,tx,ty};
}

/* ===== Street labels ===== */
let RUES=null;fetch('rues.json').then(r=>r.json()).then(d=>{RUES=d.sort((a,b)=>a[4]-b[4]);draw();}).catch(()=>{});
function drawStreets(){
  if(!RUES||!document.getElementById('streets').checked)return;const {s,tx,ty}=view;const mpp=dpr/s;
  const maxL=mpp<1.3?2:(mpp<2.6?1:(mpp<5.5?0:-1));if(maxL<0)return;
  const W=pc.width,H=pc.height,fs=Math.round((mpp<1.3?12:11)*dpr);
  ctx.save();ctx.font=`600 ${fs}px ${getComputedStyle(document.body).fontFamily}`;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.lineWidth=3.5*dpr;ctx.strokeStyle='rgba(255,255,255,.92)';ctx.fillStyle='#1d2421';
  const boxes=[];
  for(const [n,X,Y,ang,lv] of RUES){if(lv>maxL)break;
    const x=X*s+tx,y=Y*s+ty;if(x<-50||x>W+50||y<-20||y>H+20)continue;
    const w=ctx.measureText(n).width,h=fs*1.2,r=ang*Math.PI/180,c=Math.abs(Math.cos(r)),si=Math.abs(Math.sin(r));
    const bw=w*c+h*si,bh=w*si+h*c,b=[x-bw/2,y-bh/2,x+bw/2,y+bh/2];
    if(boxes.some(o=>!(b[2]<o[0]||b[0]>o[2]||b[3]<o[1]||b[1]>o[3])))continue;boxes.push(b);
    ctx.translate(x,y);ctx.rotate(r);ctx.strokeText(n,0,0);ctx.fillText(n,0,0);ctx.setTransform(1,0,0,1,0,0);
  }
  ctx.restore();
}

/* ===== Lasso zone ===== */
let drawMode=false,lasso=null,zone=null,zoneSet=null;
const toMap=p=>[(p[0]-view.tx)/view.s,(p[1]-view.ty)/view.s];
function setDraw(on){drawMode=on;document.getElementById('zdraw').setAttribute('aria-pressed',on);document.getElementById('drawhint').hidden=!on;pc.style.cursor=on?'crosshair':'grab';if(!on)lasso=null;draw();}
document.getElementById('zdraw').onclick=()=>setDraw(!drawMode);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawMode)setDraw(false);});
function inPoly(x,y,P){let ins=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)ins=!ins;}return ins;}
function finishLasso(){
  const Lz=lasso;setDraw(false);if(!Lz||Lz.length<4||!PD)return;
  const sl=PD.filter(o=>!o.road&&inPoly(o.c[0],o.c[1],Lz));if(!sl.length){draw();return;}
  zone=Lz;zoneSet=new Set(sl);ovVer++;psel=null;draw();zoneCard(sl);
  if(window.matchMedia('(max-width:820px)').matches)document.getElementById('t-pcard').scrollIntoView({behavior:'smooth',block:'start'});
}
function clearZone(){zone=null;zoneSet=null;ovVer++;document.getElementById('pcard').innerHTML='<p class="meta">Touchez une parcelle sur la carte.</p>';document.getElementById('t-pcard').firstChild.textContent='Fiche parcelle';draw();}
function zstats(os){
  os=os.filter(o=>!o.road);
  const num=a=>a.filter(v=>v!==null&&v!==undefined&&v!==''&&!isNaN(v)).map(Number);
  const sum=a=>num(a).reduce((x,y)=>x+y,0);
  const mean=a=>{a=num(a);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null;};
  const med=a=>{a=num(a).sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:null;};
  const share=(a,f)=>{const v=a.filter(x=>x!==null&&x!==undefined);return v.length?100*v.filter(f).length/v.length:null;};
  const col=k=>os.map(o=>g(o,k));
  const surf=sum(col('surf')),bati=sum(col('bati'));
  const dpe=[0,0,0,0,0,0,0];col('dpe').forEach(a=>{if(a)a.forEach((v,i)=>dpe[i]+=v);});const nd=dpe.reduce((x,y)=>x+y,0);
  const ori={};col('fpo').forEach(v=>{if(v!==null&&v!==undefined)ori[v]=(ori[v]||0)+1;});
  const iris={};col('iris').forEach(v=>{if(v!==null)iris[v]=(iris[v]||0)+1;});
  return {n:os.length,surf,bati,emp:surf?100*bati/surf:null,log:sum(col('log')),
    nd,dfg:nd?100*(dpe[5]+dpe[6])/nd:null,dab:nd?100*(dpe[0]+dpe[1])/nd:null,dpe,
    jmax:mean(col('jmax').map(mid)),jmin:mean(col('jmin').map(mid)),nmax:mean(col('nmax').map(mid)),
    loud:share(col('jmax'),v=>v>=65),calm:share(os.map(o=>g(o,'jmin')===null?null:o),o=>isCalm(o)),
    inon:os.filter(o=>g(o,'inon')).length,nap:os.filter(o=>['21','22'].includes(g(o,'nappe'))).length,
    sis:os.filter(o=>g(o,'sis')!==null).length,cas:os.filter(o=>g(o,'casias')).length,
    mh:share(col('mh'),v=>v>0),yr:med(col('annee')),
    cy:med(col('cyd')),vp:med(col('vpd')),libreMed:med(col('libre')),libreShare:share(col('libre'),v=>v>=15),ori,angle:col('angle').filter(v=>v===1).length,
    iris:Object.entries(iris).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k])=>M.iris[k][0])};
}
let ALLSTATS=null;
function zoneCard(os){
  if(!ALLSTATS)ALLSTATS=zstats(PD);const Z=zstats(os),S=ALLSTATS;
  const f0=v=>v===null?'—':fmt0.format(v),pc_=v=>v===null?'—':fmt0.format(v)+' %',dB=v=>v===null?'—':fmt.format(Math.round(v*10)/10)+' dB';
  const row=(l,a,b)=>`<span>${l}</span><span>${a}</span><span>${b}</span>`;
  const head='<span class="hd"></span><span class="hd">Zone</span><span class="hd">Strasbourg</span>';
  document.getElementById('t-pcard').firstChild.textContent='Zone dessinée';
  let h=`<div class="phead"><p class="addr">${Z.n} parcelles sélectionnées</p><p class="capa">${Z.iris.map(esc).join(' · ')}</p></div>
  <button class="cmpBtn" onclick="clearZone()">Effacer la zone</button>
  <p class="meta">Totaux et moyennes (médianes pour les distances et l’année) des parcelles dont le centre est dans le contour, hors voirie, comparés à l’ensemble de Strasbourg. Pour le bruit, la moyenne utilise le milieu de chaque classe de 5 dB.</p>
  <h3>Logement et bâti</h3><div class="zgrid">${head}
  ${row('Logements (BD TOPO)',f0(Z.log),f0(S.log))}
  ${row('Surface totale des parcelles',f0(Z.surf)+' m²',f0(S.surf)+' m²')}
  ${row('Emprise bâtie',pc_(Z.emp),pc_(S.emp))}
  ${row('Année de construction médiane',Z.yr?String(Z.yr):'—',S.yr?String(S.yr):'—')}
  ${row('Parcelles avec ≥ 15 m² non bâtis',pc_(Z.libreShare),pc_(S.libreShare))}
  ${row('Espace non bâti médian',f0(Z.libreMed)+' m²',f0(S.libreMed)+' m²')}
  ${row('Parcelles d’angle',f0(Z.angle),f0(S.angle))}</div>`;
  const oriTot=Object.values(Z.ori).reduce((x,y)=>x+y,0);
  if(oriTot){h+=`<p class="meta">Orientation des façades principales (${oriTot} parcelles)</p><div class="bars">${ORI.map((o,i)=>Z.ori[i]?`<i title="${ORIL[i]} : ${Z.ori[i]}" style="width:${100*Z.ori[i]/oriTot}%;background:${ORIC[i]}"></i>`:'').join('')}</div><p class="meta">${ORI.map((o,i)=>Z.ori[i]?`${ORIL[i]} ${Math.round(100*Z.ori[i]/oriTot)} %`:'').filter(Boolean).join(' · ')}</p>`;}
  h+=`<h3>DPE des logements (2021–2026)</h3><div class="zgrid">${head}
  ${row('DPE enregistrés',f0(Z.nd),f0(S.nd))}
  ${row('Classés F ou G',pc_(Z.dfg),pc_(S.dfg))}
  ${row('Classés A ou B',pc_(Z.dab),pc_(S.dab))}</div>${Z.nd?dpeBar(Z.dpe):''}
  <h3>Bruit et risques</h3><div class="zgrid">${head}
  ${row('Bruit jour côté rue (moyenne)',dB(Z.jmax),dB(S.jmax))}
  ${row('Bruit jour côté calme (moyenne)',dB(Z.jmin),dB(S.jmin))}
  ${row('Bruit nuit côté rue (moyenne)',dB(Z.nmax),dB(S.nmax))}
  ${row('Parcelles à 65 dB ou plus côté rue',pc_(Z.loud),pc_(S.loud))}
  ${row('Parcelles avec un côté calme',pc_(Z.calm),pc_(S.calm))}
  ${row('Parcelles en zone inondable (PPRI)',f0(Z.inon),f0(S.inon))}
  ${row('Parcelles en nappe débordante',f0(Z.nap),f0(S.nap))}
  ${row('Parcelles avec un site CASIAS',f0(Z.cas),f0(S.cas))}
  ${row('Parcelles en SIS',f0(Z.sis),f0(S.sis))}
  ${row('Parcelles protégées (monument ou abords)',pc_(Z.mh),pc_(S.mh))}</div>
  <h3>Proximité (médianes, à vol d’oiseau)</h3><div class="zgrid">${head}
  ${row('Aménagement cyclable',f0(Z.cy)+' m',f0(S.cy)+' m')}
  ${row('Stationnement vélo',f0(Z.vp)+' m',f0(S.vp)+' m')}</div>`;
  document.getElementById('pcard').innerHTML=h;
}
function dpeBar(a){const n=a.reduce((x,y)=>x+y,0);if(!n)return '';return `<div class="dpebar" role="img" aria-label="Répartition des DPE : ${a.map((v,i)=>LET[i]+' '+v).join(', ')}">${a.map((v,i)=>v?`<i style="width:${100*v/n}%;background:${DPEC[i]}" title="${LET[i]} : ${v}">${100*v/n>=6?LET[i]:''}</i>`:'').join('')}</div><p class="meta">${a.map((v,i)=>v?`${LET[i]} : ${v}`:'').filter(Boolean).join(' · ')}</p>`;}
function hit(cx,cy){
  const {s,tx,ty}=view;const X=(cx-tx)/s,Y=(cy-ty)/s;
  for(const o of PD){if(o.road)continue;const b=o.bb;if(X<b[0]||X>b[2]||Y<b[1]||Y>b[3])continue;
    let ins=false;for(const r of o.R){for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const xi=r[i],yi=r[i+1],xj=r[j],yj=r[j+1];if((yi>Y)!==(yj>Y)&&X<(xj-xi)*(Y-yi)/(yj-yi)+xi)ins=!ins;}}
    if(ins)return o;}
  return null;
}
const parcelLabel=o=>{const id=g(o,'id');const sec=id.slice(0,2).replace(/^0/,'');return `Section ${sec} n° ${+id.slice(2)}`;};
const addrOf=o=>ADR&&ADR.get(o.i)||[];
const casUrl=ssp=>`https://fiches-risques.brgm.fr/georisques/casias/${ssp}`;
function card(o){document.getElementById('zsel').disabled=false;
  const pill=(v,tab)=>{const c=ncls(v,tab)||css('--nodata');return `<span class="pill" style="background:${c}">${band(v)}</span>`;};
  const who=(v,lim)=>v===null?'':(v>=lim?' <small class="old">au-dessus du repère OMS</small>':'');
  const ad=addrOf(o);
  let h='<div class="phead">';if(ad.length)h+=`<p class="addr">${ad.slice(0,4).map(esc).join(' · ')}${ad.length>4?' …':''}</p>`;
  h+=`<p class="capa">${parcelLabel(o)} · 67482000${g(o,'id')}</p></div>`;
  if(o.road){h+=`<p class="meta">Parcelle de voirie (rue, place, quai ou chemin), repérée automatiquement : pas de bâtiment, pas d’adresse, forme longue et étroite.</p>`;document.getElementById('pcard').innerHTML=h;return;}
  {const id=g(o,'id'),inC=CMP.includes(id);h+=`<button class="cmpBtn ${inC?'':'primary'}" onclick="toggleCmp('${id}')">${inC?'✓ Dans la comparaison (retirer)':'＋ Ajouter à la comparaison'}</button>`;}
  const u=g(o,'usage');
  h+=`<h3>Logement et bâti</h3><div class="kv">
    <span>Logements (BD TOPO)</span><span>${g(o,'log')===null?'—':g(o,'log')}</span>
    <span>Bâtiments</span><span>${g(o,'nbat')}</span>
    <span>Usage principal</span><span>${u===null?'—':esc(M.usage[u])}</span>
    <span>Étages (plus haut bâtiment)</span><span>${g(o,'etg')??'—'}</span>
    <span>Hauteur</span><span>${g(o,'haut')===null?'—':fmt.format(g(o,'haut'))+' m'}</span>
    <span>Année de construction</span><span>${g(o,'annee')??'—'}${g(o,'dpeyr')&&g(o,'dpeyr')!==g(o,'annee')?` <small>(${g(o,'dpeyr')} selon les DPE)</small>`:''}</span></div>`;
  const dp=g(o,'dpe');
  h+=`<h3>DPE des logements</h3><p class="meta">Au ${frDate(M.maj)} :</p>`+(dp?`${dpeBar(dp)}<p class="meta">Étiquette médiane : <b>${LET[dpeMed(dp)]}</b> sur ${dp.reduce((x,y)=>x+y,0)} diagnostics. Un même logement peut avoir plusieurs DPE.</p>`:'<p class="meta">Aucun DPE de logement rattaché à cette parcelle.</p>')+'<div id="dpelive"></div>';
  h+=`<h3>Bruit le jour (24 h)</h3><div class="kv"><span>Côté rue</span><span>${pill(g(o,'jmax'),NOISE)}${who(g(o,'jmax'),53)}</span><span>Côté calme</span><span>${pill(g(o,'jmin'),NOISE)}</span><span>dont route (max)</span><span>${band(g(o,'rl'))}</span><span>dont fer et tram (max)</span><span>${band(g(o,'fl'))}</span></div>`;
  h+=`<h3>Bruit la nuit (22 h–6 h)</h3><div class="kv"><span>Côté rue</span><span>${pill(g(o,'nmax'),NOISE)}${who(g(o,'nmax'),50)}</span><span>Côté calme</span><span>${pill(g(o,'nmin'),NOISE)}</span></div>`;
  h+=`<p class="meta">${isCalm(o)?'Cette parcelle a un côté calme (moins de 50 dB), de jour comme de nuit.':'Pas de côté sous 50 dB jour et nuit selon le modèle.'}</p>`;
  const fr=g(o,'fpo'),jd=g(o,'jard'),fdg=degL(g(o,'fdeg'));
  h+=`<h3>Parcelle</h3><div class="kv"><span>Surface (cadastre)</span><span>${fmt0.format(g(o,'surf'))} m²</span><span>Surface bâtie au sol</span><span>${fmt0.format(g(o,'bati'))} m² (${g(o,'emp')??'—'} %)</span><span>Espace non bâti</span><span>${fmt0.format(g(o,'libre'))} m²</span><span>Largeur sur rue</span><span>${g(o,'fac')?fmt.format(g(o,'fac'))+' m':'pas d’accès direct repéré'}</span><span>Façade principale tournée vers</span><span>${fr===null||fr===undefined?'—':ORIL[fr]}</span><span>Façades dégagées (sans mitoyen)</span><span>${fdg||'—'}</span><span>Jardin ou cour tourné vers</span><span>${jd===null?'pas d’espace libre significatif':ORIL[jd]}</span><span>Parcelle d’angle</span><span>${g(o,'angle')?'oui':'non'}</span></div>`;
  const z=g(o,'inon'),n=g(o,'nappe');
  h+=`<h3>Risques</h3><div class="kv"><span>Inondation (PPRI)</span><span>${z?`zone ${INON[z][0]} (${g(o,'inonp')} %)`:'hors zone'}</span><span>Remontée de nappe</span><span>${n?`zone ${NAP[n][0]} (${g(o,'nappep')} %)`:'hors zone'}</span></div>`;
  if(z)h+=`<p class="meta">Inondation : ${INON[z][1]}.</p>`;if(n)h+=`<p class="meta">Nappe : ${NAP[n][1]}.</p>`;
  const sis=g(o,'sis'),cas=g(o,'casias')||[];
  h+=`<div class="kv"><span>Secteur d’information sur les sols</span><span>${sis===null?'non':'oui'}</span><span>Anciens sites industriels sur la parcelle</span><span>${cas.length}</span><span>Site CASIAS le plus proche</span><span>${fmt0.format(g(o,'casd'))} m (${g(o,'cas50')} à moins de 50 m)</span></div>`;
  if(sis!==null)h+=`<p class="meta"><a href="${M.sis[sis][1]}" target="_blank" rel="noopener">SIS : ${esc(M.sis[sis][0])} →</a></p>`;
  if(cas.length)h+=`<p class="meta">${cas.slice(0,5).map(k=>{const c=M.cas[k];return `<a href="${casUrl(c[2])}" target="_blank" rel="noopener">${esc(c[0])}</a> (${esc(c[3]||'')}, état : ${esc(c[1]||'?')})`;}).join('<br>')}</p><p class="meta">CASIAS recense d’anciennes activités susceptibles d’avoir pollué le sol, pas une pollution avérée.</p>`;
  const pz=g(o,'plu'),mh=g(o,'mh'),mn=g(o,'mhn')||[];
  h+=`<h3>Urbanisme</h3><div class="kv"><span>Zone</span><span>${pz===null?'plan de sauvegarde (PSMV)':esc(M.plu[pz][0])}</span></div><p class="meta">${pz===null?'Parcelle hors PLUi : elle relève a priori du plan de sauvegarde et de mise en valeur (site patrimonial remarquable), règlement à consulter auprès de la Ville.':esc(M.plu[pz][1])}</p>`;
  h+=`<div class="kv"><span>Monuments historiques</span><span>${['non','abords d’un monument','monument protégé'][mh]}</span></div>`;
  if(mn.length)h+=`<p class="meta">${mh===2?'Monument':'Abords de'} : ${mn.map(k=>esc(M.mhn[k])).join(' · ')}${mh===1?'. Travaux extérieurs soumis à l’avis de l’architecte des Bâtiments de France.':''}</p>`;
  h+=`<h3>À proximité (à vol d’oiseau)</h3><div class="kv"><span>Aménagement cyclable</span><span>${fmt0.format(g(o,'cyd'))} m <small>(${esc(M.cyt[g(o,'cyt')])})</small></span><span>Stationnement vélo</span><span>${fmt0.format(g(o,'vpd'))} m (${g(o,'vp150')} places à moins de 150 m)</span></div>`;
  const qi=g(o,'iris');const f=qi===null?null:D.feats[qi];
  if(f){const V=k=>fv(f.v[k],byK[k].u);
    h+=`<h3>Son quartier : ${esc(f.nom)}</h3><div class="kv">
      <span>Revenu médian par unité de consommation (2021)</span><span>${V('rev_med')}</span>
      <span>Ménages propriétaires (2023)</span><span>${V('pct_proprio')}</span>
      <span>Locataires HLM (2023)</span><span>${V('pct_hlm')}</span>
      <span>Logements vacants (2023)</span><span>${V('pct_vac')}</span>
      <span>Ménages sans voiture (2023)</span><span>${V('pct_sansvoit')}</span>
      <span>DPE classés F ou G</span><span>${V('dpe_fg')}</span></div>
      <p><a href="#quartiers" onclick="setTimeout(()=>select(${f.code}),0)">Voir les 27 indicateurs du quartier →</a></p>`;}
  const ci=g(o,'car');if(ci!==null){const c=M.car[ci];
    h+=`<h3>Voisinage immédiat (carreau de 200 m)</h3><div class="kv"><span>Habitants</span><span>${fmt0.format(c[0])}</span><span>Niveau de vie moyen</span><span>${c[1]===null?'—':fmt0.format(c[1])+' €/an'}</span><span>Ménages propriétaires</span><span>${fv(c[2],'%')}</span><span>Logements sociaux</span><span>${fv(c[3],'%')}</span><span>Enfants de 0 à 10 ans</span><span>${fv(c[5],'%')}</span><span>Personnes de 65 ans ou plus</span><span>${fv(c[8],'%')}</span></div>${c[9]?'<p class="meta warn">Carreau peu peuplé : valeurs estimées par l’INSEE, à lire avec prudence.</p>':''}`;}
  document.getElementById('pcard').innerHTML=h;liveDpe(o);
}
/* pan / zoom / tap */
const ptr=new Map();let moved=false,last=null,pinch=null;
function zoomAt(f,cx,cy){view.tx=cx-(cx-view.tx)*f;view.ty=cy-(cy-view.ty)*f;view.s*=f;draw();}
const loc=e=>{const r=pc.getBoundingClientRect();return [(e.clientX-r.left)*dpr,(e.clientY-r.top)*dpr];};
pc.addEventListener('pointerdown',e=>{if(drawMode){pc.setPointerCapture(e.pointerId);lasso=[toMap(loc(e))];draw();return;}pc.setPointerCapture(e.pointerId);ptr.set(e.pointerId,loc(e));moved=false;last=loc(e);
  if(ptr.size===2){const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])};}});
pc.addEventListener('pointermove',e=>{if(drawMode){if(lasso){const m=toMap(loc(e));const l=lasso[lasso.length-1];if(Math.hypot((m[0]-l[0])*view.s,(m[1]-l[1])*view.s)>4*dpr){lasso.push(m);draw();}}return;}if(!ptr.has(e.pointerId))return;const p=loc(e);ptr.set(e.pointerId,p);
  if(ptr.size===2&&pinch){const [a,b]=[...ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(d/pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch.d=d;moved=true;return;}
  if(ptr.size===1){const dx=p[0]-last[0],dy=p[1]-last[1];if(Math.abs(dx)+Math.abs(dy)>3*dpr)moved=true;if(moved){view.tx+=dx;view.ty+=dy;draw();}last=p;}});
pc.addEventListener('pointerup',e=>{if(drawMode){finishLasso();return;}const p=loc(e);ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(moved&&!ptr.size){clearTimeout(idleT);draw();}
  if(!moved&&PD){const h=hit(p[0],p[1]);if(h){if(zone){zone=null;zoneSet=null;ovVer++;document.getElementById('t-pcard').firstChild.textContent='Fiche parcelle';}psel=h;card(h);draw();if(window.matchMedia('(max-width:820px)').matches)document.getElementById('t-pcard').scrollIntoView({behavior:'smooth',block:'start'});}}});
pc.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);pinch=null;if(!ptr.size)draw();});
pc.addEventListener('wheel',e=>{e.preventDefault();lastWheel=performance.now();const p=loc(e);zoomAt(e.deltaY<0?1.25:0.8,p[0],p[1]);},{passive:false});
document.getElementById('zin').onclick=()=>zoomAt(1.5,pc.width/2,pc.height/2);
document.getElementById('zout').onclick=()=>zoomAt(1/1.5,pc.width/2,pc.height/2);
document.getElementById('zreset').onclick=fit;

/* ===== Comparison ===== */
let CMP=[];const LETTERS=['A','B','C'];
try{CMP=JSON.parse(localStorage.getItem('sxb_cmp')||'[]');}catch(e){CMP=[];}
const saveCmp=()=>{try{localStorage.setItem('sxb_cmp',JSON.stringify(CMP));}catch(e){}};
let PIDX=null;const pById=id=>{if(!PD)return null;if(!PIDX){PIDX=new Map();PD.forEach(o=>PIDX.set(g(o,'id'),o));}return PIDX.get(id)||null;};
const shortAddr=o=>{const a=addrOf(o);return a.length?a[0]:parcelLabel(o);};
function toggleCmp(id){const i=CMP.indexOf(id);if(i>=0)CMP.splice(i,1);else{if(CMP.length>=3)CMP.shift();CMP.push(id);}saveCmp();renderTray();if(psel)card(psel);}
function renderTray(){
  const t=document.getElementById('cmpTray'),c=document.getElementById('cmpChips');
  CMP=CMP.filter(id=>!PD||pById(id));t.hidden=!CMP.length||document.getElementById('view-parcelles').hidden;c.innerHTML='';
  CMP.forEach((id,i)=>{const o=pById(id);const el=document.createElement('span');el.className='tchip';
    el.innerHTML=`<b>${LETTERS[i]}</b><span>${o?esc(shortAddr(o)):id}</span><button aria-label="Retirer de la comparaison">✕</button>`;
    el.querySelector('span').onclick=()=>{if(o){psel=o;card(o);focusParcel(o);}};
    el.querySelector('button').onclick=()=>toggleCmp(id);c.appendChild(el);});
  const b=document.getElementById('cmpGo');b.disabled=CMP.length<2;b.textContent=CMP.length<2?'Ajoutez une 2e parcelle':`Comparer (${CMP.length})`;
}
const v1=(x,u='')=>x===null||x===undefined||x===''?'—':(typeof x==='number'?fmt.format(x):x)+(u&&x!==null&&x!==undefined&&x!==''?' '+u:'');
function cmpRows(){
  const q=o=>{const k=g(o,'iris');return k===null?null:D.feats[k];};const qv=(o,k)=>{const f=q(o);return f?f.v[k]:null;};
  return [
   ['Logement et bâti'],
   ['Logements (BD TOPO)',o=>g(o,'log'),null],
   ['Étages',o=>g(o,'etg'),null],
   ['Année de construction',o=>g(o,'annee'),null,v=>v??'—'],
   ['DPE (étiquette médiane)',o=>dpeMed(g(o,'dpe')),'min',(v,o)=>v===null?'—':`${LET[v]} <small>(${g(o,'dpe').reduce((x,y)=>x+y,0)} DPE)</small>`],
   ['Bruit (classes de 5 dB)'],
   ['Jour, côté rue',o=>g(o,'jmax'),'min',v=>band(v)],
   ['Jour, côté calme',o=>g(o,'jmin'),'min',v=>band(v)],
   ['Nuit, côté rue',o=>g(o,'nmax'),'min',v=>band(v)],
   ['Nuit, côté calme',o=>g(o,'nmin'),'min',v=>band(v)],
   ['Parcelle'],
   ['Surface',o=>g(o,'surf'),null,v=>v1(v,'m²')],
   ['Emprise bâtie',o=>g(o,'emp'),null,v=>v1(v,'%')],
   ['Espace non bâti',o=>g(o,'libre'),'max',v=>v1(v,'m²')],
   ['Largeur sur rue',o=>g(o,'fac'),null,v=>v1(v,'m')],
   ['Façade principale vers',o=>g(o,'fpo'),null,v=>v===null||v===undefined?'—':ORIL[v]],
   ['Façades dégagées',o=>g(o,'fdeg'),null,v=>degL(v)||'—'],
   ['Jardin / cour vers',o=>g(o,'jard'),null,v=>v===null?'—':ORIL[v]],
   ['Parcelle d’angle',o=>g(o,'angle'),null,v=>v===null?'—':(v?'oui':'non')],
   ['Risques et urbanisme'],
   ['Inondation (PPRI)',o=>{const z=g(o,'inon');return z?INON[z][2]:0;},'min',(v,o)=>{const z=g(o,'inon');return z?'zone '+INON[z][0]:'hors zone';}],
   ['Remontée de nappe',o=>{const z=g(o,'nappe');return z?NAP[z][2]:0;},'min',(v,o)=>{const z=g(o,'nappe');return z?'zone '+NAP[z][0]:'hors zone';}],
   ['Sols pollués',o=>solK(o),'min',v=>SOLL[v]],
   ['Zone',o=>{const z=g(o,'plu');return z===null?'PSMV':M.plu[z][0];},null,v=>esc(v)],
   ['Monuments historiques',o=>g(o,'mh'),null,v=>['non','abords','monument'][v]],
   ['Proximité (vol d’oiseau)'],
   ['Aménagement cyclable',o=>g(o,'cyd'),'min',(v,o)=>`${v1(v,'m')}<br><small>${esc(M.cyt[g(o,'cyt')])}</small>`],
   ['Stationnement vélo',o=>g(o,'vpd'),'min',v=>v1(v,'m')],
   ['Quartier'],
   ['IRIS',o=>{const f=q(o);return f?f.nom:null;},null,v=>v?esc(v):'—'],
   ['Revenu médian (IRIS)',o=>qv(o,'rev_med'),null,v=>v1(v,'€')],
   ['Ménages propriétaires (IRIS)',o=>qv(o,'pct_proprio'),null,v=>v1(v,'%')],
   ['Niveau de vie (carreau 200 m)',o=>car(o,1),null,v=>v1(v,'€')],
   ['Enfants de 0 à 10 ans (carreau)',o=>car(o,5),null,v=>v1(v,'%')]
  ];
}
function openCmp(){
  const os=CMP.map(pById).filter(Boolean);if(os.length<2)return;
  let h='<thead><tr><th></th>'+os.map((o,i)=>`<th class="colhead"><b style="color:#e0157a">${LETTERS[i]}</b> ${esc(shortAddr(o))}<small>${parcelLabel(o)}</small><button data-i="${i}">Voir sur la carte</button></th>`).join('')+'</tr></thead><tbody>';
  for(const r of cmpRows()){
    if(r.length===1){h+=`<tr class="grp"><td colspan="${os.length+1}">${r[0]}</td></tr>`;continue;}
    const [lab,get,dir,fmtf]=r;const vals=os.map(get);const win=new Set();
    if(dir){const sc=vals.map(v=>v===null||v===undefined||v===''?null:+v);const ok=sc.filter(x=>x!==null);
      if(ok.length>=2&&new Set(ok).size>1){const t=dir==='min'?Math.min(...ok):Math.max(...ok);sc.forEach((x,i)=>{if(x===t)win.add(i);});}}
    h+=`<tr><td class="rl">${lab}</td>`+vals.map((v,i)=>`<td class="${win.has(i)?'win':''}">${win.has(i)?'<span class="best">● </span>':''}${fmtf?fmtf(v,os[i]):v1(v)}</td>`).join('')+'</tr>';
  }
  const tb=document.getElementById('cmpTable');tb.innerHTML=h+'</tbody>';
  tb.querySelectorAll('.colhead button').forEach(bt=>bt.onclick=()=>{const o=os[+bt.dataset.i];closeCmp();psel=o;card(o);focusParcel(o);document.getElementById('t-pmap').scrollIntoView({behavior:'smooth'});});
  document.getElementById('cmpOverlay').hidden=false;document.body.style.overflow='hidden';document.getElementById('cmpClose').focus();
}
function closeCmp(){document.getElementById('cmpOverlay').hidden=true;document.body.style.overflow='';}
document.getElementById('cmpGo').onclick=openCmp;document.getElementById('cmpClose').onclick=closeCmp;
document.getElementById('cmpOverlay').onclick=e=>{if(e.target.id==='cmpOverlay')closeCmp();};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCmp();});
window.addEventListener('hashchange',renderTray);

/* ===== Address search ===== */
let AIDX=null;const norm=t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
fetch('adresses_index.json').then(r=>r.json()).then(d=>{AIDX=d;AIDX.sn=d.s.map(norm);buildAdr();}).catch(()=>{});
let BANBY=null;
function buildAdr(){if(!AIDX||!PD||ADR)return;ADR=new Map();BANBY=new Map();for(const e of AIDX.a){if(e[2]<0)continue;let l=ADR.get(e[2]);if(!l){l=[];ADR.set(e[2],l);}l.push(`${e[1]} ${AIDX.s[e[0]]}`);
  if(e[5]){let b=BANBY.get(e[2]);if(!b){b=[];BANBY.set(e[2],b);}b.push(e[5]);}}renderTray();if(psel)card(psel);}
const LIVE=new Map();const frDate=s=>{const m=String(s||'').match(/(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:'—';};
function liveDpe(o){
  const box=document.getElementById('dpelive');if(!box)return;
  const ids=(BANBY&&BANBY.get(o.i)||[]).slice(0,40);
  if(!ids.length){box.innerHTML='';return;}
  if(LIVE.has(o.i)){renderLive(box,LIVE.get(o.i));return;}
  box.innerHTML='<p class="meta">Recherche des DPE les plus récents auprès de l’ADEME…</p>';
  const qs='identifiant_ban:('+ids.map(i=>'"67482_'+i+'"').join(' OR ')+')';
  const url='https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?size=100&sort=-date_etablissement_dpe&select=numero_dpe,date_etablissement_dpe,etiquette_dpe,etiquette_ges,adresse_ban,surface_habitable_logement,type_batiment&qs='+encodeURIComponent(qs);
  fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(d=>{LIVE.set(o.i,d);if(psel===o)renderLive(box,d);})
   .catch(()=>{if(psel===o)box.innerHTML=`<p class="meta">DPE en direct indisponible ici : l’aperçu dans Claude bloque les appels vers d’autres sites ; cela fonctionne sur la version GitHub. Les DPE ci-dessus datent du ${frDate(M.maj)}.</p>`;});
}
function renderLive(box,d){
  const R=d.results||[];
  if(!R.length){box.innerHTML='<p class="meta"><b>En direct (ADEME)</b> : aucun DPE à ces adresses à ce jour.</p>';return;}
  const c=[0,0,0,0,0,0,0];R.forEach(r=>{const i=LET.indexOf(r.etiquette_dpe);if(i>=0)c[i]++;});
  const tot=d.total||R.length,newer=R.filter(r=>String(r.date_etablissement_dpe||'')>M.maj).length;
  box.innerHTML=`<p class="meta"><b>En direct (ADEME)</b> : ${tot} DPE à ces adresses${newer?`, dont <b>${newer} établi${newer>1?'s':''} depuis le ${frDate(M.maj)}</b>`:''}.</p>${dpeBar(c)}
   <table class="dl"><thead><tr><th>Date</th><th>DPE</th><th>GES</th><th>Surface</th><th>Type</th></tr></thead><tbody>${R.slice(0,8).map(r=>{const i=LET.indexOf(r.etiquette_dpe);
     return `<tr${String(r.date_etablissement_dpe||'')>M.maj?' class="new"':''}><td>${frDate(r.date_etablissement_dpe)}</td><td>${i>=0?`<span class="pill" style="background:${DPEC[i]}">${LET[i]}</span>`:'—'}</td><td>${esc(r.etiquette_ges||'—')}</td><td>${r.surface_habitable_logement?fmt0.format(r.surface_habitable_logement)+' m²':'—'}</td><td>${esc(r.type_batiment||'—')}</td></tr>`;}).join('')}</tbody></table>
   ${R.length>8?`<p class="meta">… et ${tot-8} autres.</p>`:''}`;
}
const qi=document.getElementById('q'),qr=document.getElementById('qres');let qsel=-1,qhits=[];
function qsearch(){
  const v=norm(qi.value);qr.innerHTML='';qhits=[];qsel=-1;
  if(!AIDX||v.length<2){qr.hidden=true;return;}
  const toks=v.split(' ');const nums=toks.filter(t=>/^\d/.test(t));const words=toks.filter(t=>!/^\d/.test(t));
  const okS=AIDX.sn.map(s=>words.every(w=>s.includes(w)));
  for(const e of AIDX.a){if(!okS[e[0]])continue;const n=norm(e[1]||'');if(nums.length&&!nums.some(x=>n===x||n.split(' ')[0]===x||(nums.length===1&&n.startsWith(x))))continue;qhits.push(e);if(qhits.length>=40)break;}
  if(!qhits.length){qr.innerHTML='<li aria-disabled="true"><small>Aucune adresse trouvée à Strasbourg</small></li>';qr.hidden=false;return;}
  qhits.forEach(e=>{const li=document.createElement('li');li.role='option';li.innerHTML=`${esc(e[1])} ${esc(AIDX.s[e[0]])}`;li.onmousedown=ev=>{ev.preventDefault();goAddr(e);};qr.appendChild(li);});
  qr.hidden=false;
}
function focusParcel(o){const b=o.bb,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;view.s=Math.min(pc.width,pc.height)/Math.max(90,(b[2]-b[0])*4,(b[3]-b[1])*4);
  view.tx=pc.width/2-cx*view.s;view.ty=pc.height/2-cy*view.s;draw();}
document.getElementById('zsel').onclick=()=>{if(psel)focusParcel(psel);};
function goAddr(e){
  qr.hidden=true;qi.value=`${e[1]} ${AIDX.s[e[0]]}`;qi.blur();
  if(!PD)return;let o=e[2]>=0?PD[e[2]]:null;
  if(!o){const X=e[3],Y=e[4];o=PD.find(o=>!o.road&&X>=o.bb[0]&&X<=o.bb[2]&&Y>=o.bb[1]&&Y<=o.bb[3]);}
  if(!o)return;
  if(zone){zone=null;zoneSet=null;ovVer++;document.getElementById('t-pcard').firstChild.textContent='Fiche parcelle';}
  psel=o;card(o);focusParcel(o);
  const t=window.matchMedia('(max-width:820px)').matches?'t-pcard':'t-pmap';document.getElementById(t).scrollIntoView({behavior:'smooth',block:'start'});
}
qi.addEventListener('input',qsearch);
qi.addEventListener('keydown',ev=>{const it=[...qr.querySelectorAll('li[role=option]')];
  if(ev.key==='ArrowDown'){qsel=Math.min(it.length-1,qsel+1);}else if(ev.key==='ArrowUp'){qsel=Math.max(0,qsel-1);}
  else if(ev.key==='Enter'){ev.preventDefault();if(qhits.length)goAddr(qhits[Math.max(0,qsel)]);return;}else if(ev.key==='Escape'){qr.hidden=true;return;}else return;
  ev.preventDefault();it.forEach((l,i)=>l.setAttribute('aria-selected',i===qsel));});
qi.addEventListener('blur',()=>setTimeout(()=>qr.hidden=true,150));
document.getElementById('tomap').onclick=()=>document.getElementById('t-pmap').scrollIntoView({behavior:'smooth',block:'start'});
route();
