    // ---- App errors: when something breaks on a phone, the administrator sees it (Audit log > App errors) ----
    // First part on purpose, so it also catches a failure while the rest starts. It names nothing declared later
    // outside a try, never shows anything to the person, and sends no form contents: the database removes emails, ids and numbers.
    const ERR_KEY="zy.err",errSeen=new Set();
    const ERR_IGNORE=/failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out|abort|resizeobserver|^script error|jwt expired|refresh token|auth session missing|play\(\)/i;
    const ERR_TECH=/is not a function|is not defined|is not iterable|cannot read|can't access|undefined is not|null is not|of null|of undefined|before initialization|permission denied for|violates |does not exist|schema cache|could not find the function|invalid input|syntax error|ambiguous|statement timeout/i;
    function errQueue(){try{const a=JSON.parse(localStorage.getItem(ERR_KEY)||"[]");return Array.isArray(a)?a:[];}catch(_){return [];}}
    function errSave(a){try{if(a.length)localStorage.setItem(ERR_KEY,JSON.stringify(a.slice(-10)));else localStorage.removeItem(ERR_KEY);}catch(_){}}
    function appVersion(){const s=document.querySelector('script[src*="assets/app-"]');return s?s.getAttribute("src").replace(/^.*app-|\.js.*$/g,""):"dev";}
    function noteError(err,where){
      try{
        const msg=String(err?.message||err||"").trim();if(!msg||ERR_IGNORE.test(msg)||navigator.onLine===false)return;
        if(/(chrome|moz|safari-web)-extension:/.test(String(err?.stack||where||"")))return;
        if(errSeen.has(msg)||errSeen.size>=15)return;errSeen.add(msg);
        const line=String(err?.stack||"").split("\n").map(x=>(x.match(/([\w.-]+\.(?:js|html):\d+:\d+)/)||[])[1]).find(Boolean);
        let page="";try{page=tabPage()||"";}catch(_){}
        errSave([...errQueue(),{m:`${err?.name&&err.name!=="Error"&&!msg.startsWith(err.name)?err.name+": ":""}${msg}`.slice(0,300),p:String(line||where||"").slice(0,160),g:String(page),v:appVersion()}]);
        setTimeout(sendErrors,1500);
      }catch(_){}
    }
    let errSending=false;
    async function sendErrors(){
      let ready=false;try{ready=!!(supabaseClient&&currentProfile)&&navigator.onLine!==false;}catch(_){}
      if(!ready||errSending)return;const list=errQueue();if(!list.length)return;
      errSending=true;errSave([]);
      try{for(const x of list){const r=await supabaseClient.rpc("log_client_error",{p_message:x.m,p_place:x.p,p_page:x.g,p_version:x.v});if(r?.error)break;}}catch(_){}finally{errSending=false;}
    }
    window.addEventListener("error",e=>{if(e.message)noteError(e.error||e.message,`${String(e.filename||"").split("/").pop()}:${e.lineno||0}:${e.colno||0}`);});
    window.addEventListener("unhandledrejection",e=>noteError(e.reason,"promise"));
    window.addEventListener("online",()=>setTimeout(sendErrors,3000));
    // Failures the app already handles quietly are written to the console; the ones that look like our own mistake count too.
    ["warn","error"].forEach(k=>{const old=console[k];console[k]=function(...a){try{const x=a.find(v=>v&&typeof v==="object"&&typeof v.message==="string");if(x&&ERR_TECH.test(x.message))noteError(x,"handled");}catch(_){}return old.apply(console,a);};});

