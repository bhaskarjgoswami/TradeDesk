'use strict';
// Journal home: month calendar of daily results with week totals, and a monthly summary.
// Clicking a day opens the existing day view (trades, stats, trade form).
const CAL={month:null,mode:'$',selected:null,filter:'all',search:'',notes:{}};
try{CAL.mode=localStorage.getItem('tj_cal_mode')||'$';}catch{}
// Book view heatmap range: 'year' (12-month squares) or 'month' (one month, big squares).
CAL.view='year';try{if(localStorage.getItem('tj_heat_view')==='month')CAL.view='month';}catch{}
const calIso=d=>d.toLocaleDateString('en-CA');
const calMonday=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
const calCapital=()=>Number(WS.prefs.settings.capital)||0;
// Toggle shows the display currency's own symbol ($, ₹, €...).
const calSymbol=()=>{try{return (0).toLocaleString(undefined,{style:'currency',currency:wsDisplayCurrency()==='USDT'?'USD':wsDisplayCurrency(),currencyDisplay:'narrowSymbol'}).replace(/[\d.,\s]/g,'')||'$';}catch{return '$';}};
const calR=t=>t.r_multiple===null||t.r_multiple===''||!Number.isFinite(Number(t.r_multiple))?null:Number(t.r_multiple);
const calSigned=(text,value)=>value>0?'+'+text:text;
// One day/week value in the selected unit: net money, % of starting balance, or summed R.
function calValue(trades){const closed=trades.filter(wsClosed);if(!closed.length)return null;
  if(CAL.mode==='R'){const rs=closed.map(calR).filter(v=>v!==null);return rs.length?rs.reduce((a,b)=>a+b,0):null;}
  const net=closed.reduce((a,t)=>a+wsNet(t),0);return CAL.mode==='%'?net/calCapital()*100:net;}
function calFormat(value){if(value===null)return '—';if(CAL.mode==='R')return calSigned(wsNum(value,2)+'R',value);if(CAL.mode==='%')return calSigned(wsNum(value,2)+'%',value);return calSigned(money(value),value);}
function calByDate(){const map=new Map();allTrades.forEach(t=>{if(!t.date)return;const list=map.get(t.date)||[];list.push(t);map.set(t.date,list);});return map;}

// Phone cells are ~46px wide: show a compact value (1.2K, -840) without the currency or a "+"; the cell colour carries the sign.
// Short money for day cells (+$4.2K, -$350, +$19.5) in the journal's display currency.
function calShortMoney(value){const cur=wsDisplayCurrency(),amount=Number(value)*wsFx();
  try{return calSigned(new Intl.NumberFormat(window.TDLocale?.language||undefined,{style:'currency',currency:cur==='USDT'?'USD':cur,currencyDisplay:'narrowSymbol',notation:'compact',maximumFractionDigits:Math.abs(amount)<100?2:Math.abs(amount)<1000?0:1}).format(amount),amount);}catch{return calFormat(value);}}
