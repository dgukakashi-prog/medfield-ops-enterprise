// Navigation menu button: collapses on desktop (remembered), slides in as a drawer on phones.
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
 const shell=byId('appPage'),btn=byId('menuButton'),stored=()=>localStorage.getItem('medfield_nav');
 const setPhone=v=>{window.matchMedia=()=>({matches:v,addEventListener(){},removeEventListener(){}});};
 ok('menu button is in the top bar with an accessible name',btn&&btn.closest('.topbar')&&btn.getAttribute('aria-label')==='Menu'&&btn.getAttribute('aria-controls')==='navigation');
 // ---- desktop ----
 setPhone(false);localStorage.removeItem('medfield_nav');initNav();
 ok('desktop: menu starts open',!shell.classList.contains('nav-collapsed')&&btn.getAttribute('aria-expanded')==='true');
 btn.click();
 ok('desktop: button collapses the menu and remembers it',shell.classList.contains('nav-collapsed')&&btn.getAttribute('aria-expanded')==='false'&&stored()==='closed');
 initNav();ok('desktop: a closed menu stays closed next time',shell.classList.contains('nav-collapsed'));
 btn.click();ok('desktop: button opens it again',!shell.classList.contains('nav-collapsed')&&stored()==='open');
 btn.click();document.querySelector('#navigation [data-page="doctors"]').click();await wait(20);
 ok('desktop: choosing a page does not reopen or change the menu',shell.classList.contains('nav-collapsed'));
 btn.click();
 // ---- phone ----
 setPhone(true);localStorage.setItem('medfield_nav','open');initNav();
 ok('phone: menu starts closed whatever the desktop choice was',!shell.classList.contains('nav-open')&&!shell.classList.contains('nav-collapsed')&&btn.getAttribute('aria-expanded')==='false');
 btn.click();ok('phone: button opens the drawer',shell.classList.contains('nav-open')&&btn.getAttribute('aria-expanded')==='true');
 ok('phone: opening does not overwrite the desktop choice',stored()==='open');
 document.querySelector('#navigation [data-page="profile"]').click();await wait(20);
 ok('phone: choosing a page without sub-tabs closes the drawer',!shell.classList.contains('nav-open'));
 const tab=document.querySelector('#navigation [data-page="inventory"]'),sbar=document.querySelector('.subnav[data-for="inventory"]');
 btn.click();tab.click();await wait(20);
 ok('phone: a tab with sub-tabs keeps the drawer open and shows them',shell.classList.contains('nav-open')&&sbar.classList.contains('open'));
 sbar.querySelector('[data-sub-key="cards"]').click();await wait(20);
 ok('phone: choosing a sub-tab closes the drawer on that sub-tab',!shell.classList.contains('nav-open')&&activeSub('inventory')==='cards');
 btn.click();tab.click();await wait(20);ok('phone: pressing the open tab again closes the drawer',!shell.classList.contains('nav-open'));
 document.querySelector('#navigation [data-page="profile"]').click();await wait(20);
 ok('phone: a link from elsewhere does not open the drawer',(()=>{tab.click();return !shell.classList.contains('nav-open');})());
 const annParts=[...byId('notificationsManagementPage').querySelectorAll('[data-sub="ann"]')],annWas=annParts.map(x=>x.classList.contains('hidden'));annParts.forEach(x=>x.classList.add('hidden'));
 btn.click();document.querySelector('#navigation [data-page="notifications"]').click();
 ok('phone: a tab with only one sub-tab available closes the drawer',!shell.classList.contains('nav-open'));
 annParts.forEach((x,i)=>x.classList.toggle('hidden',annWas[i]));
 btn.click();byId('navScrim').click();ok('phone: tapping outside closes the drawer',!shell.classList.contains('nav-open'));
 btn.click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));ok('phone: Escape closes the drawer',!shell.classList.contains('nav-open'));
 // ---- back to a wide screen ----
 btn.click();setPhone(false);initNav();
 ok('resizing to desktop drops the phone drawer state',!shell.classList.contains('nav-open')&&!shell.classList.contains('nav-collapsed'));
 // ---- no matchMedia (old browser) behaves as desktop ----
 delete window.matchMedia;initNav();btn.click();ok('without matchMedia the button still collapses the menu',shell.classList.contains('nav-collapsed'));btn.click();
 ok('Arabic for the menu label',trAr('Menu')&&trAr('Menu')!=='Menu');
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>25000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
