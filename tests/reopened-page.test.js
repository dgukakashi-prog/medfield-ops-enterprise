// A phone that drops Zyara in the background reopens it with the old field values already in place,
// before the app script runs. The whole script must still load, or nobody can sign in.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
(async()=>{
  for(const lang of ["en","ar"])for(const fill of ["choices","choices and text"]){
    const w=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()}).window,d=w.document;
    w.localStorage.setItem("medfield_lang",lang);
    d.querySelectorAll("select").forEach(s=>{if(s.options.length>1)s.selectedIndex=s.options.length-1;});
    if(fill!=="choices")d.querySelectorAll("input,textarea").forEach(i=>{if(["file","radio"].includes(i.type))return;if(i.type==="checkbox")i.checked=!i.checked;else i.value=i.type==="date"?"2026-12-20":i.type==="number"?"5":"abc";});
    let asked=0,profile=null;w.supabase={createClient:()=>({auth:{getSession:async()=>{asked++;return {data:{session:null}};},onAuthStateChange:()=>{}}})};
    let error="";try{w.eval(app+"\n;window.__end=typeof lsGet==='function'&&backState()!==undefined;");}catch(e){error=e.message;}
    await new Promise(r=>setTimeout(r,60));
    const ok=!error&&w.__end===true&&asked===1;
    console.log((ok?"PASS ":"FAIL ")+`reopened page (${lang}, old ${fill}): the app loads and looks for the signed-in person`+(error?": "+error:""));w.close();
  }
  process.exit(0);
})();
