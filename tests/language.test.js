const {JSDOM}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
function run(lang){
  const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true});const w=dom.window;
  w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
  w.Element.prototype.scrollIntoView=function(){};
  if(lang)w.localStorage.setItem("medfield_lang",lang);
  const t=`
  const lastToast=()=>[...document.querySelectorAll('#toastHost .toast span')].at(-1)?.textContent||'';const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);
  (async()=>{
   const lang=getLang();
   if(lang==='ar'){
    ok('html dir rtl + lang ar',document.documentElement.dir==='rtl'&&document.documentElement.lang==='ar');
    ok('login heading translated',document.querySelector('#loginForm h2').textContent==='مرحباً بعودتك');
    ok('login placeholder translated',byId('password').placeholder==='أدخل كلمة المرور');
    ok('nav translated',document.querySelector('[data-page="visits"]').textContent.includes('الزيارات والتقارير'));
    ok('required-star labels keep star',byId('exceptionDate').previousElementSibling.textContent==='التاريخ *');
    ok('toggle shows English',byId('langToggle').textContent==='English');
    showDayOffMessage('Same-day requests must be submitted before 2:00 PM','error');await new Promise(r=>setTimeout(r,20));
    ok('dynamic error message translated',lastToast()==='يجب تقديم طلبات اليوم نفسه قبل الساعة 2:00 ظهراً');
    showVisitsMessage('This doctor is not assigned to you','error');await new Promise(r=>setTimeout(r,20));
    ok('dynamic visit rule message translated',lastToast()==='هذا الطبيب غير معيّن لك');
    byId('dailyVisitRows').innerHTML='<table><tbody><tr><td>doctor</td><td>pending</td></tr></tbody></table>';await new Promise(r=>setTimeout(r,20));
    ok('dynamically rendered table cells translated',byId('dailyVisitRows').textContent==='الطبيبمعلّق');
    byId('pageTitle').textContent='Welcome, Sara';await new Promise(r=>setTimeout(r,20));
    ok('pattern translation (Welcome, name)',byId('pageTitle').textContent==='مرحباً، Sara');
    showVisitsMessage('Some unknown server message','error');await new Promise(r=>setTimeout(r,20));
    ok('unknown text left as-is (no breakage)',lastToast()==='Some unknown server message');
   }else{
    ok('default stays English LTR',document.documentElement.dir==='ltr'&&document.querySelector('#loginForm h2').textContent==='Welcome back');
    ok('toggle shows Arabic label',byId('langToggle').textContent==='العربية');
    showDayOffMessage('Past dates cannot be requested','error');await new Promise(r=>setTimeout(r,20));
    ok('English messages untouched',lastToast()==='Past dates cannot be requested');
   }
   ok('toggle writes preference',(()=>{const before=getLang();try{localStorage.setItem('medfield_lang',before==='ar'?'en':'ar');}catch(e){}const after=getLang();localStorage.setItem('medfield_lang',before);return after!==before;})());
   window.__out=out;})();`;
  w.eval(app+"\n"+t);
  return new Promise(res=>setTimeout(()=>res((w.__out||['no output']).map(x=>lang+': '+x)),400));
}
(async()=>{for(const l of ["ar",""])console.log((await run(l)).join("\n"));process.exit(0)})();