function calDayValue(value){return CAL.mode==='R'?calFormat(value):calShortMoney(value);}
function calCompact(value){if(CAL.mode==='R')return wsNum(value,1)+'R';try{return new Intl.NumberFormat(window.TDLocale?.language||undefined,{notation:'compact',maximumFractionDigits:1}).format(value);}catch{return calFormat(value);}}
const calTrades=n=>`${n} trade${n===1?'':'s'}`;
// Year heatmap (book view): one square per day for the last 53 weeks, coloured by that day's result.
function calYearHeat(byDate,today){
  const end=new Date(today+'T12:00:00'),start=calMonday(new Date(end.getFullYear(),end.getMonth(),end.getDate()-52*7));
  const days=[];for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1))days.push(new Date(d));
  const vals=days.map(d=>{const iso=calIso(d),trades=byDate.get(iso)||[];return {d,iso,n:trades.length,v:calValue(trades)};});
  const max=Math.max(0,...vals.map(x=>Math.abs(x.v||0)));
  const traded=vals.filter(x=>x.v!==null&&x.n);
  const net=traded.reduce((a,x)=>a+x.v,0);
  const best=traded.reduce((b,x)=>!b||x.v>b.v?x:b,null),worst=traded.reduce((b,x)=>!b||x.v<b.v?x:b,null);
  const fmtDay=x=>x?x.d.toLocaleDateString(window.TDLocale?.language||undefined,{month:'short',day:'numeric'}):'';
  let lastMonth=-1;const months=[];
  for(let w=0;w*7<vals.length;w++){const m=vals[w*7].d.getMonth();if(m!==lastMonth){months.push(`<span style="grid-column:${w+1}">${esc(vals[w*7].d.toLocaleDateString(window.TDLocale?.language||undefined,{month:'short'}))}</span>`);lastMonth=m;}}
  const cells=vals.map(x=>{const tone=x.v>0?'pos':x.v<0?'neg':x.n?'flat':'',heat=x.v&&max?Math.min(1,Math.abs(x.v)/max).toFixed(2):0;
    const label=`${x.d.toLocaleDateString(window.TDLocale?.language||undefined,{weekday:'short',month:'short',day:'numeric'})}${x.n?`: ${calFormat(x.v)}, ${calTrades(x.n)}`:''}`;
    return `<button type="button" class="cy-day ${tone} ${x.iso===today?'today':''} ${x.iso===CAL.selected?'sel':''}" style="--heat:${heat}" data-cal-day="${x.iso}" title="${esc(label)}" aria-label="${esc(label)}"></button>`;}).join('');
  const stat=(label,value,sub,tone)=>`<div class="cy-stat"><span>${label}</span><b class="${tone||''}">${value}</b>${sub?`<small>${sub}</small>`:''}</div>`;
  return `<section class="cal-year" aria-label="Last 12 months">
    <div class="cy-stats">${stat('Last 12 months',traded.length?calFormat(net):'—',`${traded.length} trading day${traded.length===1?'':'s'}`,net>0?'pos':net<0?'neg':'')}${stat('Best day',best&&best.v>0?calFormat(best.v):'—',best&&best.v>0?fmtDay(best):'','pos')}${stat('Worst day',worst&&worst.v<0?calFormat(worst.v):'—',worst&&worst.v<0?fmtDay(worst):'','neg')}</div>
    <div class="cy-wrap" style="--weeks:${Math.ceil(vals.length/7)}"><div class="cy-wdays" aria-hidden="true"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>
    <div class="cy-body"><div class="cy-months" aria-hidden="true">${months.join('')}</div><div class="cy-grid">${cells}</div></div></div>
    <div class="cal-legend cy-legend" aria-hidden="true"><span>Losses</span><i class="l3"></i><i class="l2"></i><i class="l1"></i><i class="l0"></i><i class="w1"></i><i class="w2"></i><i class="w3"></i><span>Wins</span></div>
  </section>`;}
