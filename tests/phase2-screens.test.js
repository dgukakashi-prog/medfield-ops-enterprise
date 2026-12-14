const {JSDOM}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.XLSX={read:()=>({SheetNames:["s"],Sheets:{s:{}}}),utils:{sheet_to_json:()=>[{"Doctor Name":"Dr A","Specialty":"ENT","Location":"Loc A;Loc B","Notes":"n"},{"Doctor Name":"","Location":"Loc A"}]}};
w.Element.prototype.scrollIntoView=function(){};w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","")};
const test=`
const calls=[];
const tables={daily_reports:[{id:'r1',member_id:'m1',visit_date:'2026-11-27',status:'submitted'}]};
const chain=(t)=>{const o=new Proxy({},{get:(_,k)=>k==='then'?(res)=>res({data:tables[t]||[],error:null,count:3}):()=>o});return o;};
const rpcData={recent_reports:[{id:'r1',member_id:'m1',member_name:'Test M',visit_date:'2026-11-27',status:'submitted',is_late:false,doctors:13,pharmacies:1}],analytics_summary:{doctor_visits:13,pharmacy_visits:1,reports_total:2,reports_submitted:1,reports_target:1,daily:[{date:'2026-11-27',doctors:13}],members:[{name:'Test <b>M</b>',code:'C1',reports:2,doctors:13,pharmacies:1,submitted:1}]},
 admin_import_doctors:{added:1,skipped:0,errors:[{row:3,name:'',error:'missing doctor name'}]},
 admin_import_locations:{added:2,skipped:0,errors:[]},admin_import_sample_products:{added:1,skipped:0,errors:[]},member_correct_visit:null};
supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);return {data:rpcData[n]??null,error:null};},from:chain,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}};
currentProfile={id:'u1',role:'platform_admin',status:'active'};
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);
(async()=>{try{
 await loadAnalytics();
 ok('analytics KPIs', byId('anDoctorVisits').textContent==='13'&&byId('anPharmacyVisits').textContent==='1'&&byId('anTargetRate').textContent==='100%');
 ok('analytics member row escaped (no raw HTML)', byId('analyticsMemberTable').innerHTML.includes('&lt;b&gt;M&lt;/b&gt;')&&!byId('analyticsMemberTable').innerHTML.includes('<b>M'));
 ok('analytics chart bar rendered', byId('analyticsDailyChart').innerHTML.includes('11-27'));
 await loadDashboardData();
 ok('dashboard via server totals', byId('dashDoctorVisits').textContent==='13'&&byId('dashReports').textContent==='2'&&byId('dashMembers').textContent==='3');
 ok('dashboard recent reports rendered', byId('dashboardRecentReports').innerHTML.includes('2026-11-27'));
 // doctor import
 doctorData.locations=[];doctorData.classifications=[];
 const f=new window.File(['x'],'d.xlsx');Object.defineProperty(byId('doctorImportFile'),'files',{value:[f]});
 byId('doctorImportForm').dispatchEvent(new window.Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,50));
 const imp=calls.find(c=>c[0]==='admin_import_doctors');
 ok('doctor import sends one bulk RPC with parsed rows', imp&&imp[1].p_rows.length===1&&imp[1].p_rows[0].locations.join()==='Loc A,Loc B'&&imp[1].p_rows[0].row===2);
 ok('doctor import result message', byId('doctorImportResult').textContent.includes('1 doctor(s) imported')&&byId('doctorImportResult').textContent.includes('Row 3'));
 // correction dialog
 visitData.doctors=[{id:'d1',full_name:'Dr One',specialty:'S'},{id:'d2',full_name:'Dr Two'}];visitData.locations=[{id:'l1',name:'L1'}];
 visitData.visits=[{id:'v1',visit_type:'doctor',doctor_id:'d1',specialty_snapshot:'S',location_id:null,notes:'old',created_at:new Date().toISOString()}];visitData.report={id:'rep',status:'open',credited_doctor_visits:0};visitData.visitSamples=[];
 renderVisitRows();
 const btn=byId('dailyVisitRows').querySelector('[data-correct-visit]');
 ok('correct button shown within window', !!btn);
 btn.dispatchEvent(new window.Event('click',{bubbles:true}));
 await new Promise(r=>setTimeout(r,10));
 const dlg=document.querySelector('dialog');ok('correction dialog opens with only assigned doctors', !!dlg&&dlg.querySelectorAll('select[name=doc] option').length===2);
 dlg.querySelector('select[name=doc]').value='d2';dlg.querySelector('textarea[name=nt]').value='new note';
 dlg.returnValue='ok';dlg.dispatchEvent(new window.Event('close'));
 await new Promise(r=>setTimeout(r,30));
 const cc=calls.find(c=>c[0]==='member_correct_visit');ok('correction sends chosen doctor id, no free text', cc&&cc[1].p_doctor_id==='d2'&&cc[1].p_doctor_name===null&&cc[1].p_notes==='new note');
 ok('dialog removed', !document.querySelector('dialog'));
 ok('todayISO is YYYY-MM-DD', /^\\d{4}-\\d{2}-\\d{2}$/.test(todayISO()));
}catch(e){out.push('ERROR '+e.message+' '+(e.stack||'').split('\\n')[1]);}
window.__out=out;})();`;
try{w.eval(app+"\n"+test);}catch(e){console.log("EVAL ERROR",e.message);}
setTimeout(()=>{console.log((w.__out||["no output"]).join("\n"));process.exit(0)},600);
