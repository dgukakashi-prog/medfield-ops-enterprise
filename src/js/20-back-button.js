    // ---- Back button: closes what is open, then returns to the previous page, then asks before leaving the app ----
    // Each visited page is a browser history entry {zy:n,page,sub}. Entry 0 is the guard under the first page: reaching it
    // shows the "press again" message, and one more Back leaves. Entries are only added after a touch or key press,
    // because Chrome skips entries that were added without one.
    let backIgnore=0;
    const backState=()=>{const s=history.state;return s&&typeof s.zy==="number"?s:null;};
    function backNow(){
      const page=document.querySelector("#navigation .navitem.active")?.dataset.page||null;
      return {page,sub:page&&SUBNAV[page]?activeSub(page):null};
    }
    const backMenuOpen=()=>phoneNav()&&navOpen();
    // What Back closes first, topmost first.
    const BACK_LAYERS=[
      {el:()=>byId("reportViewer"),open:()=>!byId("reportViewer").classList.contains("hidden"),close:()=>closeReportViewer()},
      {el:()=>byId("bellPanel"),open:()=>!byId("bellPanel").classList.contains("hidden"),close:()=>setBell(false)},
      {el:()=>byId("acctMenu"),open:()=>!byId("acctMenu").classList.contains("hidden"),close:()=>setAcct(false)},
      {el:()=>byId("appPage"),open:backMenuOpen,close:()=>setNav(false)}
    ];
    function backCloseTop(){
      const dlgs=[...document.querySelectorAll("dialog[open]")],d=dlgs[dlgs.length-1];
      if(d){d.dispatchEvent(new Event("cancel",{cancelable:true}));if(d.isConnected&&d.open)d.close();return true;}
      const l=BACK_LAYERS.find(x=>x.open());if(l){l.close();return true;}
      return false;
    }
    // Newer Android phones tell the page about Back while something is open. Windows (dialogs) get this from the browser itself.
    if("CloseWatcher" in window)BACK_LAYERS.forEach(l=>{
      let w=null;const sync=()=>{
        if(l.open()&&!w){try{w=new CloseWatcher();w.onclose=()=>{w=null;if(l.open())l.close();backRecord();};}catch(_){w=null;}}
        else if(!l.open()&&w){const x=w;w=null;x.destroy();}
      };
      new MutationObserver(sync).observe(l.el(),{attributes:true,attributeFilter:["class"]});
    });
    function backRecord(){
      const s=backState();if(!currentProfile||!s||backMenuOpen())return;
      const n=backNow();if(!n.page||(s.page===n.page&&(s.sub||null)===(n.sub||null)))return;
      // Same page whose tab was not known yet, or no longer exists: correct the entry instead of adding one.
      const fix=s.zy>0&&(!s.page||(s.page===n.page&&(!s.sub||!subAvailable(s.page,s.sub))));
      const next={zy:fix?s.zy:s.zy+1,page:n.page,sub:n.sub||null};
      if(fix)history.replaceState(next,"");else history.pushState(next,"");
    }
    function backArm(){if(currentProfile&&backState()?.zy===0)backRecord();}
    function backOpen(s){
      const btn=document.querySelector(`#navigation button[data-page="${s.page}"]`);
      if(!btn||btn.classList.contains("hidden")){history.back();return;}
      if(s.sub&&SUBNAV[s.page])subState[s.page]=s.sub;
      const here=backNow().page===s.page;
      if(here){if(SUBNAV[s.page])showSub(s.page);}else btn.click();
      if(phoneNav())setNav(false);
      window.scrollTo(0,0);
    }
    window.addEventListener("popstate",()=>{
      if(backIgnore>0){backIgnore--;backRecord();return;}
      const s=backState();if(!s)return;
      // Signed out: leave the old pages behind at once.
      if(!currentProfile){if(s.zy>0)history.go(-s.zy);return;}
      if(backCloseTop()){backIgnore++;history.forward();return;}
      if(s.zy===0){toast("Press back again to exit.","info");return;}
      if(s.page)backOpen(s);
    });
    {const s=backState();history.replaceState(s&&s.zy>0?{zy:s.zy,page:null,sub:null}:{zy:0},"");}
    ["pointerup","keydown"].forEach(t=>document.addEventListener(t,backArm,{passive:true,capture:true}));
    document.addEventListener("click",()=>setTimeout(backRecord,0));
