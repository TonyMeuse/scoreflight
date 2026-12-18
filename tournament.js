/* =====================================================================================
   TOURNAMENTS (stroke play, 1–4 rounds) and the DRAW / TEE TIMES used by tournaments and the league.
   Loaded by admin.html, after its own script, and uses its helpers (esc, money, ordinal, parseIndex,
   showIndex, r1, num1, showStrokes, awardPlaces, makeFlights, setStatus, app, box, sb, league, db).
   Two ways in:
     • the league admin (signed in): Tournaments area next to the league; no code needed
     • a tournament manager: signs in with the club login, then types that tournament's access code (the start-screen "Open a Tournament" door was removed 2026-12-08)
   ===================================================================================== */

const T={ list:null, id:null, code:null, ver:0, d:null, meta:null, tab:'setup', round:0, dir:null, dirQ:'',
          scoreId:null, sel:null, pick:[], dirty:false, saving:false, timer:null, manager:false, view:'list' };
const DRAW={ ctx:null };   // the draw being edited on screen (a tournament round or the league night)

(function(){ const st=document.createElement('style'); st.textContent=`
  .areas{display:flex;gap:6px;flex-basis:100%;padding-bottom:8px;margin-bottom:2px;border-bottom:2px solid rgba(255,255,255,.18)}
  .areas:last-child{flex-basis:auto;padding-bottom:0;margin-bottom:0;border-bottom:0}
  nav button.area{background:rgba(255,255,255,.12)}
  nav button.area.on{background:var(--gold);color:#fff;border-color:var(--gold)}
  .tlist button{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;margin-bottom:10px}
  .groups{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
  .grp h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 8px}
  .grp .gm{display:flex;justify-content:space-between;align-items:center;width:100%;font-size:1.05rem;padding:10px 12px;margin-bottom:6px;border:2px solid var(--line);border-radius:12px;background:#fff;cursor:pointer;font-family:inherit;color:var(--ink);text-align:left}
  .grp .gm.sel{border-color:var(--gold);background:#fff6e0;font-weight:700}
  .grp .gm small{color:var(--muted)}
  .mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px;align-items:start}
  .mgrid label{display:block;min-height:2.6em;display:flex;align-items:flex-end}
  .mgrid input{width:100%;max-width:200px}
  .mgrid .mnote{color:var(--muted);font-size:.9rem;min-height:1.3em;margin-top:4px}
  .chip{display:inline-flex;align-items:center;gap:6px;background:var(--green-light);color:var(--green-dark);border-radius:999px;padding:6px 12px;margin:0 6px 6px 0;font-weight:600}
  .req{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:8px 0;border-bottom:1px solid var(--line)}
  .lb td.pos{font-weight:800;width:48px}
  .prz{font-size:.95rem;color:var(--green-dark)}
  label.tick{display:flex;align-items:center;gap:6px;margin:0;font-weight:600;cursor:pointer;white-space:nowrap} label.tick input{width:22px;height:22px}
  #tprint{display:none}
  body.t-printing header,body.t-printing nav,body.t-printing main{display:none!important}
  body.t-printing #tprint{display:block}
  #tprint h1{font-size:1.8rem;margin:0 0 4px} #tprint table{margin-bottom:14px} #tprint h2{margin:14px 0 6px}
  @media print{ #tprint th,#tprint td{font-size:12px;padding:4px 6px} }
  /* printed tee sheet */
  #tprint.teesheet{width:7.6in;max-width:100%}
  @media print{ #tprint.teesheet{width:auto} }
  #tprint.teesheet h1{font-size:22px;margin:0 0 2px;padding-bottom:6px;border-bottom:3px solid #1f6b3a;white-space:nowrap;overflow:hidden}
  #tprint .ts-sub{font-size:13px;color:#555;margin:4px 0 12px}
  #tprint .ts{column-gap:14px;font-size:calc(15px * var(--s))}
  #tprint .ts-g{break-inside:avoid;-webkit-column-break-inside:avoid;border:1.5px solid #333;border-radius:8px;margin:0 0 calc(12px * var(--s));overflow:hidden}
  #tprint .ts-h{display:flex;justify-content:space-between;align-items:baseline;background:#e3efe6;border-bottom:1.5px solid #333;padding:calc(5px * var(--s)) 10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #tprint .ts-h b{font-size:1.25em} #tprint .ts-h span{font-size:.8em;color:#444}
  #tprint .ts-r{display:flex;align-items:baseline;gap:8px;padding:calc(4px * var(--s)) 10px;border-top:1px solid #ccc}
  #tprint .ts-r:first-of-type{border-top:0}
  #tprint .ts-n{color:#888;font-size:.8em;width:1em}
  #tprint .ts-nm{flex:1;font-weight:600}
  #tprint .ts-empty .ts-n{color:#ccc}
  /* printed standings (compact) */
  #tprint.results{width:7.6in;max-width:100%}
  @media print{ #tprint.results{width:auto} }
  #tprint.results h1{font-size:24px;margin:0;padding-bottom:4px;border-bottom:2px solid #1f6b3a;white-space:nowrap;overflow:hidden}
  #tprint .rp-sub{font-size:13px;color:#555;margin:4px 0 10px}
  #tprint .rp-o{font-size:13px;margin:0 0 8px;line-height:1.5}
  #tprint .rp-ovs{display:flex;gap:16px;margin-bottom:12px} #tprint .rp-ov{flex:1;break-inside:avoid}
  #tprint .rp-ol{display:flex;gap:10px;align-items:baseline;font-size:16px;padding:2px 6px;border-bottom:1px solid #e2e2e2}
  #tprint .rp-ol .pl{width:100px;color:#555;font-size:15px} #tprint .rp-ol b{width:46%} #tprint .rp-ol .sc{font-weight:700}
  #tprint .rp-cols{}   /* flights one on top of another */
  #tprint .rp-block{break-inside:avoid;-webkit-column-break-inside:avoid;page-break-inside:avoid;margin-bottom:10px}
  #tprint.results h2{font-size:18px;margin:0 0 4px;padding:5px 8px;background:#e3efe6;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #tprint.results h3{font-size:13px;margin:6px 0 2px}
  #tprint.results p{font-size:12px;margin:3px 0}
  #tprint.results table{width:100%;table-layout:fixed;border-collapse:collapse;margin:0}
  #tprint.results th,#tprint.results td{font-size:14px;padding:2px 6px;line-height:1.25;border-bottom:1px solid #e2e2e2;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #tprint.results th{font-size:12px;text-transform:uppercase;color:#555;border-bottom:1px solid #333}
  #tprint.results .n{text-align:right}
  #tprint.results td:nth-child(2){white-space:normal;overflow:visible}   /* a long name wraps instead of being cut */
  #tprint.results tr.w td{background:#fbf3df;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #tprint.results .card{border:0;padding:0;margin:0}
  #tprint.results > h2{margin-top:8px}
  #tprint .ts-foot{font-size:11px;color:#777;margin-top:8px;text-align:right}
  @media print{ #tprint{padding:0.45in 0.45in 0.3in} }`;
  document.head.appendChild(st);
  const pr=document.createElement('div'); pr.id='tprint'; document.body.appendChild(pr);
})();

/* ---------- small helpers ---------- */
const tPars=c=>c?c.pars.reduce((a,b)=>a+(+b||0),0):72;
const tFlightName=fi=>'Flight '+String.fromCharCode(65+fi);
const tGender=g=>{ const x=String(g||'').trim().toLowerCase(); return !x?'':/^(f|w|l)/.test(x)?'F':'M'; };   // Female / Woman / Ladies → F
// Divisions (when the tournament uses them): each golfer plays in 1 or 2, chosen at registration
const T_DIVS=[['champ','Championship'],['senior','Senior'],['super','Super Senior']];
const tDivsOn=()=>!!(T.d&&T.d.settings.divisions==='champ');
function tDivsOf(p){ if(!tDivsOn()) return ['']; const d=(Array.isArray(p&&p.div)?p.div:[]).filter(k=>T_DIVS.some(x=>x[0]===k)); return d.length?T_DIVS.map(x=>x[0]).filter(k=>d.includes(k)):['champ']; }
const tDivLabel=k=>(T_DIVS.find(x=>x[0]===k)||[,''])[1];
// A flight group: men or women (only in a men & women tournament) + the division
function tGroupsOf(id){ const p=T.d.players[id]||{}, sex=T.d.settings.gender==='mixed'?(tGender(p.gender)==='F'?'F':'M'):''; return tDivsOf(p).map(d=>sex+'|'+d); }
const tPrimaryGroup=id=>tGroupsOf(id)[0];   // a golfer in 2 divisions pays (prize money and flight skins) in the first one
function tGroupOrder(){ const sexes=T.d.settings.gender==='mixed'?['M','F']:[''], divs=tDivsOn()?T_DIVS.map(x=>x[0]):['']; return sexes.flatMap(x=>divs.map(d=>x+'|'+d)); }
// Names of the flights: "Flight A", women "Ladies" / "Ladies A"; with divisions "Senior" / "Senior – Flight B" / "Ladies Senior"
// "Overall", "Overall – Ladies", "Overall – Senior", "Overall – Ladies Senior"
function tOverallName(k){ const [sex,div]=String(k||'|').split('|'), parts=[]; if(sex==='F') parts.push('Ladies'); if(div&&tDivsOn()) parts.push(tDivLabel(div)); return 'Overall'+(parts.length?' – '+parts.join(' '):''); }
function tFlightNames(fl){ const n={}, k={}; fl.forEach(g=>{ n[g.key]=(n[g.key]||0)+1; });
  return fl.map(g=>{ const [sex,div]=String(g.key||'|').split('|'), i=k[g.key]=(k[g.key]||0)+1, L=String.fromCharCode(64+i), many=n[g.key]>1;
    if(div) return (sex==='F'?'Ladies ':'')+tDivLabel(div)+(many?' – Flight '+L:'');
    if(sex==='F') return many?'Ladies '+L:'Ladies';
    return 'Flight '+L; }); }
function tTime(hhmm,addMin){ const [h,m]=String(hhmm||'08:00').split(':').map(Number); let t=(h*60+(m||0)+addMin)%(24*60);
  const H=Math.floor(t/60), M=t%60; return `${(H+11)%12+1}:${String(M).padStart(2,'0')} ${H<12?'AM':'PM'}`; }
// Prints one of our sheets. The page margin is set to 0 so the browser leaves out its own date, page title and
// web address at the top and bottom; the sheet keeps its own white margin instead.
function tPrint(title,html,kind,fit){ const el=document.getElementById('tprint'); el.className=kind||''; el.innerHTML=`<h1>${esc(title)}</h1>${html}`;
  let pg=document.getElementById('tpPage'); if(!pg){ pg=document.createElement('style'); pg.id='tpPage'; document.head.appendChild(pg); }
  pg.textContent='@page{margin:0}';
  document.body.classList.add('t-printing'); if(fit) fit(el);
  setTimeout(()=>{ window.print(); document.body.classList.remove('t-printing'); pg.textContent=''; },200); }
function tBusy(){ return T.dirty||T.saving; }
const _busyLeague=window.isBusySaving;
window.isBusySaving=()=>((_busyLeague&&_busyLeague())||tBusy());
window.addEventListener('beforeunload',e=>{ if(tBusy()){ e.preventDefault(); e.returnValue=''; } });

/* =====================================================================================
   DRAW ENGINE (shared by tournaments and the league)
   opt: {mode:'none'|'tee'|'shotgun', size, first:'08:00', interval, order:'hcp'|'standings', best:'last'|'first'}
   players: [{id,name,ch}]   together: [[id,id],...]   standings: {id: score} (lower is better) or null
   ===================================================================================== */
function drawMake(players,opt,together,standings){
  const P=Object.fromEntries(players.map(p=>[p.id,p]));
  const key=id=>opt.order==='standings'&&standings?(standings[id]??1e9):(P[id].ch??99);
  let order=players.map(p=>p.id).sort((a,b)=>key(a)-key(b)||P[a].name.localeCompare(P[b].name));
  if(opt.best!=='first') order.reverse();                       // best players tee off last
  const units=[], used=new Set();
  for(const id of order){ if(used.has(id)) continue;
    const t=(together||[]).find(s=>s.includes(id)); const u=t?t.filter(x=>P[x]):[id];
    u.forEach(x=>used.add(x)); units.push(u); }
  const n=order.length, size=Math.max(2,+opt.size||4); if(!n) return [];
  // The smaller groups (threesomes) go to the highest handicaps, to speed up play:
  // with the best players last, that's the first tee times; with the best players first, the last ones.
  const G=Math.ceil(n/size), extra=n%G, bestLast=opt.best!=='first',
        caps=Array.from({length:G},(_,i)=>Math.floor(n/G)+((bestLast?i>=G-extra:i<extra)?1:0)), groups=caps.map(()=>[]);
  let gi=0;
  for(const u of units){
    while(gi<G&&groups[gi].length>=caps[gi]) gi++;
    let k=-1;
    for(let j=gi;j<groups.length;j++) if(groups[j].length+u.length<=(caps[j]??size)){ k=j; break; }
    if(k<0){ for(let j=gi;j<groups.length;j++) if(groups[j].length+u.length<=size){ k=j; break; } }
    if(k<0){ groups.push([]); caps.push(size); k=groups.length-1; }
    groups[k].push(...u);
  }
  return groups.filter(g=>g.length);
}
function drawLabel(opt,i,count){
  if(opt.mode==='shotgun'){ const hole=(i%18)+1; return 'Hole '+hole+(count>18?(i<18?'A':'B'):''); }
  return tTime(opt.first,i*(+opt.interval||10));
}

