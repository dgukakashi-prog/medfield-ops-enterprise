const {JSDOM}=require("jsdom");const fs=require("fs");const nodeCrypto=require("crypto");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};w.confirm=()=>true;
if(!w.crypto||!w.crypto.randomUUID)Object.defineProperty(w,"crypto",{value:{randomUUID:()=>nodeCrypto.randomUUID()},configurable:true});
let online=false;Object.defineProperty(w.navigator,"onLine",{get:()=>online,configurable:true});
const test=`
const lastToast=()=>[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent||'';const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const calls=[];let mode='ok';
const chain=()=>{const o=new Proxy({},{get:(_,k)=>k==='then'?(res)=>res({data:[],error:null}):()=>o});return o;};
supabaseClient={from:chain,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push([n,a]);
  if(mode==='net')return {data:null,error:{message:'TypeError: Failed to fetch'}};
  if(mode==='reject'&&n==='member_add_visit')return {data:null,error:{message:'This doctor is not assigned to you'}};
  if(n==='member_open_daily_report'||n==='member_open_approved_late_report')return {data:'rep-1',error:null};
  return {data:'visit-1',error:null};}};
currentProfile={id:'m1',role:'member',status:'active',full_name:'Sara T'};
(async()=>{try{
 ok('isNetworkError detects fetch failure',isNetworkError(new TypeError('Failed to fetch'))&&isNetworkError({message:'TypeError: Failed to fetch'}));
 ok('isNetworkError ignores business errors (online)',(window.__setOnline(true),!isNetworkError({message:'This doctor is not assigned to you'})));
 window.__setOnline(false);
 cacheProfile(currentProfile);ok('profile cache round-trip',readCachedProfile('m1')?.full_name==='Sara T');
 // reference cache (as saved by an earlier online visit)
 visitData.doctors=[{id:'d1',full_name:'Dr One',specialty:'Cardio',location_ids:['l1']},{id:'d2',full_name:'Dr Two',location_ids:['l1']}];visitData.locations=[{id:'l1',name:'Clinic A'}];visitData.products=[{id:'p1',name:'Sample X'}];saveRefCache();
 visitData.doctors=[];visitData.locations=[];visitData.products=[];
 await loadVisitsData();
 const pick=id=>{byId('visitLocation').value='l1';byId('visitLocation').dispatchEvent(new Event('change'));byId('visitDoctor').value=id;};
 ok('offline: doctors wait for a location',byId('visitDoctor').options.length===1&&byId('visitDoctor').options[0].textContent==='Select a location first');
 pick('d1');
 ok('offline: entry form shown with cached assigned doctors',!byId('visitEntryForm').classList.contains('hidden')&&byId('visitDoctor').options.length===3);
 ok('offline: banner visible',!byId('offlineBanner').classList.contains('hidden')&&byId('offlineBanner').textContent.includes('offline'));
 const submit=()=>byId('visitEntryForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 byId('visitReportDate').value=todayISO();
 // Friday-safe: pick a non-Friday date within allowed window
 if(new Date(byId('visitReportDate').value+'T12:00:00').getDay()===5)byId('visitReportDate').value=shiftISO(todayISO(),-1);
 const D=byId('visitReportDate').value;
 pick('d1');byId('visitNotes').value='good meeting';submit();await wait(10);
 let q=loadQueue();ok('offline: doctor visit queued with details',q.length===1&&q[0].doctorId==='d1'&&q[0].label==='Dr One'&&q[0].specialty==='Cardio'&&q[0].notes==='good meeting'&&q[0].date===D);
 byId('visitReportDate').value=D;pick('d1');submit();await wait(10);
 ok('offline: duplicate doctor same day rejected locally',loadQueue().length===1&&lastToast().includes('already recorded'));
 byId('visitType').value='pharmacy';byId('visitType').dispatchEvent(new Event('change'));byId('visitPharmacy').value='City Pharmacy';byId('visitReportDate').value=D;submit();await wait(10);
 ok('offline: pharmacy visit queued',loadQueue().length===2);
 byId('visitReportDate').value=shiftISO(todayISO(),-4);byId('visitPharmacy').value='Old';submit();await wait(10);
 ok('offline: too-old date rejected locally',loadQueue().length===2&&lastToast().includes('today or yesterday'));
 ok('offline: queue table rendered with 2 rows',byId('offlineQueueBox').querySelectorAll('tbody tr').length===2);
 ok('offline: sync attempt makes no server calls',(await syncOfflineQueue(true),calls.length===0));
 const cids=loadQueue().map(x=>x.cid);
 // back online but connection drops mid-sync
 window.__setOnline(true);mode='net';await syncOfflineQueue(true);
 ok('network failure during sync keeps items, non-fatal, retries later',loadQueue().length===2&&loadQueue().every(x=>!x.fatal));
 // connection restored
 mode='ok';calls.length=0;await syncOfflineQueue(true);
 ok('sync empties the queue',loadQueue().length===0);
 const adds=calls.filter(c=>c[0]==='member_add_visit'),opens=calls.filter(c=>c[0]==='member_open_daily_report');
 ok('sync opens the report once per date and sends both visits',opens.length===1&&adds.length===2);
 ok('sync sends the original client ids (idempotent replay)',adds.map(c=>c[1].p_client_id).sort().join()===[...cids].sort().join());
 ok('sync maps fields correctly',adds.some(c=>c[1].p_doctor_id==='d1'&&c[1].p_doctor_name===null&&c[1].p_notes==='good meeting')&&adds.some(c=>c[1].p_pharmacy_name==='City Pharmacy'&&c[1].p_doctor_id===null));
 ok('banner hidden when online and queue empty',byId('offlineBanner').classList.contains('hidden'));
 // server-side rejection becomes a visible failed item
 window.__setOnline(false);byId('visitType').value='doctor';byId('visitType').dispatchEvent(new Event('change'));pick('d2');byId('visitReportDate').value=D;submit();await wait(10);
 window.__setOnline(true);mode='reject';await syncOfflineQueue(true);
 q=loadQueue();ok('server rejection marks item failed with message (not lost)',q.length===1&&q[0].fatal&&q[0].error==='This doctor is not assigned to you');
 ok('failed item shows Retry and Discard',byId('offlineQueueBox').innerHTML.includes('data-q-retry')&&byId('offlineQueueBox').innerHTML.includes('data-q-discard'));
 calls.length=0;await syncOfflineQueue();ok('failed items are not re-sent automatically',calls.length===0);
 mode='ok';byId('offlineQueueBox').querySelector('[data-q-retry]').click();await wait(30);
 ok('retry re-sends and clears the item',loadQueue().length===0);
 // weak connection while "online": save fails with network error -> queued with SAME client id
 visitData.report={id:'rep-1',status:'open',credited_doctor_visits:0};mode='net';calls.length=0;
 byId('visitType').value='pharmacy';byId('visitType').dispatchEvent(new Event('change'));byId('visitPharmacy').value='Weak Pharm';byId('visitReportDate').value=D;submit();await wait(30);
 q=loadQueue();const sent=calls.find(c=>c[0]==='member_add_visit');
 ok('weak connection: failed online save falls back to queue',q.length===1&&q[0].pharmacy==='Weak Pharm');
 ok('weak connection: queued item reuses the attempted client id (no double-save)',sent&&q[0].cid===sent[1].p_client_id);
 // discard
 byId('offlineQueueBox').querySelector('[data-q-discard]').click();await wait(10);document.querySelector('dialog [data-ok]').click();await wait(10);ok('discard removes the item',loadQueue().length===0);
 // other members cannot see this queue
 currentProfile={id:'m2',role:'member',status:'active'};ok('queue is per-user',loadQueue().length===0);
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.__setOnline=v=>{online=v;};
try{w.eval(app+"\n"+test);}catch(e){console.log("EVAL ERROR",e.message)}
setTimeout(()=>{console.log((w.__out||["no output"]).join("\n"));process.exit(0)},2500);
