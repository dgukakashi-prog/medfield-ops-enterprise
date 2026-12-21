const vm=require("vm"),fs=require("fs");
const handlers={};const store=new Map();let puts=[];let netUp=true;
const cacheObj={addAll:async()=>{},put:async(k,v)=>{puts.push(typeof k==="string"?k:k.url);},};
let netDelay=0;const shown=[];const ctx={setTimeout,clearTimeout,Response:{error:()=>"NET_ERROR"},self:{registration:{showNotification:async(t,o)=>{shown.push({t,o});}},addEventListener:(t,f)=>handlers[t]=f,skipWaiting:()=>{},clients:{claim:()=>{},matchAll:async()=>[],openWindow:async()=>{}}},location:{origin:"https://u.github.io"},URL,
 caches:{open:async()=>cacheObj,keys:async()=>["old","medfield-shell-v34"],delete:async k=>{ctx.__deleted=(ctx.__deleted||[]).concat(k);},match:async r=>{const u=typeof r==="string"?r:r.url;return u.endsWith("index.html")||u.endsWith("/app")?"CACHED_INDEX":(u.endsWith("hit.js")?"CACHED_ASSET":undefined);}},
 fetch:async(r)=>{if(netDelay)await new Promise(z=>setTimeout(z,netDelay));if(!netUp)throw new TypeError("offline");return {ok:true,clone(){return this},body:"NET:"+(r.url||r)};}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync("sw.js","utf8"),ctx);
const run=async(req)=>{let resp=null,called=false;await new Promise(res=>{handlers.fetch({request:req,waitUntil:()=>{},respondWith:p=>{called=true;resp=Promise.resolve(p);}});setTimeout(res,0);});return {called,val:called?await resp:null};};
const out=[];const ok=(n,c)=>out.push((c?"PASS ":"FAIL ")+n);
(async()=>{
 let r=await run({method:"GET",url:"https://kvetzehfntwznqisasiw.supabase.co/rest/v1/visits",mode:"cors"});ok("Supabase API requests are never intercepted/cached",!r.called);
 r=await run({method:"GET",url:"https://kvetzehfntwznqisasiw.supabase.co/auth/v1/token",mode:"cors"});ok("Supabase auth requests are never intercepted",!r.called);
 r=await run({method:"POST",url:"https://u.github.io/app/x",mode:"cors"});ok("non-GET requests ignored",!r.called);
 netUp=true;puts=[];r=await run({method:"GET",url:"https://u.github.io/app/",mode:"navigate"});ok("online navigation returns fresh page",r.called&&r.val.body.startsWith("NET:"));
 await new Promise(r=>setTimeout(r,5));ok("online navigation refreshes cached index.html",puts.includes("./index.html"));
 netUp=false;r=await run({method:"GET",url:"https://u.github.io/app/",mode:"navigate"});ok("offline navigation serves cached app shell",r.called&&r.val==="CACHED_INDEX");
 netUp=true;netDelay=3500;const t0=Date.now();r=await run({method:"GET",url:"https://u.github.io/app/",mode:"navigate"});ok("slow network: the saved app opens after about 3 seconds instead of waiting",r.val==="CACHED_INDEX"&&Date.now()-t0<3400);netDelay=0;await new Promise(z=>setTimeout(z,700));
 netUp=false;r=await run({method:"GET",url:"https://u.github.io/app/hit.js",mode:"no-cors"});ok("cached static asset served while offline",r.val==="CACHED_ASSET");
 await new Promise(res=>{handlers.push({data:{json:()=>({title:"Hi",body:"There",tag:"x"})},waitUntil:p=>Promise.resolve(p).then(res)});});
 ok("push event shows a notification with title and body",shown.length===1&&shown[0].t==="Hi"&&shown[0].o.body==="There"&&shown[0].o.tag==="x");
 let closed=false;handlers.notificationclick({notification:{close:()=>{closed=true;},data:{url:"./"}},waitUntil:()=>{}});ok("notification click closes the notification",closed);
 await handlers.activate({waitUntil:p=>p});await new Promise(r=>setTimeout(r,5));ok("old caches are cleaned on activate",(ctx.__deleted||[]).includes("old")&&!(ctx.__deleted||[]).includes("medfield-shell-v34"));
 console.log(out.join("\n"));process.exit(0);
})();
