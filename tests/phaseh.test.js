// Dialogs instead of native prompts, skeletons, paging, empty states, remembered filters, table export.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
w.confirm=()=>{throw new Error("native confirm used");};w.prompt=()=>{throw new Error("native prompt used");};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const dlg=()=>document.querySelector('dialog');const press=async sel=>{dlg().querySelector(sel).click();await wait(15);};
(async()=>{try{
 await wait(30);
 const realConfirm=confirmPassword,realEnsure=finEnsure;confirmPassword=async()=>true;finEnsure=async()=>true; // the password check has its own tests
 // skeletons
 ok('skeleton: no plain Loading text boxes remain',!document.body.innerHTML.includes('admin-empty">Loading'));
 const sk=byId('peopleTable').querySelector('.skel');ok('skeleton: loading area keeps readable text for screen readers',!!sk&&sk.querySelector('.sr-only').textContent.startsWith('Loading')&&sk.getAttribute('role')==='status');
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 // dialogs
 const calls=[];callAdminRpc=async(...a)=>{calls.push(a);};
 byId('teamsTable').innerHTML='<button data-team-toggle="t1" data-active="true">x</button>';
 byId('teamsTable').querySelector('button').click();await wait(15);
 ok('team: asks first in the app dialog',!!dlg()&&dlg().textContent.includes('Deactivate this team?'));
 await press('[data-cancel]');ok('team: cancel does nothing',calls.length===0&&!dlg());
 byId('teamsTable').querySelector('button').click();await wait(15);await press('[data-ok]');
 ok('team: confirm sends the change',calls.length===1&&calls[0][0]==='admin_set_team_active'&&calls[0][1].p_is_active===false);
 byId('peopleTable').innerHTML='<select data-status-select="p9"><option value="suspended" selected>s</option></select><button data-save-status="p9">Save</button>';
 byId('peopleTable').querySelector('button').click();await wait(15);
 ok('status: reason is asked in a dialog',!!dlg()&&dlg().textContent.includes('Change account status?'));
 dlg().querySelector('[data-note]').value='left the company';await press('[data-ok]');
 ok('status: reason travels with the change',calls.at(-1)[0]==='admin_set_profile_status'&&calls.at(-1)[1].p_reason==='left the company'&&calls.at(-1)[1].p_status==='suspended');
 byId('peopleTable').querySelector('button').click();await wait(15);await press('[data-cancel]');
 ok('status: cancel keeps the account unchanged',calls.length===2);
 const rpcs=[];supabaseClient={rpc:async(n,a)=>{rpcs.push([n,a]);return {data:{},error:null};},from:()=>({select:()=>({order:()=>({order:()=>({range:async()=>({data:[],error:null})})})})})};
 loadDayOffPage=async()=>{};
 byId('supervisorDayOffQueue').innerHTML='<button data-dayoff-decision="reject" data-dayoff-id="d1">Reject</button>';
 byId('supervisorDayOffQueue').querySelector('button').click();await wait(15);
 ok('day off: rejecting opens a dialog',!!dlg()&&dlg().textContent.includes('Reject this leave?'));
 await press('[data-cancel]');ok('day off: cancel sends nothing',rpcs.length===0);
 byId('supervisorDayOffQueue').querySelector('button').click();await wait(15);dlg().querySelector('[data-note]').value='clash';await press('[data-ok]');await wait(20);
 ok('day off: note is sent',rpcs.length===1&&rpcs[0][0]==='decide_leave'&&rpcs[0][1].p_note==='clash'&&rpcs[0][1].p_approve===false);
 byId('permissionGrantTable').innerHTML='<button data-revoke-grant="g1">Revoke</button>';
 byId('permissionGrantTable').querySelector('button').click();await wait(15);ok('grant: revoke asks first',!!dlg());await press('[data-cancel]');
 // paging
 orgData.profiles=Array.from({length:120},(_,i)=>({id:'p'+i,full_name:'Person '+i,email:'p'+i+'@x.test',role:'member',status:'active',member_code:'M'+i}));
 byId('peopleSearch').value='';renderPeopleTable();
 const rowsIn=()=>byId('peopleTable').querySelectorAll('tbody tr').length;
 ok('paging: first 50 rows with a counter',rowsIn()===50&&byId('peopleTable').textContent.includes('Showing 50 of 120'));
 byId('peopleTable').querySelector('[data-more]').click();ok('paging: show more adds 50',rowsIn()===100&&byId('peopleTable').textContent.includes('Showing 100 of 120'));
 byId('peopleTable').querySelector('[data-more]').click();ok('paging: last page hides the button',rowsIn()===120&&!byId('peopleTable').querySelector('[data-more]'));
 byId('peopleSearch').value='Person 1';byId('peopleSearch').dispatchEvent(new Event('input',{bubbles:true}));
 ok('paging: a new search starts again, no button when it fits',rowsIn()===31&&!byId('peopleTable').querySelector('[data-more]'));
 byId('peopleSearch').value='nobody at all';byId('peopleSearch').dispatchEvent(new Event('input',{bubbles:true}));
 const eb=byId('peopleTable').querySelector('[data-go="clear:peopleSearch"]');ok('empty state: offers to clear the search',!!eb);
 eb.click();ok('empty state: clearing restores the list',byId('peopleSearch').value===''&&rowsIn()===50);
 // export
 let csv=null,name=null;window.Blob=function(parts){this.parts=parts;};URL.createObjectURL=b=>{csv=b.parts.join('');return 'blob:x';};URL.revokeObjectURL=()=>{};
 HTMLAnchorElement.prototype.click=function(){name=this.download;};
 const bar=byId('peopleTable').previousElementSibling;ok('export: bar with three buttons above the table',bar.classList.contains('exportbar')&&bar.querySelectorAll('[data-export]').length===3);
 bar.querySelector('[data-export=csv]').click();
 const lines=csv.replace('\\ufeff','').split('\\r\\n');
 ok('export: CSV has every row, not just the visible page',lines.length===121&&name.startsWith('medfield-people-')&&name.endsWith('.csv'));
 ok('export: header kept, action column dropped, page restored afterwards',lines[0].includes('Person')&&!lines[0].includes('Change status')&&rowsIn()===50);
 ok('export: avatar initial not mixed into the name, name and email separated',lines[1]==='"Person 0 p0@x.test","member","M0","active"');
 orgData.profiles[0].full_name='=HYPERLINK("x")';renderPeopleTable();bar.querySelector('[data-export=csv]').click();
 ok('export: spreadsheet formulas are neutralised',csv.includes("\\"'=HYPERLINK"));
 let printed=null;window.print=()=>{printed=document.body.classList.contains('print-one')&&byId('peopleTable').classList.contains('print-target')&&rowsIn()===120;};
 bar.querySelector('[data-export=print]').click();ok('print: only this table is marked for printing, all rows shown',printed===true);
 window.dispatchEvent(new Event('afterprint'));ok('print: marks removed afterwards',!document.body.classList.contains('print-one')&&!byId('peopleTable').classList.contains('print-target')&&rowsIn()===50);
 // remembered filters
 currentProfile={id:'m1',role:'member',status:'active'};
 byId('taskMineFilter').value='done';byId('taskMineFilter').dispatchEvent(new Event('change',{bubbles:true}));
 ok('filters: choice stored per user',localStorage.getItem('medfield_filter_taskMineFilter_m1')==='done');
 byId('taskMineFilter').value='open';restoreFilters();ok('filters: restored on sign-in',byId('taskMineFilter').value==='done');
 currentProfile={id:'m2',role:'member',status:'active'};byId('taskMineFilter').value='open';restoreFilters();ok('filters: another user keeps defaults',byId('taskMineFilter').value==='open');
 currentProfile={id:'m1',role:'member',status:'active'};localStorage.setItem('medfield_filter_giftAllFilter_m1','bogus');byId('giftAllFilter').value='all';restoreFilters();ok('filters: an unknown stored value is ignored',byId('giftAllFilter').value==='all');
 // accessibility
 ok('a11y: search boxes have labels',['peopleSearch','doctorSearch','sampleSearch'].every(i=>!!document.querySelector('label[for='+i+']')));
 const pr=askConfirm('Sure?','x','Go');await wait(10);ok('a11y: dialogs are named by their heading',!!dlg().getAttribute('aria-labelledby')&&dlg().querySelector('#'+dlg().getAttribute('aria-labelledby')).textContent==='Sure?'&&dlg().getAttribute('aria-modal')==='true');await press('[data-cancel]');await pr;
 // Arabic
 ok('Arabic: new labels',['Show more','Clear search','Export CSV','Change account status?','Revoke this authority?'].every(t=>trAr(t)&&trAr(t)!==t)&&trAr('Showing 50 of 120')!=='Showing 50 of 120');
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
