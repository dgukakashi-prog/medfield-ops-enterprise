// Phone friendliness: table cards need labels, number keypad, install button, icons and manifest.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const lines=[];const nok=(n,c)=>lines.push((c?"PASS ":"FAIL ")+n);
// ---- static files ----
const pngSize=f=>{const b=fs.readFileSync(f);return b.slice(1,4).toString()==="PNG"?[b.readUInt32BE(16),b.readUInt32BE(20)]:null;};
const man=JSON.parse(fs.readFileSync("manifest.webmanifest","utf8")),sw=fs.readFileSync("sw.js","utf8"),html0=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8");
nok("icons: 192, 512, maskable 512 and apple-touch 180 are real PNGs of the right size",JSON.stringify([pngSize("icon-192.png"),pngSize("icon-512.png"),pngSize("icon-maskable-512.png"),pngSize("apple-touch-icon.png")])===JSON.stringify([[192,192],[512,512],[512,512],[180,180]]));
nok("manifest lists the PNG icons, including a maskable one",["icon-192.png","icon-512.png"].every(f=>man.icons.some(i=>i.src===f&&i.type==="image/png"&&i.purpose==="any"))&&man.icons.some(i=>i.src==="icon-maskable-512.png"&&i.purpose==="maskable"));
nok("manifest keeps its name, standalone display and start page",man.name==="Zyara — Medical Promotion Field Management"&&man.short_name==="Zyara"&&man.display==="standalone"&&man.start_url==="./");
nok("every manifest icon exists on disk",man.icons.every(i=>fs.existsSync(i.src)));
nok("service worker caches the new icons for offline use",["icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"].every(f=>sw.includes("./"+f)));
nok("page links the iPhone home-screen icon and title",html0.includes('rel="apple-touch-icon" href="apple-touch-icon.png"')&&html0.includes('apple-mobile-web-app-title'));
nok("phone stylesheet turns table rows into labelled cards",html0.includes("content:attr(data-label)")&&html0.includes("#addVisitBar{position:sticky"));
const html=html0.replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 // ---- table cards ----
 const host=document.createElement('div');document.querySelector('.content').append(host);
 host.innerHTML='<table class="admin-table"><thead><tr><th>Name</th><th>Status</th><th>Action</th></tr></thead><tbody><tr><td>Sara</td><td>Active</td><td><button>Open</button></td></tr><tr><td colspan="3">Nothing here</td></tr></tbody></table>';
 await wait(150);
 let tds=[...host.querySelectorAll('tbody tr:first-child td')];
 ok('table cards: each cell gets its column name',tds.map(t=>t.dataset.label).join()==='Name,Status,Action');
 ok('table cards: a full-width message row is left alone',host.querySelector('td[colspan]').dataset.label===undefined);
 host.querySelector('tbody').insertAdjacentHTML('beforeend','<tr><td>Omar</td><td>Away</td><td>x</td></tr>');await wait(150);
 ok('table cards: rows added later are labelled too',host.querySelectorAll('tbody tr')[2].children[1].dataset.label==='Status');
 host.querySelectorAll('th')[1].textContent='Situation';await wait(150);
 ok('table cards: labels follow a changed header (for example Arabic)',host.querySelector('tbody tr td:nth-child(2)').dataset.label==='Situation');
 host.innerHTML='<table class="admin-table"><tbody><tr><td>no header</td></tr></tbody></table>';await wait(150);
 ok('table cards: a table without a header does not break',host.querySelector('td').dataset.label===undefined);
 host.remove();
 // ---- keypad ----
 ok('number keypad for whole-number fields',byId('visitSampleQuantity').getAttribute('inputmode')==='numeric');
 // ---- sticky save button ----
 ok('save visit button sits in its own bar',byId('addVisitBar').contains(byId('addVisitButton')));
 // ---- install button ----
 const btn=byId('installButton'),hint=byId('installHint');
 ok('install: hidden until the browser offers it',btn.classList.contains('hidden'));
 let prompted=0;const ev=new Event('beforeinstallprompt',{cancelable:true});ev.prompt=()=>{prompted++;};ev.userChoice=Promise.resolve({outcome:'accepted'});
 window.dispatchEvent(ev);
 ok('install: button appears and the default banner is suppressed',!btn.classList.contains('hidden')&&ev.defaultPrevented);
 btn.click();await wait(20);ok('install: tapping it opens the install prompt once and hides the button',prompted===1&&btn.classList.contains('hidden'));
 window.matchMedia=q=>({matches:/standalone/.test(q),addEventListener(){},removeEventListener(){}});
 const ev2=new Event('beforeinstallprompt',{cancelable:true});ev2.prompt=()=>{};ev2.userChoice=Promise.resolve({});window.dispatchEvent(ev2);
 ok('install: no button when the app is already installed',btn.classList.contains('hidden'));
 delete window.matchMedia;
 Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',configurable:true});
 showInstallHint();ok('install: iPhone users get the Add to Home Screen hint',!hint.classList.contains('hidden'));
 Object.defineProperty(navigator,'standalone',{value:true,configurable:true});showInstallHint();ok('install: no hint once installed',hint.classList.contains('hidden'));
 window.dispatchEvent(new Event('appinstalled'));ok('install: nothing shown after installing',btn.classList.contains('hidden')&&hint.classList.contains('hidden'));
 ok('Arabic for the install texts',['Install app','To install: tap Share, then Add to Home Screen.'].every(t=>trAr(t)&&trAr(t)!==t));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log(lines.concat(w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