function renderMonth(){const now=new Date(),today=calIso(now);if(!CAL.month)CAL.month=new Date(now.getFullYear(),now.getMonth(),1);
  // Book view: today's day panel (the sticky note) is open the first time the journal shows, on wide screens.
  if(!CAL.autoOpened){CAL.autoOpened=true;if(document.documentElement.hasAttribute('data-book')&&!CAL.selected&&!matchMedia('(max-width:980px)').matches)CAL.selected=today;}if(CAL.mode==='%')CAL.mode='$';
  const first=CAL.month,year=first.getFullYear(),month=first.getMonth(),start=calMonday(first),byDate=calByDate(),isCurrent=year===now.getFullYear()&&month===now.getMonth();
  const cells=[];for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);cells.push(d);}
  // Heatmap strength: each day's size relative to the month's biggest day (book view colours cells by it).
  let heatMax=0;for(const d of cells){if(d.getMonth()!==month)continue;const v=calValue(byDate.get(calIso(d))||[]);if(v)heatMax=Math.max(heatMax,Math.abs(v));}
  const dayCell=d=>{const iso=calIso(d),inMonth=d.getMonth()===month,trades=byDate.get(iso)||[],value=calValue(trades),tone=value>0?'pos':value<0?'neg':trades.length?'flat':'';const heat=value&&heatMax?Math.min(1,Math.abs(value)/heatMax).toFixed(2):0;
    return `<button type="button" class="cal-day ${inMonth?'':'out'} ${tone} ${iso===today?'today':''} ${iso===CAL.selected?'sel':''}" ${iso===today?'aria-current="date"':''} aria-pressed="${iso===CAL.selected}" data-cal-day="${iso}" style="--heat:${heat}" aria-label="${esc(d.toLocaleDateString(window.TDLocale?.language||undefined,{weekday:'long',month:'long',day:'numeric'}))}${trades.length?`, ${calTrades(trades.length)}, ${calFormat(value)}`:''}"><span class="cal-num">${iso===today?`<span class="cal-today"><span class="cal-today-label">Today </span>${d.getDate()}</span>`:d.getDate()}</span>${trades.length?`<span class="cal-count">${calTrades(trades.length)}</span><b class="cal-val">${value===null?'Open':calDayValue(value)}</b><b class="cal-val-short" aria-hidden="true">${value===null?'Open':CAL.mode==='R'?calCompact(value):calShortMoney(value)}</b>`:''}</button>`;};
  // One row per week that touches the month; the last cell is that whole week's total.
  const weeks=[];for(let w=0;w<6;w++){const days=cells.slice(w*7,w*7+7);if(days.some(d=>d.getMonth()===month))weeks.push(days);}
  const weekCell=(days,n)=>{const trades=days.flatMap(d=>byDate.get(calIso(d))||[]),value=calValue(trades),current=days.some(d=>calIso(d)===today);
    return `<div class="cal-wkcell ${value>0?'pos':value<0?'neg':''} ${current?'current':''}" role="group" aria-label="${trades.length?`Week ${n}, ${calTrades(trades.length)}, ${calFormat(value)}`:`Week ${n}`}"><span class="cal-wkcell-label">Week ${n}</span>${trades.length?`<b class="cal-wkcell-val"><span class="cal-wk-full">${calFormat(value)}</span><span class="cal-wk-short" aria-hidden="true">${value===null?'-':calCompact(value)}</span></b><span class="cal-wkcell-count">${calTrades(trades.length)}</span>`:'<span class="cal-wkcell-count">No trades</span>'}</div>`;};
  const grid=weeks.map((days,i)=>days.map(dayCell).join('')+weekCell(days,i+1)).join('');
  const monthTrades=allTrades.filter(t=>t.date&&t.date.startsWith(`${year}-${String(month+1).padStart(2,'0')}`));
  const yEnd=new Date(today+'T12:00:00'),yearFrom=calIso(calMonday(new Date(yEnd.getFullYear(),yEnd.getMonth(),yEnd.getDate()-52*7))),yearTrades=allTrades.filter(t=>t.date&&t.date.slice(0,10)>=yearFrom&&t.date.slice(0,10)<=today);
  const mClosed=monthTrades.filter(wsClosed),mValue=calValue(monthTrades),mWins=mClosed.filter(t=>wsNet(t)>0).length;
  const monthLine=monthTrades.length?`<p class="cal-msum"><b class="${mValue>0?'pos':mValue<0?'neg':''}">${calFormat(mValue)}</b><span>${calTrades(monthTrades.length)}</span>${mClosed.length?`<span>${wsNum(mWins/mClosed.length*100,0)}% win</span>`:''}</p>`:'';
  const firstRun=window.tradesLoaded&&!allTrades.length;
  const welcome=firstRun?`<section class="ws-card cal-first" aria-labelledby="calFirstTitle"><div><h2 id="calFirstTitle">Add your first trade</h2><p>Log a trade by hand, or bring in your history from a broker CSV. Your calendar, P&amp;L and stats fill in from there.</p></div><div class="cal-first-actions">${wsBtn('Log your first trade','cal-add')}${wsBtn('Import broker CSV','import',true)}${wsBtn('Connect an exchange','connect-exchange',true)}</div></section>`:'';
  $('#ws-month').innerHTML=`<div class="cal-head"><div class="cal-title"><h1>Journal</h1><div class="cal-tctrl"><div class="cal-seg cal-seg-title" role="group" aria-label="Show values as">${[['$','Net P&L in money'],['R','R-multiple']].map(([m,label])=>`<button type="button" data-cal-mode="${m}" aria-pressed="${CAL.mode===m}" title="${label}">${m==='$'?esc(calSymbol()):m}</button>`).join('')}</div>${firstRun?'':`<div class="cy-switch" role="group" aria-label="Heatmap range">${[['year','Year'],['month','Month']].map(([v,l])=>`<button type="button" data-cy-view="${v}" aria-pressed="${CAL.view===v}">${l}</button>`).join('')}</div>`}</div><p>Review your trades, emotions, and patterns to build consistency and self-awareness.</p></div>${CAL.selected?'<div class="cal-dayhead" id="calDayHead"></div>':''}<div class="ws-actions"><div class="cal-seg" role="group" aria-label="Show values as">${[['$','Net P&L in money'],['R','R-multiple']].map(([m,label])=>`<button type="button" data-cal-mode="${m}" aria-pressed="${CAL.mode===m}" title="${label}">${m==='$'?esc(calSymbol()):m}</button>`).join('')}</div><button type="button" class="cal-sync" id="calSync" data-needs-delta ${window.tdDeltaConnected?'':'hidden'} aria-label="Sync trades from broker" data-tip="Sync trades from broker"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg></button>${wsBtn('Import trades','import',true)}${wsBtn('+ Add trade','cal-add',true)}<button type="button" class="cal-arrow cal-toggle" id="calPanelToggle" aria-label="${CAL.selected?'Hide day details':'Day details'}" title="${CAL.selected?'Hide day details':'Day details'}" aria-expanded="${Boolean(CAL.selected)}">${CAL.selected?'»':'«'}</button></div></div>${welcome}<div class="cal-layout ${CAL.selected?'with-panel':''}"><div class="cal-main cy-mode-${CAL.view}">${firstRun?'':calYearHeat(byDate,today)}
  <section class="ws-card cal-card"><div class="cal-bar"><div class="cal-nav"><button type="button" class="cal-arrow" data-cal-shift="-1" aria-label="Previous month">‹</button><button type="button" class="cal-arrow" data-cal-shift="1" aria-label="Next month">›</button><h2>${esc(first.toLocaleDateString(window.TDLocale?.language||undefined,{month:'long',year:'numeric'}))}</h2></div>${monthLine}<button type="button" class="cal-this" data-cal-shift="0" ${isCurrent?'disabled':''}>This month</button></div>
  <div class="cal-week">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<span>${d}</span>`).join('')}<span class="cal-week-total">Week</span></div><div class="cal-grid">${grid}</div><div class="cal-legend" aria-hidden="true"><span>Losses</span><i class="l3"></i><i class="l2"></i><i class="l1"></i><i class="l0"></i><i class="w1"></i><i class="w2"></i><i class="w3"></i><span>Wins</span></div></section>
  ${firstRun?'':`<div class="cal-bottom"><section class="ws-card">${CAL.view==='year'?calSummary(yearTrades,first,'Last 12 months summary','No closed trades in the last 12 months'):calSummary(monthTrades,first)}</section></div>`}</div>${CAL.selected?`<div class="cal-side"><aside class="ws-card cal-panel" id="calPanel" aria-label="Day details"></aside><div class="cal-side-actions"><button type="button" class="btn ghost cal-sync-btn" data-cal-sync data-needs-delta ${window.tdDeltaConnected?'':'hidden'}>Sync broker</button>${wsBtn('Import trades','import',true)}${wsBtn('+ Add trade','cal-add-day',true)}</div></div>`:''}</div>`;
  $$('#ws-month [data-cal-day]').forEach(cell=>cell.onclick=()=>calSelect(cell.dataset.calDay));
  $$('#ws-month [data-cy-view]').forEach(b=>b.onclick=()=>{CAL.view=b.dataset.cyView;try{localStorage.setItem('tj_heat_view',CAL.view);}catch{}renderMonth();});
  $('#calSync').onclick=calSyncBroker;$$('#ws-month [data-cal-sync]').forEach(b=>b.onclick=calSyncBroker);window.tdCheckDelta?.();
  $('#calPanelToggle').onclick=()=>{if(CAL.selected)CAL.selected=null;else CAL.selected=isCurrent?today:calIso(first);renderMonth();};
  if(CAL.selected)renderDayPanel();
  $$('#ws-month [data-cal-shift]').forEach(button=>button.onclick=()=>{const shift=Number(button.dataset.calShift);CAL.month=shift?new Date(year,month+shift,1):new Date(now.getFullYear(),now.getMonth(),1);renderMonth();});
  $$('#ws-month [data-cal-mode]').forEach(button=>button.onclick=()=>{CAL.mode=button.dataset.calMode;try{localStorage.setItem('tj_cal_mode',CAL.mode);}catch{}renderMonth();});}

function calSummary(trades,first,heading,emptyMsg){const closed=trades.filter(wsClosed),s=wsSummary(closed),rs=closed.map(calR).filter(v=>v!==null),nets=closed.map(wsNet),title=heading?esc(heading):`${esc(first.toLocaleDateString(window.TDLocale?.language||undefined,{month:'long'}))} summary`;
  if(!closed.length)return `<h2>${title}</h2>${wsEmpty(emptyMsg||'No closed trades this month','Results, R distribution and win rate appear after your first closed trade.')}`;
  const buckets=[['≤-2R',r=>r<=-2],['-2R to -1R',r=>r>-2&&r<=-1],['-1R to 0',r=>r>-1&&r<0],['0 to 1R',r=>r>=0&&r<1],['1R to 2R',r=>r>=1&&r<2],['≥2R',r=>r>=2]].map(([label,test])=>[label,rs.filter(test).length]);
  const max=Math.max(1,...buckets.map(b=>b[1])),step=max<=5?1:max<=10?2:max<=25?5:10,top=Math.ceil(max/step)*step,ticks=[];for(let v=0;v<=top;v+=step)ticks.push(v);
  const chart=rs.length?`<div class="cal-hist" role="img" aria-label="R-multiple distribution: ${buckets.map(([l,n])=>`${l} ${n}`).join(', ')}"><div class="cal-hist-y">${ticks.slice().reverse().map(v=>`<span>${v}</span>`).join('')}</div><div class="cal-hist-plot">${ticks.map(v=>`<i class="cal-grid-line" style="bottom:${v/top*100}%"></i>`).join('')}${buckets.map(([label,n])=>`<div class="cal-hist-col${n/top>0.8?' hi':''}" style="--h:${n/top*100}%" data-tip="${esc(label)}: ${n} trade${n===1?'':'s'}" tabindex="0"><b style="height:${n/top*100}%"></b></div>`).join('')}</div><div class="cal-hist-x">${buckets.map(([label])=>`<span>${esc(label)}</span>`).join('')}</div></div>`:wsEmpty('No R recorded','Add a stop price to your trades to see the R distribution.');
  const expectancy=CAL.mode==='R'?(rs.length?wsNum(rs.reduce((a,b)=>a+b,0)/rs.length,2)+'R':'—'):calSigned(money(s.expectancy),s.expectancy);
  const rows=[['Expectancy',expectancy],['Win rate',wsNum(s.winRate,1)+'%'],['Avg win',s.wins?calSigned(money(s.avgWin),s.avgWin):'—'],['Avg loss',s.losses?money(s.avgLoss):'—'],['Best trade',calSigned(money(Math.max(...nets)),Math.max(...nets))],['Worst trade',money(Math.min(...nets))],['Total trades',`${closed.length}`]];
  return `<h2>${title}</h2><div class="cal-summary">${chart}<div class="cal-stats">${rows.map(([label,value],i)=>`<div class="cal-stat ${i===0?'lead':''}"><span>${label}</span><b class="num">${value}</b></div>`).join('')}<div class="cal-wl">${s.wins}W/${s.losses}L</div></div></div>`;}


// Broker sync: import every closed Delta round-trip into the journal, then refill the calendar.
function calSyncBusy(on){const icon=$('#calSync');if(icon){icon.classList.toggle('busy',on);icon.disabled=on;icon.dataset.tip=on?'Syncing…':'Sync trades from broker';}document.querySelectorAll('[data-cal-sync]').forEach(b=>{b.classList.toggle('busy',on);b.disabled=on;b.textContent=on?'Syncing…':'Sync broker';});}
async function calSyncBroker(){if(document.querySelector('#calSync.busy,[data-cal-sync].busy'))return;calSyncBusy(true);
  try{const response=await fetch('/api/delta/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({timezone:tfZoneName()})});const r=await response.json();
    if(r.error==='no-credentials'){toast('No broker API keys. Add your Delta keys in Settings → Integrations.');return;}
    if(!response.ok||r.error){toast(r.detail||r.error||'Sync failed');return;}
    await loadAll();
    if(r.imported&&r.latest){const d=new Date(r.latest+'T12:00:00');CAL.month=new Date(d.getFullYear(),d.getMonth(),1);CAL.selected=r.latest;}
    renderMonth();
    toast(r.imported?`Synced ${r.imported} new trade${r.imported===1?'':'s'} from Delta${r.skipped?` · ${r.skipped} already in journal`:''}`:`Up to date · ${r.closed} closed trade${r.closed===1?'':'s'} already in journal`);}
  catch{toast('Could not reach the broker. Check your connection and try again.');}
  finally{calSyncBusy(false);}}
// ---------- day panel ----------
const CAL_EMOJI={Calm:'😌',Confident:'😎',Anxious:'😰',FOMO:'😬',Frustrated:'😤',Tired:'😴',Satisfied:'😊',Relieved:'😮‍💨',Regretful:'😞'};
function calSelect(date){const d=new Date(date+'T12:00:00');CAL.selected=date;CAL.filter='all';CAL.search='';if(d.getMonth()!==CAL.month?.getMonth()||d.getFullYear()!==CAL.month?.getFullYear())CAL.month=new Date(d.getFullYear(),d.getMonth(),1);renderMonth();}
window.calShowDay=date=>{calSelect(date);if(view!=='month')setView('month');};
function calRow(label,value,action=''){return `<div class="cal-prow"><span>${label}</span>${action?`<button type="button" class="ws-link" ${action}>${value}</button>`:`<b>${value}</b>`}</div>`;}
function calSpread(){return document.documentElement.hasAttribute('data-book')&&matchMedia('(min-width:1180px)').matches;}
function calPlaceDayHead(){const slot=$('#calDayHead'),panel=$('#calPanel');if(!slot||!panel)return;const head=panel.querySelector('.cal-phead')||slot.querySelector('.cal-phead');if(!head)return;
  if(calSpread()){slot.replaceChildren(head);}else if(head.parentElement!==panel){panel.prepend(head);}}
matchMedia('(min-width:1180px)').addEventListener('change',()=>{if($('#calPanel'))calPlaceDayHead();});
function renderDayPanel(){const panel=$('#calPanel');if(!panel)return;const date=CAL.selected,today=wsLocalDate(),trades=allTrades.filter(t=>t.date===date),closed=trades.filter(wsClosed),s=wsSummary(trades);
  const rs=closed.map(calR).filter(v=>v!==null),avgR=rs.length?rs.reduce((a,b)=>a+b,0)/rs.length:null;
  const net=s.net,[whole,cents]=money(net).split(/(?=[.,]\d{2}(?:\D*)$)/);
  const pd=new Date(date+'T12:00:00'),loc=window.TDLocale?.language||undefined;
  panel.innerHTML=`<div class="cal-phead"><div class="cal-pstrip" aria-hidden="true">${esc(pd.toLocaleDateString(loc,{month:'long',year:'numeric'}))}</div><button type="button" class="cal-arrow" data-cal-step="-1" aria-label="Previous day">‹</button><button type="button" class="cal-arrow" data-cal-step="1" aria-label="Next day">›</button><h2><span class="cal-plong">${esc(pd.toLocaleDateString(loc,{weekday:'short',month:'long',day:'numeric'}))}${date===today?' <span class="cal-ptoday">· Today</span>':''}</span><span class="cal-pbig" aria-hidden="true"><span class="cal-pwd"><b>${esc(pd.toLocaleDateString(loc,{weekday:'long'}))}</b><small>${esc(pd.toLocaleDateString(loc,{month:'long',year:'numeric'}))}${date===today?' · Today':''}</small></span><span class="cal-pday">${esc(pd.toLocaleDateString(loc,{day:'numeric'}))}</span></span></h2><button type="button" class="cal-this" data-cal-today ${date===today?'disabled':''}>Today</button><button type="button" class="cal-arrow cal-pclose" data-cal-close aria-label="Close day panel">×</button></div>
  <div class="cal-pbox">Summary</div><div class="cal-pstats cal-ptop"><div><div class="cal-pnet ${closed.length?wsSign(net):'muted'}">${closed.length?`${esc(whole)}<small>${esc(cents||'')}</small>`:'—'}</div><span class="cal-plabel">Net P&amp;L</span></div><div><b>${closed.length?wsNum(s.winRate,1)+'%':'—'}</b><span>Win rate</span></div><div><b>${avgR===null?'—':wsNum(avgR,2)+'R'}</b><span>Average R</span></div></div>
  <label class="cal-note"><span aria-hidden="true">✎</span><input id="calNote" placeholder="Add a note" value="${esc(CAL.notes[date]??'')}" aria-label="Note for this day"><span class="cal-note-status" id="calNoteStatus" role="status"></span></label>
  <div class="cal-pfilter"><div class="cal-seg cal-tabs">${[['all','All',trades.length],['wins','Wins',s.wins],['losses','Losses',s.losses]].map(([k,l,n])=>`<button type="button" data-cal-filter="${k}" aria-pressed="${CAL.filter===k}">${l} (${n})</button>`).join('')}</div><input id="calSearch" placeholder="Instrument" value="${esc(CAL.search)}" aria-label="Filter by instrument"></div>
  <div id="calTrades"></div><button type="button" class="btn ghost cal-padd" data-cal-add-day>+ Add trade for this day</button>`;
  renderPanelTrades();
  panel.querySelectorAll('[data-cal-step]').forEach(b=>b.onclick=()=>calSelect(calIso(new Date(new Date(date+'T12:00:00').getTime()+Number(b.dataset.calStep)*864e5))));
  panel.querySelector('[data-cal-today]').onclick=()=>calSelect(today);panel.querySelector('[data-cal-close]').onclick=()=>{CAL.selected=null;renderMonth();};
  panel.querySelectorAll('[data-cal-filter]').forEach(b=>b.onclick=()=>{CAL.filter=b.dataset.calFilter;panel.querySelectorAll('[data-cal-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderPanelTrades();});
  $('#calSearch').oninput=event=>{CAL.search=event.target.value;renderPanelTrades();};
  panel.querySelector('[data-cal-add-day]').onclick=()=>openTradePage(null,date);
  calPlaceDayHead();
  const note=$('#calNote');note.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();note.blur();}};note.onchange=()=>calSaveNote(date,note.value.trim());
  if(!(date in CAL.notes))fetch('/api/daylog?date='+encodeURIComponent(date)).then(r=>r.json()).then(d=>{CAL.notes[date]=d.log?.overall||'';const input=$('#calNote');if(input&&CAL.selected===date&&document.activeElement!==input)input.value=CAL.notes[date];}).catch(()=>{});}
function renderPanelTrades(){const target=$('#calTrades');if(!target)return;const q=CAL.search.trim().toLowerCase();
  const list=allTrades.filter(t=>t.date===CAL.selected).filter(t=>CAL.filter==='all'||(CAL.filter==='wins'?wsClosed(t)&&wsNet(t)>0:wsClosed(t)&&wsNet(t)<0)).filter(t=>!q||String(t.symbol||'').toLowerCase().includes(q)).sort((a,b)=>String(a.entry_time||'').localeCompare(String(b.entry_time||''))||a.id-b.id);
  if(!list.length){target.innerHTML=`<p class="cal-pempty">${allTrades.some(t=>t.date===CAL.selected)?'No trades match this filter.':'No trades on this day.'}</p>`;return;}
  target.innerHTML=`<table class="cal-ptable"><thead><tr><th>Instrument</th><th>Direction</th><th class="right">P&amp;L</th><th class="right"><span class="sr-only">Review</span></th></tr></thead><tbody>${list.map(t=>{const long=t.direction==='Long';
    return `<tr tabindex="0" data-cal-trade="${t.id}" aria-label="Open ${esc(t.symbol||'trade')}"><td class="cal-inst">${wsReviewed(t)?'':'<span class="cal-missing" tabindex="0" role="img" aria-label="Journal is missing" data-tip="Journal is missing"></span>'}<b>${esc(t.symbol||'—')}</b></td><td class="${long?'pos':'neg'}">${long?'↑ Long':'↓ Short'}</td><td class="right num ${wsClosed(t)?wsSign(wsNet(t)):''}">${wsClosed(t)?money(wsNet(t)):'Open'}</td><td class="right cal-rv">${wsReviewed(t)?'<span class="cal-reviewed" title="Reviewed">✓</span>':`<button type="button" class="cal-review-btn" data-cal-review="${t.id}">Review</button>`}</td></tr>`;}).join('')}</tbody></table>`;
  target.querySelectorAll('[data-cal-review]').forEach(b=>b.onclick=event=>{event.stopPropagation();const t=allTrades.find(x=>x.id===Number(b.dataset.calReview));if(t){window.tfNextHeading='Add Journal';openTradePage(t);}});
  target.querySelectorAll('[data-cal-trade]').forEach(row=>{const open=()=>openTradeDetail(Number(row.dataset.calTrade));row.onclick=open;row.onkeydown=event=>{if(event.target===row&&['Enter',' '].includes(event.key)){event.preventDefault();open();}};});}
// The day note is the day log's "overall" field; merge into the saved log so other fields stay.
async function calSaveNote(date,value){const status=$('#calNoteStatus');if(status)status.textContent='Saving…';
  try{const fresh=(await (await fetch('/api/daylog?date='+encodeURIComponent(date))).json()).log||{};const response=await fetch('/api/daylog',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fresh,overall:value,date})});if(!response.ok)throw Error();CAL.notes[date]=value;if(status&&CAL.selected===date)status.textContent='Saved';}
  catch{if(status)status.textContent='Not saved';}}

// ---------- wiring ----------
const calBaseRender=window.renderWorkspaceView;
window.renderWorkspaceView=function(key){if(key==='month')renderMonth();else if(key==='performance')renderPerformanceWorkspace();else calBaseRender(key);};
const calBaseSetView=setView;
// The day view belongs to the Journal nav item and always shows the day (no day list).
setView=function(v){calBaseSetView(v);if(v==='journal'){$('#app').classList.add('detail');$$('.navitem').forEach(n=>n.classList.toggle('on',n.dataset.view==='month'));}};
$('#backBtn').textContent='‹ Calendar';$('#backBtn').onclick=()=>setView('month');
Object.assign(wsActions,{'cal-add-day':()=>openTradePage(null,CAL.selected||wsLocalDate()),'cal-add':async()=>{await selectDay(wsLocalDate());await wsNewTrade();},calendar:()=>setView('month'),'connect-exchange':()=>{settingsTab='integrations';setView('settings');}});
