// Phase C: locations model screens (assignment forms, paged doctor directory, location -> doctor visit flow).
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
const submit=(f)=>{const ev=new Event('submit',{cancelable:true,bubbles:true});Object.defineProperty(ev,'submitter',{value:f.querySelector('[type=submit]')});f.dispatchEvent(ev);};
(async()=>{try{
 await wait(30);
 const calls=[];let fail=null;
 const L=[{id:'l1',name:'Clinic <A>',is_active:true},{id:'l2',name:'Clinic B',is_active:true},{id:'l3',name:'Clinic C',is_active:true}];
 const S={id:'s1',full_name:'Sup One'},M1={id:'m1',full_name:'Mem One',member_code:'M1',role:'member',status:'active'},M2={id:'m2',full_name:'Mem Two',member_code:'M2',role:'member',status:'active'};
 const tables={doctors:[{id:'d1',full_name:'Dr One',specialty:'Cardio',status:'active'}],locations:L,doctor_classifications:[],doctor_locations:[{doctor_id:'d1',location_id:'l1'}],
  profiles:[M1,M2],member_locations:[{id:'a1',location_id:'l1',member_id:'m1',assigned_at:'2026-12-01T10:00:00Z',removed_at:null}],
  supervisor_locations:[{id:'x1',supervisor_id:'s1',location_id:'l1'},{id:'x2',supervisor_id:'s1',location_id:'l2'}],
  member_team_assignments:[{member_id:'m1',team_id:'t1',supervisor_id:'s1'},{member_id:'m2',team_id:'t1',supervisor_id:'s1'}],teams:[{id:'t1',name:'Team 1'}]};
 let profileRows=null;
 const from=t=>{let rows=t==='profiles'&&profileRows?profileRows:(tables[t]||[]);const q=new Proxy({},{get:(_,k)=>k==='then'?res=>res({data:rows,error:null}):(k==='eq'?(c,v)=>{rows=rows.filter(r=>c in r?r[c]===v:true);return q;}:()=>q)});return q;};
 let dirTotal=60;
 supabaseClient={from,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push([n,a]);
  if(fail&&n===fail.name)return {data:null,error:{message:fail.msg}};
  if(n==='doctor_scope_locations')return {data:[{id:'l1',name:'Clinic <A>',doctors:30},{id:'l2',name:'Clinic B',doctors:30}],error:null};
  if(n==='doctor_directory'){const off=a.p_offset||0;const rows=Array.from({length:Math.min(a.p_limit,dirTotal-off)},(_,i)=>({id:'d'+(off+i),full_name:'Dr '+(off+i),specialty:'<i>x</i>',classification:null,locations:[{id:'l1',name:'Clinic <A>'}],last_visit:'2026-11-30'}));return {data:{total:dirTotal,rows},error:null};}
  if(n==='admin_set_supervisor_locations')return {data:{added:1,removed:1,members_affected:2},error:null};
  return {data:null,error:null};}};
 // ----- supervisor -----
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 subState.doctors='assign';await loadDoctorsData();await wait(30);
 ok('supervisor: sees member form, not supervisor form',byId('supLocForm').classList.contains('hidden')&&!byId('memLocForm').classList.contains('hidden'));
 byId('memLocMember').value='m1';fire(byId('memLocMember'));
 let boxes=[...byId('memLocBoxes').querySelectorAll('input')];
 ok('member boxes = supervisor held locations only (l1,l2), l1 ticked',boxes.map(b=>b.value).join()==='l1,l2'&&boxes[0].checked&&!boxes[1].checked);
 ok('location names are escaped',byId('memLocBoxes').textContent.includes('Clinic <A>'));
 boxes[1].checked=true;calls.length=0;submit(byId('memLocForm'));await wait(40);
 const sent=calls.find(c=>c[0]==='set_member_locations');
 ok('save sends member and ticked locations',sent&&sent[1].p_member_id==='m1'&&sent[1].p_location_ids.join()==='l1,l2'&&lastToast()==='Member locations saved.');
 fail={name:'set_member_locations',msg:'Choose only locations assigned to the supervisor'};submit(byId('memLocForm'));await wait(40);
 ok('server refusal shown',lastToast()==='Choose only locations assigned to the supervisor');fail=null;
 subState.doctors='browse';showSub('doctors');await wait(40);
 // directory
 ok('directory: whole-team scope for supervisor, no team picker',byId('browseTeamField').classList.contains('hidden')&&!byId('browseMemberField').classList.contains('hidden')&&byId('browseMember').options[0].textContent==='Whole team');
 ok('directory: first page of 25 of 60 and pager text',byId('browseTable').querySelectorAll('tbody tr').length===25&&byId('browseRange').textContent==='Showing 1–25 of 60'&&byId('browsePrev').disabled&&!byId('browseNext').disabled);
 ok('directory: doctor text is escaped',!byId('browseTable').querySelector('i'));
 byId('browseNext').click();await wait(30);byId('browseNext').click();await wait(30);
 ok('directory: third page has 10 rows and no next',byId('browseTable').querySelectorAll('tbody tr').length===10&&byId('browseRange').textContent==='Showing 51–60 of 60'&&byId('browseNext').disabled);
 calls.length=0;byId('browseSearch').value='car';fire(byId('browseSearch'),'input');await wait(450);
 const dq=calls.filter(c=>c[0]==='doctor_directory').at(-1);
 ok('search is debounced, server side, back to page 1',dq&&dq[1].p_search==='car'&&dq[1].p_offset===0&&calls.filter(c=>c[0]==='doctor_directory').length===1);
 byId('browseMember').value='m1';fire(byId('browseMember'));await wait(60);
 ok('picking a member sends member scope and shows last visited',calls.some(c=>c[0]==='doctor_scope_locations'&&c[1].p_member_id==='m1')&&byId('browseTable').textContent.includes('Last visited'));
 // ----- admin -----
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 profileRows=null;
 tables.profiles=[M1,M2,{id:'s1',full_name:'Sup One',role:'supervisor',status:'active'}];
 subState.doctors='assign';await loadDoctorsData();await wait(30);
 subState.doctors='browse';showSub('doctors');await wait(40);
 ok('admin: sees both forms and team picker',!byId('supLocForm').classList.contains('hidden')&&!byId('browseTeamField').classList.contains('hidden')&&byId('browseTeam').options.length===2);
 byId('supLocSupervisor').value='s1';fire(byId('supLocSupervisor'));
 boxes=[...byId('supLocBoxes').querySelectorAll('input')];
 ok('admin: all active locations listed, supervisor ones ticked',boxes.length===3&&boxes.filter(b=>b.checked).map(b=>b.value).join()==='l1,l2');
 boxes[2].checked=true;boxes[0].checked=false;calls.length=0;submit(byId('supLocForm'));await wait(40);
 const s2=calls.find(c=>c[0]==='admin_set_supervisor_locations');
 ok('admin save sends supervisor and locations; shows affected members',s2&&s2[1].p_supervisor_id==='s1'&&s2[1].p_location_ids.join()==='l2,l3'&&lastToast()==='Supervisor locations saved. 2 member(s) were updated.');
 byId('browseTeam').value='t1';fire(byId('browseTeam'));await wait(60);
 ok('admin team filter sends team and lists only its members',calls.some(c=>c[0]==='doctor_scope_locations'&&c[1].p_team_id==='t1')&&byId('browseMember').options.length===3);
 // ----- member visit flow -----
 currentProfile={id:'m1',role:'member',status:'active'};
 visitData.locations=[{id:'l1',name:'Clinic A'},{id:'l2',name:'Clinic B'}];
 visitData.doctors=[{id:'d1',full_name:'Dr One',specialty:'Cardio',location_ids:['l1']},{id:'d2',full_name:'Dr Two',location_ids:['l2']},{id:'d3',full_name:'Dr Three',location_ids:['l1','l2']}];
 fillVisitPickers();
 ok('visit: doctor list empty until a location is chosen',byId('visitDoctor').options.length===1&&byId('visitDoctor').options[0].textContent==='Select a location first');
 byId('visitLocation').value='l1';fire(byId('visitLocation'));
 ok('visit: only that location doctors',[...byId('visitDoctor').options].map(o=>o.value).join()===',d1,d3');
 byId('visitLocation').value='l2';fire(byId('visitLocation'));
 ok('visit: switching location refreshes doctors',[...byId('visitDoctor').options].map(o=>o.value).join()===',d2,d3');
 visitData.locations=[];visitData.doctors=[];fillVisitPickers();
 ok('visit: member with no locations told so',byId('visitLocation').options[0].textContent==='No locations assigned to you yet');
 const tr=['No locations are assigned yet.','Showing 1–25 of 60','Supervisor locations saved. 2 member(s) were updated.','This doctor is not in your locations','Select a location first','Your locations were updated by your supervisor.','Locations updated'];
 ok('Arabic for the new texts',tr.every(t=>{const v=trAr(t);return v&&v!==t;}));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>20000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
