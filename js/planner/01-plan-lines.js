// ╔═ 01 · 2027 plan: budget lines and render() ══════════════════════════════════╗
// ║ View: Money > 2027 plan (#plan)                                              ║
// ║ First file of the planner block. Everything below it can use what is defined ║
// ║ here.                                                                        ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines, used all over:                                                      ║
// ║ - G: groups of lines (name n, colour c)                                      ║
// ║ - L: every budget line. id, group g, name n, 2027 plan p, 2026 monthly       ║
// ║   average o, a=1 if the 2026 figure is a guess, t = note shown under it.     ║
// ║ - S: the current plan amount for each line id (S.food, S.loan, ...). Saved   ║
// ║   in localStorage "budget2027.v1" and in plan/main (see 05).                 ║
// ║ - $(id) = getElementById, peso(n) = "₱12,345.67"                             ║
// ║ - set(id, value): the one way to change a plan amount (undo + save + redraw) ║
// ║ - render(): the main redraw. Call it after any data change.                  ║
// ║ - SUBS and the payday maths helpers (see the boxes below)                    ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Many functions here use things from later files (E, I, CK, CCS, cutOn...).   ║
// ║ That works because they only run once everything has loaded: the first       ║
// ║ render() call is at the end of 08.                                           ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
const G={house:{n:'Housing loan',c:'light-dark(#1d1d1f,#f5f5f7)'},fam:{n:'Family',c:'light-dark(#ff9500,#ff9f0a)'},grab:{n:'Grab caps',c:'var(--g1)'},bills:{n:'Bills',c:'var(--g2)'},subs:{n:'Subscriptions',c:'var(--g5)'},day:{n:'Everyday',c:'var(--g3)'},plan:{n:'Planned funds',c:'var(--g4)'}};
const L=[
{id:'food',g:'grab',n:'GrabFood (orders + tips)',p:10000,o:13622},
{id:'car',g:'grab',n:'GrabCar (rides + tips)',p:2000,o:2404},
{id:'loan',g:'house',n:'Housing loan, your share',p:10000,o:10000,t:'Your ₱10,000 toward the ₱15,911 Pag-IBIG amortization. Not in the 2026 receipts, so the 2026 figure is your stated share.'},
{id:'fam',g:'fam',n:'Family support',p:7500,o:7428,t:'Transfers to Nicefora and Frances, with the house money (₱98,000) and likely reimbursements (₱23,677) taken out. 2026 averaged ₱7,428 a month; ₱65,000 of it was three big sends (₱35,000 and ₱15,000 in May, ₱15,000 on Nov 29).'},
{id:'net',g:'bills',n:'Internet (Converge)',p:2500,o:2273,t:'₱2,500 a bill in 2026; a few months had no emailed receipt.'},
{id:'elec',g:'bills',n:'Electricity (Meralco)',p:5000,o:4551,t:'Three meters (Room B, Ground Floor, 2A), from the My Meralco portal. Dec 2025 to Nov 2026 averaged ₱4,551; April to June ₱5,775, May peak ₱6,683. Planned near the peak.'},
{id:'water',g:'bills',n:'Water (Manila Water)',p:1100,o:749,a:1,t:'Three accounts; 7 of 11 months in email, about ₱1,180 a month.'},
{id:'mob',g:'bills',n:'Mobile (Smart)',p:899,o:82,a:1,t:'Seen once (Nov 2026). Treated as a monthly postpaid plan.'},
{id:'life',g:'bills',n:'Life plan (St. Peter)',p:2155,o:2351,t:'₱2,155 an installment, paid monthly in 2026.'},
{id:'subs',g:'subs',n:'Twitch and GrabUnlimited',p:560,o:516,t:'Twitch ₱510 a month plus GrabUnlimited ₱576 a year.'},
{id:'dine',g:'day',n:'Dining out and other delivery',p:2000,o:4056,t:'2026 average now includes card charges from your bank statements with no receipt, including ₱9,062 of Grab.'},
{id:'groc',g:'day',n:'Groceries',p:600,o:567,a:1,t:'Likely understated: most grocery trips leave no emailed receipt.'},
{id:'health',g:'day',n:'Health and personal care',p:2000,o:2259,t:'Pharmacy, salon, glasses. 2026 was heavy from March to July.'},
{id:'shop',g:'day',n:'Shopping, online and stores',p:2500,o:4433,t:'TikTok Shop, Shopee, UNIQLO. 2026 had big May and December months.'},
{id:'home',g:'day',n:'Home and household',p:700,o:699},
{id:'ent',g:'day',n:'Entertainment',p:2000,o:2162,t:'Mostly cinema.'},
{id:'angkas',g:'day',n:'Other rides (Angkas)',p:250,o:210},
{id:'cash',g:'day',n:'Cash, mostly fare',p:3000,o:3254,t:'Fare to the office and small cash buys. 2026 averaged ₱3,254 from UnionBank ATMs, including ₱10,794 withdrawn in Vietnam in May, so a normal month is closer to ₱2,300. Actuals come from the cash log.'},
{id:'ppl',g:'day',n:'Gifts',p:1500,o:4118,a:1,t:'Gifts only, ₱18,000 a year. The 2026 figure mixes gifts with paying friends back and splitting bills; it included an ₱8,889 anniversary gift.'},
{id:'sbux',g:'day',n:'Starbucks card reloads',p:500,o:545,t:'Started September 2026.'},
{id:'tech',g:'plan',n:'Electronics and tech fund',p:2250,o:2386,a:1,t:'₱27,000 a year. 2026 included a ₱13,500 SSD (May); 2025 had a ₱65,350 Power Mac Center purchase.'},
{id:'travel',g:'plan',n:'Travel fund',p:2000,o:150,a:1,t:'₱24,000 a year.'},
{id:'style',g:'plan',n:'Fashion fund',p:2000,o:712,a:1,t:'Clothes and shoes for 2027. ₱24,000 a year. 2026 had about ₱7,800 at UNIQLO (May and later), plus whatever was in TikTok Shop and Shopee orders.'},
{id:'buf',g:'plan',n:'Buffer for small extras',p:500,o:204}
];
// ┌─ 2026 Grab history, saved plan, undo ────────────────────────────────────────┐
// │ HF / HC: GrabFood and GrabCar per month in 2026, for the two Grab cards.     │
// │ AVG: average order / ride cost, to turn a cap into "about N orders".         │
// │ S starts as the draft (each line's p), then the saved plan is laid on top.   │
// │ hist: undo stack of earlier S copies, at most 100.                           │
// └──────────────────────────────────────────────────────────────────────────────┘
const HF=[10619,14679,15205,16096,13192,11336,12944,15407,16250,14304,9814,5532];
const HC=[767,0,707,2300,5541,5276,2647,865,2908,3357,2073,0];
const MO=['J','F','M','A','M','J','J','A','S','O','N','D'];
const AVG={food:500,car:700};
const KEY='budget2027.v1';
const draft=Object.fromEntries(L.map(l=>[l.id,l.p]));
let S={...draft};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)for(const k in s)if(k in S&&isFinite(s[k]))S[k]=+s[k]}catch(e){}
const hist=[];
const $=id=>document.getElementById(id);
const peso=n=>'₱'+((Math.round(n*100)/100)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const oldTotal=L.reduce((a,l)=>a+l.o,0);

// ┌─ Changing a line ────────────────────────────────────────────────────────────┐
// │ set(id, v, push): rounds, pushes an undo step (unless push is false), saves, │
// │ then render().                                                               │
// └──────────────────────────────────────────────────────────────────────────────┘
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function set(id,v,push=true){v=Math.max(0,Math.round(+v||0));if(S[id]===v)return;if(push){hist.push({...S});if(hist.length>100)hist.shift()}S[id]=v;save();render()}

// ┌─ Line rows (built once) ─────────────────────────────────────────────────────┐
// │ One row per line, grouped, except the Grab group (it has its own cards).     │
// │ Each row: name + note, 2026 vs plan bars, slider r-<id>, number box n-<id>,  │
// │ difference d-<id>. render() fills in the values.                             │
// └──────────────────────────────────────────────────────────────────────────────┘
const maxFor=l=>Math.max(1000,Math.ceil(Math.max(l.p,l.o)*2.5/500)*500);
const groups=[...new Set(L.map(l=>l.g))].filter(g=>g!=='grab');
$('lines').innerHTML=groups.map(g=>`<div class="lg"><div class="grp"><span>${G[g].n}</span><span id="gt-${g}"></span></div>`+L.filter(l=>l.g===g).map(l=>`
<div class="ln"><div><div class="nm">${l.n}</div>${l.t?`<div class="nt${l.a?' as':''}">${l.t}</div>`:''}</div>
<div class="cmp"><div class="b old" id="bo-${l.id}"></div><div class="b" id="bp-${l.id}"></div>
<input type="range" id="r-${l.id}" min="0" max="${maxFor(l)}" step="50" aria-label="${l.n} monthly plan"></div>
<div class="val"><input type="number" inputmode="numeric" id="n-${l.id}" min="0" step="50" aria-label="${l.n} amount"><small id="d-${l.id}"></small></div></div>`).join('')+'</div>').join('');

// ┌─ Grab cards: presets and history bars ───────────────────────────────────────┐
// └──────────────────────────────────────────────────────────────────────────────┘
const pre={food:[[8000,'Strict'],[10000,'Draft'],[12000,'Easy'],[13622,'2026 pace']],car:[[1500,'Strict'],[2000,'Draft'],[2500,'Easy'],[2404,'2026 pace']]};
for(const k of['food','car'])$(k+'P').innerHTML=pre[k].map(([v,n])=>`<button type="button" data-k="${k}" data-v="${v}">${n}<small>${peso(v)}</small></button>`).join('');
$('foodM').innerHTML=$('carM').innerHTML=MO.map(m=>`<span>${m}</span>`).join('');

function drawHist(el,data,cap){
 const mx=Math.max(...data,cap)*1.08;
 el.innerHTML=data.map((v,i)=>`<div class="${v>cap?'over':''}" style="height:${v/mx*100}%" title="${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]} 2026: ${peso(v)}"></div>`).join('')+`<p class="capline" style="bottom:${cap/mx*100}%"><span>cap ${peso(cap)}</span></p>`;
}

// ┌─ Payday helpers (used by 07, 08, 09) ────────────────────────────────────────┐
// │ Two paydays a month. h = 0 is mid-month, h = 1 is month-end.                 │
// │ The settings live in E.cut (see 07). These are here because render() needs   │
// │ them.                                                                        │
// └──────────────────────────────────────────────────────────────────────────────┘
// share of monthly savings taken from a payday: by payday size unless set to half each
function svShare(h){try{const a=+E.cut.pay5||0,b=+E.cut.pay20||0,t=a+b;return(E.cut.svs==='h'||!t)?.5:(h?b:a)/t}catch(e){return .5}}
// set-aside fund: ticked bills and installments are paid from one fund that both paydays top up
function fundMode(){try{return E.cut.fund||'bal'}catch(e){return 'off'}}
// direct transfers: paid straight from the payday (house share to Mom), never through the set-aside fund
const DIRECT=['loan'],isDir=id=>DIRECT.includes(id);
// ┌─ Subscriptions ──────────────────────────────────────────────────────────────┐
// │ Tracked one by one and paid from the set-aside fund through the card bills.  │
// │ SUBS0: the starting list. SUBS: the live list, replaced by the saved one     │
// │ from plan/subs once the database connects (09).                              │
// │ subOn(x, y, m): is it charged in that month. subRoute: on which date it is   │
// │ charged, on which card statement, and which payday covers it. subsFor(k):    │
// │ the subscriptions payday CK[k] covers.                                       │
// └──────────────────────────────────────────────────────────────────────────────┘
const SUBS0=[
 {id:'twitch',n:'Twitch',amt:500,card:'MariBank debit',day:28,note:'renews on the 28th'},
 {id:'docusign',n:'DocuSign',amt:870,card:'MariBank debit',day:29,note:'US$15 a month, peso amount estimated',cancel:true},
 {id:'claude',n:'Claude',amt:1440,card:'UnionBank card',day:8,note:'₱1,439.88 on the Aug statement'},
 {id:'chatgpt',n:'ChatGPT',amt:1160,card:'RCBC card',day:0,note:'about US$20, check the RCBC statement'},
 {id:'spotify',n:'Spotify',amt:0,card:'RCBC card',day:0,note:'type the amount from your RCBC statement'},
 {id:'apple',n:'Apple (iCloud, App Store)',amt:489,card:'RCBC card',day:9,note:'₱489 and ₱179 seen in Jan; check the statement'},
 {id:'grabu',n:'GrabUnlimited',amt:576,card:'card on Grab',every:'y',mon:2,note:'renews in February'},
 {id:'fshield',n:'My Family Shield Plus',amt:0,card:'RCBC card',until:'2027-01',note:'installment; the last one is on the January statement. Type the amount.'}
];
let SUBS=SUBS0.map(x=>({...x}));
const subOn=(x,y,m)=>{const k=y+'-'+String(m+1).padStart(2,'0');if(x.off)return false;if(x.until&&k>x.until)return false;if(x.every==='y')return m===((+x.mon||1)-1);return true};
// where a subscription's charge lands: debit = taken from the account that day; card = on the next statement, paid by its due date
const ordN=d=>d+(d%10===1&&d!==11?'st':d%10===2&&d!==12?'nd':d%10===3&&d!==13?'rd':'th');
function subRoute(x,y,m){const day=+x.day||0;if(!day)return null;const last=new Date(y,m+1,0).getDate(),ch=new Date(y,m,Math.min(day,last));
 const c=/union|\bub\b/i.test(x.card||'')?CCS.find(k=>k.id==='ub'):/rcbc|hexagon/i.test(x.card||'')?CCS.find(k=>k.id==='rc'):null;
 const fmt=d=>MN[d.getMonth()]+' '+d.getDate(),pdOf=d=>{let p=null;for(const k of CK)if(k.d<=d)p=k;return p};
 if(!c){const p=pdOf(ch);return{ch,txt:`Debited ${fmt(ch)}`,cover:p?`keep it in the account from the ${p.n} payday`:'',soonD:ch,pd:p,tg:ch}}
 const sm=ch.getDate()<=c.sd?[ch.getFullYear(),ch.getMonth()]:[ch.getFullYear(),ch.getMonth()+1],st=new Date(sm[0],sm[1],c.sd),du=c.due(sm[0],sm[1]),pb=ccBy(du),p=pdOf(pb);
 return{ch,txt:`Charged ${fmt(ch)} · ${c.sh} ${fmt(st)} statement · due ${fmt(du)}`,cover:p?`paid from the ${p.n} payday's set-aside fund`:'',soonD:ch,pd:p,tg:pb}}

function subsFor(k){const P=CK[k];if(!P)return{list:[],nod:[]};const out=[],nod=[],seen=new Set();
 for(let o=-1;o<=2;o++){const dt=new Date(P.d.getFullYear(),P.d.getMonth()+o,1),y=dt.getFullYear(),m=dt.getMonth();
  for(const x of SUBS){if(!subOn(x,y,m))continue;const r=subRoute(x,y,m);
   if(!r){if(o===0&&P.h===0&&!seen.has(x.id)){seen.add(x.id);nod.push(x)}continue}
   const nx=CK[k+1],lim=nx?nx.d:new Date(P.d.getTime()+17*864e5);if(r.pd===P&&r.tg<lim)out.push({x,r})}}
 out.sort((a,b)=>a.r.ch-b.r.ch);return{list:out,nod}}
function subsCkHtml(k){const {list,nod}=subsFor(k);if(!list.length&&!nod.length)return'';const t=list.reduce((s,e)=>s+(+e.x.amt||0),0);
 const fm=d=>MN[d.getMonth()]+' '+d.getDate();
 return `<div class="pdl ckSubH"><span class="pdd">Subscriptions this payday covers<small>${list.length?'part of the set-aside transfer above, not on top of it':'none land on this payday'}</small></span><span>${peso(t)}</span></div>`+list.map(e=>`<div class="pdl ckSub"><span class="pdd">${esc(e.x.n)}<small>${/^Debited/.test(e.r.txt)?'debited '+fm(e.r.ch)+' from '+esc(e.x.card||'the account'):'charged '+fm(e.r.ch)+' on '+esc(e.x.card||'card')+', '+esc(e.r.txt.split(' · ').slice(1).join(', '))}</small></span><span>${peso(+e.x.amt||0)}</span></div>`).join('')+(nod.length?`<div class="pdl ckSub"><span class="pdd">${nod.map(x=>esc(x.n)).join(', ')}<small>no billing day yet, so not placed on a payday. Add it in Sinking funds, Subscriptions.</small></span><span>${peso(nod.reduce((s,x)=>s+(+x.amt||0),0))}</span></div>`:'')}
const subMonthly=()=>Math.round(SUBS.reduce((t,x)=>t+(x.off||x.until?0:(x.every==='y'?(+x.amt||0)/12:(+x.amt||0))),0));
{const l=L.find(x=>x.id==='subs');if(l){l.n='Subscriptions';l.t='Auto-charged on your cards, tracked one by one in Sinking funds. Paid from the set-aside fund when you pay the card bills.'}}

// ┌─ Payday maths ───────────────────────────────────────────────────────────────┐
// │ dirAmt(h): direct transfers from payday h (the house share to Mom).          │
// │ fundSplit(T): splits a monthly set-aside total T across the two paydays so   │
// │ both are left with about the same, or 50/50 when fund mode is "even".        │
// │ LA(id): a line's amount; for the loan, plus any extra payment.               │
// │ bud(): monthly total the payday budget counts (ticked lines + Net Cash).     │
// └──────────────────────────────────────────────────────────────────────────────┘
function dirAmt(h){let t=0;try{for(const id of DIRECT)if(cutOn(id)){const w=cutWhen(id);t+=LA(id)*(w==='s'?.5:((w==='a')===(h===0)?1:0))}}catch(e){}return t}
function fundSplit(T){const nc=(E.cut.nc||0)/2,sv=I.save||0,n5=(+E.cut.pay5||0)-sv*svShare(0)-nc-dirAmt(0),n20=(+E.cut.pay20||0)-sv*svShare(1)-nc-dirAmt(1);
 if(fundMode()==='even')return[T/2,T/2];const c5=Math.min(T,Math.max(0,(T+n5-n20)/2));return[c5,T-c5]}
// what the payday budget counts: ticked lines (bills) plus the Net Cash allowance
const LA=id=>(S[id]||0)+(id==='loan'?(+E.extra||0):0);
function bud(){try{return L.reduce((a,l)=>a+(cutOn(l.id)?LA(l.id):0),0)+((E.cut&&E.cut.nc)||0)}catch(e){return L.reduce((a,l)=>a+S[l.id],0)}}
// ┌─ render(): the main redraw ──────────────────────────────────────────────────┐
// │ Headline figures, the stacked bar, Grab cards and every line row, then each  │
// │ other section's own render, if it has been built: renderLoan, renderInst,    │
// │ renderEnd, renderCut (which redraws all of 07), drawMC, renderHealth,        │
// │ renderLog, renderCash. Then savePlan() to sync.                              │
// │                                                                              │
// │ 09 and 11 later wrap render() to also redraw their sections.                 │
// └──────────────────────────────────────────────────────────────────────────────┘
function render(){
 const tot=L.reduce((a,l)=>a+S[l.id],0),bt=bud();
 const grab=S.food+S.car;
 const saveY=(oldTotal-tot)*12;
 const inst=instMonths(),isum=inst.reduce((a,b)=>a+b,0),ia=isum/12;
 $('headline').textContent=`Your 2027 plan: save ${peso(I.save)}, pay ${peso(bt+ia)} a month in bills${E.cut&&E.cut.nc?' and Net Cash':''}`;
 $('fMonth').textContent=peso(bt+ia);
 $('fYear').textContent=peso(bt*12+isum);
 $('fSave').textContent=(saveY<0?'+':'')+peso(Math.abs(saveY));
 $('fSave').nextElementSibling.textContent=saveY>=0?"less than 2026's pace, per year":"more than 2026's pace, per year";
 renderInc(bt);
 const scale=Math.max(tot,oldTotal);
 $('stack').innerHTML=Object.keys(G).map(g=>{const s=L.filter(l=>l.g===g).reduce((a,l)=>a+S[l.id],0);return `<div style="width:${s/scale*100}%;background:${G[g].c}" title="${G[g].n}: ${peso(s)}"></div>`}).join('');
 $('ghost').style.width=oldTotal/scale*100+'%';
 $('lblPlan').textContent=peso(tot);$('lblOld').textContent=peso(oldTotal);
 $('legend').innerHTML=Object.keys(G).map(g=>{const s=L.filter(l=>l.g===g).reduce((a,l)=>a+S[l.id],0);return `<span><i style="background:${G[g].c}"></i>${G[g].n} ${peso(s)}</span>`}).join('');
 for(const k of['food','car']){
  const l=L.find(x=>x.id===k);
  $(k).value=S[k];$(k+'V').textContent=peso(S[k]);
  $(k+'N').textContent=(S[k]/AVG[k]).toFixed(1);
  $(k+'Y').textContent=peso(S[k]*12);
  const sv=(l.o-S[k])*12;$(k+'S').textContent=(sv<0?'−':'')+peso(Math.abs(sv));
  for(const b of $(k+'P').children)b.classList.toggle('on',+b.dataset.v===S[k]);
  drawHist($(k+'H'),k==='food'?HF:HC,S[k]);
 }
 for(const g of groups)$('gt-'+g).textContent=peso(L.filter(l=>l.g===g).reduce((a,l)=>a+S[l.id],0));
 for(const l of L){if(l.g==='grab')continue;
  const m=maxFor(l);
  $('bo-'+l.id).style.width=Math.min(100,l.o/m*100)+'%';
  $('bp-'+l.id).style.width=Math.min(100,S[l.id]/m*100)+'%';
  const r=$('r-'+l.id);if(+r.value!==S[l.id])r.value=S[l.id];
  const n=$('n-'+l.id);if(document.activeElement!==n)n.value=S[l.id];
  const d=S[l.id]-l.o,e=$('d-'+l.id);
  e.textContent=d===0?'same as 2026':(d>0?'+':'−')+peso(Math.abs(d))+' vs 2026';e.className=d>0?'up':d<0?'dn':'';
 }
 $('undo').disabled=!hist.length;
 if(typeof renderLoan==='function'&&$('eList').children.length)renderLoan();
 if(typeof renderInst==='function'&&$('tlx').children.length)renderInst();
 if(typeof renderEnd==='function'&&$('endList').children.length)renderEnd();
 if(typeof renderCut==='function'&&$('cutList').children.length)renderCut();
 if(typeof drawMC==='function'&&$('mcL'))drawMC();
 try{renderHealth()}catch(e){console.error(e)}
 if(typeof renderLog==='function'&&$('lb').children.length){renderLog();if(typeof renderCash==='function')renderCash();savePlan()}
}

// ┌─ Inputs: sliders, number boxes, presets, undo, reset, copy ──────────────────┐
// │ A whole slider drag counts as one undo step (dragStart). Listeners sit on    │
// │ document, so they work for rows built later.                                 │
// └──────────────────────────────────────────────────────────────────────────────┘
let dragStart=null;
document.addEventListener('pointerdown',e=>{if(e.target.type==='range')dragStart={...S}});
document.addEventListener('input',e=>{
 const t=e.target;let id=null;
 if(t.id==='food'||t.id==='car')id=t.id;else if(/^[rn]-/.test(t.id))id=t.id.slice(2);
 if(!id)return;
 const push=t.type==='number'||!dragStart;
 if(t.type==='range'&&dragStart&&!dragStart.pushed){hist.push(dragStart);dragStart.pushed=1}
 set(id,t.value,push&&t.type!=='range');
});
document.addEventListener('pointerup',()=>{if(!dragStart)return;if(dragStart.pushed){delete hist[hist.length-1].pushed}dragStart=null;render()});
document.addEventListener('keydown',e=>{if(e.target.type==='range'&&!e.repeat&&/^(Arrow|Page|Home|End)/.test(e.key)){hist.push({...S});render()}});
document.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)set(b.dataset.k,b.dataset.v)});
$('undo').onclick=()=>{const p=hist.pop();if(p){delete p.pushed;S=p;save();render()}};
$('reset').onclick=()=>{hist.push({...S});S={...draft};save();render();$('msg').textContent='Back to the first draft.'};
$('copy').onclick=async()=>{
 const tot=L.reduce((a,l)=>a+S[l.id],0);
 const txt=['2027 budget plan (PHP per month)',...L.map(l=>`${l.n}: ${S[l.id]}`),`Total: ${tot} a month, ${tot*12} a year`].join('\n');
 try{await navigator.clipboard.writeText(txt);$('msg').textContent='Copied.'}catch(e){$('msg').textContent='Copy was blocked here. Select the numbers by hand instead.'}
};

