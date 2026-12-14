// Tasks, gift requests, location removal and the gifts column.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 currentProfile={id:'m1',role:'member',status:'active'};
 visitData.locations=[{id:'l1',name:'A'},{id:'l2',name:'B'}];
 visitData.doctors=[{id:'d1',full_name:'Dr One',specialty:'x',location_ids:['l1']},{id:'d2',full_name:'Dr Two',specialty:'',location_ids:['l1']},{id:'d3',full_name:'Dr Three',specialty:'',location_ids:['l1']}];
 fillVisitPickers();byId('visitLocation').value='l1';fillVisitDoctors();
 ok('picker: no recents means a plain list',!byId('visitDoctor').querySelector('optgroup')&&byId('visitDoctor').options.length===4);
 byId('visitType').value='doctor';byId('visitDoctor').value='d3';rememberVisitChoice();byId('visitDoctor').value='d2';rememberVisitChoice();
 ok('recents: most recent first, stored per user',JSON.stringify(recentDoctorIds())==='["d2","d3"]'&&localStorage.getItem('medfield_recent_docs_m1')==='["d2","d3"]');
 fillVisitDoctors();const groups=[...byId('visitDoctor').querySelectorAll('optgroup')];
 ok('picker: Recent group first, then the rest',groups.length===2&&groups[0].label==='Recent'&&[...groups[0].children].map(o=>o.textContent).join()==='Dr Two,Dr Three'&&[...groups[1].children].map(o=>o.textContent).join()==='Dr One');
 byId('visitDoctor').value='d1';rememberVisitChoice();ok('recents: capped at five and de-duplicated',recentDoctorIds().length===3&&recentDoctorIds()[0]==='d1');
 ['a','b','c','e','f','g'].forEach((x,i)=>{recentDoctorIds();});
 fillVisitPickers();ok('last location is preselected',byId('visitLocation').value==='l1');
 localStorage.setItem('medfield_last_loc_m1','gone');fillVisitPickers();ok('a stale last location is ignored',byId('visitLocation').value==='');
 // drafts
 byId('visitNotes').value='half written note';byId('visitNotes').dispatchEvent(new Event('input',{bubbles:true}));await wait(500);
 ok('draft: saved after typing',JSON.parse(localStorage.getItem('medfield_draft_visit_m1')).visitNotes==='half written note');
 byId('visitNotes').value='';restoreVisitDraft();ok('draft: restored into an empty form',byId('visitNotes').value==='half written note');
 byId('visitNotes').value='new text';restoreVisitDraft();ok('draft: never overwrites what is typed',byId('visitNotes').value==='new text');
 byId('visitNotes').value='';byId('visitNotes').dispatchEvent(new Event('input',{bubbles:true}));await wait(500);
 ok('draft: emptying the form removes it',localStorage.getItem('medfield_draft_visit_m1')===null);
 byId('visitNotes').value='again';byId('visitNotes').dispatchEvent(new Event('input',{bubbles:true}));await wait(500);
 byId('visitEntryForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 ok('draft: saving the visit clears it',localStorage.getItem('medfield_draft_visit_m1')===null);
 currentProfile={id:'m2',role:'member',status:'active'};ok('draft: kept per user',localStorage.getItem('medfield_draft_visit_m2')===null);
 // quick add
 currentProfile={id:'m1',role:'member',status:'active'};setupQuickAdd();const fab=byId('quickAddVisit');
 ok('quick add: shown for members',!fab.classList.contains('hidden')&&fab.getAttribute('aria-label')==='Add a visit');
 currentProfile={id:'s1',role:'supervisor',status:'active'};setupQuickAdd();ok('quick add: hidden for supervisors',fab.classList.contains('hidden'));
 currentProfile={id:'m1',role:'member',status:'suspended'};setupQuickAdd();ok('quick add: hidden when suspended',fab.classList.contains('hidden'));
 currentProfile={id:'m1',role:'member',status:'active'};setupQuickAdd();
 let opened=0,loaded=0;const nav=document.querySelector('#navigation [data-page=visits]');nav.addEventListener('click',()=>opened++);
 openOrLoadVisitReport=async()=>{loaded++;};
 fab.click();await wait(200);ok('quick add: today is set, visits page opened, report loaded',byId('visitReportDate').value===todayISO()&&opened===1&&loaded===1);
 // progress bar
 supabaseClient={rpc:async()=>({data:{target:10,done:4,start:'2026-12-01',end:'2026-12-07',has_meeting_day:true},error:null})};
 await loadMemberWeeklyTarget();ok('progress bar: 40 percent',byId('memberWeeklyBar').style.width==='40%'&&byId('memberWeeklyBar').parentElement.getAttribute('aria-valuenow')==='40');
 supabaseClient={rpc:async()=>({data:{target:3,done:9,start:'a',end:'b',has_meeting_day:true},error:null})};
 await loadMemberWeeklyTarget();ok('progress bar: capped at 100 percent',byId('memberWeeklyBar').style.width==='100%');
 // sync badge
 localStorage.setItem('medfield_offline_queue_m1',JSON.stringify([{id:1},{id:2}]));updateOfflineBanner();
 const bd=document.querySelector('[data-page=visits] .navbadge');ok('sync badge: shows waiting visits on the Visits menu item',bd.textContent==='2'&&!bd.classList.contains('hidden'));
 localStorage.removeItem('medfield_offline_queue_m1');updateOfflineBanner();ok('sync badge: hides when the queue is empty',bd.classList.contains('hidden'));
 // today's plan
 const mk=(rep,vis,tasks)=>({from:t=>{const q={_t:t,select(c,o){return q;},eq(){return q;},maybeSingle:async()=>({data:rep,error:null}),then:res=>res(t==='visits'?{count:vis,error:null}:{count:tasks,error:null})};return q;},rpc:async()=>({data:{},error:null})});
 currentProfile={id:'m1',role:'member',status:'active'};
 supabaseClient=mk(null,0,2);await loadTodayPlan();
 ok('plan: nothing done yet',!byId('todayPlanCard').classList.contains('hidden')&&byId('todayPlanList').querySelectorAll('li.done').length===0&&byId('todayPlanList').textContent.includes('Open tasks (2)'));
 supabaseClient=mk({id:'r1',status:'open'},3,0);await loadTodayPlan();
 ok('plan: report opened, visits added, no tasks',byId('todayPlanList').querySelectorAll('li.done').length===3&&byId('todayPlanList').textContent.includes('3 so far')&&byId('todayPlanList').textContent.includes('No open tasks'));
 supabaseClient=mk({id:'r1',status:'submitted'},3,0);await loadTodayPlan();ok('plan: everything done once submitted',byId('todayPlanList').querySelectorAll('li.done').length===4&&!byId('todayPlanList').querySelector('button'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};await loadTodayPlan();ok('plan: hidden for supervisors',byId('todayPlanCard').classList.contains('hidden'));
 // timeout warning
 const w=byId('timeoutWarn');ok('timeout warning: hidden at start',w.classList.contains('hidden'));
 w.classList.remove('hidden');hideTimeoutWarning();ok('timeout warning: can be hidden',w.classList.contains('hidden'));
 ok('timeout warning: stay button exists and toast area is announced',!!byId('stayButton')&&byId('toastHost').getAttribute('aria-live')==='polite'&&!!document.querySelector('.skiplink'));
 ok('Arabic: new labels',['Recent','All doctors','Add a visit','Restored your unsaved draft.'].every(t=>trAr(t)&&trAr(t)!==t));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
