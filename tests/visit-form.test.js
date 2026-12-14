// Visit form: pharmacy hides specialty and location; samples come from the member's own inventory with counts.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");const nodeCrypto=require("crypto");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};w.confirm=()=>true;
if(!w.crypto||!w.crypto.randomUUID)Object.defineProperty(w,"crypto",{value:{randomUUID:()=>nodeCrypto.randomUUID()},configurable:true});
let online=true;Object.defineProperty(w.navigator,"onLine",{get:()=>online,configurable:true});w.__setOnline=v=>{online=v;};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const lastToast=()=>[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent||'';
const fire=(el,t='change')=>el.dispatchEvent(new Event(t,{bubbles:true}));
const submit=()=>byId('visitEntryForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
const opts=()=>[...byId('visitSampleProduct').options].map(o=>o.textContent);
(async()=>{try{
 await wait(30);
 const calls=[],eqs=[];
 let ledger=[{product_id:'p1',quantity_delta:10},{product_id:'p1',quantity_delta:-3},{product_id:'p2',quantity_delta:5},{product_id:'p2',quantity_delta:-5}];
 const tables={
  doctors:[{id:'d1',full_name:'Dr One',specialty:'Cardio',status:'active'}],
  locations:[{id:'l1',name:'Clinic A',is_active:true}],
  sample_products:[{id:'p1',name:'Sample <A>'},{id:'p2',name:'Sample B'},{id:'p3',name:'Sample C'}],
  doctor_locations:[{doctor_id:'d1',location_id:'l1'}],
  member_team_assignments:[{team_id:'t1'}],
  daily_reports:[{id:'rep-1',member_id:'m1',visit_date:todayISO(),status:'open'}]};
 const from=t=>{const rows=t==='member_inventory_ledger'?ledger:(tables[t]||[]);const q=new Proxy({},{get:(_,k)=>k==='then'?res=>res({data:rows,error:null}):k==='maybeSingle'?async()=>({data:rows[0]||null,error:null}):k==='eq'?(c,v)=>{eqs.push([t,c,v]);return q;}:()=>q});return q;};
 supabaseClient={from,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push([n,a]);
  if(n==='doctor_scope_locations')return {data:[{id:'l1',name:'Clinic A'}],error:null};
  if(n==='member_team_directory')return {data:[],error:null};
  if(n==='member_open_daily_report'||n==='member_open_approved_late_report')return {data:'rep-1',error:null};
  return {data:null,error:null};}};
 currentProfile={id:'m1',role:'member',status:'active',full_name:'Sara T'};

 // ---- samples: only what is in the member's inventory ----
 await loadVisitsData();await wait(60);
 ok('samples: only items in stock are offered, with the number available',JSON.stringify(opts())===JSON.stringify(['No samples','Sample <A> (7 available)']));
 ok('samples: product names are escaped',!byId('visitSampleProduct').querySelector('b')&&opts()[1].includes('<A>'));
 ok('samples: the inventory is read for the signed-in member only',eqs.some(e=>e[0]==='member_inventory_ledger'&&e[1]==='member_id'&&e[2]==='m1'));
 visitData.report={id:'rep-1',status:'open'};
 // pick a doctor so the form can be submitted
 byId('visitLocation').value='l1';fire(byId('visitLocation'));byId('visitDoctor').value='d1';
 byId('visitSampleProduct').value='p1';byId('visitSampleQuantity').value='8';calls.length=0;submit();await wait(40);
 ok('samples: asking for more than available is refused before sending',lastToast()==='Only 7 available in your inventory for this sample.'&&!calls.some(c=>c[0]==='member_add_visit'));
 byId('visitSampleQuantity').value='3';ledger=[...ledger,{product_id:'p1',quantity_delta:-3}];calls.length=0;submit();await wait(80);
 const add=calls.find(c=>c[0]==='member_add_visit');
 ok('samples: a valid quantity is sent',add&&JSON.stringify(add[1].p_samples)===JSON.stringify([{product_id:'p1',quantity:3}]));
 ok('samples: the count updates after the visit is saved',opts().includes('Sample <A> (4 available)'));

 // ---- pharmacy: no specialty or location ----
 byId('visitLocation').value='l1';byId('visitType').value='pharmacy';fire(byId('visitType'));
 ok('pharmacy: location and specialty fields are hidden',byId('visitLocationField').classList.contains('hidden')&&byId('visitSpecialtyField').classList.contains('hidden'));
 ok('pharmacy: name, notes and samples stay visible',!byId('visitPharmacyField').classList.contains('hidden')&&!byId('visitNotes').closest('div').classList.contains('hidden')&&!byId('visitSampleProduct').closest('div').classList.contains('hidden'));
 ok('pharmacy: hidden values are cleared',byId('visitLocation').value===''&&byId('visitSpecialty').value==='');
 visitData.report={id:'rep-1',status:'open'};byId('visitPharmacy').value='City Pharmacy';byId('visitNotes').value='ok';byId('visitSampleProduct').value='p1';byId('visitSampleQuantity').value='2';calls.length=0;submit();await wait(80);
 const ph=calls.find(c=>c[0]==='member_add_visit');
 ok('pharmacy: saved without location or specialty, with samples',ph&&ph[1].p_visit_type==='pharmacy'&&ph[1].p_location_id===null&&ph[1].p_specialty===null&&ph[1].p_pharmacy_name==='City Pharmacy'&&ph[1].p_samples.length===1);
 ok('doctor: fields come back after saving',!byId('visitLocationField').classList.contains('hidden')&&!byId('visitSpecialtyField').classList.contains('hidden'));

 // ---- offline: queued samples reduce what is offered ----
 window.__setOnline(false);saveQueue([]);
 byId('visitLocation').value='l1';fire(byId('visitLocation'));byId('visitDoctor').value='d1';byId('visitReportDate').value=todayISO();
 if(new Date(byId('visitReportDate').value+'T12:00:00').getDay()===5)byId('visitReportDate').value=shiftISO(todayISO(),-1);
 byId('visitSampleProduct').value='p1';byId('visitSampleQuantity').value='9';submit();await wait(20);
 ok('offline: more than available refused locally',lastToast()==='Only 4 available in your inventory for this sample.'&&loadQueue().length===0);
 byId('visitSampleQuantity').value='3';submit();await wait(20);
 ok('offline: queued sample is subtracted from the list',loadQueue().length===1&&opts().includes('Sample <A> (1 available)'));
 // ---- cached lists from an older version have no counts ----
 visitData.products=[{id:'p1',name:'Old X'}];fillSampleOptions();
 ok('cache without counts shows every product without a number',JSON.stringify(opts())===JSON.stringify(['No samples','Old X']));
 // ---- nothing in stock ----
 visitData.products=[{id:'p1',name:'Sample A',available:0}];saveQueue([]);fillSampleOptions();
 ok('nothing in stock says so',JSON.stringify(opts())===JSON.stringify(['No samples available']));

 const tr=['Sample A (7 available)','No samples available','Only 7 available in your inventory for this sample.'];
 ok('Arabic for the new texts',tr.every(t=>{const v=trAr(t);return v&&v!==t;})&&trAr('Sample A (7 available)').includes('7'));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
