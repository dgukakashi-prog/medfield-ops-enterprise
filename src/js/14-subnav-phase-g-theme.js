    // ---- Sub-navigation: long pages are split into sections shown one at a time ----
    const SUBNAV={
      teams:{page:"teamsManagementPage",subs:[["dir","Teams"],["sup","Supervisors"],["people","People & accounts"],["hr","Employee files"]]},
      doctors:{page:"doctorsManagementPage",subs:[["browse","Browse doctors"],["birthdays","Birthdays"],["add","Add a doctor"],["assign","Assign locations"],["pending","Approval queue"],["directory","All doctors (administration)"],["locations","Manage locations"],["classes","Classifications"],["import","Import doctors"],["history","Assignment history"]]},
      inventory:{page:"inventoryManagementPage",subs:[["mine","My samples"],["stock","Office stock"],["products","Products"],["cards","Product info"],["dist","Distributors"],["missing","Missing at pharmacies"],["history","History"]]},
      visits:{page:"visitsManagementPage",subs:[["report","Daily report"],["attend","Attendance"],["team","Team reports"]]},
      schedule:{page:"scheduleManagementPage",subs:[["meetings","Meetings"],["minutes","Meeting minutes"],["weekly","Weekly schedule"],["leave","Days off"],["holidays","National holidays"]]},
      tasks:{page:"tasksManagementPage",subs:[["mine","My tasks"],["assign","Assign a task"],["sent","Assigned tasks"]]},
      plan:{page:"planManagementPage",subs:[["mine","My plan"],["team","Team plans"],["doctors","Doctors in plans"]]},
      finance:{page:"financeManagementPage",subs:[["month","This month"],["payroll","Payroll"],["expenses","Expenses"],["people","People"],["setup","Setup"]]},
      coverage:{page:"coverageManagementPage",subs:[["details","Coverage details"],["weekly","Weekly summary"]]},
      coaching:{page:"coachingManagementPage",subs:[["notes","Coaching notes"],["assess","Assessments"],["score","Scorecard"],["reporting","Reporting"]]},
      notifications:{page:"notificationsManagementPage",subs:[["inbox","Notifications"],["ann","Announcements"]]},
      dayoff:{page:"dayOffManagementPage",subs:[["requests","Requests"],["calendar","Leave calendar"],["balances","Leave balances"],["setup","Leave setup"]]},
      gifts:{page:"giftsManagementPage",subs:[["request","Request a gift"],["mine","My requests"],["review","To review"],["all","All requests"]]}
    };
    const subState={},SUBRENDER={dayoff:k=>{if(k==="calendar")loadLeaveCalendar().catch(err=>toast(err.message,"error"));else if(k==="balances")loadLeaveBalances().catch(err=>toast(err.message,"error"));else if(k==="setup"){loadLeaveSetup().catch(err=>toast(err.message,"error"));loadLeaveBlocks().catch(err=>toast(err.message,"error"));}},teams:k=>{if(k==="hr")loadEmployees().catch(err=>toast(err.message,"error"));},inventory:k=>{if(k==="missing")loadMissingReport();if(k==="cards"||k==="dist")loadTalkingPoints(k!=="cards"||!tp.rows).catch(err=>toast(err.message,"error"));},plan:k=>planRenderSub(k),finance:k=>{byId("finMonthBar").classList.toggle("hidden",k==="people"||k==="setup");if(k==="people")finPeopleLoad().catch(err=>toast(err.message,"error"));else if(k==="setup")finSetupLoad().catch(err=>toast(err.message,"error"));else loadFinance();},coaching:k=>{if(k==="assess")loadAssess().catch(err=>toast(err.message,"error"));else if(k==="score")loadScorecard();else if(k==="reporting")loadPunctuality();},notifications:k=>{if(k==="ann")loadAnnouncements().catch(err=>toast(err.message,"error"));},doctors:renderDoctorsSection,tasks:renderTasksSection,gifts:renderGiftsSection};
    const subSections=(page,key)=>[...byId(SUBNAV[page].page).querySelectorAll(`[data-sub="${key}"]`)];
    const subAvailable=(page,key)=>subSections(page,key).some(e=>!e.classList.contains("hidden"));
    const activeSub=page=>subState[page]||null;
    function applySub(page){
      const cfg=SUBNAV[page];if(!cfg)return null;
      const root=byId(cfg.page);
      let key=subState[page];
      if(!key&&page==="inventory"&&currentProfile&&currentProfile.role!=="member"&&subAvailable(page,"stock"))key="stock";
      if(!key||!subAvailable(page,key))key=(cfg.subs.find(([k])=>subAvailable(page,k))||[null])[0];
      subState[page]=key;
      root.classList.add("page-sub");
      root.querySelectorAll("[data-sub]").forEach(e=>e.classList.toggle("subhide",e.dataset.sub!==key));
      const bar=document.querySelector(`.subnav[data-for="${page}"]`);
      if(bar)bar.querySelectorAll(".subitem").forEach(b=>{b.classList.toggle("hidden",!subAvailable(page,b.dataset.subKey));b.classList.toggle("active",b.dataset.subKey===key);b.setAttribute("aria-current",b.dataset.subKey===key?"page":"false");});
      return key;
    }
    function showSub(page,key){applySub(page);const f=SUBRENDER[page];if(f&&activeSub(page)&&!takeWarmSub(page,activeSub(page)))try{f(activeSub(page));}catch(e){console.warn(e);}}
    // ---- Speed: sub-tabs that fetch their own data start loading on hover/touch (Finance deliberately waits for the click) ----
    const SUB_LOADERS={
      inventory:{cards:()=>loadTalkingPoints(!tp.rows),dist:()=>loadTalkingPoints(true),missing:()=>loadMissingReport()},
      coaching:{assess:()=>loadAssess(),score:()=>loadScorecard(),reporting:()=>loadPunctuality()},
      notifications:{ann:()=>loadAnnouncements()},
      teams:{hr:()=>loadEmployees()},
      dayoff:{calendar:()=>loadLeaveCalendar(),balances:()=>loadLeaveBalances(),setup:()=>Promise.all([loadLeaveSetup(),loadLeaveBlocks()])}
    };
    let subWarm={},subTap=false,subHoverTimer=null;
    const subWarmKey=(page,key)=>page==="inventory"&&key!=="missing"?"inventory/info":page+"/"+key;
    function warmSub(page,key){
      if(!currentProfile||endingSession||currentProfile.status==="suspended")return false;
      const fn=SUB_LOADERS[page]&&SUB_LOADERS[page][key];if(!fn||!subAvailable(page,key))return false;
      // Never reload what the person is looking at.
      if(activeSub(page)===key&&!byId(SUBNAV[page].page).classList.contains("hidden"))return false;
      const id=subWarmKey(page,key),old=subWarm[id];if(old&&Date.now()-old.t<30000)return false;
      const w=subWarm[id]={t:Date.now(),used:false};
      const failed=err=>{if(subWarm[id]===w)delete subWarm[id];if(w.used&&err)toast(err.message,"error");};
      try{Promise.resolve(fn()).then(r=>{if(r===false)failed();},failed);}catch(err){failed(err);}
      return true;
    }
    // A press in the menu uses a hover load once; pressing again refreshes as before. Links from elsewhere always load.
    function takeWarmSub(page,key){
      if(!(SUB_LOADERS[page]&&SUB_LOADERS[page][key]))return false;
      const id=subWarmKey(page,key),w=subWarm[id];
      if(subTap&&w&&!w.used&&Date.now()-w.t<20000){w.used=true;return true;}
      subWarm[id]={t:Date.now(),used:true};return false;
    }
    (function(){
      const nav=byId("navigation"),item=e=>e.target.closest&&e.target.closest("button.subitem"),stop=()=>clearTimeout(subHoverTimer);
      const later=e=>{const b=item(e);if(!b)return;stop();subHoverTimer=setTimeout(()=>warmSub(b.dataset.subPage,b.dataset.subKey),150);};
      nav.addEventListener("pointerover",e=>{if(e.pointerType!=="touch")later(e);});
      nav.addEventListener("pointerout",stop);
      nav.addEventListener("focusin",later);nav.addEventListener("focusout",stop);
      nav.addEventListener("touchstart",e=>{const b=item(e);if(b)warmSub(b.dataset.subPage,b.dataset.subKey);},{passive:true});
      nav.addEventListener("click",stop);
    })();
    function buildSubnav(){
      Object.entries(SUBNAV).forEach(([page,cfg])=>{
        const parent=document.querySelector(`#navigation [data-page="${page}"]`);if(!parent||document.querySelector(`.subnav[data-for="${page}"]`))return;
        const bar=document.createElement("div");bar.className="subnav";bar.dataset.for=page;
        bar.innerHTML=cfg.subs.map(([k,l])=>`<button type="button" class="subitem" data-sub-page="${page}" data-sub-key="${k}">${escapeHtml(l)}</button>`).join("");
        parent.after(bar);
      });
    }
    buildSubnav();
    byId("navigation").addEventListener("click",e=>{
      const sub=e.target.closest("button.subitem");
      if(sub){
        const page=sub.dataset.subPage,parent=document.querySelector(`#navigation [data-page="${page}"]`);
        subState[page]=sub.dataset.subKey;
        subTap=true;try{if(parent.classList.contains("active")){showSub(page);}else{parent.click();}}finally{subTap=false;}
        if(phoneNav())setNav(false);
        return;
      }
      const item=e.target.closest("button[data-page]");if(!item)return;
      const bar=document.querySelector(`.subnav[data-for="${item.dataset.page}"]`),wasOpen=!!bar&&bar.classList.contains("open");
      document.querySelectorAll(".subnav").forEach(b=>b.classList.toggle("open",b===bar));
      if(SUBNAV[item.dataset.page])showSub(item.dataset.page);
      if(!phoneNav()||!navOpen())return;
      // Phones: keep the menu open when there are sub-tabs to choose from; a second press on the same tab closes it.
      const choices=bar?bar.querySelectorAll(".subitem:not(.hidden)").length:0;
      if(wasOpen||choices<2||currentProfile?.status==="suspended"){setNav(false);return;}
      bar.scrollIntoView({block:"nearest"});item.scrollIntoView({block:"nearest"});
    });

    // ---- Phase G: recent doctors, drafts, quick-add, sync badge ----
    function recentDoctorIds(){try{return JSON.parse(lsGet(`medfield_recent_docs_${currentProfile?.id}`)||"[]");}catch(_){return [];}}
    function rememberVisitChoice(){
      if(currentProfile?.role!=="member")return;
      const d=byId("visitDoctor").value,l=byId("visitLocation").value;
      if(l)lsSet(`medfield_last_loc_${currentProfile.id}`,l);
      if(byId("visitType").value==="doctor"&&d)lsSet(`medfield_recent_docs_${currentProfile.id}`,JSON.stringify([d,...recentDoctorIds().filter(x=>x!==d)].slice(0,5)));
    }
    byId("visitEntryForm").addEventListener("submit",()=>{rememberVisitChoice();clearDraft("visit");},true);
    const draftKey=n=>`medfield_draft_${n}_${currentProfile?.id}`;
    function clearDraft(n){try{localStorage.removeItem(draftKey(n));}catch(_){}}
    function autoDraft(name,ids){
      let t=null;const save=()=>{if(!currentProfile)return;const o={};ids.forEach(i=>{o[i]=byId(i).value;});if(Object.values(o).some(v=>v&&v.trim()))lsSet(draftKey(name),JSON.stringify(o));else clearDraft(name);};
      ids.forEach(i=>byId(i).addEventListener("input",()=>{clearTimeout(t);t=setTimeout(save,400);}));
      return function restore(){let o=null;try{o=JSON.parse(lsGet(draftKey(name))||"null");}catch(_){}if(!o)return false;let any=false;ids.forEach(i=>{if(o[i]&&!byId(i).value){byId(i).value=o[i];any=true;}});if(any)toast("Restored your unsaved draft.","success");return any;};
    }
    const restoreVisitDraft=autoDraft("visit",["visitNotes","visitPharmacy","visitSampleQuantity"]);
    const restoreGiftDraft=autoDraft("gift",["giftDescription","giftPrice"]);
    const restoreTaskDraft=autoDraft("task",["taskTitle","taskDescription"]);
    byId("giftForm").addEventListener("submit",()=>setTimeout(()=>{if(!byId("giftDescription").value)clearDraft("gift");},900),true);
    byId("taskForm").addEventListener("submit",()=>setTimeout(()=>{if(!byId("taskTitle").value)clearDraft("task");},900),true);
    document.addEventListener("click",e=>{if(e.target.closest('[data-page="gifts"],[data-sub="gifts-request"],#navigation'))setTimeout(()=>{if(currentProfile&&!byId("giftDescription").value)restoreGiftDraft();if(currentProfile&&!byId("taskTitle").value)restoreTaskDraft();},300);});
    // Quick-add: one tap from anywhere to a ready visit form (members only)
    const quickBtn=document.createElement("button");quickBtn.type="button";quickBtn.id="quickAddVisit";quickBtn.className="hidden";quickBtn.setAttribute("aria-label","Add a visit");quickBtn.title="Add a visit";quickBtn.textContent="+";document.body.appendChild(quickBtn);
    function setupQuickAdd(){quickBtn.classList.toggle("hidden",currentProfile?.role!=="member"||currentProfile?.status==="suspended");setupTabBar();}
    quickBtn.addEventListener("click",async()=>{
      byId("visitReportDate").value=todayISO();
      document.querySelector('#navigation [data-page="visits"]').click();
      await new Promise(r=>setTimeout(r,60));
      try{await openOrLoadVisitReport(false);}catch(_){}
      restoreVisitDraft();
      const f=byId("visitEntryForm");f.scrollIntoView({behavior:"smooth",block:"start"});setTimeout(()=>{(byId("visitLocation").value?byId("visitDoctor"):byId("visitLocation")).focus();},350);
    });

    // ---- Phase G: today's plan ----
    async function loadTodayPlan(){
      const card=byId("todayPlanCard");
      if(currentProfile?.role!=="member"||currentProfile?.status==="suspended"||!supabaseClient){card.classList.add("hidden");return;}
      const today=todayISO();let report=null,visits=0,open=0;
      try{
        const h=(await homeGet("today_report",async()=>({data:null}))).data;
        if(h){report=h.report||null;visits=Number(h.visits||0);open=Number(h.open||0);}else{
        const r=await supabaseClient.from("daily_reports").select("id,status").eq("member_id",currentProfile.id).eq("visit_date",today).maybeSingle();report=r.data||null;
        if(report){const v=await supabaseClient.from("visits").select("id",{count:"exact",head:true}).eq("daily_report_id",report.id);visits=v.count||0;}
        const t=await supabaseClient.from("task_assignees").select("task_id",{count:"exact",head:true}).eq("user_id",currentProfile.id).eq("status","open");open=t.count||0;}
      }catch(_){card.classList.add("hidden");return;}
      const submitted=!!report&&report.status!=="open";
      let day=null;try{const dr=await homeGet("my_today",()=>supabaseClient.rpc("my_today_state"));if(!dr.error)day=dr.data;}catch(_){}
      const taskItem={t:open?`Open tasks (${open})`:"No open tasks",done:open===0,go:"tasks",label:"View"};
      const blockMsg={friday:"Friday is the weekly holiday. Nothing planned today.",holiday:"National holiday. Nothing planned today.",day_off:"You are on a day off today. Nothing planned."};
      const mtg=!!day&&!day.block&&!!day.meeting_today&&(!!day.meeting_submitted||!day.meeting_used_week);
      let items;
      if(day&&day.block)items=[{t:blockMsg[day.block]||"Nothing planned today.",done:true},taskItem];
      else if(mtg&&day.meeting_submitted)items=[{t:"Meeting day submitted",done:true},{t:visits?`Add visits, optional (${visits} so far)`:"Add visits (optional)",done:visits>0,go:"quick",label:"Add visit"},{t:"Submit the daily report (optional)",done:submitted,go:"visits",label:"Go"},taskItem];
      else items=[
        ...(mtg?[{t:"Submit your meeting day (once a week), or do your field day",done:false,go:"meeting",label:"Submit"}]:[]),
        {t:"Open today's report",done:!!report,go:"visits",label:"Open"},
        {t:visits?`Add visits (${visits} so far)`:"Add your visits",done:visits>0,go:"quick",label:"Add visit"},
        {t:"Submit the daily report",done:submitted,go:"visits",label:"Go"},taskItem];
      byId("todayPlanList").innerHTML=items.map(i=>`<li class="${i.done?"done":""}"><span class="tick" aria-hidden="true">${i.done?"✓":""}</span><span class="t">${escapeHtml(i.t)}</span>${i.done?"":`<button type="button" class="action-btn secondary" data-plan-go="${i.go}">${escapeHtml(i.label)}</button>`}</li>`).join("");
      card.classList.remove("hidden");
    }
    byId("todayPlanList").addEventListener("click",async e=>{const b=e.target.closest("[data-plan-go]");if(!b)return;if(b.dataset.planGo==="meeting"){b.disabled=true;try{const {data,error}=await supabaseClient.rpc("member_submit_meeting_day");if(error)throw error;renderMyDay(data);toast("Meeting day submitted.","success");loadTodayPlan();}catch(err){b.disabled=false;toast(err.message||"Could not submit the meeting day.","error");}return;}if(b.dataset.planGo==="quick")byId("quickAddVisit").click();else document.querySelector(`#navigation [data-page="${b.dataset.planGo}"]`).click();});
    // ---- Theme: Auto / Light / Dark ----
    const THEMES=["auto","light","dark"],THEME_ICON={auto:"◐",light:"☀",dark:"☾"},THEME_NAME={auto:"Theme: Auto",light:"Theme: Light",dark:"Theme: Dark"};
    const getTheme=()=>{let t="auto";try{t=localStorage.getItem("medfield_theme")||"auto";}catch(_){}return THEMES.includes(t)?t:"auto";};
    const prefersDark=()=>!!(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
    function applyTheme(){
      const t=getTheme(),dark=t==="dark"||(t==="auto"&&prefersDark());
      document.documentElement.setAttribute("data-theme",dark?"dark":"light");
      const mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.setAttribute("content",dark?"#0c1622":"#10243a");
      document.querySelectorAll(".themebtn").forEach(b=>{b.textContent=THEME_ICON[t];b.setAttribute("title",THEME_NAME[t]);b.setAttribute("aria-label",THEME_NAME[t]);});
    }
    function cycleTheme(){const t=THEMES[(THEMES.indexOf(getTheme())+1)%THEMES.length];try{localStorage.setItem("medfield_theme",t);}catch(_){}applyTheme();if(typeof toast==="function"&&getLang()!=="ar")toast(THEME_NAME[t],"success");}
    document.querySelectorAll(".themebtn").forEach(b=>b.addEventListener("click",cycleTheme));
    try{const mq=window.matchMedia("(prefers-color-scheme: dark)");(mq.addEventListener?mq.addEventListener.bind(mq,"change"):mq.addListener.bind(mq))(()=>{if(getTheme()==="auto")applyTheme();});}catch(_){}
    applyTheme();
