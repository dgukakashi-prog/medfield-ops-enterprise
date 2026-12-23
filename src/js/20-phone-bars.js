    // ---- Phones: bottom bar, a top bar that slides away while reading, and pull down to refresh ----
    const TAB_ICON={home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',plan:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',box:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',check:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 12l3 3 5-6"/>',report:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>',people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',money:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>'};
    // key, label, icon, page it lights up for, what it does
    const TABS={
      home:["Overview","home","overview",()=>goPage("overview")],
      plan:["My plan","plan","plan",()=>SC.plan.go()],
      add:["Visit",null,null,()=>quickBtn.click()],
      samples:["Samples","box","inventory",()=>SC.collect.go()],
      requests:["Requests","check","dayoff",()=>SC.approvals.go()],
      reports:["Reports","report","visits",()=>goPage("visits",["visits","team"])],
      schedule:["Schedule","plan","schedule",()=>goPage("schedule")],
      people:["People","people","teams",()=>goPage("teams",["teams","people"])],
      finance:["Finance","money","finance",()=>goPage("finance")],
      menu:["Menu","menu",null,()=>setNav(!navOpen())]};
    const TABS_BY_ROLE={member:["home","plan","add","samples","menu"],supervisor:["home","requests","reports","schedule","menu"],platform_admin:["home","requests","people","finance","menu"]};
    function setupTabBar(){
      const bar=byId("tabBar"),keys=currentProfile&&currentProfile.status!=="suspended"?TABS_BY_ROLE[currentProfile.role]||[]:[];
      bar.classList.toggle("hidden",!keys.length);document.body.classList.toggle("has-tabs",!!keys.length);
      bar.innerHTML=keys.map(k=>{const [label,icon]=TABS[k];return k==="add"?`<button type="button" class="tab-add" data-tab="add" aria-label="Add a visit"><span aria-hidden="true">+</span><small>${label}</small></button>`
        :`<button type="button" data-tab="${k}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${TAB_ICON[icon]}</svg><small>${label}</small><i class="tab-n hidden"></i></button>`;}).join("");
      tabSync();
    }
    const tabPage=()=>document.querySelector("#navigation .navitem.active")?.dataset.page||"overview";
    function tabSync(){const p=tabPage();byId("tabBar").querySelectorAll("[data-tab]").forEach(b=>{if(TABS[b.dataset.tab][2]===p)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});}
    function tabCount(k,n){const x=byId("tabBar").querySelector(`[data-tab="${k}"] .tab-n`);if(!x)return;x.textContent=n>99?"99+":String(n||0);x.classList.toggle("hidden",!(n>0));}
    byId("tabBar").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;const k=b.dataset.tab;if(k!=="menu"){setNav(false);window.scrollTo(0,0);}TABS[k][3]();tabSync();});
    byId("navigation").addEventListener("click",()=>{tabSync();topBarShow(true);});
    // The bar gives its room to the keyboard while someone types.
    const typesText=el=>!!el&&(el.tagName==="TEXTAREA"||(el.tagName==="INPUT"&&!/^(checkbox|radio|button|submit|file|range|color)$/.test(el.type)));
    document.addEventListener("focusin",e=>document.body.classList.toggle("typing",typesText(e.target)));
    document.addEventListener("focusout",()=>setTimeout(()=>{if(!typesText(document.activeElement))document.body.classList.remove("typing");},60));

    function topBarShow(on){document.body.classList.toggle("bar-up",!on);}
    let barY=0,barWait=false;
    function barScroll(){
      barWait=false;const max=document.documentElement.scrollHeight-window.innerHeight,y=Math.max(0,Math.min(window.scrollY,Math.max(0,max))),d=y-barY;
      if(!phoneNav()||y<70||BACK_LAYERS.some(l=>l.open())){topBarShow(true);barY=y;return;}
      if(Math.abs(d)<8)return;topBarShow(d<0);barY=y;
    }
    window.addEventListener("scroll",()=>{if(!barWait){barWait=true;requestAnimationFrame(barScroll);}},{passive:true});
    document.querySelector(".topbar").addEventListener("focusin",()=>topBarShow(true));

    // Asks the server again for the page on screen. A half-written visit is kept.
    async function refreshThisPage(){
      const page=tabPage(),sub=typeof activeSub==="function"&&SUBNAV[page]?activeSub(page):null,jobs=[];pageWarm={};
      if(page==="overview")jobs.push(loadDashboardData());
      else if(page==="visits"&&currentProfile?.role==="member"&&(byId("visitLocation").value||byId("visitNotes").value||byId("visitPharmacy").value||vsPicked.length))jobs.push(openOrLoadVisitReport(false));
      else if(page==="teams")jobs.push(loadOrganizationData());
      else if(page==="profile")jobs.push(loadMyProfile(),loadProfileOverview());
      else if(page==="audit")jobs.push(loadAuditLog(0));
      else if(PAGE_LOADERS[page]){if(page==="visits")window.__keepVisitDate=true;jobs.push(PAGE_LOADERS[page]());}
      else document.querySelector(`#navigation [data-page="${page}"]`)?.click();
      if(sub&&SUB_LOADERS[page]?.[sub])jobs.push(SUB_LOADERS[page][sub]());
      navigator.serviceWorker?.getRegistration?.().then(r=>r?.update()).catch(()=>null);
      await Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,12000))]);
    }
    const PULL_AT=64;let pull=null,pulling=false;
    const pullEl=document.createElement("div");pullEl.id="pullRefresh";pullEl.setAttribute("role","status");pullEl.innerHTML='<span class="pull-i" aria-hidden="true">↻</span>';document.body.appendChild(pullEl);
    function pullMove(px,on){pullEl.style.transform=`translate(-50%,${px}px)`;pullEl.classList.toggle("on",on);pullEl.classList.toggle("ready",px>=PULL_AT);pullEl.firstChild.style.transform=`rotate(${Math.round(px*4)}deg)`;}
    // Not when something is open, a field is being used, or the finger is inside a list that scrolls by itself.
    function pullAllowed(t){
      if(!phoneNav()||!currentProfile||pulling||window.scrollY>0||document.querySelector("dialog[open]")||BACK_LAYERS.some(l=>l.open())||typesText(document.activeElement))return false;
      if(!t.closest||!t.closest("main")||t.closest("input,textarea,select"))return false;
      for(let el=t;el&&el.tagName!=="MAIN";el=el.parentElement)if(el.scrollTop>0)return false;
      return true;
    }
    document.addEventListener("touchstart",e=>{pull=e.touches.length===1&&pullAllowed(e.target)?{x:e.touches[0].clientX,y:e.touches[0].clientY,px:0,go:null}:null;},{passive:true});
    document.addEventListener("touchmove",e=>{
      if(!pull)return;const dx=e.touches[0].clientX-pull.x,dy=e.touches[0].clientY-pull.y;
      if(pull.go===null){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;pull.go=dy>0&&dy>Math.abs(dx)*1.5;if(!pull.go){pull=null;return;}}
      if(window.scrollY>0){pull=null;pullMove(0,false);return;}
      pull.px=Math.max(0,Math.min(96,dy*.45));if(e.cancelable)e.preventDefault();pullMove(pull.px,true);
    },{passive:false});
    async function pullEnd(){
      const p=pull;pull=null;if(!p||!p.go)return;if(p.px<PULL_AT){pullMove(0,false);return;}
      if(navigator.onLine===false){pullMove(0,false);toast("You are offline. Try again when the connection is back.","warning");return;}
      pulling=true;pullMove(PULL_AT,true);pullEl.classList.add("spin");
      try{await refreshThisPage();}catch(err){toast(err.message,"error");}
      finally{pulling=false;pullEl.classList.remove("spin");pullMove(0,false);}
    }
    document.addEventListener("touchend",pullEnd);document.addEventListener("touchcancel",()=>{if(pull){pull=null;pullMove(0,false);}});
