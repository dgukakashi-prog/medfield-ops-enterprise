// Phase D: period picker, report viewer, overview, supervisor visits list, history and profile screens.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const lastToast=()=>[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent||'';
const fire=(el,t='change')=>el.dispatchEvent(new Event(t,{bubbles:true}));
(async()=>{try{
 await wait(30);
 const calls=[];let fail=null;
 const T1={id:'t1',name:'Team <1>'},T2={id:'t2',name:'Team 2'};
 const people={m1:{id:'m1',full_name:'Mem One',member_code:'M1'},m2:{id:'m2',full_name:'Mem Two',member_code:'M2'}};
 const tables={profiles:[people.m1,people.m2],member_team_assignments:[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t2'}],teams:[T1,T2],supervisor_team_assignments:[{team_id:'t1'},{team_id:'t2'}],member_inventory_ledger:[],sample_products:[]};
 const from=t=>{let rows=tables[t]||[];const q=new Proxy({},{get:(_,k)=>k==='then'?res=>res({data:rows,error:null,count:rows.length}):()=>q});return q;};
 const rep=(id,name,date,st)=>({id,member_id:'m1',member_name:name,member_code:'M1',visit_date:date,status:st,is_late:false,submitted_at:null,doctors:12,pharmacies:2});
 const detail={report:{id:'r1',visit_date:'2026-11-30',status:'submitted',is_late:true,credited_doctor_visits:1,review_note:'<b>note</b>'},member:{id:'m1',name:'Mem <One>',code:'M1'},visits:[{id:'v1',type:'doctor',name:'Dr <i>X</i>',specialty:'Cardio',location:'Clinic',notes:'n',samples:[{name:'Sample A',quantity:3}]},{id:'v2',type:'pharmacy',name:'Pharm',samples:[]}]};
 supabaseClient={from,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push([n,a]);
  if(fail&&n===fail.name)return {data:null,error:{message:fail.msg}};
  if(n==='analytics_summary')return {data:{doctor_visits:5,pharmacy_visits:1,reports_total:2,reports_submitted:1,reports_target:0,daily:[],members:[]},error:null};
  if(n==='recent_reports')return {data:[rep('r1','Mem <One>','2026-11-30','submitted'),rep('r2','Mem Two','2026-11-29','open')],error:null};
  if(n==='reports_page'){const rs=[rep('r1','Mem <One>','2026-11-30','submitted'),rep('r2','Mem Two','2026-11-29','open')];return {data:{total:2,reports:2,doctors:0,pharmacies:0,review:1,late:0,rows:rs},error:null};}
  if(n==='report_detail')return {data:detail,error:null};
  if(n==='team_cycle')return {data:{start:'2026-11-29',end:'2026-12-05',has_meeting_day:true},error:null};
  if(n==='period_activity')return {data:{reports:[rep('r1','Mem One','2026-11-30','submitted')],visits_total:600,visits:[{date:'2026-11-30',member_name:'Mem One',type:'doctor',name:'Dr A',specialty:'x',location:'L',notes:'n'}],leave:[{date:'2026-11-28',member_name:'Mem One',kind:'Day off · paid',status:'pending',doctors:null}]},error:null};
  if(n==='person_info')return {data:a?.p_id==='m1'?{id:'m1',full_name:'Mem One',role:'member',status:'active',member_code:'M1',phone:'222',team:{name:'T'},supervisor:{name:'Sup'},locations_count:2,doctors_count:30}:{id:'me',full_name:'Me <b>',role:currentProfile.role,status:'active',member_code:'X1',phone:'111',email:'me@x.test',address:'Home',date_of_birth:'1990-01-01',team:{name:'Team <1>'},supervisor:{name:'Boss',phone:'999'},teams:[T1,T2],members_count:7,locations_count:3,doctors_count:44},error:null};
  if(n==='admin_org_counts')return {data:{teams:5,supervisors:2,members:9},error:null};
  return {data:null,error:null};}};
 // ---- period picker ----
 const today=todayISO();
 byId('dashPMode').value='today';ok('period: today',JSON.stringify(readPeriod('dash'))===JSON.stringify({mode:'today',from:today,to:today}));
 byId('dashPMode').value='month';byId('dashPMonth').value='2028-02';let p=readPeriod('dash');ok('period: month end (leap year)',p.from==='2028-02-01'&&p.to==='2028-02-29');
 byId('dashPMode').value='range';byId('dashPFrom').value='2026-12-05';byId('dashPTo').value='2026-12-01';let err='';try{readPeriod('dash');}catch(e){err=e.message;}ok('period: reversed dates refused',err==='Choose a valid date range.');
 byId('dashPFrom').value='2025-01-01';byId('dashPTo').value='2026-12-01';err='';try{readPeriod('dash');}catch(e){err=e.message;}ok('period: more than 13 months refused',err==='Choose a period of up to 13 months.');
 byId('dashPMode').value='today';fire(byId('dashPMode'));
 ok('period: inputs show for range and month only',(byId('dashPMode').value='range',fire(byId('dashPMode')),!byId('dashPFrom').parentElement.classList.contains('hidden')&&byId('dashPMonth').parentElement.classList.contains('hidden')));
 byId('dashPMode').value='today';fire(byId('dashPMode'));
 const rw=recentWorkdaysFrom();let c=0,d=today;while(d>rw){d=shiftISO(d,-1);if(new Date(d+'T12:00:00Z').getUTCDay()!==5)c++;}
 ok('recent window: today plus 4 working days (Fridays skipped)',c===4&&new Date(rw+'T12:00:00Z').getUTCDay()!==5);
 // ---- overview, member ----
 currentProfile={id:'m1',role:'member',status:'active'};calls.length=0;
 await loadDashboardData();await wait(30);
 const rr=calls.find(x=>x[0]==='recent_reports'),an=calls.find(x=>x[0]==='analytics_summary');
 ok('overview: default period is today; reports window is 5 working days',an[1].p_from===today&&an[1].p_to===today&&rr[1].p_from===rw&&rr[1].p_to===today);
 ok('overview: rows escaped, member column hidden for members',byId('dashboardRecentReports').querySelectorAll('tbody tr').length===2&&!byId('dashboardRecentReports').querySelector('b')&&!byId('dashboardRecentReports').textContent.includes('Mem'));
 ok('overview: team, supervisor and doctors for member',!byId('dashPersonSection').classList.contains('hidden')&&byId('dashPerson').textContent.includes('Boss')&&byId('dashPerson').textContent.includes('44'));
 byId('dashPMode').value='month';byId('dashPMonth').value='2026-11';calls.length=0;fire(byId('dashPMode'));await wait(60);
 const rr2=calls.find(x=>x[0]==='recent_reports');ok('overview: a month follows into the report list',rr2&&rr2[1].p_from==='2026-11-01'&&rr2[1].p_to==='2026-11-30');
 byId('dashPMode').value='today';
 // ---- report viewer ----
 byId('dashboardRecentReports').querySelector('[data-open-report]').click();await wait(40);
 const rv=byId('rvBody');
 ok('viewer: opens, shows visits, samples, credit and escapes text',!byId('reportViewer').classList.contains('hidden')&&rv.textContent.includes('Sample A × 3')&&rv.textContent.includes('Includes 1 credited')&&!rv.querySelector('i')&&!rv.querySelector('b')&&rv.textContent.includes('Mem <One>'));
 ok('viewer: member has no review button',!byId('rvReview'));
 byId('rvClose').click();ok('viewer: closes',byId('reportViewer').classList.contains('hidden'));
 fail={name:'report_detail',msg:'Not authorised to view this report'};await openReportViewer('x');ok('viewer: refusal shown',byId('rvBody').textContent==='Not authorised to view this report');fail=null;byId('rvClose').click();
 currentProfile={id:'s1',role:'supervisor',status:'active'};await openReportViewer('r1');
 ok('viewer: supervisor sees review for submitted report',!!byId('rvReview'));
 byId('rvNote').value='good';calls.length=0;byId('rvReview').click();await wait(60);
 const rv1=calls.find(x=>x[0]==='supervisor_review_daily_report');ok('viewer: review sends report and note, then reloads',rv1&&rv1[1].p_daily_report_id==='r1'&&rv1[1].p_review_note==='good'&&calls.some(x=>x[0]==='report_detail'));
 byId('reportViewer').dispatchEvent(new Event('click',{bubbles:true}));ok('viewer: backdrop click closes',byId('reportViewer').classList.contains('hidden'));
 // ---- supervisor visits list ----
 calls.length=0;scopeData.uid=null;
 await loadSupervisorReports(false);
 ok('visits: default is the work cycle of each team',calls.filter(x=>x[0]==='team_cycle').length===1&&calls.filter(x=>x[0]==='reports_page').every(x=>x[1].p_from==='2026-11-29'&&x[1].p_to==='2026-12-05'));
 ok('visits: range text, doctors and pharmacy columns',byId('svRange').textContent.includes('2026-11-29 → 2026-12-05')&&byId('supervisorReportsTable').textContent.includes('Pharmacy'));
 byId('svTeam').value='';await fillScope('svTeam','svMember','svTeamField');byId('svMember').value='m2';calls.length=0;await loadSupervisorReports(false);
 ok('visits: one member uses only that member team',calls.filter(x=>x[0]==='team_cycle').length===1&&calls.find(x=>x[0]==='team_cycle')[1].p_team_id==='t2'&&calls.find(x=>x[0]==='reports_page')[1].p_member_id==='m2');
 byId('svMember').value='';byId('visitsPMode').value='range';byId('visitsPFrom').value='2026-11-01';byId('visitsPTo').value='2026-11-15';calls.length=0;await loadSupervisorReports(false);
 ok('visits: two dates replace the cycle',!calls.some(x=>x[0]==='team_cycle')&&calls.find(x=>x[0]==='reports_page')[1].p_from==='2026-11-01');
 // ---- history ----
 byId('historyPMode').value='today';calls.length=0;
 currentProfile={id:'s1',role:'supervisor',status:'active',full_name:'S'};scopeData.uid=null;
 await loadAccountHistory();
 const pa=calls.find(x=>x[0]==='period_activity');
 ok('history: supervisor gets scoped activity for today',pa&&pa[1].p_from===today&&pa[1].p_member_id===null);
 ok('history: no account or inventory panels for a supervisor; member column shown',byId('historyAccountPanel').classList.contains('hidden')&&byId('historyInventoryPanel').classList.contains('hidden')&&byId('historyVisitsTable').textContent.includes('Member')&&byId('historyReportsTable').querySelector('[data-open-report]'));
 ok('history: truncation hint',byId('historyVisitsTable').textContent.includes('Showing the latest 1 of 600 visits'));
 byId('hsMember').value='m1';calls.length=0;await loadAccountHistory();ok('history: member picker is sent',calls.find(x=>x[0]==='period_activity')[1].p_member_id==='m1');
 currentProfile={id:'m1',role:'member',status:'active',full_name:'M'};calls.length=0;await loadAccountHistory();
 ok('history: member sees own panels and no member picker',!byId('historyAccountPanel').classList.contains('hidden')&&byId('hsMemberField').classList.contains('hidden')&&calls.find(x=>x[0]==='period_activity')[1].p_member_id===null&&calls.some(x=>x[0]==='member_get_own_audit_history'));
 // ---- profile ----
 currentProfile={id:'s1',role:'supervisor',status:'active'};scopeData.uid=null;calls.length=0;
 await loadProfileOverview();
 ok('profile: about me with team names and counts, text escaped',byId('profileInfoBody').textContent.includes('Team <1>, Team 2')&&byId('profileInfoBody').textContent.includes('44')&&!byId('profileInfoBody').querySelector('b'));
 ok('profile: supervisor sees team list, not admin panel',!byId('profileTeamPanel').classList.contains('hidden')&&byId('profileAdminPanel').classList.contains('hidden')&&byId('profileTeamList').querySelectorAll('[data-person]').length===2);
 calls.length=0;byId('profileTeamList').querySelector('[data-person="m1"]').click();await wait(40);
 ok('profile: clicking a member loads their card',calls.find(x=>x[0]==='person_info')[1].p_id==='m1'&&byId('profilePersonBody').textContent.includes('Mem One')&&!byId('profilePersonPanel').classList.contains('hidden'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};scopeData.uid=null;await loadProfileOverview();
 ok('profile: admin sees counts and pickers',!byId('profileAdminPanel').classList.contains('hidden')&&byId('profileOrgCounts').textContent.includes('9')&&byId('profPickMem').options.length===3);
 byId('profPickMem').value='m1';fire(byId('profPickMem'));await wait(40);ok('profile: admin picks a member',byId('profilePersonBody').textContent.includes('Mem One'));
 const tr=['Current work cycle','Between two dates','Includes 1 credited','Showing the latest 500 of 900 visits. Choose a shorter period to see the rest.','About me','Daily report','Choose a period of up to 13 months.','In 4 days'];
 ok('Arabic for the new texts',tr.every(t=>{const v=trAr(t);return v&&v!==t;}));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
