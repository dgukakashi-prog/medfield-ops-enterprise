const {JSDOM}=require("jsdom");const fs=require("fs");const nodeCrypto=require("crypto");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");const xl=fs.readFileSync(["node_modules/@e965/xlsx/dist/xlsx.full.min.js","xl/package/dist/xlsx.full.min.js"].find(f=>fs.existsSync(f)),"utf8");
const w=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true}).window;
w.eval(xl);
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};w.confirm=()=>true;
if(!w.crypto||!w.crypto.randomUUID)Object.defineProperty(w,"crypto",{value:{randomUUID:()=>nodeCrypto.randomUUID()},configurable:true});
w.URL.createObjectURL=()=>"blob:x";w.URL.revokeObjectURL=()=>{};
const test=`
const submitForm=id=>{const f=byId(id);const ev=new Event('submit',{cancelable:true,bubbles:true});ev.submitter=f.querySelector('button[type=submit],button:not([type])');f.dispatchEvent(ev);};
const lastToast=()=>[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent||'';const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const tables={},rec=[],storageCalls=[];let updateError=null,profileUpdates=[];
const chain=t=>{const o=new Proxy({},{get:(_,k)=>{if(k==='then')return res=>{const rows=tables[t]||[];res({data:rows,error:null,count:rows.length});};return(...a)=>{rec.push([t,k,a]);return o;};}});return o;};
const profileRow=()=>({id:'m1',full_name:'Sara T',email:'s@x.com',phone:null,address:null,date_of_birth:null,photo_path:currentProfile.photo_path||null,member_code:'M1',role:'member'});
const profilesApi={update(u){profileUpdates.push(u);return {eq:async()=>({error:updateError})};},select(){const sel={eq(){return {single:async()=>({data:profileRow(),error:null})};},in(){return Promise.resolve({data:tables.profiles||[],error:null});},order(){return sel;},range(){return Promise.resolve({data:tables.profiles||[],error:null});}};return sel;}};
const storageApi={from(b){return {getPublicUrl:p=>({data:{publicUrl:'https://s.test/'+b+'/'+p}}),upload:async(p,blob,o)=>{storageCalls.push(['upload',p,blob.type,o]);return {error:null};},remove:async l=>{storageCalls.push(['remove',l]);return {error:null};}};}};
let rpcData={};
supabaseClient={from:t=>t==='profiles'?profilesApi:chain(t),storage:storageApi,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{},updateUser:async()=>({error:null})},rpc:async(n,a)=>({data:rpcData[n]??null,error:null})};
currentProfile={id:'m1',role:'member',status:'active',full_name:'Sara T',email:'s@x.com',photo_path:null};
const ImgInstances=[];window.Image=function(){const i=document.createElement('img');ImgInstances.push(i);return i;};
(async()=>{try{
 // ---------- avatar
 renderAvatar({full_name:'Sara T'});ok('avatar shows initial without photo',byId('avatar').textContent==='S'&&ImgInstances.length===0);
 renderAvatar({full_name:'Sara T',photo_path:'m1/p.webp'});ok('avatar requests the public photo URL',ImgInstances.length===1&&ImgInstances[0].src==='https://s.test/medfield-profile-photos/m1/p.webp');
 byId('avatar').textContent='S';ImgInstances[0].onload();ok('avatar swaps to photo only after it loads (no broken-image flash)',byId('avatar').querySelector('img')===ImgInstances[0]);
 // ---------- photo preparation
 const drawn=[];let blobType='image/webp';
 window.createImageBitmap=async()=>({width:4000,height:3000,close(){}});
 window.HTMLCanvasElement.prototype.getContext=()=>({drawImage:(...a)=>drawn.push(a)});
 window.HTMLCanvasElement.prototype.toBlob=function(cb,type){cb(new Blob(['x'],{type:blobType==='png-fallback'&&type==='image/webp'?'image/png':type}));};
 const mk=(type,size=1000)=>{const f=new File(['x'],'a',{type});Object.defineProperty(f,'size',{value:size});return f;};
 let b=await prepareProfilePhoto(mk('image/jpeg',8*1048576));
 ok('photo: 8 MB phone photo accepted, output is webp',b.type==='image/webp');
 ok('photo: center-cropped square (4000x3000 -> 3000x3000 from x=500) resized to 512',drawn[0][1]===500&&drawn[0][2]===0&&drawn[0][3]===3000&&drawn[0][4]===3000&&drawn[0][7]===512&&drawn[0][8]===512);
 blobType='png-fallback';b=await prepareProfilePhoto(mk('image/png'));ok('photo: falls back to jpeg when browser cannot encode webp',b.type==='image/jpeg');blobType='image/webp';
 let e1=null;try{await prepareProfilePhoto(mk('image/gif'));}catch(e){e1=e.message;}ok('photo: wrong type rejected',e1==='Choose a JPG, PNG or WEBP image.');
 e1=null;try{await prepareProfilePhoto(mk('image/jpeg',25*1048576));}catch(e){e1=e.message;}ok('photo: over 20 MB rejected with size in message',e1&&e1.includes('25.0 MB'));
 window.createImageBitmap=async()=>{throw new Error('bad');};e1=null;try{await prepareProfilePhoto(mk('image/jpeg'));}catch(e){e1=e.message;}ok('photo: unreadable image gives friendly error',e1==='This image could not be read. Try another photo.');
 window.createImageBitmap=async()=>({width:800,height:800,close(){}});
 // ---------- choose file -> preview -> save
 currentProfile.photo_path='m1/old-photo.jpg';
 const fileInput=byId('myProfilePhoto');Object.defineProperty(fileInput,'files',{value:[mk('image/jpeg',3*1048576)],configurable:true});
 fileInput.dispatchEvent(new Event('change'));await wait(20);
 ok('preview shows new photo flagged as not saved',byId('myProfilePhotoPreview').textContent.includes('not saved yet')&&byId('removeMyPhotoButton').classList.contains('hidden'));
 byId('myProfileEmail').value='s@x.com';
 submitForm('myProfileForm');await wait(60);
 const up=storageCalls.find(c=>c[0]==='upload');
 ok('save uploads compressed webp into own folder with long cache',up&&/^m1\\/profile-\\d+\\.webp$/.test(up[1])&&up[2]==='image/webp'&&up[3].cacheControl==='31536000'&&up[3].upsert===false);
 ok('save updates profile with the new path',profileUpdates.some(u=>/^m1\\/profile-\\d+\\.webp$/.test(u.photo_path)));
 ok('old photo is deleted after a successful replace (no storage clutter)',storageCalls.some(c=>c[0]==='remove'&&c[1][0]==='m1/old-photo.jpg'));
 // failure rolls back the uploaded file
 storageCalls.length=0;profileUpdates.length=0;currentProfile.photo_path='m1/old-photo.jpg';updateError={message:'row-level security'};
 Object.defineProperty(fileInput,'files',{value:[mk('image/jpeg')],configurable:true});fileInput.dispatchEvent(new Event('change'));await wait(20);
 submitForm('myProfileForm');await wait(60);
 const uploaded=storageCalls.find(c=>c[0]==='upload')[1];
 ok('if the profile update fails the new upload is cleaned up and old photo kept',storageCalls.some(c=>c[0]==='remove'&&c[1][0]===uploaded)&&!storageCalls.some(c=>c[0]==='remove'&&c[1][0]==='m1/old-photo.jpg')&&lastToast()==='row-level security');
 updateError=null;
 // remove photo
 storageCalls.length=0;profileUpdates.length=0;currentProfile.photo_path='m1/cur.webp';showPhotoPreview(photoUrl('m1/cur.webp'),false);
 ok('remove button visible when a saved photo exists',!byId('removeMyPhotoButton').classList.contains('hidden'));
 byId('removeMyPhotoButton').click();await wait(10);document.querySelector('dialog [data-ok]').click();await wait(40);
 ok('remove clears profile photo and deletes the file',profileUpdates.some(u=>u.photo_path===null)&&storageCalls.some(c=>c[0]==='remove'&&c[1][0]==='m1/cur.webp')&&currentProfile.photo_path===null);
 // ---------- people table avatars
 currentProfile={id:'a1',role:'platform_admin',status:'active',full_name:'Admin'};orgData.profiles=[{id:'p1',full_name:'Hani K',email:'h@x.com',role:'supervisor',status:'active',photo_path:'p1/x.webp',member_code:null},{id:'p2',full_name:'Test',email:'t@x.com',role:'member',status:'active',photo_path:null,member_code:'MO001'}];
 renderPeopleTable();const pt=byId('peopleTable').innerHTML;ok('people table shows photo or initial avatar',pt.includes('class="mini-avatar" src="https://s.test/medfield-profile-photos/p1/x.webp"')&&pt.includes('<span class="mini-avatar">T</span>'));
 // ---------- csv safety
 ok('csv formula injection neutralised',csvSafe('=HYPERLINK("x")')==="'=HYPERLINK(\\"x\\")"&&csvSafe('+1')==="'+1"&&csvSafe('@a')==="'@a"&&csvSafe('-2+3')==="'-2+3"&&csvSafe('Dr Ahmad')==='Dr Ahmad'&&csvSafe(12)==='12');
 // ---------- excel export
 tables.daily_reports=[{id:'r1',member_id:'p2',visit_date:'2026-11-20',status:'submitted'}];
 tables.visits=[{id:'v1',daily_report_id:'r1',member_id:'p2',visit_date:'2026-11-20',visit_type:'doctor',doctor_name_snapshot:'د. أحمد',specialty_snapshot:'Cardio',pharmacy_name:null,location_id:'l1',notes:'=1+1'}];
 tables.locations=[{id:'l1',name:'Damascus Clinic'}];tables.profiles=[{id:'p2',full_name:'Test <b>',member_code:'MO001'}];
 rpcData.analytics_summary={doctor_visits:13,pharmacy_visits:1,reports_total:2,reports_submitted:1,reports_target:1,daily:[{date:'2026-11-20',doctors:13}],members:[{name:'Test <b>',code:'MO001',reports:2,doctors:13,pharmacies:1,submitted:1}]};
 byId('analyticsFrom').value='2026-11-01';byId('analyticsTo').value='2026-11-29';
 let wbOut=null,fileName=null;XLSX.writeFile=(wb,n)=>{wbOut=wb;fileName=n;};
 await exportAnalyticsExcel();
 ok('excel: file named with date range',fileName==='medfield-analytics-2026-11-01-to-2026-11-29.xlsx');
 ok('excel: four sheets',wbOut&&wbOut.SheetNames.join()==='Summary,Members,Daily,Visits');
 const vs=XLSX.utils.sheet_to_json(wbOut.Sheets.Visits,{header:1});
 ok('excel: visit rows carry Arabic doctor name, location and member',vs[1][4]==='د. أحمد'&&vs[1][6]==='Damascus Clinic'&&vs[1][1]==='Test <b>');
 ok('excel: note starting with = stays plain text (no formula)',wbOut.Sheets.Visits.H2.t==='s'&&!wbOut.Sheets.Visits.H2.f);
 ok('excel: members sheet has numeric totals',XLSX.utils.sheet_to_json(wbOut.Sheets.Members,{header:1})[1][3]===13);
 ok('excel: LTR workbook in English',!(wbOut.Workbook&&wbOut.Workbook.Views));
 localStorage.setItem('medfield_lang','ar');await exportAnalyticsExcel();ok('excel: right-to-left workbook in Arabic',wbOut.Workbook.Views[0].RTL===true);localStorage.setItem('medfield_lang','en');
 const saved=window.XLSX;window.XLSX=undefined;window.__xlsxTimeout=20;await exportAnalyticsExcel();ok('excel: friendly error if library failed to load',lastToast().includes('spreadsheet library'));window.XLSX=saved;
 // ---------- print / PDF report
 await printAnalyticsReport();let h=window.__lastReportHtml;
 ok('print: report has KPIs, rate and escaped member names',h.includes('dir="ltr"')&&h.includes('>100%<')&&h.includes('Test &lt;b&gt;')&&!h.includes('Test <b>'));
 localStorage.setItem('medfield_lang','ar');await printAnalyticsReport();h=window.__lastReportHtml;ok('print: Arabic report is RTL with Arabic headings',h.includes('dir="rtl"')&&h.includes('تقرير النشاط الميداني')&&h.includes('Tahoma'));localStorage.setItem('medfield_lang','en');
 // ---------- audit viewer
 tables.audit_logs=[{id:'1',actor_id:'a1',action:'admin_set_profile_status',table_name:'profiles',record_id:'p2',reason:'left <company>',old_values:{status:'active',updated_at:'x'},new_values:{status:'suspended',updated_at:'y'},created_at:'2026-11-28T10:00:00Z'},{id:'2',actor_id:null,action:'insert',table_name:'teams',record_id:'t1',reason:null,old_values:null,new_values:{name:'<script>alert(1)</script>'},created_at:'2026-11-27T10:00:00Z'}];
 tables.profiles=[{id:'a1',full_name:'Medfield Admin'}];
 byId('auditFrom').value='2026-11-01';byId('auditTo').value='2026-11-29';byId('auditAction').value='stat%us';byId('auditTable').value='profiles';rec.length=0;
 await loadAuditLog(0);const at=byId('auditTableWrap').innerHTML;
 ok('audit: rows show actor name, readable action, status change',at.includes('Medfield Admin')&&at.includes('admin set profile status')&&at.includes('<strong>status</strong>: active → suspended'));
 ok('audit: noise field updated_at hidden',!at.includes('updated_at'));
 ok('audit: system entries labelled, all values escaped',at.includes('System')&&at.includes('&lt;script&gt;alert(1)&lt;/script&gt;')&&!at.includes('<script>alert')&&at.includes('left &lt;company&gt;'));
 ok('audit: page info and pager state',byId('auditPageInfo').textContent==='Showing 1–2 of 2'&&byId('auditNewerButton').disabled&&byId('auditOlderButton').disabled);
 const al=rec.filter(r=>r[0]==='audit_logs');
 ok('audit: filters use Damascus day boundaries (+03:00) and sanitised search',al.some(r=>r[1]==='gte'&&r[2][1]==='2026-11-01T00:00:00+03:00')&&al.some(r=>r[1]==='lte'&&r[2][1]==='2026-11-29T23:59:59.999+03:00')&&al.some(r=>r[1]==='ilike'&&r[2][1]==='%status%')&&al.some(r=>r[1]==='eq'&&r[2][1]==='profiles')&&al.some(r=>r[1]==='range'&&r[2][0]===0&&r[2][1]===49));
 ok('audit: table filter list learns table names',byId('auditTableList').innerHTML.includes('value="teams"'));
 await exportAuditExcel();ok('audit: excel export of filtered log',fileName.startsWith('medfield-audit-log-')&&XLSX.utils.sheet_to_json(wbOut.Sheets['Audit log'],{header:1}).length===3);
 currentProfile={id:'m1',role:'member',status:'active'};rec.length=0;await loadAuditLog(0);ok('audit: non-admin never queries the log',rec.length===0);
 // ---------- menu visibility by role
 const navHidden=role=>{showApp({id:'u',role,status:'active',full_name:'U User',email:'u@x.com'});return document.querySelector('[data-page="audit"]').classList.contains('hidden');};
 ok('audit menu hidden for member and supervisor, shown for admin',navHidden('member')&&navHidden('supervisor')&&!navHidden('platform_admin'));
}catch(e){out.push('ERROR '+e.message+' | '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
try{w.eval(app+"\n"+test);}catch(e){console.log("EVAL ERROR",e.message)}
setTimeout(()=>{console.log((w.__out||["no output"]).join("\n"));process.exit(0)},4000);
