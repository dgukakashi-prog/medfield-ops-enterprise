// Phase E: cheaper dashboard counts, coverage lists, realtime updates, reminder texts in Arabic.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const fire=(el,t='change')=>el.dispatchEvent(new Event(t,{bubbles:true}));
(async()=>{try{
 await wait(30);
 const calls=[],fromCalls=[],counts={};let fail=null;
 const T1={id:'t1',name:'Team <1>'},T2={id:'t2',name:'Team 2'};
 const tables={profiles:[{id:'m1',full_name:'Mem One',member_code:'M1'},{id:'m2',full_name:'Mem Two',member_code:'M2'}],member_team_assignments:[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t2'}],teams:[T1,T2],supervisor_team_assignments:[{team_id:'t1'},{team_id:'t2'}],notifications:[{id:'n1',event_type:'report_reminder',title:'Daily report reminder',body:'You have not submitted your daily report for 2026-12-02.',created_at:'2026-12-02T14:00:00Z',read_at:null}]};
 const from=t=>{const rec={t,sel:null,opts:null,lim:null};fromCalls.push(rec);const rows=tables[t]||[];
  const q=new Proxy({},{get:(_,k)=>{
   if(k==='then')return res=>res({data:(rec.opts&&rec.opts.head)?null:rows,error:null,count:(rec.opts&&rec.opts.head)?(counts[t]??rows.length):rows.length});
   if(k==='select')return(c,o)=>{rec.sel=c;rec.opts=o;return q;};
   if(k==='limit')return n=>{rec.lim=n;return q;};
   if(k==='maybeSingle')return async()=>({data:rows[0]||null,error:null});
   return()=>q;}});return q;};
 const row=(id,name,visits,last)=>({id,name,specialty:'Cardio',classification:'A',locations:'Loc <1>',visits,last_in_period:visits?last:null,last_any:last||null});
 const cov=(extra={})=>Object.assign({from:'2026-11-29',to:'2026-12-05',total:4,covered:1,missed:3,truncated:false,rows:[row('d1','Dr <b>Zed</b>',0,null),row('d2','Dr Yan',0,'2026-10-01'),row('d3','=cmd|calc',0,'2026-09-01'),row('d4','Dr Seen',2,'2026-12-01')]},extra);
 let covResp=cov();
 const channels=[];
 const makeClient=(withChannel)=>{const c={from,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push([n,a]);
  if(fail&&n===fail.name)return {data:null,error:{message:fail.msg}};
  if(n==='analytics_summary')return {data:{doctor_visits:5,pharmacy_visits:1,reports_total:2,reports_submitted:1,reports_target:0,daily:[],members:[]},error:null};
  if(n==='recent_reports')return {data:[],error:null};
  if(n==='team_cycle')return {data:{start:'2026-11-29',end:'2026-12-05',has_meeting_day:true},error:null};
  if(n==='coverage_list')return {data:covResp,error:null};
  if(n==='person_info')return {data:{team:{name:'T'},supervisor:{name:'S'},locations_count:1,doctors_count:2},error:null};
  return {data:null,error:null};}};
  if(withChannel){c.channel=name=>{const ch={name,handlers:[],subscribed:false,on(type,filter,cb){ch.handlers.push({type,filter,cb});return ch;},subscribe(){ch.subscribed=true;return ch;}};channels.push(ch);return ch;};c.removeChannel=ch=>{ch.removed=true;};}
  return c;};
 supabaseClient=makeClient(true);

 // ---- dashboard: counts instead of downloads ----
 currentProfile={id:'s1',role:'supervisor',status:'active'};counts.day_off_requests=2;counts.member_day_exceptions=1;counts.late_entry_requests=0;counts.notifications=7;
 await loadDashboardData();await wait(40);
 const heads=fromCalls.filter(f=>f.opts&&f.opts.head).map(f=>f.t);
 ok('dashboard: pending requests are counted, not downloaded',['day_off_requests','member_day_exceptions','late_entry_requests'].every(t=>heads.includes(t))&&!fromCalls.some(f=>['day_off_requests','member_day_exceptions','late_entry_requests'].includes(f.t)&&!(f.opts&&f.opts.head)));
 ok('dashboard: pending total adds the three counts',byId('dashPending').textContent==='3');
 ok('dashboard: only the latest 4 notifications are fetched',fromCalls.some(f=>f.t==='notifications'&&f.lim===4)&&byId('dashboardRecentNotifications').textContent.includes('Daily report reminder'));
 ok('dashboard: unread badge comes from the count',byId('notificationBadge').textContent==='7'&&!byId('notificationBadge').classList.contains('hidden')&&byId('dashUnread').textContent==='7');

 // ---- coverage: member ----
 currentProfile={id:'m1',role:'member',status:'active'};scopeData.uid=null;calls.length=0;
 byId('coveragePMode').value='cycle';await loadCoverage();await wait(30);
 const cl=calls.find(x=>x[0]==='coverage_list');
 ok('coverage: member in cycle mode asks for own team cycle then coverage',calls.some(x=>x[0]==='team_cycle'&&x[1].p_team_id==='t1')&&cl&&cl[1].p_from==='2026-11-29'&&cl[1].p_to==='2026-12-05'&&cl[1].p_team_id==='t1'&&cl[1].p_member_id===null);
 ok('coverage: member does not see team/member pickers',byId('cvTeamField').classList.contains('hidden')&&byId('cvMemberField').classList.contains('hidden'));
 let tb=byId('cvResults');
 ok('coverage: default shows only doctors not visited',tb.querySelectorAll('tbody tr').length===3&&!tb.textContent.includes('Dr Seen'));
 ok('coverage: summary numbers and percentage',tb.textContent.includes('25% covered')&&tb.querySelectorAll('.stage8-stat strong')[0].textContent==='4'&&tb.querySelectorAll('.stage8-stat strong')[2].textContent==='3');
 ok('coverage: doctor names and locations are escaped',!tb.querySelector('b')&&tb.textContent.includes('Dr <b>Zed</b>')&&tb.textContent.includes('Loc <1>'));
 byId('cvShow').value='visited';fire(byId('cvShow'));ok('coverage: filter visited',byId('cvResults').querySelectorAll('tbody tr').length===1&&byId('cvResults').textContent.includes('Dr Seen'));
 byId('cvShow').value='all';fire(byId('cvShow'));ok('coverage: filter all',byId('cvResults').querySelectorAll('tbody tr').length===4);
 byId('cvShow').value='missed';fire(byId('cvShow'));
 covResp=cov({truncated:true});await loadCoverage();ok('coverage: truncated note shown',byId('cvResults').textContent.includes('limited to the first 1,500 doctors'));
 covResp=cov({total:0,covered:0,missed:0,rows:[]});await loadCoverage();ok('coverage: empty scope message',byId('cvResults').textContent.includes('No doctors are in your scope for this period.'));
 covResp=cov();
 fail={name:'coverage_list',msg:'You can only view members of your team'};await loadCoverage();ok('coverage: refusal shown',byId('cvResults').textContent==='You can only view members of your team');fail=null;
 tables.member_team_assignments=[];await loadCoverage();ok('coverage: member without a team',byId('cvResults').textContent.includes('You are not assigned to a team yet.'));
 tables.member_team_assignments=[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t2'}];

 // ---- coverage: supervisor ----
 currentProfile={id:'s1',role:'supervisor',status:'active'};scopeData.uid=null;calls.length=0;await loadCoverage();await wait(30);
 ok('coverage: supervisor with two teams opens on the first team',calls.filter(x=>x[0]==='coverage_list').length===1);
 byId('cvTeam').value='';calls.length=0;await loadCoverage();await wait(30);
 ok('coverage: supervisor sees one section per team with escaped names',byId('cvResults').querySelectorAll('section').length===2&&byId('cvResults').textContent.includes('Team <1>')&&!byId('cvResults').querySelector('h3 b'));
 ok('coverage: each team uses its own cycle and team id',calls.filter(x=>x[0]==='coverage_list').map(x=>x[1].p_team_id).sort().join()==='t1,t2');
 byId('cvMember').value='m1';calls.length=0;fire(byId('cvMember'));await wait(60);
 const one=calls.filter(x=>x[0]==='coverage_list');
 ok('coverage: choosing a member queries that member only',one.length===1&&one[0][1].p_member_id==='m1'&&one[0][1].p_team_id===null);
 byId('cvMember').value='';byId('coveragePMode').value='range';fire(byId('coveragePMode'));await wait(80);byId('coveragePFrom').value='2026-11-01';byId('coveragePTo').value='2026-11-30';calls.length=0;await loadCoverage();await wait(30);
 const rg=calls.filter(x=>x[0]==='coverage_list');
 ok('coverage: date range makes a single call without cycle lookups',rg.length===1&&rg[0][1].p_from==='2026-11-01'&&rg[0][1].p_to==='2026-11-30'&&!calls.some(x=>x[0]==='team_cycle'));
 byId('coveragePFrom').value='2026-12-05';byId('coveragePTo').value='2026-12-01';await loadCoverage();ok('coverage: reversed dates refused',byId('cvResults').textContent==='Choose a valid date range.');
 byId('coveragePMode').value='cycle';fire(byId('coveragePMode'));await wait(60);

 // ---- CSV ----
 let csv='',clicked=0;const RealBlob=Blob;window.Blob=function(parts,o){csv=parts.join('');return new RealBlob(parts,o);};
 URL.createObjectURL=()=>'blob:x';URL.revokeObjectURL=()=>{};
 await loadCoverage();await wait(30);byId('cvCsvButton').click();window.Blob=RealBlob;
 const lines=csv.replace('\\ufeff','').split('\\r\\n');
 ok('csv: starts with BOM and header',csv.charCodeAt(0)===0xFEFF&&lines[0].includes('"Doctor"')&&lines[0].includes('"Last visit"'));
 ok('csv: one line per doctor per team',lines.length===1+8);
 ok('csv: formula-looking names are neutralised',csv.includes("\\"'=cmd|calc\\""));
 coverageData=[];byId('cvCsvButton').click();ok('csv: nothing to export warns',[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent==='Nothing to export yet.');

 // ---- navigation ----
 currentProfile={id:'s1',role:'supervisor',status:'active'};calls.length=0;
 document.querySelector('[data-page="coverage"]').click();await wait(80);
 ok('nav: coverage page opens and others close',!byId('coverageManagementPage').classList.contains('hidden')&&byId('overviewPage').classList.contains('hidden')&&byId('modulePage').classList.contains('hidden')&&byId('crumbPage').textContent==='Coverage');
 ok('nav: opening coverage loads the lists',calls.some(x=>x[0]==='coverage_list'));
 document.querySelector('[data-page="doctors"]').click();await wait(40);ok('nav: leaving coverage hides it',byId('coverageManagementPage').classList.contains('hidden'));

 // ---- realtime ----
 stopRealtime();channels.length=0;currentProfile={id:'m1',role:'member',status:'active'};
 startRealtime();startRealtime();
 ok('realtime: one channel, subscribed, started once',channels.length===1&&channels[0].subscribed&&channels[0].name==='medfield-live-m1');
 const nh=channels[0].handlers.find(h=>h.filter.table==='notifications');
 ok('realtime: notifications are filtered to the signed-in user',nh&&nh.filter.filter==='recipient_id=eq.m1'&&nh.type==='postgres_changes');
 ok('realtime: request and report tables are watched',['daily_reports','day_off_requests','late_entry_requests','member_day_exceptions'].every(t=>channels[0].handlers.some(h=>h.filter.table===t)));
 counts.notifications=9;fromCalls.length=0;
 byId('overviewPage').classList.add('hidden');byId('notificationsManagementPage').classList.add('hidden');
 nh.cb({eventType:'INSERT',new:{title:'Team meeting updated'}});
 ok('realtime: a new notification shows a toast',[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent==='Team meeting updated');
 nh.cb({eventType:'UPDATE',new:{title:'x'}});await wait(1500);
 ok('realtime: bursts are merged into one refresh that updates the badge',fromCalls.filter(f=>f.t==='notifications'&&f.opts&&f.opts.head).length===1&&byId('notificationBadge').textContent==='9');
 stopRealtime();ok('realtime: stopping removes the channel',channels[0].removed===true);
 supabaseClient=makeClient(false);let threw=false;try{startRealtime();}catch(e){threw=true;}ok('realtime: a client without realtime support is tolerated',!threw);

 // ---- Arabic ----
 const tr=['Coverage','Doctor coverage','Not visited','Download CSV','Doctors in scope','Visits in period','Daily report reminder','You have not submitted your daily report for 2026-12-02.','Requests waiting for your decision','3 request(s) are waiting for your decision.','25% covered','No doctors are in your scope for this period.','report reminder','New notification'];
 ok('Arabic for the new texts',tr.every(t=>{const v=trAr(t);return v&&v!==t;}));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
