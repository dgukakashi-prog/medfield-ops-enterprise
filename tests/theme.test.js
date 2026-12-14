// Dark theme: palette completeness, contrast, toggle behaviour and persistence.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const lines=[];const nok=(n,c)=>lines.push((c?"PASS ":"FAIL ")+n);
const html0=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8");
const css=html0.slice(html0.indexOf("<style>"),html0.indexOf("</style>"));
const rootBlock=css.match(/:root\{([^}]*)\}/)[1],darkBlock=css.match(/html\[data-theme=dark\]\{([^}]*)\}/)[1];
const vars=b=>Object.fromEntries([...b.matchAll(/--([\w-]+):([^;}]+)/g)].map(m=>[m[1],m[2].trim()]));
const L=vars(rootBlock),D=vars(darkBlock);
// colours that stay the same in both themes on purpose (brand / sidebar)
const sameOk=new Set(["navy","navy2","teal","tealbtn","shadow"]);
nok("dark palette overrides every colour variable that has a light value",Object.keys(L).filter(k=>!sameOk.has(k)).every(k=>k in D));
const hex=c=>{c=c.replace("#","");if(c.length===3)c=[...c].map(x=>x+x).join("");return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255)};
const lum=c=>{const [r,g,b]=hex(c).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*r+.7152*g+.0722*b};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const pairs=[["ink","card"],["ink","bg"],["muted","card"],["muted","bg"],["soft","card"],["faint","card"],["badfg","badbg"],["okfg","okbg"],["warnfg","warnbg"],["neutfg","neutbg"],["neutfg2","neutbg"],["tealfg","tealbg"],["infofg","infobg"],["strong","notebg"],["soft","notebg"],["ink","field"],["soft","thbg"]];
const bad=pairs.filter(([f,b])=>ratio(D[f],D[b])<4.5).map(([f,b])=>f+"/"+b+" "+ratio(D[f],D[b]).toFixed(1));
nok("dark theme: text stays readable (contrast 4.5:1 or better) "+bad.join(", "),bad.length===0);
const badL=pairs.filter(([f,b])=>ratio((D[f]&&L[f])||L[f]||"#000",L[b]||"#fff")<4.5&&!["muted","faint"].includes(f)).length;
nok("page background is clearly darker than cards in dark mode",lum(D.bg)<lum(D.card)&&lum(D.card)<.05);
// no leftover hard-coded light surfaces
const body=css.replace(/:root\{[^}]*\}/,"").replace(/html\[data-theme=dark\]\{[^}]*\}/,"");
nok("no hard-coded white backgrounds are left in the stylesheet",!/background:(#fff|white)(?![0-9a-f])/i.test(body.replace(/\.primary[^}]*}/g,"")));
nok("early script sets the theme before the page paints",html0.indexOf("earlyTheme")>0&&html0.indexOf("earlyTheme")<html0.indexOf("<style>"));
nok("inputs and selects follow the theme",css.includes("input,select,textarea{background:var(--field);color:var(--ink)}"));
// ---- behaviour ----
const html=html0.replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
function load(pref,dark){
  const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
  if(pref)w.localStorage.setItem("medfield_theme",pref);
  w.matchMedia=q=>({matches:dark&&/dark/.test(q),addEventListener(){},removeEventListener(){}});
  w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
  w.Element.prototype.scrollIntoView=function(){};
  return w;
}
const run=(w,code)=>{w.eval(app+"\n"+`(async()=>{const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);try{await new Promise(r=>setTimeout(r,30));${code}}catch(e){out.push('ERROR '+e.message)}window.__out=out})();`);return new Promise(res=>{const t0=Date.now();(function p(){if(w.__out||Date.now()-t0>15000)res(w.__out||["ERROR no output"]);else setTimeout(p,50)})();});};
(async()=>{
 lines.push(...await run(load(null,true),`
  const root=document.documentElement;
  ok('auto follows a dark phone',root.dataset.theme==='dark'&&getTheme()==='auto');
  ok('theme colour of the browser bar turns dark',document.querySelector('meta[name=theme-color]').content==='#0c1622');
  byId('themeToggle').click();ok('first tap goes to Light',root.dataset.theme==='light'&&localStorage.getItem('medfield_theme')==='light'&&byId('themeToggle').textContent==='☀');
  byId('themeToggle').click();ok('second tap goes to Dark',root.dataset.theme==='dark'&&byId('themeToggleLogin').textContent==='☾');
  byId('themeToggle').click();ok('third tap returns to Auto',localStorage.getItem('medfield_theme')==='auto'&&byId('themeToggle').getAttribute('title')==='Theme: Auto');
  ok('both toggles have an accessible name',byId('themeToggle').getAttribute('aria-label')&&byId('themeToggleLogin').getAttribute('aria-label'));
  ok('Arabic for the theme names',['Theme: Auto','Theme: Light','Theme: Dark'].every(t=>trAr(t)&&trAr(t)!==t));
 `));
 lines.push(...await run(load("light",true),`ok('an explicit Light choice beats a dark phone',document.documentElement.dataset.theme==='light');`));
 lines.push(...await run(load("dark",false),`ok('an explicit Dark choice beats a light phone',document.documentElement.dataset.theme==='dark');`));
 lines.push(...await run(load("nonsense",false),`ok('a broken saved value falls back to Auto',getTheme()==='auto'&&document.documentElement.dataset.theme==='light');`));
 console.log(lines.join("\n"));process.exit(0);
})();
