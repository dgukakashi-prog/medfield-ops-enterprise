const {JSDOM}=require("jsdom");const fs=require("fs");const nodeCrypto=require("crypto");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const w=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true}).window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
if(!w.crypto||!w.crypto.randomUUID)Object.defineProperty(w,"crypto",{value:{randomUUID:()=>nodeCrypto.randomUUID()},configurable:true});
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const calls=[],rec=[];
const chain=t=>{const o=new Proxy({},{get:(_,k)=>{if(k==='then')return res=>res({data:[],error:null,count:0});return(...a)=>{rec.push([t,k]);return o;};}});return o;};
supabaseClient={from:chain,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},rpc:async(n,a)=>{calls.push(n);if(n==='member_team_directory')return {data:[{id:'m3',full_name:'Layla Hassan',member_code:'MO003'},{id:'m4',full_name:'Omar <b>Ali</b>',member_code:'MO004'}],error:null};return {data:null,error:null};}};
currentProfile={id:'m1',role:'member',status:'active',full_name:'Sara'};
(async()=>{try{
 await loadVisitsData();await wait(30);
 const sel=byId('exceptionOtherMember').innerHTML;
 ok('Double Visit teammate list is loaded from the narrow member_team_directory function',calls.includes('member_team_directory'));
 ok('dropdown lists teammates with member codes',sel.includes('Layla Hassan')&&sel.includes('MO003'));
 ok('teammate names are escaped',sel.includes('Omar &lt;b&gt;Ali&lt;/b&gt;')&&!sel.includes('<b>Ali'));
 ok('screen no longer reads other members profiles directly',!rec.some(r=>r[0]==='profiles'));
}catch(e){out.push('ERROR '+e.message);}
window.__out=out;})();`;
try{w.eval(app+"\n"+test);}catch(e){console.log("EVAL ERROR",e.message)}
setTimeout(()=>{console.log((w.__out||["no output"]).join("\n"));process.exit(0)},1500);