/* The draw screen. ctx = {title, players:[{id,name,ch,sub}], draw, together, standings, roundNo, save(), rerender(), publish?, canStandings} */
function drawUI(ctx){
  DRAW.ctx=ctx; const d=ctx.draw, P=Object.fromEntries(ctx.players.map(p=>[p.id,p]));
  const seg=(k,opts,cur)=>`<div class="seg">${opts.map(([v,l])=>`<button class="${String(cur)===String(v)?'on':''}" onclick="drawSet('${k}','${v}')">${l}</button>`).join('')}</div>`;
  let h=`<div class="card"><label>Draw for ${esc(ctx.title)}</label>${seg('mode',[['none','No draw'],['tee','Tee times'],['shotgun','Shotgun start']],d.mode)}
    <p class="muted" style="margin-bottom:0">${d.mode==='none'?'Golfers pick who they play with and when. Nothing else to do here.':
      d.mode==='tee'?'Groups go off one after another from the 1st tee.':'Every group starts at the same time on a different hole.'}</p></div>`;
  if(d.mode==='none') return h;
  h+=`<div class="card"><div class="row">
      <div><label>Golfers per group</label>${seg('size',[[2,'2'],[3,'3'],[4,'4']],d.size)}</div>
      <div><label>${d.mode==='tee'?'First tee time':'Start time'}</label><input type="time" value="${esc(d.first||'08:00')}" onchange="drawSet('first',this.value)" style="width:auto;min-width:240px"></div>
      ${d.mode==='tee'?`<div><label>Minutes between groups</label><input type="number" min="5" max="20" value="${d.interval||10}" onchange="drawSet('interval',this.value)" style="width:120px"></div>`:''}</div><br>
    <div class="row"><div><label>Sort the groups</label>${seg('order',ctx.canStandings?[['hcp','By handicap'],['standings','By standings']]:[['hcp','By handicap']],d.order)}</div>
      <div><label>Best players tee off</label>${seg('best',[['last','Last'],['first','First']],d.best||'last')}</div></div></div>`;
  // requests
  const tg=ctx.together||[], asked=ctx.asked||[];   // asked = "plays with" requests made when registering (pro shop / Players)
  h+=`<div class="card"><h3>Requests: golfers who play together</h3>
    ${asked.map(([a,b])=>`<div class="req"><span class="chip">${esc(P[a].name)}</span><span class="chip">${esc(P[b].name)}</span><span class="muted" style="font-size:.85rem;margin-right:auto">from registration</span><button class="btn small danger" onclick="tSetPartner('${a}','')">Remove</button></div>`).join('')}
    ${tg.map((s,i)=>`<div class="req">${s.filter(id=>P[id]).map(id=>`<span class="chip">${esc(P[id].name)}</span>`).join('')}<button class="btn small danger" style="margin-left:auto" onclick="drawUntogether(${i})">Remove</button></div>`).join('')}
    ${!tg.length&&!asked.length?'<p class="muted" style="margin-top:0">None yet.</p>':''}
    <details style="margin-top:12px" ${T.reqOpen?'open':''} ontoggle="T.reqOpen=this.open"><summary style="cursor:pointer;font-weight:700">+ Add a request</summary>
      <p class="muted">Tap the golfers who asked to play together, then press <b>Keep Together</b>.</p>
      <div class="namegrid">${[...ctx.players].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<button class="namebtn ${T.pick.includes(p.id)?'on':''}" onclick="drawPick('${p.id}')">${esc(p.name)}</button>`).join('')}</div><br>
      <button class="btn" onclick="drawTogether()">Keep Together${T.pick.length?` (${T.pick.length})`:''}</button></details></div>`;
  const groups=d.groups;
  h+=`<div class="row noprint" style="margin-bottom:14px"><button class="btn big" onclick="drawBuild()">${groups?'↻ Make the Draw Again':'Make the Draw'}</button>
    ${groups?`<button class="btn big ghost" onclick="drawPrint()">🖨 Print Tee Sheet</button>${ctx.publish?`<button class="btn big ghost" onclick="DRAW.ctx.publish()">📲 ${d.published?'Update':'Publish'} on Golfer App</button>`:''}`:''}</div>`;
  if(!groups) return h+`<p class="muted">Set the options above, then press <b>Make the Draw</b>.</p>`;
  const placed=new Set(groups.flat()), missing=ctx.players.filter(p=>!placed.has(p.id));
  h+=`<p class="muted">To change the draw: tap a golfer, then tap another golfer to swap them, or tap <b>Move here</b> on a group.${d.published?' <b>Published on the golfer app.</b> Press Update after changes.':''}</p>`;
  if(missing.length) h+=`<div class="warn"><b>Not in the draw yet:</b> ${missing.map(p=>`<button class="btn small ${T.sel===p.id?'':'ghost'}" style="margin:4px" onclick="drawTap('${p.id}')">${esc(p.name)}</button>`).join('')}
    <br><span class="muted">Tap a name, then tap Move here on a group.</span></div>`;
  h+=`<div class="groups">${groups.map((g,i)=>`<div class="card grp"><h3><span>${drawLabel(d,i,groups.length)}</span>
      ${T.sel&&!g.includes(T.sel)?`<button class="btn small" onclick="drawMoveTo(${i})">Move here</button>`:`<span class="muted">${g.length} golfers</span>`}</h3>
      ${g.filter(id=>P[id]).map(id=>`<button class="gm ${T.sel===id?'sel':''}" onclick="drawTap('${id}')"><span>${esc(P[id].name)}</span><small>${esc(P[id].sub||'')}</small></button>`).join('')}</div>`).join('')}</div>`;
  return h;
}
function drawSet(k,v){ const d=DRAW.ctx.draw; d[k]=(k==='size'||k==='interval')?+v:v; DRAW.ctx.save(); DRAW.ctx.rerender(); }
function drawPick(id){ T.pick=T.pick.includes(id)?T.pick.filter(x=>x!==id):[...T.pick,id]; T.reqOpen=true; const y=window.scrollY; DRAW.ctx.rerender(); window.scrollTo(0,y); }
function drawTogether(){ const c=DRAW.ctx; if(T.pick.length<2) return alert('Tap at least two golfers first.');
  if(T.pick.length>(c.draw.size||4)) return alert(`A group has ${c.draw.size||4} golfers. Pick ${c.draw.size||4} or fewer.`);
  c.together.forEach((s,i)=>{ c.together[i]=s.filter(x=>!T.pick.includes(x)); });
  for(let i=c.together.length-1;i>=0;i--) if(c.together[i].length<2) c.together.splice(i,1);
  c.together.push([...T.pick]); T.pick=[]; c.save(); c.rerender();
  if(c.draw.groups) alert('Saved. Press "Make the Draw Again" to put them together (or swap them by hand).'); }
function drawUntogether(i){ DRAW.ctx.together.splice(i,1); DRAW.ctx.save(); DRAW.ctx.rerender(); }
function drawBuild(){ const c=DRAW.ctx, d=c.draw;
  if(d.groups && !confirm('Make the draw again? Changes you made by hand will be replaced.')) return;
  d.groups=(c.make||drawMake)(c.players,d,c.together,d.order==='standings'?c.standings:null); d.auto=true; d.key=null; T.sel=null; c.save(); c.rerender(); }
function drawTap(id){ const d=DRAW.ctx.draw;
  if(!T.sel){ T.sel=id; return DRAW.ctx.rerender(); }
  if(T.sel===id){ T.sel=null; return DRAW.ctx.rerender(); }
  const g=d.groups, find=x=>g.findIndex(gr=>gr.includes(x)), a=find(T.sel), b=find(id);
  if(a>=0&&b>=0){ const ia=g[a].indexOf(T.sel), ib=g[b].indexOf(id); g[a][ia]=id; g[b][ib]=T.sel; }
  else if(b>=0){ g[b][g[b].indexOf(id)]=T.sel; }      // a golfer not yet in the draw takes the other's place
  d.auto=false; T.sel=null; DRAW.ctx.save(); DRAW.ctx.rerender(); }
function drawMoveTo(gi){ const d=DRAW.ctx.draw, g=d.groups;
  g.forEach((gr,i)=>{ g[i]=gr.filter(x=>x!==T.sel); }); g[gi].push(T.sel); T.sel=null;
  d.groups=g.filter(gr=>gr.length); d.auto=false; DRAW.ctx.save(); DRAW.ctx.rerender(); }
// Printed tee sheet: one box per group (time + golfers one per line), in 2–4 columns, sized to fill a letter page
function drawPrint(){ const c=DRAW.ctx, d=c.draw, P=Object.fromEntries(c.players.map(p=>[p.id,p]));
  const groups=d.groups.map(g=>g.filter(id=>P[id])).filter(g=>g.length), n=groups.length, total=groups.reduce((a,g)=>a+g.length,0);
  const rows=Math.max(+d.size||4,...groups.map(g=>g.length));   // every box gets the same number of lines, so the columns line up
  const html=`<div class="ts-sub">${d.mode==='shotgun'?'Shotgun start':'Tee times'} · ${n} groups · ${total} golfers</div>
    <div class="ts">${groups.map((g,i)=>`<div class="ts-g">
      <div class="ts-h"><b>${drawLabel(d,i,d.groups.length)}</b><span>${d.mode==='shotgun'?'':'Group '+(i+1)}</span></div>
      ${Array.from({length:rows},(_,k)=>g[k]?`<div class="ts-r"><span class="ts-n">${k+1}</span><span class="ts-nm">${esc(P[g[k]].name)}</span></div>`:`<div class="ts-r ts-empty"><span class="ts-n">${k+1}</span><span class="ts-nm">&nbsp;</span></div>`).join('')}</div>`).join('')}</div>
    <div class="ts-foot">Printed ${new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</div>`;
  tPrint(c.title,html,'teesheet',tsFit); }
// Measure the sheet at page width: use the fewest columns (biggest text) that fit on one page, then grow the text to fill it
function tsFit(el){ const ts=el.querySelector('.ts'); if(!ts) return;
  const h1=el.querySelector('h1'); if(h1){ let f=22; h1.style.fontSize=f+'px'; while(h1.scrollWidth>h1.clientWidth&&f>12){ f-=0.5; h1.style.fontSize=f+'px'; } }   // title on one line
  const avail=10.1*96-(el.offsetHeight-ts.offsetHeight)-8;   // letter page minus margins, title and footer
  const h=(k,s)=>{ ts.style.columnCount=k; ts.style.setProperty('--s',s); return ts.offsetHeight; };
  let cols=4; for(const k of [2,3,4]){ if(h(k,0.8)<=avail){ cols=k; break; } }
  let lo=0.6, hi=cols===2?1.6:1.35;
  for(let i=0;i<14;i++){ const m=(lo+hi)/2; if(h(cols,m)<=avail) lo=m; else hi=m; }
  h(cols,Math.max(0.6,lo).toFixed(3)); }

/* =====================================================================================
   TOURNAMENT DATA
   ===================================================================================== */
function tNewRound(i){ return {date:'',course:null,draw:{mode:'none',size:4,first:'08:00',interval:10,order:i?'standings':'hcp',best:'last',groups:null,published:false},scores:{}}; }
function tDefault(name,year){ return {v:1,name,year,
  // Money (purse on): entryFee = what each golfer pays; prizeFee = gross & net prizes (whole tournament);
  // skinsTotal / par3Total = what each golfer in skins pays for the whole tournament (older ones: skinsFee per round, par3Fee per par 3). The rest is kept by the club.
  settings:{rounds:1,mode:'both',places:3,overall:true,overallPlaces:1,overallAlsoFlight:false,hcpMethod:'index',tieFirst:'cardoff',tieRule:'cardoff',purse:false,skinsMoney:false,entryFee:0,prizeFee:0,pct:{1:[100],2:[60,40],3:[50,30,20]},
    flightSkins:'off',skinsFee:0,par3Skins:false,par3Fee:0,gender:'mixed',maxPlayers:0,regOpen:true,divisions:'none'},
  rounds:[tNewRound(0)],players:{},together:[],flights:null,flightKeys:null,prizes:{},playoff:{},pubResults:false}; }
function tNormalize(d){ const def=tDefault(d.name,d.year);
  // older tournaments: "skins" on/off became flight skins on every hole; the old entry fee was all prize money
  if(d.settings&&d.settings.flightSkins===undefined) d.settings.flightSkins=d.settings.skins?'all':'off';
  if(d.settings&&d.settings.prizeFee===undefined) d.settings.prizeFee=d.settings.entryFee||0;
  if(d.settings&&d.settings.skinsMoney===undefined) d.settings.skinsMoney=!!d.settings.purse;
  if(d.settings&&d.settings.overall===undefined) d.settings.overall=false;   // made before overall winners: unchanged (new ones start with Yes)
  for(const k in def) if(d[k]===undefined) d[k]=def[k];
  for(const k in def.settings) if(d.settings[k]===undefined) d.settings[k]=def.settings[k];
  while(d.rounds.length<d.settings.rounds) d.rounds.push(tNewRound(d.rounds.length));
  return d; }
const tD=()=>T.d, tS=()=>T.d.settings;
// TESTING: fill every empty hole of this round with a believable score for the golfer's handicap
// (par, plus bogeys spread to match the handicap, a few birdies and doubles). Holes already typed are kept.
function tFillTest(ri){ const r=T.d.rounds[ri], c=r.course; if(!c) return;
  const ps=tPlayers(ri), todo=ps.filter(p=>(r.scores[p.id]||[]).filter(v=>v>0).length<18);
  if(!todo.length) return;
  if(!confirm(`Fill the empty holes of ${todo.length} scorecard${todo.length>1?'s':''} in Round ${ri+1} with made-up scores?\n\nThis is for testing. Scores you already typed stay as they are.`)) return;
  const si=c.si&&c.si.length===18?c.si:Array.from({length:18},(_,h)=>h+1);   // stroke index (hardest holes get the extra strokes first)
  todo.forEach(p=>{ const ch=Math.max(0,Math.round(tCH(p,ri))), sc=(r.scores[p.id]||[]).slice(0,18);
    while(sc.length<18) sc.push(0);
    for(let h=0;h<18;h++){ if(+sc[h]>0) continue; const par=+c.pars[h]||4;
      let s=par+Math.floor(ch/18)+(si[h]<=ch%18?1:0);   // strokes the handicap gives on this hole
      const x=Math.random(); if(x<0.12) s-=1; else if(x>0.95) s+=2; else if(x>0.82) s+=1;   // a few birdies and doubles
      sc[h]=Math.max(par-2,Math.max(1,s)); }
    r.scores[p.id]=sc; });
  tSave(); tRender(); }
function tCH(p,ri){ if(p.index==null) return 0; const c=(T.d.rounds[ri]||T.d.rounds[0]).course;
  if(tS().hcpMethod==='course'&&c) return Math.round(p.index*c.slope/113+(c.rating-tPars(c)));
  return r1(p.index); }
// Everyone registered, in the order they registered; past the player limit they are on the waiting list
function tRoster(){ const max=+T.d.settings.maxPlayers||0;
  const list=Object.entries(T.d.players).map(([id,p])=>({...p,id})).sort((a,b)=>String(a.regAt||'~').localeCompare(String(b.regAt||'~'))||a.id.localeCompare(b.id));
  list.forEach((p,i)=>{ p.waiting=max>0&&i>=max; }); return list; }
function tPlayers(ri=0){ const field=new Set(tRoster().filter(p=>!p.waiting).map(p=>p.id));
  return Object.entries(T.d.players).filter(([id])=>field.has(id)).map(([id,p])=>({id,female:tGender(p.gender)==='F',name:p.name,index:p.index,ch:tCH(p,ri),chOverride:false,gcn:p.gcn,club:p.club,sub:(p.index==null?'—':showIndex(p.index))})); }
function tFlights(){
  const ps=tPlayers(0), P=Object.fromEntries(ps.map(p=>[p.id,p])), order=tGroupOrder();
  if(T.d.flights){
    const keys=T.d.flightKeys||T.d.flights.map(g=>{ const id=g.find(x=>T.d.players[x]); return id?tGroupsOf(id)[0]:order[0]; });   // older tournaments: no keys saved
    const f=T.d.flights.map((g,i)=>{ const a=g.filter(id=>P[id]&&tGroupsOf(id).includes(keys[i])); a.key=keys[i]; return a; });
    // golfers added (or whose division / gender changed) after the flights were set go to the last flight of their group
    ps.forEach(p=>tGroupsOf(p.id).forEach(k=>{ if(f.some(g=>g.key===k&&g.includes(p.id))) return;
      let j=-1; f.forEach((g,i)=>{ if(g.key===k) j=i; });
      if(j>=0) f[j].push(p.id); else { const a=[p.id]; a.key=k; let at=f.length; const ko=order.indexOf(k); f.forEach((g,i)=>{ if(order.indexOf(g.key)>ko&&at===f.length) at=i; }); f.splice(at,0,a); } }));
    return f.filter(g=>g.length); }
  return order.flatMap(k=>makeFlights(ps.filter(p=>tGroupsOf(p.id).includes(k))).map(a=>{ a.key=k; return a; }));
}
function tFreezeFlights(){ if(!T.d.flights){ const fl=tFlights(); T.d.flights=fl.map(g=>[...g]); T.d.flightKeys=fl.map(g=>g.key); } }
function tSetFlights(fl){ fl=fl.filter(g=>g.length); T.d.flights=fl.map(g=>[...g]); T.d.flightKeys=fl.map(g=>g.key); }
const tHasScores=()=>T.d.rounds.some(r=>Object.values(r.scores||{}).some(a=>(a||[]).some(v=>+v>0)));
function tResetFlights(){ T.d.flights=null; T.d.flightKeys=null; if(tHasScores()) tFreezeFlights(); }
function tRemakeFlights(){ if(!confirm('Re-make the flights by handicap? Any moves made by hand will be undone.')) return;
  tResetFlights(); tSave(); tRender(); }
// Move a golfer up (-1) or down (+1) to the next flight of the same group (same division, men's or Ladies)
function tMoveFlight(id,fi,d){ const f=tFlights(), k=f[fi]&&f[fi].key; let to=fi+d;
  while(to>=0&&to<f.length&&f[to].key!==k) to+=d;
  if(!k||to<0||to>=f.length||f[to].includes(id)) return;
  const a=f[fi].filter(x=>x!==id); a.key=k; f[fi]=a; f[to].push(id); tSetFlights(f); tSave(); tRender(); }
function tFlightsHTML(){
  const ps=tPlayers(0); if(!ps.length) return `<div class="card empty">Nobody is registered yet.<br><br><button class="btn big" onclick="tGo('players')">Go to Players</button></div>`;
  const P=Object.fromEntries(ps.map(p=>[p.id,p])), fl=tFlights(), names=tFlightNames(fl), mixed=tS().gender==='mixed', dv=tDivsOn();
  const canMove=(i,d)=>{ for(let j=i+d;j>=0&&j<fl.length;j+=d) if(fl[j].key===fl[i].key) return true; return false; };
  const card=(ids,fi)=>`<div class="card flight${flCls('T'+T.id+fi)}">${flHead('T'+T.id+fi,esc(names[fi]),ids.length)}<div class="fl-body">
    ${ids.map(id=>P[id]).filter(Boolean).sort((a,b)=>(a.index??99)-(b.index??99)||a.name.localeCompare(b.name)).map(p=>`<div class="fl-row"><span class="nm">${esc(p.name)}${dv&&tGroupsOf(p.id).length>1?' <span class="muted" style="font-size:.8rem">(2 divisions)</span>':''}</span><span class="muted">${p.sub}</span>
      <span class="noprint">${canMove(fi,-1)?`<button class="btn small ghost" onclick="tMoveFlight('${p.id}',${fi},-1)">▲</button>`:''}${canMove(fi,1)?` <button class="btn small ghost" onclick="tMoveFlight('${p.id}',${fi},1)">▼</button>`:''}</span></div>`).join('')}</div></div>`;
  const body=`<div class="flights">${fl.map(card).join('')}</div>`;
  return `<div class="row noprint" style="margin-bottom:16px"><p class="muted" style="flex:1;margin:0">Flights are made by handicap, lowest in Flight A${dv?', inside each division (Championship, Senior, Super Senior). A golfer in 2 divisions is in both':''}${mixed?'; women play in their own Ladies flights':''}.
      ${T.d.flights?'They are set: new players go to the last flight.':'They update by themselves as players register, until you move someone or scores are entered.'} Use ▲ ▼ to move a golfer to another flight.</p>
    <button class="btn ghost" onclick="tRemakeFlights()">Re-make Flights</button>
    <button class="btn" onclick="tPrint(T.d.name+' – Flights',document.querySelector('.flights').outerHTML)">Print</button></div>${body}`;
}
const tHole=(ri,id,h)=>{ const v=+((T.d.rounds[ri].scores[id]||[])[h]); return v>0?v:0; };
const tComplete=(ri,id)=>{ for(let h=0;h<18;h++) if(!tHole(ri,id,h)) return false; return true; };
const tGross=(ri,id)=>{ let t=0; for(let h=0;h<18;h++) t+=tHole(ri,id,h); return t; };
const tPar3s=ri=>{ const c=(T.d.rounds[ri]||{}).course; return c?c.pars.map((p,i)=>+p===3?i:-1).filter(i=>i>=0):[]; };
const tInSkins=id=>!!T.d.players[id]&&T.d.players[id].skins!==false;   // everyone is in skins unless taken out
function tRoundsPlayed(){ let k=0; T.d.rounds.slice(0,T.d.settings.rounds).forEach((r,i)=>{ if(Object.keys(r.scores).some(id=>tComplete(i,id))) k=i+1; }); return k; }

/* Results after round `upto` (1-based). Returns flights with rows, awards, playoff flags, skins. */
function tResults(upto){
  const s=tS(), P=Object.fromEntries(tPlayers(0).map(p=>[p.id,p])), fl=tFlights(), out={upto,flights:[],warnings:[],playoffs:[],par3:[],payouts:{}};
  const pct=s.pct[s.places]||[], split=s.purse&&s.tieRule==='split';
  const pay=(id,k,amt)=>{ if(!amt) return; const p=out.payouts[id]||(out.payouts[id]={name:P[id].name,prize:0,skins:0,par3:0,total:0}); p[k]+=amt; p.total+=amt; };
  const fNames=tFlightNames(fl);
  // card-off on the last round played: last 9, 6, 3, 1 (net uses that share of the handicap)
  const tb=(r,net)=>{ if(split) return []; const ri=upto-1, ch=r.rounds[ri]?r.rounds[ri].ch:0; const last=n=>{let t=0;for(let h=18-n;h<18;h++)t+=tHole(ri,r.id,h);return t;};
    return [[9,1/2],[6,1/3],[3,1/6],[1,1/18]].map(([n,f])=>Math.round((last(n)-(net?ch*f:0))*1000)/1000); };
  const order=(a,b)=>a.score-b.score||a.tb.reduce((d,v,i)=>d||v-b.tb[i],0);
  // One category (gross or net) sorted, with the playoff for 1st: the manager picks the winner; until then it is flagged
  const ranked=(fin,net,k,label,cat)=>{ const list=fin.map(r=>({id:r.id,score:net?r.totN:r.totG,tb:tb(r,net)})).sort(order);
    if(s.tieFirst==='playoff'&&list.length>1&&list[0].score===list[1].score){
      const tied=list.filter(x=>x.score===list[0].score), w=T.d.playoff[k];
      if(w&&tied.some(x=>x.id===w)){ const win=list.find(x=>x.id===w); win.tb=[-1e9]; list.sort(order); }
      else out.playoffs.push({key:k,flight:label,cat,ids:tied.map(x=>x.id),names:tied.map(x=>P[x.id].name)});
      tied.forEach(x=>{ if(x.id!==w) x.tb=[0,...x.tb]; });   // keep the card-off order among the others
    }
    return list; };
  // Pass 1: every golfer's rounds and totals, flight by flight
  const F=fl.map(ids=>{ const rows=ids.filter(id=>P[id]).map(id=>{
      const rs=[]; let tg=0,tn=0,done=0;
      for(let r=0;r<upto;r++){ if(tComplete(r,id)){ const g=tGross(r,id), ch=tCH(P[id],r); rs.push({gross:g,net:r1(g-ch),ch}); tg+=g; tn=r1(tn+g-ch); done++; } else rs.push(null); }
      return {id,name:P[id].name,gcn:P[id].gcn,index:P[id].index,rounds:rs,totG:done?tg:null,totN:done?tn:null,done,complete:done===upto};
    }); return {rows,fin:rows.filter(r=>r.complete&&upto>0)}; });
  // Overall winners: the whole field (women, and each division, have their own overall). Prizes are typed (no money).
  out.overall=[]; const noFlight=new Set();
  const om=s.overallMode||s.mode;   // overall by gross, net or both (can differ from the flights)
  if(s.overall&&upto>0){ const keys=[...new Set(fl.map(f=>f.key))], n=Math.min(3,Math.max(1,+s.overallPlaces||1)), share=om==='both'?0.5:1;
    keys.forEach(k=>{ const seen=new Set(), fin=[];
      fl.forEach((f,fi)=>{ if(f.key===k) F[fi].fin.forEach(r=>{ if(!seen.has(r.id)){ seen.add(r.id); fin.push(r); } }); });
      const name=tOverallName(k), cats=[];
      if(om!=='net') cats.push({key:'Gross',purse:100*share,list:ranked(fin,false,'O|'+k+'|Gross',name,'Gross')});
      if(om!=='gross') cats.push({key:'Net',purse:100*share,list:ranked(fin,true,'O|'+k+'|Net',name,'Net')});
      const awards=awardPlaces(cats,n,s.pct[n]||[100]).map(a=>({...a,amount:0,name:P[a.id].name,prize:(((T.d.prizes['O|'+k])||{})[a.cat]||{})[a.placeNum]||''}));
      if(!s.overallAlsoFlight) awards.forEach(a=>noFlight.add(k+'|'+a.id));
      out.overall.push({key:k,name,awards}); }); }
  // Pass 2: flight prizes (overall winners left out unless they may win both) and flight skins
  fl.forEach((ids,fi)=>{
    const name=fNames[fi], rows=F[fi].rows, fin=F[fi].fin.filter(r=>!noFlight.has(ids.key+'|'+r.id));
    const payers=ids.filter(id=>P[id]&&tPrimaryGroup(id)===ids.key).length, purse=s.purse?(+s.prizeFee||0)*payers:0, share=s.mode==='both'?0.5:1, cats=[];
    const mk=(key,net)=>{ cats.push({key,purse:s.purse?purse*share:100*share,list:ranked(fin,net,fi+'|'+key,name,key)}); };   // without a purse, the % still decide which prize comes first
    if(s.mode!=='net') mk('Gross',false);
    if(s.mode!=='gross') mk('Net',true);
    const awards=awardPlaces(cats,s.places,pct).map(a=>({...a,amount:s.purse?a.amount:0,name:P[a.id].name,prize:((T.d.prizes[fi]||{})[a.cat]||{})[a.placeNum]||''}));
    awards.forEach(a=>pay(a.id,'prize',a.amount));
    // flight skins: gross, inside the flight, each round, only golfers who are in skins (par 3s skipped if chosen)
    const skins=[];
    if(s.flightSkins&&s.flightSkins!=='off') for(let r=0;r<upto;r++){ const holes=[], sp=ids.filter(id=>tInSkins(id)&&tPrimaryGroup(id)===ids.key), skip=new Set(s.flightSkins==='nopar3'?tPar3s(r):[]);
      for(let h=0;h<18;h++){ if(skip.has(h)) continue; const hs=sp.map(id=>({id,v:tHole(r,id,h)})).filter(x=>x.v>0); if(!hs.length) continue;
        const low=Math.min(...hs.map(x=>x.v)), at=hs.filter(x=>x.v===low); if(at.length===1) holes.push({hole:h+1,low,id:at[0].id,name:P[at[0].id].name}); }
      const pot=s.skinsMoney?tSkTotal()/(+s.rounds||1)*sp.length:0, value=holes.length?pot/holes.length:0; holes.forEach(o=>pay(o.id,'skins',value));
      skins.push({round:r+1,holes,value,pot,players:sp.length}); }
    out.flights.push({name,rows,awards,purse,skins});
  });
  // par 3 skins: the whole field, every par 3 of every round. In a tournament all the money must be won:
  // the whole par 3 pot is split equally among the par 3 skins won outright (a tie = no skin, nothing carries).
  // If, at the end, nobody won a single par 3 skin, the pot is split among the golfers tied for low on the last par 3.
  if(s.par3Skins){ const all=Object.keys(P).filter(tInSkins), base=s.skinsMoney?(tP3Count()?tP3Total()/tP3Count():0)*all.length:0; let total=0;
    for(let r=0;r<upto;r++) tPar3s(r).forEach(h=>{ total+=base;
      const hs=all.map(id=>({id,v:tHole(r,id,h)})).filter(x=>x.v>0); let low=null,winner=null,tied=0,at=[];
      if(hs.length){ low=Math.min(...hs.map(x=>x.v)); at=hs.filter(x=>x.v===low).map(x=>x.id); tied=at.length; if(tied===1) winner=at[0]; }
      out.par3.push({round:r+1,hole:h+1,base,carryIn:0,pot:null,worth:1,low,tied,winner,at,name:winner?P[winner].name:null}); });
    const wins=out.par3.filter(p=>p.winner), value=wins.length?total/wins.length:0;
    wins.forEach(p=>{ p.pot=s.skinsMoney?value:null; pay(p.winner,'par3',value); });
    out.par3Pot=total; out.par3Value=value; out.par3Left=0; out.par3LeftSkins=0;
    if(!wins.length&&total){ const last=[...out.par3].reverse().find(p=>p.tied>1);
      if(upto===s.rounds&&last){ const each=total/last.tied; last.at.forEach(id=>pay(id,'par3',each)); out.par3Split={round:last.round,hole:last.hole,names:last.at.map(id=>P[id].name),each}; }
      else out.par3Left=total; } }
  return out;
}

/* =====================================================================================
   SERVER
   ===================================================================================== */
async function tLoadList(){ const {data,error}=await sb.rpc('tourn_list'); if(error) throw error; T.list=data; return data; }
async function tOpen(id,code){ T.codeOpen=false;
  const {data,error}=await sb.rpc('tourn_open',{tid:id,code:code||''});
  if(error) return {error};
  T.id=id; T.code=code||''; T.ver=data.version; T.meta=data; T.d=tNormalize(data.data&&data.data.settings?data.data:tDefault(data.name,data.year));
  // players live in their own table (the pro shop adds them too); older tournaments kept them inside
  const old=T.d.players||{}, reg={}; (data.players||[]).forEach(x=>{ reg[x.pid]={...x.data,regAt:x.regAt}; });
  T.d.players={...reg}; Object.keys(old).forEach(k=>{ if(!reg[k]){ T.d.players[k]={...old[k],regAt:old[k].regAt||new Date(0).toISOString()}; tPSet(k); } });
  T.d.name=data.name; T.d.year=data.year; T.dir=null; T.scoreId=null; T.sel=null; T.pick=[]; T.round=Math.max(0,tRoundsPlayed()-1);
  return {data};
}
function tSave(){ T.dirty=true; setStatus('Saving…'); clearTimeout(T.timer); T.timer=setTimeout(tFlush,800); }
async function tFlush(){
  clearTimeout(T.timer); if(!T.id) return true;
  if(T.saving){ T.again=true; return; }
  T.saving=true; T.dirty=false;
  const {data,error}=await sb.rpc('tourn_save',{tid:T.id,code:T.code,tdata:{...T.d,players:{}},ver:T.ver});
  T.saving=false;
  if(error){
    if(/conflict/i.test(error.message)){ alert('Someone else just changed this tournament on another computer. It will now reload with their changes. Please check your last change.'); const id=T.id,c=T.code; await tOpen(id,c); return tRender(); }
    T.dirty=true; console.error(error); setStatus('⚠ NOT SAVED – check internet','bad'); T.timer=setTimeout(tFlush,5000); return false; }
  T.ver=data; if(T.again){ T.again=false; return tFlush(); }
  if(!T.dirty) setStatus('✓ Saved','ok'); return true;
}
// One player saved straight away (the pro shop may be registering others at the same time)
async function tPSet(id){ const p=T.d.players[id]; if(!p) return; const {regAt,...data}=p;
  const {error}=await sb.rpc('tplayers_set',{tid:T.id,code:T.code||'',p:id,pdata:data});
  if(error){ console.error(error); alert('Could not save '+p.name+'. Please check the internet.'); } }
async function tPDel(id){ const {error}=await sb.rpc('tplayers_del',{tid:T.id,code:T.code||'',p:id});
  if(error){ console.error(error); alert('Could not remove the player. Please check the internet.'); } }
const tCanon=o=>Object.keys(o).sort().map(k=>k+'='+JSON.stringify(o[k],Object.keys(o[k]||{}).sort())).join('|');
// Every 15 seconds: pick up players the pro shop registered (or changed) on their computer
async function tRefreshPlayers(){
  if(!T.id||T.view!=='t'||!T.d||document.hidden) return;
  const {data,error}=await sb.rpc('tplayers_list',{tid:T.id,code:T.code||''}); if(error||!T.id) return;
  const next={}; data.forEach(x=>{ next[x.pid]={...x.data,regAt:x.regAt}; });
  if(tCanon(next)===tCanon(T.d.players)) return;
  T.d.players=next; tAutoDraw();
  if(T.tab==='scores') return;                                       // never disturb score entry
  const a=document.activeElement; if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.id!=='tdq') return;   // typing in a box
  const q=a&&a.id==='tdq'?a.selectionStart:null, y=window.scrollY; tRender(); window.scrollTo(0,y);
  if(q!=null){ const e=document.getElementById('tdq'); if(e){ e.focus(); e.setSelectionRange(q,q); } } }
setInterval(tRefreshPlayers,15000);
async function tLoadDir(){ const {data,error}=await sb.rpc('tourn_directory',{tid:T.id,code:T.code}); if(error){ console.error(error); T.dir=[]; } else T.dir=data||[]; if(T.tab==='players') tRender(); }

/* =====================================================================================
   SCREENS
   ===================================================================================== */
const T_TABS=[['setup','1. Setup'],['players','2. Players'],['flights','3. Flights'],['draw','4. Draw & Tee Times'],['scores','5. Scores'],['results','6. Results']];
function tNav(){
  const n=document.getElementById('nav'); n.style.display='';
  const areas=T.manager?'':`<span class="areas"><button class="area" onclick="goArea('home')">🏠 Menu</button>${T.view==='list'?'':'<button class="area" onclick="tToList()">◀ All tournaments</button>'}</span>`;
  if(T.view==='list'){ n.innerHTML=areas; return; }
  n.innerHTML=areas+T_TABS.map(([k,l])=>`<button class="${T.tab===k?'on':''}" onclick="tGo('${k}')">${l}</button>`).join('')
    +(T.manager?`<button onclick="tClose()" style="margin-left:auto">✕ Close Tournament</button>`:'');
}
function tGo(k){ T.tab=k; T.sel=null; tRender(); window.scrollTo(0,0); }
function tRender(){
  tNav();
  const hi=document.getElementById('hdrInfo');
  if(T.view==='list'){ document.querySelector('header h1').textContent='⛳ '+league.name; hi.textContent='Tournaments'; app().innerHTML=tListHTML(); return; }
  document.querySelector('header h1').textContent='🏆 '+T.d.name+(T.d.year?' '+T.d.year:'');
  hi.textContent=`${tPlayers(0).length} players · ${T.d.settings.rounds} round${T.d.settings.rounds>1?'s':''}`;
  app().innerHTML={setup:tSetupHTML,players:tPlayersHTML,flights:tFlightsHTML,draw:tDrawHTML,scores:tScoresHTML,results:tResultsHTML}[T.tab]();
  if(T.tab==='scores'){ const ins=[...document.querySelectorAll('.card-grid input')]; const e=ins.find(i=>!i.value); if(e) e.focus(); }
}

/* ---------- list (league admin) ---------- */
async function tToList(){ if(T.dirty) await tFlush(); state.area='tourn'; T.view='list'; T.id=null; T.list=null; tRender();
  try{ await tLoadList(); }catch(e){ console.error(e); } if(state.area==='tourn'&&T.view==='list') tRender(); }
function tListHTML(){
  if(!T.list) return '<div class="card empty">Loading…</div>';
  const arch=new Set(tArchived()), all=T.list.filter(t=>t.mine), mine=all.filter(t=>!arch.has(t.id)), old=all.filter(t=>arch.has(t.id));
  const btn=t=>`<div class="row" style="align-items:center;margin-bottom:10px">
        <button class="btn big ghost" style="flex:1;text-align:left" onclick="tAskMine('${t.id}')">🏆 ${esc(t.name)} <span class="muted">${t.year||''}</span></button></div>`;
  return `<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🏆 Tournaments</h2>
      <button class="btn big" onclick="tNewForm()">+ New Tournament</button></div><br>
    <div id="tnew"></div>
    ${mine.length?`<div class="card tlist">${mine.map(btn).join('')}</div>`
      :`<div class="card empty">${old.length?'No current tournaments.':'No tournaments yet.'} Press <b>+ New Tournament</b> to start one.</div>`}
    ${old.length?`<details class="card" style="padding:14px 20px"><summary style="cursor:pointer;font-weight:700">🗄 Archived tournaments (${old.length})</summary>
      <div class="tlist" style="margin-top:12px">${old.map(btn).join('')}</div>
      <p class="muted" style="margin:0">Open one and press <b>Bring back</b> (at the bottom of 1. Setup) to make it a current tournament again.</p></details>`:''}
    <p class="muted">Each tournament has its own access code. Anyone opening a tournament from this list types its code.</p>`;
}
function tNewForm(name,year,fromId){
  const y=year||new Date().getFullYear()+(new Date().getMonth()>9?1:0);
  document.getElementById('tnew').innerHTML=`<div class="card"><h3>${fromId?'Run again':'New tournament'}</h3><div class="row">
    <div style="flex:2;min-width:240px"><label>Tournament name</label><input id="tnName" style="width:100%" value="${esc(name||'')}" placeholder="e.g. Club Championship"></div>
    <div><label>Year</label><input id="tnYear" type="number" style="width:130px" value="${y}"></div>
    <div><label>Access code for this tournament</label><span class="pwwrap"><input id="tnCode" type="password" style="width:260px;padding-right:64px" autocomplete="off"><button type="button" class="eye" onclick="togglePw(this)">👁</button></span></div></div>
    <p class="muted">The tournament manager types the access code to open this tournament. You can use the same code for every tournament, or a different one.</p>
    <button class="btn big" onclick="tCreate(${fromId?`'${fromId}'`:'null'})">${fromId?'Create '+esc(name||'')+' '+y:'Create Tournament'}</button></div>`;
  document.getElementById(name?'tnCode':'tnName').focus();
}
async function tCreate(fromId){
  const name=document.getElementById('tnName').value.trim(), year=+document.getElementById('tnYear').value||null, code=document.getElementById('tnCode').value.trim();
  if(!name) return alert('Please type a name for the tournament.');
  if(code.length<4) return alert('Please choose an access code of at least 4 characters.');
  let data=tDefault(name,year);
  if(fromId){ const r=await sb.rpc('tourn_open',{tid:fromId,code:''}); if(r.error) return alert('Could not read last year\'s tournament.');
    const old=tNormalize(r.data.data);
    data={...tDefault(name,year),settings:JSON.parse(JSON.stringify(old.settings)),prizes:JSON.parse(JSON.stringify(old.prizes||{})),
      rounds:old.rounds.map((x,i)=>({...tNewRound(i),course:x.course,draw:{...tNewRound(i).draw,mode:x.draw.mode,size:x.draw.size,first:x.draw.first,interval:x.draw.interval,order:x.draw.order,best:x.draw.best}}))}; }
  const {data:id,error}=await sb.rpc('tourn_create',{lid:league.id,tname:name,tyear:year,code,tdata:data});
  if(error){ console.error(error); return alert('Could not create the tournament. Please check the internet.'); }
  await tOpenMine(id);
}
async function tOpenMine(id){ app().innerHTML='<div class="card empty">Opening…</div>';
  const r=await tOpen(id,''); if(r.error) return alert('Could not open the tournament.');
  T.view='t'; T.tab='setup'; tRender(); }

// League admin: opening a tournament from the list asks for that tournament's access code every time
function tAskMine(id,msg){ const t=(T.list||[]).find(x=>x.id===id)||{name:'Tournament'};
  app().innerHTML=`<div class="card" style="max-width:560px;margin:30px auto"><h2 style="margin-top:0">🔒 ${esc(t.name)} ${t.year||''}</h2>
    ${msg?`<p style="color:var(--red);font-weight:700">${esc(msg)}</p>`:''}
    <label>Access code</label><span class="pwwrap"><input id="tcode" type="password" style="width:100%;padding-right:64px;font-size:1.3rem;margin-bottom:12px" autocomplete="off" placeholder="Type this tournament's access code" onkeydown="if(event.key==='Enter')tMineOpen('${id}')"><button type="button" class="eye" onclick="togglePw(this)">👁</button></span>
    <button class="btn big" style="width:100%;margin-bottom:10px" onclick="tMineOpen('${id}')">Open Tournament</button>
    <div style="display:flex;gap:10px">
      <button class="btn ghost" style="flex:1" onclick="tToList()">◀ All tournaments</button>
      <button class="btn ghost" style="flex:1" onclick="tForgotMine('${id}')">Forgot access code?</button></div></div>`;
  document.getElementById('tcode').focus(); }
async function tMineOpen(id){ const code=document.getElementById('tcode').value.trim(); if(!code) return;
  const {data,error}=await sb.rpc('tourn_code_check',{tid:id,code});
  if(error) return tAskMine(id,'Could not connect. Please check the internet.');
  if(!data) return tAskMine(id,'That access code is not right.');
  tOpenMine(id); }
// Forgot: the League Admin login password opens it; then the code can be changed in 1. Setup
function tForgotMine(id,msg){ const t=(T.list||[]).find(x=>x.id===id)||{name:'Tournament'};
  app().innerHTML=`<div class="card" style="max-width:560px;margin:30px auto"><h2 style="margin-top:0">Forgot the access code?</h2>
    <p class="muted">Type the Score Flight Admin login password (the one used to sign in to this program). ${esc(t.name)} will open, and you can set a new access code at the bottom of <b>1. Setup</b>.</p>
    ${msg?`<p style="color:var(--red);font-weight:700">${esc(msg)}</p>`:''}
    <label>Score Flight Admin login password</label><input id="tlp" type="password" autocomplete="off" style="width:100%;font-size:1.3rem;margin-bottom:12px" onkeydown="if(event.key==='Enter')tForgotCheck('${id}')">
    <button class="btn big" style="width:100%;margin-bottom:10px" onclick="tForgotCheck('${id}')">Next</button>
    <button class="btn ghost" style="width:100%" onclick="tAskMine('${id}')">◀ Back</button></div>`;
  document.getElementById('tlp').focus(); }
async function tForgotCheck(id){ const pw=document.getElementById('tlp').value; if(!pw) return;
  const {data:{user}}=await sb.auth.getUser(); if(!user) return location.reload();
  const {error}=await sb.auth.signInWithPassword({email:user.email,password:pw});
  if(error) return tForgotMine(id,'That login password is not right.');
  await tOpenMine(id); T.codeOpen=true; tRender(); }

/* ---------- tournament manager: open with an access code (from the start screen) ---------- */
async function showTournamentPicker(){
  signedOutLook(); app().innerHTML=box('<p class="muted">Loading…</p>');
  let ls; try{ ls=await tLoadList(); }catch(e){ app().innerHTML=box('<p>Could not reach the database. Please check the internet.</p><button class="btn big" onclick="showTournamentPicker()">Try Again</button>'); return; }
  app().innerHTML=box(`<h2 style="margin-top:0">🏆 Open a Tournament</h2>
    ${ls.length?ls.map(t=>`<button class="btn big ghost" style="width:100%;margin-bottom:10px;text-align:left" onclick="tAskCode('${t.id}')">🏆 ${esc(t.name)} ${t.year||''}<br><small class="muted" style="font-weight:400">${esc(t.league)}</small></button>`).join(''):'<p class="muted">No tournaments yet.</p>'}
    <br><button class="btn ghost" onclick="showStart()">◀ Back</button>`);
}
function tAskCode(id,msg){ const t=T.list.find(x=>x.id===id);
  app().innerHTML=box(`<h2 style="margin-top:0">🏆 ${esc(t.name)} ${t.year||''}</h2>${msg?`<div class="warn">${esc(msg)}</div>`:''}
    <label>Access code</label><span class="pwwrap"><input id="tcode" type="password" style="width:100%;padding-right:64px" autocomplete="off" onkeydown="if(event.key==='Enter')tManagerOpen('${id}')"><button type="button" class="eye" onclick="togglePw(this)">👁</button></span><br>
    <button class="btn big" style="width:100%" onclick="tManagerOpen('${id}')">Open Tournament</button><br><br>
    <button class="btn ghost" onclick="showTournamentPicker()">◀ Back</button>`);
  document.getElementById('tcode').focus(); }
async function tManagerOpen(id){ const code=document.getElementById('tcode').value.trim(); if(!code) return;
  const r=await tOpen(id,code); if(r.error) return tAskCode(id,/wrong code/i.test(r.error.message)?'That access code is not right.':'Could not connect. Please check the internet.');
  T.manager=true; T.view='t'; T.tab='setup'; state.area='tourn'; tRender(); }
async function tClose(){ if(T.dirty) await tFlush(); T.id=null; T.d=null; T.manager=false; T.code=null; state.area='league'; showStart(); }

/* ---------- 1. Setup ---------- */
function tSetupHTML(){
  const d=T.d, s=d.settings, courses=tCourses(), own=tOwnsCourses(), cur=r=>r.course?courses.find(c=>c.name===r.course.name):null;
  const seg=(opts,cur,fn)=>`<div class="seg">${opts.map(([v,l])=>`<button class="${String(cur)===String(v)?'on':''}" onclick="${fn}('${v}')">${l}</button>`).join('')}</div>`;
  const pctRow=s.pct[s.places].map((p,i)=>`<div><label>${ordinal(i+1)} place %</label><input type="number" min="0" max="100" value="${p}" style="width:120px" onchange="tSetPct(${i},this.value)"></div>`).join('');
  return `<h2 style="margin-top:0">Tournament</h2><div class="card"><div class="row">
      <div style="flex:2;min-width:240px"><label>Name</label><input value="${esc(d.name)}" style="width:100%" onchange="tSetTop('name',this.value)"></div>
      <div><label>Year</label><input type="number" value="${d.year||''}" style="width:130px" onchange="tSetTop('year',this.value)"></div></div></div>
    <h2>Registration</h2><div class="card">
      <label>Who can play</label>${seg([['mixed','Men &amp; women'],['men','Men only'],['women','Women only']],s.gender||'mixed',"tSetS.bind(null,'gender')")}
      <p class="muted">${(s.gender||'mixed')==='mixed'?'Women have their own flight (Ladies) with their own prizes and skins, and play together, last in the draw (a woman who asks to play with a man goes in his group).':'Only '+(s.gender==='men'?'men':'women')+' can be registered.'}</p>
      <div class="row"><div><label>Maximum players</label><input type="number" min="0" step="1" value="${s.maxPlayers||''}" placeholder="No limit" style="width:150px" onchange="tSetMax(this.value)"></div>
        <div><label>Registration</label>${seg([['on','Open'],['off','Closed']],s.regOpen===false?'off':'on',"tSetB.bind(null,'regOpen')")}</div></div>
      <p class="muted" style="margin-bottom:0">${tRegSummary()}. Past the maximum, players go on a waiting list; when someone is removed, the first one waiting moves in. The pro shop registers players on the Pro Shop page.</p></div>
    <h2>Rounds</h2><div class="card"><label>Number of rounds</label>${seg([[1,'1 round'],[2,'2 rounds'],[3,'3 rounds'],[4,'4 rounds']],s.rounds,'tSetRounds')}<br>
      ${d.rounds.slice(0,s.rounds).map((r,i)=>`<div class="row" style="margin-bottom:12px"><div style="padding-bottom:14px;font-weight:800;width:90px">Round ${i+1}</div>
        <div><label>Date</label><input type="date" value="${r.date||''}" onchange="tSetRound(${i},'date',this.value)" style="width:200px"></div>
        <div style="flex:1;min-width:240px"><label>Course</label><select style="width:100%" onchange="tSetRound(${i},'course',this.value)">
          <option value="">— choose —</option>${courses.map((c,ci)=>`<option value="${ci}" ${r.course&&r.course.name===c.name?'selected':''}>${esc(c.name)} (par ${tPars(c)})</option>`).join('')}${own?'<option value="new">+ Add a new course…</option>':''}</select></div>
        ${own&&cur(r)?`<div><button class="btn ghost" onclick="editCourse('${cur(r).id}',${i})">Edit Course</button></div>`:''}</div>`).join('')}
      ${own?(state.editCourse?'':`<button class="btn big" onclick="editCourse(null)">+ Add Course</button>`):courses.length?'':'<p class="muted">No courses yet. Ask the league admin to add one.</p>'}</div>
    ${own&&state.editCourse?courseForm(state.editCourse):''}
    <h2>Divisions</h2><div class="card">
      ${seg([['none','No divisions'],['champ','Championship · Senior · Super Senior']],s.divisions||'none','tSetDivisions')}
      <p class="muted" style="margin-bottom:0">${tDivsOn()?'Each golfer picks 1 or 2 divisions when registering (the pro shop asks). Each division has its own flights by handicap, prizes and results. A golfer in 2 divisions plays the same rounds and can win in both; his prize money and flight skins are counted in his first division.'+(s.gender==='mixed'?' Women have their own Ladies divisions.':''):'All golfers play together, in flights by handicap.'}</p></div>
    <h2>Play with a friend</h2><div class="card">
      ${seg([['yes','Allowed'],['no','Not allowed']],tPartnersOn()?'yes':'no','tSetPartners')}
      <p class="muted" style="margin-bottom:0">${tPartnersOn()?'When registering, a golfer can ask to play with someone (the <b>Plays with</b> column). The draw puts them in the same group.':'Golfers can\'t ask to play with someone. The <b>Plays with</b> column is hidden and the draw ignores any requests already made.'}</p></div>
    <h2>Scoring</h2><div class="card">
      <label>Prizes for</label>${seg([['gross','Gross only'],['net','Net only'],['both','Gross & Net']],s.mode,"tSetS.bind(null,'mode')")}
      ${s.mode==='both'?'<p class="muted">A golfer can only win one prize: he gets the better one.</p>':'<br>'}
      <label>Places in each flight</label>${seg([[1,'1 place'],[2,'2 places'],[3,'3 places']],s.places,"tSetS.bind(null,'places')")}<br>
      <label>Overall winner</label><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">${seg([['off','No'],['on','Yes']],s.overall?'on':'off',"tSetB.bind(null,'overall')")}
        ${s.overall?seg([['gross','Gross'],['net','Net'],['both','Gross & Net']],s.overallMode||s.mode,"tSetS.bind(null,'overallMode')"):''}</div>
      ${s.overall?`<br><label>Overall places</label>${seg([[1,'1 place'],[2,'2 places'],[3,'3 places']],s.overallPlaces||1,"tSetS.bind(null,'overallPlaces')")}
      <br><label>Overall winners can also win in their flight</label>${seg([['off','No'],['on','Yes']],s.overallAlsoFlight?'on':'off',"tSetB.bind(null,'overallAlsoFlight')")}
      <p class="muted">The best ${(s.overallMode||s.mode)==='both'?'gross and net ':(s.overallMode||s.mode)==='net'?'net ':'gross '}scores of the whole field${tDivsOn()||(s.gender||'mixed')==='mixed'?' (women and each division have their own overall)':''}. ${s.overallAlsoFlight?'An overall winner can also win a prize in his flight.':'An overall winner does not win a flight prize: the next golfers in his flight move up.'} Type the overall prizes on the Results page.</p>`:'<br>'}
      <label>Handicaps</label>${seg([['index','Golf Canada index (with decimals)'],['course','Course handicap (slope & rating)']],s.hcpMethod,"tSetS.bind(null,'hcpMethod')")}
      <p class="muted">Each golfer's handicap stays the same for every round.</p>
      <label>Ties for 1st place</label>${seg([['cardoff','Card-off (last 9, 6, 3, 1)'],['playoff','Playoff']],s.tieFirst,"tSetS.bind(null,'tieFirst')")}
      <p class="muted">${s.tieFirst==='playoff'?'When golfers tie for 1st, the Results page says "Playoff needed" and you tap the winner.':'Ties for 1st are broken on the last round: last 9, 6, 3, then the 18th (net uses the same share of the handicap).'}</p>
      ${s.purse?`<label>Ties for other prizes</label>${seg([['cardoff','Card-off (last 9, 6, 3, 1)'],['split','Split the money']],s.tieRule||'cardoff',"tSetS.bind(null,'tieRule')")}
      <p class="muted" style="margin-bottom:0">${(s.tieRule||'cardoff')==='cardoff'?'Ties are broken on the last 9, 6, 3, then the 18th. Only if still tied is the money split.':'Tied golfers share the prize money for the places they cover equally.'}</p>`
      :'<p class="muted" style="margin-bottom:0">Other ties use the card-off (donated prizes can\'t be split).</p>'}</div>
    <h2>Skins</h2><div class="card">
      <label>Flight skins</label>${seg([['off','Off'],['all','All holes'],['nopar3','No par 3s']],s.flightSkins||'off',"tSetS.bind(null,'flightSkins')")}
      <p class="muted">Gross skins inside each flight, each round. A tie means nobody wins the hole.${s.flightSkins==='nopar3'?' The par 3s are skipped (like the men\'s league).':''}</p>
      <label>Par 3 skins</label>${seg([['off','Off'],['on','On']],s.par3Skins?'on':'off',"tSetB.bind(null,'par3Skins')")}
      <p class="muted" style="margin-bottom:0">Each par 3 is a skin for the whole field (all flights). A tie means no skin. All the par 3 money is won: at the end, the whole par 3 pot is split equally among the par 3 skins won outright. If nobody wins a single one, it is split among the golfers tied for low on the last par 3.
        ${s.flightSkins!=='off'||s.par3Skins?'<br>Everyone is in skins; untick a golfer on the Players page to take him out.':''}</p></div>
    ${(()=>{ const fsOn=s.flightSkins&&s.flightSkins!=='off', skOn=fsOn||s.par3Skins, skM=skOn&&s.skinsMoney, n=s.rounds;
      let h=`<h2>Money</h2><div class="card"><label>Stroke play prizes</label>${seg([['off','Donated prizes (no money)'],['on','Money prizes']],s.purse?'on':'off','tSetPurse')}
        ${skOn?`<br><label>Skins</label>${seg([['off','For fun (no money)'],['on','Money']],s.skinsMoney?'on':'off',"tSetB.bind(null,'skinsMoney')")}`:''}`;
      if(!s.purse&&!skM) return h+`<p class="muted" style="margin-bottom:0">No money anywhere. Type the donated prizes on the Results page; they print with the results.${skOn?' Skins winners are still listed.':''}</p></div>`;
      const p3n=d.rounds.slice(0,n).reduce((a,r)=>a+(r.course?r.course.pars.filter(x=>+x===3).length:4),0);
      const used=(s.purse?(+s.prizeFee||0):0)+(skM&&fsOn?tSkTotal():0)+(skM&&s.par3Skins?tP3Total():0), left=(+s.entryFee||0)-used;
      const parts=[]; if(s.purse) parts.push(`${money(+s.prizeFee||0)} gross &amp; net prizes`); if(skM&&fsOn) parts.push(`${money(tSkTotal())} flight skins`); if(skM&&s.par3Skins) parts.push(`${money(tP3Total())} par 3 skins`);
      const who=s.purse?'Each golfer pays':'Each golfer in skins pays';
      return h+`<br><div class="mgrid"><div><label>${s.purse?'Entry fee per golfer ($)':'Skins fee per golfer ($)'}</label><input type="number" min="0" step="1" value="${s.entryFee||0}" onchange="tSetNum('entryFee',this.value)"><div class="mnote"></div></div>
          ${s.purse?`<div><label>Gross &amp; net prizes ($)</label><input type="number" min="0" step="0.5" value="${s.prizeFee||0}" onchange="tSetNum('prizeFee',this.value)"><div class="mnote"></div></div>`:''}
          ${skM&&fsOn?`<div><label>Flight skins${n>1?', whole tournament':''} ($)</label><input type="number" min="0" step="1" value="${tSkTotal()}" onchange="tSetNum('skinsTotal',this.value)"><div class="mnote">${n>1?`= ${money(tSkTotal()/n)} each round`:''}</div></div>`:''}
          ${skM&&s.par3Skins?`<div><label>Par 3 skins${n>1?', whole tournament':''} ($)</label><input type="number" min="0" step="1" value="${tP3Total()}" onchange="tSetNum('par3Total',this.value)"><div class="mnote">${p3n} par 3s${n>1?' over '+n+' rounds':''}, all the money is won</div></div>`:''}</div>
          <p style="margin-bottom:0">${who} <b>${money(+s.entryFee||0)}</b>: ${parts.join(' + ')} = <b>${money(used)}</b> paid out.
            ${left>0.004?`<b>${money(left)}</b> is not paid out (kept by the club).`:left<-0.004?`<b style="color:var(--red)">That's ${money(-left)} more than the ${s.purse?'entry':'skins'} fee.</b>`:''}</p>
          ${s.purse&&skM?'<p class="muted" style="margin-bottom:0">Golfers who are not in skins pay only the prize part.</p>':''}
          ${!s.purse?'<p class="muted" style="margin-bottom:0">Stroke play prizes are donated: type them on the Results page. Golfers who are not in skins pay nothing extra.</p>':''}
          ${s.purse?`<br><label>Percentage for each place (must add up to 100)</label><div class="row">${pctRow}</div>`:''}
          <p class="muted" style="margin-bottom:0">${s.purse?'Prizes'+(skM&&fsOn?' and flight skins':''):'Flight skins'} are paid inside each flight, from that flight's own golfers${s.purse&&s.mode==='both'?'; prize money is split 50/50 between gross and net':''}.</p></div>`; })()}
    <h2>Access code</h2><div class="card">${T.codeOpen
      ?`<p class="muted" style="margin-top:0">Type the new code. The tournament manager will need it to open this tournament.</p>
      <div class="row"><div><label>New access code</label><span class="pwwrap"><input id="tNewCode" type="password" style="width:260px;padding-right:64px" autocomplete="off"><button type="button" class="eye" onclick="togglePw(this)">👁</button></span></div>
      <button class="btn big" onclick="tChangeCode()">Save New Code</button><button class="btn ghost" onclick="T.codeOpen=false;tRender()">Cancel</button></div>`
      :`<div class="row" style="align-items:center;justify-content:space-between"><div><b>✓ Access code is set.</b> <span class="muted">Forgotten or shared by mistake? You can change it.</span></div>
      <button class="btn ghost" onclick="T.codeOpen=true;tRender();document.getElementById('tNewCode').focus()">Change code</button></div>`}</div>
    ${T.meta.owner&&!T.manager?(tArchived().includes(T.id)
      ?`<h2>🗄 Archived</h2><div class="card"><p style="margin-top:0">This tournament is archived: it is out of the way in the tournament list and not in the pro shop.</p><button class="btn" onclick="tArchive(false)">Bring back</button></div>`
      :`<h2>🗄 Archive</h2><div class="card"><p class="muted" style="margin-top:0">When the tournament is over: put it away in "Archived tournaments" at the bottom of the list. Nothing is deleted and you can bring it back any time.</p><button class="btn ghost" onclick="tArchive(true)">🗄 Archive this tournament</button></div>`)
      +`<h2>Delete</h2><div class="card"><button class="btn danger" onclick="tDelete()">Delete this tournament</button></div>`:''}`;
}
function tSetTop(k,v){ if(k==='name'){ v=v.trim(); if(!v) return tRender(); T.d.name=v; } else T.d.year=+v||null; tSave(); tRender(); }
function tSetRounds(n){ n=+n; const s=T.d.settings;
  if(n<s.rounds && T.d.rounds.slice(n,s.rounds).some(r=>Object.keys(r.scores).length) && !confirm('Rounds with scores will be removed. Continue?')) return;
  s.rounds=n; while(T.d.rounds.length<n) T.d.rounds.push(tNewRound(T.d.rounds.length)); T.d.rounds=T.d.rounds.slice(0,Math.max(n,1));
  if(T.round>=n) T.round=n-1; tSave(); tRender(); }
// Courses: one list for the club, shared by the league and every tournament. The club's admin can add to it here; someone with only an access code cannot.
const tOwnsCourses=()=>!!(T.meta&&T.meta.owner&&!T.manager&&db);
const tCourses=()=>tOwnsCourses()?db.courses:T.meta.courses||[];
const tCourseCopy=c=>c?JSON.parse(JSON.stringify({name:c.name,pars:c.pars,slope:c.slope,rating:c.rating})):null;   // a round keeps its own copy
// after Save Course: a new course goes in the round that asked for it (or every round without one); an edited course is updated in this tournament's rounds
function tCourseSaved(c,was){ const n=T.d.settings.rounds, at=state.courseRound;
  T.d.rounds.forEach((r,i)=>{ if(was!=null?(r.course&&r.course.name===was):i<n&&(at>=0?i===at:!r.course)) r.course=tCourseCopy(c); }); tSave(); }
function tSetRound(i,k,v){ const r=T.d.rounds[i]; if(k==='course'&&v==='new') return editCourse(null,i); if(k==='course') r.course=v===''?null:tCourseCopy(tCourses()[+v]); else r[k]=v; tSave(); tRender(); }
const tPartnersOn=()=>T.d.settings.partners!==false;   // golfers may ask to play with someone (default: yes)
function tSetPartners(v){ T.d.settings.partners=v==='yes'; tSave(); tAutoDraw(); tRender(); }
// Skins money is entered as a TOTAL per golfer for the whole tournament (split evenly over the rounds / par 3s).
// Older tournaments stored it per round (flight skins) and per par 3 hole: those are turned into the same totals.
function tP3Count(){ const s=T.d.settings; return T.d.rounds.slice(0,s.rounds).reduce((a,r)=>a+(r.course?r.course.pars.filter(x=>+x===3).length:4),0); }
function tSkTotal(){ const s=T.d.settings; return s.skinsTotal!=null?(+s.skinsTotal||0):(+s.skinsFee||0)*(+s.rounds||1); }
function tP3Total(){ const s=T.d.settings; return s.par3Total!=null?(+s.par3Total||0):(+s.par3Fee||0)*tP3Count(); }
function tSetDivisions(v){ T.d.settings.divisions=v; tResetFlights(); tSave(); tRender(); }
function tSetS(k,v){ const s=T.d.settings; s[k]=(k==='places'||k==='overallPlaces')?+v:v; tSave(); tRender(); }
function tSetPurse(v){ T.d.settings.purse=v==='on'; tSave(); tRender(); }
function tSetMax(v){ const n=v===''?0:Math.max(0,Math.round(+v)||0); T.d.settings.maxPlayers=n; tSave(); tAutoDraw(); tRender(); }
function tRegSummary(){ const r=tRoster(), w=r.filter(p=>p.waiting).length, max=+T.d.settings.maxPlayers||0;
  return `<b>${r.length-w} registered</b>${max?' of '+max:''} · ${r.filter(p=>!p.waiting&&p.paid).length} paid${w?` · <b>${w} on the waiting list</b>`:''}${T.d.settings.regOpen===false?' · <b>registration closed</b>':''}`; }
function tSetB(k,v){ T.d.settings[k]=v==='on'; tSave(); tRender(); }
function tSetPlayerSkins(id,on){ if(on) delete T.d.players[id].skins; else T.d.players[id].skins=false; tPSet(id); tRender(); }
function tSetNum(k,v){ const n=parseFloat(v); if(isNaN(n)||n<0) return alert('Please enter a number.'); T.d.settings[k]=n; tSave(); tRender(); }
function tSetPct(i,v){ T.d.settings.pct[T.d.settings.places][i]=parseFloat(v)||0; tSave(); tRender(); }
async function tChangeCode(){ const v=document.getElementById('tNewCode').value.trim(); if(v.length<4) return alert('Please type a code of at least 4 characters.');
  const {error}=await sb.rpc('tourn_set_code',{tid:T.id,code:T.code,new_code:v}); if(error) return alert('Could not change the code. Please check the internet.');
  if(T.manager) T.code=v; T.codeOpen=false; alert('Access code changed.'); tRender(); }
const tArchived=()=>((typeof db!=='undefined'&&db&&db.archivedT)||[]);
async function tArchive(on){ const d=T.d;
  if(on&&!confirm(`Archive "${d.name} ${d.year||''}"?\n\nIt moves to "Archived tournaments" at the bottom of the tournament list and disappears from the pro shop (registration closes). Nothing is deleted: you can bring it back any time.`)) return;
  d.settings.archived=!!on; if(on) d.settings.regOpen=false; tSave(); await tFlush();
  db.archivedT=on?[...new Set([...tArchived(),T.id])]:tArchived().filter(x=>x!==T.id); save();
  if(on) tToList(); else tRender(); }
async function tDelete(){ if(!confirm(`Delete "${T.d.name} ${T.d.year||''}" and all its scores? This cannot be undone.`)) return;
  const {error}=await sb.rpc('tourn_delete',{tid:T.id}); if(error) return alert('Could not delete it. Please check the internet.');
  T.dirty=false; clearTimeout(T.timer); tToList(); }

/* ---------- 2. Players (from the course's master list) ---------- */
function tPlayersHTML(){
  if(T.dir===null){ tLoadDir(); }
  const s=T.d.settings, roster=tRoster(), field=roster.filter(p=>!p.waiting), wait=roster.filter(p=>p.waiting);
  const fl=tFlights(), nm=tFlightNames(fl), fOf={}; fl.forEach((g,i)=>g.forEach(id=>fOf[id]=(fOf[id]?fOf[id]+' + ':'')+nm[i]));
  const anySk=(s.flightSkins&&s.flightSkins!=='off')||s.par3Skins, mixed=(s.gender||'mixed')==='mixed';
  let h=`<div class="card"><h3>Add players from the master list</h3>`;
  if(s.regOpen===false) h+='<p class="warn" style="margin-top:0">Registration is closed (1. Setup). You can still add players here.</p>';
  if(T.dir===null) h+='<p class="muted">Loading the master list…</p>';
  else if(!T.dir.length) h+='<p class="muted">The master list is empty. The league admin loads it in the league\'s Settings → Course Directory.</p>';
  else h+=`<input id="tdq" type="search" style="width:100%" placeholder="🔍  Type a name…" value="${esc(T.dirQ)}" oninput="T.dirQ=this.value;tDrawDir()"><div id="tdres" style="margin-top:10px"></div>
    <p class="muted" style="margin-bottom:0">To play, a golfer needs an <b>email</b>, a <b>Golf Canada #</b> and a <b>handicap index</b> in the master list. Players registered by the pro shop show up here by themselves.</p>`;
  h+=`</div><h2>Players</h2><p style="margin-top:-6px">${tRegSummary()}</p>`;
  if(!roster.length) return h+'<div class="card empty">No players yet.</div>';
  const offList=roster.filter(p=>p.notOnMaster);
  if(offList.length) h+=`<div class="warn"><b>⚠ Not on the master list:</b> ${offList.map(p=>`${esc(p.name)} <span class="muted">(${[p.gcn&&'GC# '+p.gcn,p.email].filter(Boolean).map(esc).join(', ')})</span>`).join(' · ')}<br><span class="muted">Registered on the spot by the pro shop. Add them to the Course Directory spreadsheet so they can use the golfer app.</span></div>`;
  const bad=field.filter(p=>(s.gender==='men'&&tGender(p.gender)==='F')||(s.gender==='women'&&tGender(p.gender)!=='F'));
  if(bad.length) h+=`<div class="warn"><b>${s.gender==='men'?'Men only':'Women only'}:</b> ${bad.map(p=>esc(p.name)).join(', ')} ${bad.length>1?'don\'t':'doesn\'t'} fit. Remove ${bad.length>1?'them':'them'} or change "Who can play" in 1. Setup.</div>`;
  const pName=id=>(T.d.players[id]||{}).name||'';
  const row=(p,i,isWait)=>`<tr${p.notOnMaster?' style="background:#fff6e0"':''}><td class="muted">${i+1}</td><td><b style="cursor:pointer;text-decoration:underline dotted" title="Mark paid" onclick="tPayPop('${p.id}')">${esc(p.name)}</b>${p.notOnMaster?' <span class="pill no" style="background:var(--red-light);color:var(--red)">Not on master list</span>':''}${p.by==='shop'?' <span class="muted" style="font-size:.85rem">· pro shop</span>':''}<br><span class="muted" style="font-size:.9rem">${esc(p.club||'')}</span></td>
      <td><select style="width:auto;min-width:0;padding:6px" onchange="tSetPlayer('${p.id}','gender',this.value)">${[['','?'],['M','M'],['F','F']].map(([v,l])=>`<option value="${v}" ${tGender(p.gender)===v?'selected':''}>${l}</option>`).join('')}</select></td>
      <td><input value="${p.index==null?'':showIndex(p.index)}" style="width:90px" onchange="tSetIndex('${p.id}',this.value)"></td>
      ${tDivsOn()?`<td><span style="cursor:pointer;text-decoration:underline dotted" onclick="tPayPop('${p.id}')">${tDivsOf(p).map(tDivLabel).join(' + ')}</span></td>`:''}
      ${isWait?'<td class="muted">waiting</td>':`<td>${fOf[p.id]||''}</td>`}
      ${anySk?`<td><label class="tick"><input type="checkbox" ${tInSkins(p.id)?'checked':''} onchange="tSetPlayerSkins('${p.id}',this.checked)"> In</label></td>`:''}
      <td><label class="tick"><input type="checkbox" ${p.paid?'checked':''} onchange="tSetPlayer('${p.id}','paid',this.checked)"> Paid</label></td>
      ${tPartnersOn()?`<td><input list="tpnames" style="width:170px;padding:6px" placeholder="—" value="${esc(pName(p.partner))}" onchange="tSetPartnerName('${p.id}',this.value)"></td>`:''}
      <td><button class="btn small danger" onclick="tRemovePlayer('${p.id}')">Remove</button></td></tr>`;
  const head=`<tr><th>#</th><th>Name</th><th>${mixed?'M/F':'M/F'}</th><th>Index</th>${tDivsOn()?'<th>Division</th>':''}<th>Flight</th>${anySk?'<th>Skins</th>':''}<th>Paid</th>${tPartnersOn()?'<th>Plays with</th>':''}<th></th></tr>`;
  h+=`<div class="card"><p class="muted" style="margin-top:0">${T.d.flights?'Flights are set and stay the same for the whole tournament. To change them, go to Flights.':'Flights are made by handicap'+(mixed?' (women in their own Ladies flight)':'')+' and are set once round 1 scores are entered.'}</p>
    <datalist id="tpnames">${[...roster].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))).map(o=>`<option value="${esc(o.name)}">`).join('')}</datalist>
    <div style="overflow-x:auto"><table>${head}${field.map((p,i)=>row(p,i,false)).join('')}</table></div>
    <br><button class="btn ghost" onclick="tGo('flights')">See Flights ▶</button></div>`;
  if(wait.length) h+=`<h2>Waiting list (${wait.length})</h2><div class="card"><p class="muted" style="margin-top:0">The tournament is full (${s.maxPlayers} players). When someone is removed, the first one here moves in by himself.</p>
    <div style="overflow-x:auto"><table>${head}${wait.map((p,i)=>row(p,i,true)).join('')}</table></div></div>`;
  setTimeout(tDrawDir,0);
  return h;
}
function tDrawDir(){ const el=document.getElementById('tdres'); if(!el||!T.dir) return;
  const q=T.dirQ.trim().toLowerCase(); if(q.length<2){ el.innerHTML='<p class="muted" style="margin:0">Type at least 2 letters.</p>'; return; }
  const added=new Set(Object.values(T.d.players).map(p=>p.gcn)), g=T.d.settings.gender||'mixed';
  const list=T.dir.filter(p=>p.name.toLowerCase().includes(q)).slice(0,25);
  el.innerHTML=list.map(p=>{ const miss=[!p.hasEmail&&'email',!p.gcn&&'Golf Canada #',(p.index==null||p.index==='')&&'handicap'].filter(Boolean);
    const sex=tGender(p.gender), wrong=(g==='men'&&sex==='F')||(g==='women'&&sex==='M');
    return `<div class="fl-row"><span class="nm">${esc(p.name)} <span class="muted" style="font-weight:400">${esc(p.club||'')}${p.index?' · '+esc(p.index):''}${sex?' · '+sex:''}</span></span>
      ${p.gcn&&added.has(p.gcn)?'<span class="pill yes">✓ Added</span>':miss.length?`<span class="pill no" style="background:var(--red-light);color:var(--red)">Missing ${miss.join(', ')}</span>`:wrong?`<span class="pill no">${g==='men'?'Men only':'Women only'}</span>`:`<button class="btn small" onclick="tAddPlayer('${esc(p.gcn)}')">+ Add</button>`}</div>`; }).join('')||'<p class="muted" style="margin:0">No names match.</p>'; }
function tAddPlayer(gcn){ const p=T.dir.find(x=>x.gcn===gcn); if(!p) return;
  const idx=parseIndex(p.index); if(idx==null) return alert(p.name+' has no handicap index in the master list.');
  const id='p'+gcn; T.d.players[id]={name:p.name,gcn,index:idx,club:p.club||'',gender:tGender(p.gender),paid:false,skins:false,by:'admin',regAt:new Date().toISOString()};
  tPSet(id); tAutoDraw(); tRender(); const q=document.getElementById('tdq'); if(q){ q.focus(); q.select(); }
  const r=tRoster().find(x=>x.id===id); if(r&&r.waiting) alert(`The tournament is full: ${p.name} is on the waiting list.`); }
// Popup for one golfer: Paid / Not paid, and (when the tournament has them) Skins In / Out and the division(s).
// o = {name, paid, skins (undefined = no skins game), divs (undefined = no divisions), onDone({paid,skins,divs})}
// With no skins and no divisions, one tap on Paid / Not paid saves.
const POP_DIVS=[['champ','Championship'],['senior','Senior'],['super','Super Senior']];
function payPopup(o){
  const old=document.getElementById('payPop'); if(old) old.remove();
  const withSk=o.skins!==undefined, withDv=Array.isArray(o.divs), quick=!withSk&&!withDv;
  let P=!!o.paid, K=o.skins!==false, D=withDv?[...o.divs]:null, msg='';
  const d=document.createElement('div'); d.id='payPop';
  d.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px';
  const seg=(k,a,b,on)=>`<div style="display:flex;gap:10px;margin-bottom:14px"><button class="btn big ${on?'':'ghost'}" style="flex:1" data-k="${k}" data-v="1">${a}</button><button class="btn big ${on?'ghost':''}" style="flex:1" data-k="${k}" data-v="0">${b}</button></div>`;
  const lbl=t=>`<div style="font-weight:700;margin-bottom:6px;text-align:left">${t}</div>`;
  const draw=()=>{ d.innerHTML=`<div style="background:#fff;color:#1b1b1b;border-radius:16px;padding:24px;max-width:460px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.3);text-align:center;max-height:95vh;overflow:auto">
    <div class="ppName" style="font-size:1.4rem;font-weight:800;margin-bottom:14px"></div>
    ${quick?`<div style="margin-bottom:18px;font-weight:700;color:${P?'#1f6b3a':'#b42318'}">${P?'✓ Paid':'Not paid yet'}</div>${seg('p','✓ Paid','Not paid',P)}`
    :`${lbl('Paid?')}${seg('p','✓ Paid','Not paid',P)}
      ${withSk?lbl('Skins game?')+seg('s','In the skins','Out (no skins)',K):''}
      ${withDv?lbl('Division (pick 1 or 2)')+`<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:6px">${POP_DIVS.map(([k,l])=>`<button class="btn ${D.includes(k)?'':'ghost'}" style="width:100%;white-space:nowrap" data-k="d" data-v="${k}">${D.includes(k)?'✓ ':''}${l}</button>`).join('')}</div>
        <div style="min-height:20px;margin-bottom:10px;color:#b42318;font-weight:700;font-size:.9rem">${msg}</div>`:''}
      <button class="btn big" style="width:100%" data-k="done">Done</button>`}
    <button class="btn ghost" style="margin-top:8px;width:100%" data-k="x">Cancel</button></div>`;
    d.querySelector('.ppName').textContent=o.name; };
  draw();
  const close=()=>{ d.remove(); document.removeEventListener('keydown',esc_); }, esc_=e=>{ if(e.key==='Escape') close(); };
  d.addEventListener('click',e=>{ const b=e.target.closest?e.target.closest('button'):null, k=b&&b.dataset.k, v=b&&b.dataset.v;
    if(e.target===d||k==='x'){ close(); return; } if(!k) return;
    if(quick){ if(k==='p'){ close(); o.onDone({paid:v==='1'}); } return; }
    msg='';
    if(k==='p'){ P=v==='1'; draw(); return; } if(k==='s'){ K=v==='1'; draw(); return; }
    if(k==='d'){ if(D.includes(v)){ if(D.length>1) D=D.filter(x=>x!==v); else msg='Pick at least 1 division.'; } else if(D.length<2) D.push(v); else msg='2 divisions at most: untick one first.'; draw(); return; }
    if(k==='done'){ close(); o.onDone({paid:P,skins:withSk?K:undefined,divs:D}); } });
  document.addEventListener('keydown',esc_);
  document.body.appendChild(d);
}
function tPayPop(id){ const p=T.d.players[id]; if(!p) return; const s=T.d.settings, sk=(s.flightSkins&&s.flightSkins!=='off')||s.par3Skins;
  payPopup({name:p.name,paid:!!p.paid,skins:sk?p.skins!==false:undefined,divs:tDivsOn()?tDivsOf(p):undefined,onDone:r=>{
    const p=T.d.players[id]; if(!p) return alert('This golfer was removed from the tournament.');   // the list may have reloaded while the popup was open
    if(r.paid) p.paid=true; else delete p.paid;
    if(r.skins!==undefined){ if(r.skins) delete p.skins; else p.skins=false; }
    if(r.divs) p.div=r.divs;
    tPSet(id); tAutoDraw(); tRender(); }}); }
function tSetPlayer(id,k,v){ const p=T.d.players[id]; if(!p) return; if(v===''||v===false) delete p[k]; else p[k]=v; tPSet(id); tAutoDraw(); tRender(); }
function tSetPartner(id,other){ const p=T.d.players[id]; if(!p) return;
  if(p.partner&&T.d.players[p.partner]&&T.d.players[p.partner].partner===id){ delete T.d.players[p.partner].partner; tPSet(p.partner); }
  if(other){ p.partner=other; } else delete p.partner; tPSet(id); tAutoDraw(); tRender(); }
function tSetPartnerName(id,name){ name=name.trim(); if(!name) return tSetPartner(id,'');
  const o=Object.entries(T.d.players).find(([k,x])=>k!==id&&x.name.toLowerCase()===name.toLowerCase());
  if(!o){ alert(name+' is not registered in this tournament. Register him first, then pick him here.'); return tRender(); }
  tSetPartner(id,o[0]); }
function tSetIndex(id,v){ const n=parseIndex(v); if(n==null) { alert('Please type a handicap index like 12.4 (or +2.1).'); return tRender(); } T.d.players[id].index=n; tPSet(id); tAutoDraw(); tRender(); }
function tRemovePlayer(id){ const p=T.d.players[id];
  const hasScores=T.d.rounds.some(r=>r.scores[id]&&r.scores[id].some(v=>v>0));
  if(!confirm(hasScores?`${p.name} has scores entered. Remove him and his scores anyway?`:`Remove ${p.name} from the tournament?`)) return;
  delete T.d.players[id]; Object.entries(T.d.players).forEach(([k,o])=>{ if(o.partner===id){ delete o.partner; tPSet(k); } });
  T.d.rounds.forEach(r=>{ delete r.scores[id]; if(r.draw.groups) r.draw.groups=r.draw.groups.map(g=>g.filter(x=>x!==id)).filter(g=>g.length); });
  T.d.together=T.d.together.map(s=>s.filter(x=>x!==id)).filter(s=>s.length>1); if(T.d.flights) T.d.flights=T.d.flights.map(g=>g.filter(x=>x!==id));
  tPDel(id); tSave(); tAutoDraw(); tRender(); }

/* ---------- round picker ---------- */
function tRoundSeg(){ const n=T.d.settings.rounds; if(n<2) return '';
  return `<div class="seg" style="margin-bottom:16px">${T.d.rounds.slice(0,n).map((r,i)=>`<button class="${T.round===i?'on':''}" onclick="T.round=${i};T.scoreId=null;T.sel=null;tRender()">Round ${i+1}${r.date?' · '+fmtDate(r.date).split(',')[0]:''}</button>`).join('')}</div>`; }

/* ---------- 3. Draw & tee times ---------- */
function tStandings(ri){ const r=tResults(ri), st={}, net=T.d.settings.mode==='net';
  r.flights.forEach(f=>f.rows.forEach(x=>{ if(x.complete) st[x.id]=net?x.totN:x.totG; })); return st; }
// "Keep together" requests: the ones made on the Draw page plus "plays with" from registration, merged
function tTogether(base){ const sets=(base||T.d.together||[]).map(x=>[...x]);
  if(tPartnersOn()) Object.entries(T.d.players).forEach(([id,p])=>{ if(p.partner&&T.d.players[p.partner]) sets.push([id,p.partner]); });
  const out=[]; sets.forEach(x=>{ let m=[...new Set(x)]; for(let i=out.length-1;i>=0;i--) if(out[i].some(y=>m.includes(y))){ m=[...new Set([...out[i],...m])]; out.splice(i,1); } if(m.length>1) out.push(m); });
  return out; }
// The tournament draw: in a men & women tournament the women play together, last.
// A woman who is to play with a man (asked at registration, or Keep together) goes in his group instead.
function tDrawMake(ps,opt,together,standings){ const tg=tTogether(together);
  if(tS().gender==='mixed'&&ps.some(p=>p.female)&&ps.some(p=>!p.female)){
    const part=list=>{ const ids=new Set(list.map(p=>p.id)); return [list,tg.map(x=>x.filter(id=>ids.has(id))).filter(x=>x.length>1)]; };
    const man=new Set(ps.filter(p=>!p.female).map(p=>p.id)), withMan=new Set(tg.filter(x=>x.some(id=>man.has(id))).flat()),
      [m,tm]=part(ps.filter(p=>!p.female||withMan.has(p.id))), [w,tw]=part(ps.filter(p=>p.female&&!withMan.has(p.id)));
    return [...drawMake(m,opt,tm,standings),...drawMake(w,opt,tw,standings)]; }
  return drawMake(ps,opt,tg,standings); }
// Round 1's draw keeps itself up to date as players register, until someone changes it by hand
function tAutoDraw(){ const r=T.d.rounds[0]; if(!r||r.draw.mode==='none'||r.draw.auto===false) return false;
  const ps=tPlayers(0), key=JSON.stringify(['v2',ps.map(p=>p.id+':'+p.ch+':'+(p.female?1:0)).sort(),r.draw.mode,r.draw.size,r.draw.order,r.draw.best,tTogether(),tS().gender]);
  if(r.draw.groups&&r.draw.key===key) return false;
  r.draw.groups=ps.length?tDrawMake(ps,r.draw,T.d.together,null):null; r.draw.key=key; r.draw.auto=true; tSave(); return true; }
function tDrawHTML(){
  const ri=T.round, r=T.d.rounds[ri], ps=tPlayers(ri);
  if(!ps.length) return tRoundSeg()+'<div class="card empty">Add players first.</div>';
  if(ri===0) tAutoDraw();
  const c=r.course, P=Object.fromEntries(ps.map(p=>[p.id,p]));
  const asked=!tPartnersOn()?[]:Object.entries(T.d.players).filter(([id,p])=>p.partner&&P[id]&&P[p.partner]&&!((T.d.players[p.partner]||{}).partner===id&&id>p.partner));   // each pair once
  let h=tRoundSeg();
  if(ri===0&&r.draw.mode!=='none') h+=`<p class="muted">${r.draw.auto===false?'You changed this draw by hand, so new players are <b>not</b> added automatically (they show under "Not in the draw yet"). Press <b>Make the Draw Again</b> to go back to automatic.':'This draw updates itself as players register, until you change it by hand.'}${tS().gender==='mixed'?' Women play together, last, except those playing with a man they asked for.':''}</p>`;
  return h+drawUI({title:`${T.d.name} – Round ${ri+1}${r.date?' – '+fmtDate(r.date):''}${c?' – '+c.name:''}`,
    players:ps,draw:r.draw,together:T.d.together,asked:asked.map(([id,p])=>[id,p.partner]),standings:ri?tStandings(ri):null,canStandings:ri>0,make:tDrawMake,
    save:tSave,rerender:tRender,publish:()=>tPublish('draw')});
}

/* ---------- 4. Scores ---------- */
function tScoresHTML(){
  const ri=T.round, r=T.d.rounds[ri], c=r.course;
  if(!c) return tRoundSeg()+`<div class="card empty">Choose the course for Round ${ri+1} first (1. Setup).</div>`;
  const ps=tPlayers(ri); if(!ps.length) return tRoundSeg()+'<div class="card empty">Add players first.</div>';
  const P=Object.fromEntries(ps.map(p=>[p.id,p]));
  // order: by the draw's groups when there is one, else by flight then name
  let blocks;
  if(r.draw.mode!=='none'&&r.draw.groups) blocks=r.draw.groups.map((g,i)=>({t:drawLabel(r.draw,i,r.draw.groups.length),ids:g.filter(id=>P[id])}));
  else { const fl=tFlights(), nm=tFlightNames(fl), seen=new Set(); blocks=fl.map((g,i)=>({t:nm[i],ids:g.filter(id=>P[id]&&!seen.has(id)&&seen.add(id)).sort((a,b)=>P[a].name.localeCompare(P[b].name))})).filter(b=>b.ids.length); }
  const inB=new Set(blocks.flatMap(b=>b.ids)), rest=ps.filter(p=>!inB.has(p.id)).map(p=>p.id); if(rest.length) blocks.push({t:'Others',ids:rest});
  const order=blocks.flatMap(b=>b.ids);
  if(!T.scoreId||!P[T.scoreId]) T.scoreId=order[0];
  const sc=id=>r.scores[id]||[], filled=id=>sc(id).filter(v=>v>0).length, tot=id=>sc(id).reduce((a,b)=>a+(+b||0),0);
  const list=blocks.map(b=>`<h4>${esc(b.t)}</h4>`+b.ids.map(id=>`<button class="${id===T.scoreId?'on':''}" onclick="T.scoreId='${id}';tRender()"><span>${esc(P[id].name)}</span>${filled(id)===18?`<span class="ok">${tot(id)} ✓</span>`:`<span class="muted">${filled(id)}/18</span>`}</button>`).join('')).join('');
  const p=P[T.scoreId], s=sc(p.id);
  const half=(start,lbl)=>{ let h=`<div class="h lbl">Hole</div>`; for(let i=start;i<start+9;i++) h+=`<div class="h">${i+1}</div>`; h+=`<div class="h">${lbl}</div>`;
    h+=`<div class="par lbl">Par</div>`; for(let i=start;i<start+9;i++) h+=`<div class="par">${c.pars[i]}</div>`; h+=`<div class="par">${c.pars.slice(start,start+9).reduce((a,b)=>a+b,0)}</div>`;
    h+=`<div class="lbl">Score</div>`; for(let i=start;i<start+9;i++) h+=`<input id="h${i}" class="${c.pars[i]===3?'p3':''}" inputmode="numeric" autocomplete="off" value="${s[i]||''}" oninput="tScoreInput(this,${i})" onfocus="this.select()">`;
    h+=`<div class="tot" id="t${start}">${sumRange(s,start)||''}</div>`; return h; };
  const idx=order.indexOf(p.id);
  const empty=ps.filter(p=>filled(p.id)<18).length;
  return tRoundSeg()+(empty?`<div class="row noprint" style="justify-content:flex-end;margin-bottom:10px"><button class="btn ghost" onclick="tFillTest(${ri})">🧪 Fill all scorecards (test)</button></div>`:'')+`<div class="scoreLayout"><div class="plist card">${list}</div>
  <div><div class="card"><h2 style="margin-top:0">${esc(p.name)} <span class="muted" style="font-size:1rem">Round ${ri+1} · Handicap ${showStrokes(p.ch)}</span></h2>
    <div class="card-grid">${half(0,'Out')}</div><div class="card-grid">${half(9,'In')}</div>
    <p class="muted" style="margin:0">Type a score and it jumps to the next hole (for a 1 on a hole, press Tab). Leave holes blank if the golfer did not finish.</p>
    <div class="bigtotals"><div>Gross<b id="tg">${tot(p.id)||'—'}</b></div><div>Handicap<b>${showStrokes(p.ch)}</b></div><div>Net<b id="tn">${filled(p.id)===18?num1(r1(tot(p.id)-p.ch)):'—'}</b></div></div></div>
  <div class="row">${idx>0?`<button class="btn big ghost" onclick="T.scoreId='${order[idx-1]}';tRender()">◀ Previous Golfer</button>`:''}
  <div style="flex:1"></div>${idx<order.length-1?`<button class="btn big" onclick="T.scoreId='${order[idx+1]}';tRender()">Next Golfer ▶</button>`:`<button class="btn big" onclick="tGo('results')">See Results ▶</button>`}</div></div></div>`;
}
function tScoreInput(el,h){
  const v=el.value.replace(/\D/g,'').slice(0,2); el.value=v;
  const ri=T.round, r=T.d.rounds[ri], id=T.scoreId; if(!r.scores[id]) r.scores[id]=Array(18).fill(null);
  if(v) tFreezeFlights();
  r.scores[id][h]=v?+v:null; tSave();
  const s=r.scores[id], tot=s.reduce((a,b)=>a+(+b||0),0), filled=s.filter(x=>x>0).length, ch=tCH(T.d.players[id],ri);
  document.getElementById('t0').textContent=sumRange(s,0)||''; document.getElementById('t9').textContent=sumRange(s,9)||'';
  document.getElementById('tg').textContent=tot||'—'; document.getElementById('tn').textContent=filled===18?num1(r1(tot-ch)):'—';
  const btn=document.querySelector('.plist button.on span:last-child'); if(btn){ btn.className=filled===18?'ok':'muted'; btn.textContent=filled===18?tot+' ✓':filled+'/18'; }
  if(v&&(v.length===2||v!=='1')&&h<17) document.getElementById('h'+(h+1)).focus();
}

/* ---------- 5. Results / leaderboard ---------- */
function tResultsHTML(){
  const played=tRoundsPlayed(), n=T.d.settings.rounds, s=T.d.settings;
  if(!played) return '<div class="card empty">No complete scorecards yet.</div>';
  const upto=Math.min(Math.max(1,T.resUpto||played),played); const R=tResults(upto), final=upto===n;
  let h=`${played>1?`<div class="seg" style="margin-bottom:14px">${Array.from({length:played},(_,i)=>`<button class="${upto===i+1?'on':''}" onclick="T.resUpto=${i+1};tRender()">After round ${i+1}</button>`).join('')}</div>`:''}
    <div class="row noprint" style="margin-bottom:14px"><p style="flex:1;margin:0;font-size:1.15rem"><b>${final?'Final results':'Leaderboard after round '+upto+' of '+n}</b></p>
      <button class="btn big ghost" onclick="tPrintResults(${upto})">🖨 Print</button>
      <button class="btn big" onclick="tPublish('results')">📲 ${T.d.pubResults?'Update':'Publish'} on Golfer App</button></div>`;
  R.playoffs.forEach(p=>{ h+=`<div class="warn"><b>Playoff needed: 1st ${p.cat}, ${esc(p.flight)}</b> – ${p.names.map(esc).join(', ')} are tied. Who won the playoff?<br>
    ${p.ids.map((id,i)=>`<button class="btn small" style="margin:6px 6px 0 0" onclick="T.d.playoff['${p.key}']='${id}';tSave();tRender()">${esc(p.names[i])}</button>`).join('')}</div>`; });
  const sk=s.mode==='gross'?'totG':'totN';
  h+=tOverallHTML(R);
  R.flights.forEach((f,fi)=>{
    const aw=Object.fromEntries(f.awards.map(a=>[a.id,a]));
    const rows=[...f.rows].sort((a,b)=>(b.done-a.done)||((a[sk]??1e9)-(b[sk]??1e9))||((a.totG??1e9)-(b.totG??1e9)));
    h+=`<h2>${f.name}</h2><div class="card lb"><table><tr><th>Golfer</th>${Array.from({length:upto},(_,i)=>`<th class="num">R${i+1}</th>`).join('')}
      ${s.mode!=='net'?'<th class="num">Gross</th>':''}${s.mode!=='gross'?'<th class="num">Net</th>':''}<th>Prize</th></tr>
      ${rows.map(r=>{ const a=aw[r.id]; return `<tr><td><b>${esc(r.name)}</b> <span class="muted">${r.index==null?'':showIndex(r.index)}</span></td>
        ${r.rounds.map(x=>`<td class="num">${x?x.gross:'—'}</td>`).join('')}
        ${s.mode!=='net'?`<td class="num"><b>${r.complete?r.totG:'—'}</b></td>`:''}${s.mode!=='gross'?`<td class="num"><b>${r.complete?num1(r.totN):'—'}</b></td>`:''}
        <td>${a?`<span class="pill yes">${a.place} ${a.cat}</span>${s.purse&&a.amount?` <span class="money">${money(a.amount)}</span>`:''}${a.prize?`<div class="prz">🎁 ${esc(a.prize)}</div>`:''}`:''}</td></tr>`; }).join('')}</table>
      ${tFlightSkinsHTML(f)}</div>`;
  });
  h+=tPar3HTML(R)+tMoneyHTML(R);
  // typed prizes
  const cats=s.mode==='both'?['Gross','Net']:[s.mode==='gross'?'Gross':'Net'];
  h+=`<h2>Prizes</h2><div class="card noprint"><p class="muted" style="margin-top:0">Type what each place wins (e.g. "Callaway driver – donated by Smith's Hardware"). It shows with the results and prints.</p>
    ${(R.overall||[]).map(o=>`<h3>${esc(o.name)}</h3><div class="row">${((s.overallMode||s.mode)==='both'?['Gross','Net']:[(s.overallMode||s.mode)==='gross'?'Gross':'Net']).map(cat=>Array.from({length:s.overallPlaces||1},(_,i)=>`<div style="flex:1;min-width:230px"><label>${ordinal(i+1)} ${cat}</label>
      <input style="width:100%" value="${esc(((T.d.prizes['O|'+o.key]||{})[cat]||{})[i+1]||'')}" onchange="tSetPrize('O|${o.key}','${cat}',${i+1},this.value)"></div>`).join('')).join('')}</div>`).join('')}
    ${R.flights.map((f,fi)=>`<h3>${f.name}</h3><div class="row">${cats.map(cat=>Array.from({length:s.places},(_,i)=>`<div style="flex:1;min-width:230px"><label>${ordinal(i+1)} ${cat}</label>
      <input style="width:100%" value="${esc(((T.d.prizes[fi]||{})[cat]||{})[i+1]||'')}" onchange="tSetPrize(${fi},'${cat}',${i+1},this.value)"></div>`).join('')).join('')}</div>`).join('')}</div>`;
  return h;
}
// Overall winners box (Results page and printout)
function tOverallHTML(R,print){ if(!(R.overall||[]).length) return '';
  return R.overall.map(o=>`<h2>🏆 ${esc(o.name)}</h2>${print?'':'<div class="card">'}<table><tr><th>Place</th><th>Golfer</th><th class="num">Score</th><th>Prize</th></tr>
    ${o.awards.length?o.awards.map(a=>`<tr><td><b>${a.place} ${a.cat}</b></td><td><b>${esc(a.name)}</b></td><td class="num">${a.cat==='Net'?num1(a.score):a.score}</td><td>${a.prize?'🎁 '+esc(a.prize):''}</td></tr>`).join('')
      :'<tr><td colspan="4" class="muted">No complete scores yet.</td></tr>'}</table>${print?'':'</div>'}`).join(''); }
function tFlightSkinsHTML(f){ const s=T.d.settings; if(!f.skins.length) return '';
  return `<h3 style="margin-top:16px">Flight skins</h3>${f.skins.map(x=>`${s.rounds>1?`<div class="muted" style="font-weight:700;margin:10px 0 2px">Round ${x.round}${s.skinsMoney&&x.value?` · ${money(x.value)} each`:''}</div>`:''}
    ${x.holes.length?`<table class="mt" style="max-width:640px"><colgroup><col style="width:14%"><col><col style="width:14%">${s.skinsMoney?'<col style="width:18%">':''}</colgroup>
      <tr><th>Hole</th><th>Winner</th><th class="num">Score</th>${s.skinsMoney?'<th class="num">Won</th>':''}</tr>
      ${x.holes.map(o=>`<tr><td><b>#${o.hole}</b></td><td>${esc(o.name)}</td><td class="num">${o.low}</td>${s.skinsMoney?`<td class="num money">${money(x.value)}</td>`:''}</tr>`).join('')}</table>`
    :`<p class="muted" style="margin:4px 0">No skins won${s.skinsMoney&&x.pot?` (${money(x.pot)} not paid out)`:''}</p>`}`).join('')}`; }
function tPar3HTML(R){ const s=T.d.settings; if(!s.par3Skins||!R.par3.length) return '';
  const won=R.par3.filter(p=>p.winner).length, soFar=R.upto<s.rounds;   // before the last round the par 3 amounts can still change
  return `<h2>Par 3 skins</h2><div class="card">
    ${s.skinsMoney?`<p style="margin-top:0">Par 3 pot${soFar?' so far':''}: <b>${money(R.par3Pot)}</b>${won?` ÷ ${won} skin${won>1?'s':''} won = <b>${money(R.par3Value)}</b> each${soFar?' so far':''}.`:'.'} All the money is won: a tie means no skin, and the pot is shared by the par 3 skins that are won.</p>
    ${soFar?`<p class="warn" style="margin-top:0"><b>Not final yet:</b> the par 3 money of the next round${s.rounds-R.upto>1?'s':''} is added to the pot, and the whole pot is shared by every par 3 skin won. The final amount of each skin is known after round ${s.rounds}.</p>`:''}`:''}
    <table><tr>${s.rounds>1?'<th>Round</th>':''}<th>Hole</th><th>Winner</th>${s.skinsMoney?'<th class="num">Skin worth</th>':''}</tr>
    ${R.par3.map(p=>`<tr${p.winner?'':' class="noprint"'}>${s.rounds>1?`<td>${p.round}</td>`:''}<td><b>#${p.hole}</b></td><td>${p.winner?`<b>${esc(p.name)}</b> (${p.low})`:`<span class="muted">${p.tied?p.tied+' tied at '+p.low+' – no skin':'no scores'}</span>`}</td>${s.skinsMoney?`<td class="num">${p.winner?`<b>${money(p.pot)}</b>${soFar?' <span class="muted">so far</span>':''}`:''}</td>`:''}</tr>`).join('')}</table>
    ${R.par3Split?`<p style="margin-bottom:0">Nobody won a par 3 skin outright, so the pot is split among the ${R.par3Split.names.length} golfers tied for low on the last par 3 (round ${R.par3Split.round}, #${R.par3Split.hole}): ${R.par3Split.names.map(esc).join(', ')} – <b>${money(R.par3Split.each)}</b> each.</p>`:''}
    ${R.par3Left?`<p style="margin-bottom:0"><b>${money(R.par3Left)}</b>: no par 3 skin won yet. It goes to the par 3 skins won in the next round${s.rounds>1?'s':''}.</p>`:''}</div>`; }
function tMoneyHTML(R){ const s=T.d.settings; const list=Object.values(R.payouts).sort((a,b)=>b.total-a.total); if(!list.length) return '';
  const fsOn=s.flightSkins&&s.flightSkins!=='off'&&s.skinsMoney;
  return `<h2>Money</h2><div class="card"><table><tr><th>Golfer</th>${s.purse?'<th class="num">Prizes</th>':''}${fsOn?'<th class="num">Flight skins</th>':''}${s.par3Skins&&s.skinsMoney?'<th class="num">Par 3 skins</th>':''}<th class="num">Total</th></tr>
    ${list.map(p=>`<tr><td><b>${esc(p.name)}</b></td>${s.purse?`<td class="num">${p.prize?money(p.prize):''}</td>`:''}${fsOn?`<td class="num">${p.skins?money(p.skins):''}</td>`:''}${s.par3Skins&&s.skinsMoney?`<td class="num">${p.par3?money(p.par3):''}</td>`:''}<td class="num money"><b>${money(p.total)}</b></td></tr>`).join('')}</table></div>`; }
function tSetPrize(fi,cat,place,v){ const p=T.d.prizes; p[fi]=p[fi]||{}; p[fi][cat]=p[fi][cat]||{}; p[fi][cat][place]=v.trim(); tSave(); }
// Printed standings: flights one on top of another; one table per flight in finishing order,
// prize winners highlighted in their row. Same columns in every flight; a flight never splits across pages.
function tPrintResults(upto){ const R=tResults(upto), s=T.d.settings, many=upto>1, net=s.mode!=='gross', gross=s.mode!=='net';
  const basis=s.mode==='gross'?'totG':'totN', short=a=>a.place+' '+a.cat+(s.purse&&a.amount?' '+money(a.amount):'');
  const cols=`<colgroup><col style="width:6%"><col style="width:40%">${many?Array.from({length:upto},()=>'<col style="width:7%">').join(''):''}${gross?'<col style="width:9%">':''}${net?'<col style="width:10%">':''}<col></colgroup>`;
  const table=(f)=>{ const aw=Object.fromEntries(f.awards.map(a=>[a.id,a]));
    const rows=[...f.rows].sort((a,b)=>(b.done-a.done)||((a[basis]??1e9)-(b[basis]??1e9))||((a.totG??1e9)-(b.totG??1e9))||a.name.localeCompare(b.name));
    let pos=0, last=null; const P=rows.map((r,i)=>{ const v=r.complete?r[basis]:null; if(v==null) return '—'; if(v!==last){ pos=i+1; last=v; } return pos; });
    const lab=P.map((p,i)=>p!=='—'&&(P[i-1]===p||P[i+1]===p)?'T'+p:p);
    return `<table>${cols}<tr><th>#</th><th>Golfer</th>${many?Array.from({length:upto},(_,i)=>`<th class="n">R${i+1}</th>`).join(''):''}${gross?'<th class="n">Gross</th>':''}${net?'<th class="n">Net</th>':''}<th>Prize</th></tr>
      ${rows.map((r,i)=>{ const a=aw[r.id]; return `<tr${a?' class="w"':''}><td>${lab[i]}</td><td>${esc(r.name)}</td>${many?r.rounds.map(x=>`<td class="n">${x?x.gross:'—'}</td>`).join(''):''}
        ${gross?`<td class="n">${r.complete?r.totG:'—'}</td>`:''}${net?`<td class="n">${r.complete?num1(r.totN):'—'}</td>`:''}<td>${a?short(a):''}</td></tr>`; }).join('')}</table>`; };
  const overall=(R.overall||[]).filter(o=>o.awards.length).map(o=>`<div class="rp-ov"><h2>🏆 ${esc(o.name)}</h2>${[...o.awards].sort((x,y)=>x.placeNum-y.placeNum||(x.cat==='Gross'?-1:1))
      .map(a=>`<div class="rp-ol"><span class="pl">${a.place} ${a.cat}</span><b>${esc(a.name)}</b><span class="sc">${a.cat==='Net'?num1(a.score):a.score}</span></div>`).join('')}</div>`).join('');
  // every skin won, together at the bottom, one row per skin: flight skins (each flight, each round) then the par 3s
  const skinsAll=()=>{ const many=s.rounds>1, rows=[];
    R.flights.forEach(f=>f.skins.forEach(x=>x.holes.forEach(o=>rows.push({what:f.name,round:x.round,hole:o.hole,name:o.name,low:o.low,amt:s.skinsMoney?x.value:null}))));
    (R.par3||[]).filter(p=>p.winner).forEach(p=>rows.push({what:'Par 3',round:p.round,hole:p.hole,name:p.name,low:p.low,amt:s.skinsMoney?p.pot:null}));
    if(!rows.length&&!(s.flightSkins&&s.flightSkins!=='off')&&!s.par3Skins) return '';
    const money_=s.skinsMoney;
    return `<div class="rp-block"><h2>Skins won</h2>${rows.length?`<table><colgroup><col style="width:24%">${many?'<col style="width:9%">':''}<col style="width:9%"><col><col style="width:12%">${money_?'<col style="width:14%">':''}</colgroup>
      <tr><th>Skin</th>${many?'<th>Round</th>':''}<th>Hole</th><th>Winner</th><th class="n">Score</th>${money_?'<th class="n">Amount</th>':''}</tr>
      ${rows.map(x=>`<tr><td>${esc(x.what)}</td>${many?`<td>${x.round}</td>`:''}<td>#${x.hole}</td><td><b>${esc(x.name)}</b></td><td class="n">${x.low}</td>${money_?`<td class="n">${x.amt!=null?money(x.amt):''}</td>`:''}</tr>`).join('')}</table>`
      :'<p>No skins won.</p>'}</div>`; };
  // donated prizes typed on the Results page, listed once at the end (instead of in every row)
  const given=[...(R.overall||[]).flatMap(o=>o.awards.map(a=>({f:o.name,a}))),...R.flights.flatMap(f=>f.awards.map(a=>({f:f.name,a})))].filter(x=>x.a.prize);
  const html=`<div class="rp-sub">${{gross:'Gross',net:'Net',both:'Gross & Net'}[s.mode]} · ${R.flights.reduce((n,f)=>n+f.rows.length,0)} golfers · # = position by ${basis==='totG'?'gross':'net'}</div><div class="rp-ovs">${overall}</div>
    <div class="rp-cols">${R.flights.map(f=>`<div class="rp-block"><h2>${esc(f.name)}</h2>${table(f)}</div>`).join('')}</div>
    ${given.length?`<div class="rp-o"><b>🎁 Prizes:</b> ${given.map(x=>`${esc(x.f)} ${x.a.place} ${x.a.cat}: ${esc(x.a.name)} – ${esc(x.a.prize)}`).join(' · ')}</div>`:''}
    ${skinsAll()}${tMoneyHTML(R)}`;
  tPrint(`${T.d.name} ${T.d.year||''} – ${upto===s.rounds?'Final Results':'After Round '+upto}`,html,'results',el=>{ const h1=el.querySelector('h1'); if(!h1) return; let f=24; h1.style.fontSize=f+'px'; while(h1.scrollWidth>h1.clientWidth&&f>12){ f-=0.5; h1.style.fontSize=f+'px'; } }); }

/* ---------- publish to the golfer app (names, tee times, scores totals; never hole-by-hole) ---------- */
function tPublicCopy(){
  const d=T.d, s=d.settings, played=tRoundsPlayed(), P=Object.fromEntries(tPlayers(0).map(p=>[p.id,p]));
  const pub={name:d.name,year:d.year,rounds:d.rounds.slice(0,s.rounds).map((r,i)=>({date:r.date,course:r.course?r.course.name:'',
      draw:r.draw.published&&r.draw.mode!=='none'&&r.draw.groups?{mode:r.draw.mode,groups:r.draw.groups.map((g,gi)=>({label:drawLabel(r.draw,gi,r.draw.groups.length),players:g.filter(id=>P[id]).map(id=>({name:P[id].name,gcn:P[id].gcn}))}))}:null})),
    settings:{mode:s.mode,places:s.places,rounds:s.rounds,purse:!!s.purse,skinsMoney:!!s.skinsMoney,flightSkins:s.flightSkins||'off',par3Skins:!!s.par3Skins},results:null};
  if(d.pubResults&&played){ const R=tResults(played);
    pub.results={upto:played,final:played===s.rounds,
      overall:(R.overall||[]).map(o=>({name:o.name,awards:o.awards.map(a=>({gcn:P[a.id].gcn,name:a.name,place:a.place,cat:a.cat,score:a.score,prize:a.prize||''}))})),
      flights:R.flights.map(f=>({name:f.name,rows:f.rows.map(r=>({name:r.name,gcn:r.gcn,rounds:r.rounds.map(x=>x?{gross:x.gross,net:x.net}:null),totG:r.complete?r.totG:null,totN:r.complete?r.totN:null})),
      awards:f.awards.map(a=>({gcn:P[a.id].gcn,name:a.name,place:a.place,cat:a.cat,prize:a.prize||'',amount:s.purse?a.amount:0})),
      skins:f.skins.map(x=>({round:x.round,value:s.skinsMoney?x.value:0,holes:x.holes.map(o=>({hole:o.hole,low:o.low,name:o.name,gcn:P[o.id].gcn}))}))})),
      // par 3 skins: winners only show what they won; a hole nobody won says "No skin" (carry-over money stays off the phones)
      par3:R.par3.map(p=>({round:p.round,hole:p.hole,name:p.name,gcn:p.winner?P[p.winner].gcn:null,low:p.winner?p.low:null,pot:p.winner&&s.skinsMoney?p.pot:null}))}; }
  return pub;
}
async function tPublish(what){
  const d=T.d;
  if(what==='draw'){ const r=d.rounds[T.round]; if(!r.draw.groups) return; r.draw.published=true; }
  else d.pubResults=true;
  await tFlush();
  // pubAt / pubWhat: when and what was just posted (the golfer app opens it when it comes on screen soon after)
  const {error}=await sb.rpc('tourn_publish',{tid:T.id,code:T.code,pub:{...tPublicCopy(),pubAt:new Date().toISOString(),pubWhat:what==='draw'?'tee':'res'}});
  if(error){ console.error(error); return alert('Could not publish. Please check the internet.'); }
  const gcns=tPlayers(0).map(p=>p.gcn).filter(Boolean);
  // The alert says which tournament and what was posted; tapping it opens that tournament in the app
  const title=`🏆 ${d.name}${d.year?' '+d.year:''}`, played=tRoundsPlayed(), rd=d.rounds[T.round]||{};
  const body=what==='draw'
    ?`${d.settings.rounds>1?'Round '+(T.round+1)+' tee times':'Tee times'} are posted${rd.date?' for '+fmtDate(rd.date):''}. Tap to see your tee time.`
    :`${played>=d.settings.rounds?'Final results':played?'Results after round '+played:'Results'} are posted. Tap to see the leaderboard.`;
  try{ await sb.functions.invoke('send-push',{body:{tournamentId:T.id,code:T.code,golferIds:gcns,title,body,url:'./?t='+T.id+'&v='+(what==='draw'?'tee':'res')}}); }catch(e){ console.error(e); }
  tSave(); tRender(); alert(what==='draw'?'Tee times are on the golfer app. Players with alerts turned on got a message.':'Results are on the golfer app. Players with alerts turned on got a message.');
}
