// Sub-navigation: long pages show one section at a time.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html0=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8");
const html=html0.replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 const pages=Object.keys(SUBNAV);
 ok('every long page gets a sub-menu',pages.length===13&&pages.every(p=>document.querySelector('.subnav[data-for="'+p+'"]')));
 ok('each sub-menu sits right under its page button',pages.every(p=>document.querySelector('[data-page="'+p+'"]').nextElementSibling.dataset.for===p));
 // every declared sub has sections, and every tagged section belongs to a declared sub
 ok('every sub-page has at least one section',pages.every(p=>SUBNAV[p].subs.every(([k])=>subSections(p,k).length>0)));
 ok('no section is tagged with an unknown sub-page',pages.every(p=>{const keys=SUBNAV[p].subs.map(s=>s[0]);return [...byId(SUBNAV[p].page).querySelectorAll('[data-sub]')].every(e=>keys.includes(e.dataset.sub));}));
 // mimic an admin: nothing is role-hidden yet
 const nav=document.querySelector('[data-page="doctors"]');
 nav.click();await wait(30);
 const bar=document.querySelector('.subnav[data-for="doctors"]');
 ok('opening Doctors expands its sub-menu and collapses the others',bar.classList.contains('open')&&!document.querySelector('.subnav[data-for="teams"]').classList.contains('open'));
 ok('first sub-page is shown, everything else hidden',activeSub('doctors')==='browse'&&byId('doctorBrowseCard').classList.contains('subhide')===false&&byId('doctorCreateCard').classList.contains('subhide')&&byId('doctorImportCard').classList.contains('subhide')&&byId('doctorDirectoryCard').classList.contains('subhide'));
 ok('the active sub button is marked',bar.querySelector('[data-sub-key="browse"]').classList.contains('active')&&bar.querySelector('[data-sub-key="browse"]').getAttribute('aria-current')==='page');
 bar.querySelector('[data-sub-key="import"]').click();await wait(10);
 ok('choosing a sub-page shows only it',byId('doctorImportCard').classList.contains('subhide')===false&&byId('doctorBrowseCard').classList.contains('subhide')&&bar.querySelector('[data-sub-key="import"]').classList.contains('active')&&!bar.querySelector('[data-sub-key="browse"]').classList.contains('active'));
 ok('the doctors summary numbers only show on the first sub-page',document.querySelector('.doctor-stats[data-sub="browse"]').classList.contains('subhide'));
 // role-hidden sections remove their sub button and are never chosen
 byId('doctorImportCard').classList.add('hidden');byId('doctorApprovalCard').classList.add('hidden');
 applySub('doctors');
 ok('a sub-page the role cannot use disappears from the menu',bar.querySelector('[data-sub-key="import"]').classList.contains('hidden')&&bar.querySelector('[data-sub-key="pending"]').classList.contains('hidden'));
 ok('and the page falls back to the first usable one',activeSub('doctors')==='browse');
 ok('usable sub-pages stay visible',!bar.querySelector('[data-sub-key="add"]').classList.contains('hidden'));
 byId('doctorImportCard').classList.remove('hidden');byId('doctorApprovalCard').classList.remove('hidden');
 subState.doctors='add';applySub('doctors');
 // jump from another page
 document.querySelector('[data-page="overview"]').click();await wait(10);
 document.querySelector('.subnav[data-for="inventory"] [data-sub-key="history"]').click();await wait(30);
 ok('clicking a sub-item on another page opens that page at that section',document.querySelector('[data-page="inventory"]').classList.contains('active')&&!byId('inventoryManagementPage').classList.contains('hidden')&&activeSub('inventory')==='history'&&byId('inventoryHistoryCard').classList.contains('subhide')===false);
 ok('the previous page menu closes',!bar.classList.contains('open')&&document.querySelector('.subnav[data-for="inventory"]').classList.contains('open'));
 // choice is remembered
 document.querySelector('[data-page="doctors"]').click();await wait(10);
 ok('coming back keeps the sub-page you were on',activeSub('doctors')==='add');
 // lazy rendering
 currentProfile={id:'u',role:'platform_admin'};
 let calls={dir:0,pend:0,hist:0};
 renderDoctorDirectory=()=>calls.dir++;renderDoctorPending=()=>calls.pend++;renderDoctorAssignments=()=>calls.hist++;
 doctorData.doctors=[{id:'a'}];
 subState.doctors='import';showSub('doctors');ok('only the open section is rendered (import has nothing to render)',calls.dir+calls.pend+calls.hist===0);
 subState.doctors='directory';showSub('doctors');ok('opening All doctors renders just that table',calls.dir===1&&calls.pend===0&&calls.hist===0);
 subState.doctors='history';showSub('doctors');ok('opening history renders just that table',calls.hist===1&&calls.dir===1);
 // other pages
 document.querySelector('[data-page="teams"]').click();await wait(10);
 ok('Teams page starts with the teams list and hides the forms for people',activeSub('teams')==='dir'&&byId('teamsManagementPage').querySelectorAll('[data-sub="people"]')[0].classList.contains('subhide'));
 document.querySelector('[data-page="visits"]').click();await wait(10);
 {const k=activeSub('visits');ok('Visits page shows one usable section only',!!k&&subAvailable('visits',k)&&[...byId('visitsManagementPage').querySelectorAll('[data-sub]')].every(e=>e.classList.contains('subhide')===(e.dataset.sub!==k)));}
 ok('Arabic for the sub-menu labels',['Browse doctors','Approval queue','Office stock','Weekly schedule','Days off','People & accounts'].every(t=>trAr(t)&&trAr(t)!==t));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
