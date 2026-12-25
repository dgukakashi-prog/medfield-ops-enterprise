    // ---- Dialogs (confirm / note) ----
    const DLG_CSS="background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:22px;max-width:460px;width:92%";
    let dialogSeq=0;
    function openDialog(inner,onReady){
      return new Promise(resolve=>{
        const dlg=document.createElement("dialog");dlg.style.cssText=DLG_CSS;dlg.innerHTML=inner;
        const dh=dlg.querySelector("h2");if(dh){dh.id="dlgTitle"+(++dialogSeq);dlg.setAttribute("aria-labelledby",dh.id);}dlg.setAttribute("aria-modal","true");
        let done=false;const finish=v=>{if(done)return;done=true;try{if(typeof dlg.close==="function")dlg.close();}catch(_){}dlg.remove();resolve(v);};
        dlg.addEventListener("cancel",e=>{e.preventDefault();finish(null);});
        document.body.appendChild(dlg);onReady(dlg,finish);
        if(typeof dlg.showModal==="function")dlg.showModal();else dlg.setAttribute("open","");
      });
    }
    function askConfirm(title,text,okLabel,danger){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">${escapeHtml(title)}</h2><p style="margin:0;color:var(--soft)">${escapeHtml(text)}</p><div class="admin-actions"><button type="button" class="action-btn ${danger?"danger":""}" data-ok>${escapeHtml(okLabel||"Confirm")}</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (d,fin)=>{d.querySelector("[data-ok]").addEventListener("click",()=>fin(true));d.querySelector("[data-cancel]").addEventListener("click",()=>fin(false));}).then(v=>v===true);
    }
    function askNote(title,text,opt){
      const o=Object.assign({required:false,okLabel:"Save",placeholder:"",danger:false},opt||{});
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">${escapeHtml(title)}</h2><p style="margin:0;color:var(--soft)">${escapeHtml(text)}</p><textarea data-note maxlength="1000" placeholder="${escapeHtml(o.placeholder)}" style="min-height:84px"></textarea><div class="error hidden" data-err style="margin:0">Please write a short reason.</div><div class="admin-actions"><button type="button" class="action-btn ${o.danger?"danger":""}" data-ok>${escapeHtml(o.okLabel)}</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (d,fin)=>{d.querySelector("[data-ok]").addEventListener("click",()=>{const v=d.querySelector("[data-note]").value.trim();if(o.required&&v.length<3){d.querySelector("[data-err]").classList.remove("hidden");return;}fin({note:v});});d.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));});
    }
    function showInfoDialog(inner){return openDialog(`${inner}<div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div>`,(d,fin)=>{d.querySelector("[data-cancel]").addEventListener("click",()=>fin(true));});}
    const fmtMoney=n=>Number(n||0).toLocaleString("en-US",{maximumFractionDigits:2});
    const fmtDay=x=>x?(/^\d{4}-\d{2}-\d{2}$/.test(x)?x:new Date(x).toLocaleDateString()):"";
    const dayTag=x=>`<bdi dir="ltr">${escapeHtml(fmtDay(x))}</bdi>`;
    const checkedRadio=name=>document.querySelector(`input[name="${name}"]:checked`)?.value||"";
    function setupTasksGiftsRoles(){
      const r=currentProfile?.role,admin=r==="platform_admin",sup=r==="supervisor",mem=r==="member";
      const set=(id,show)=>{const el=byId(id);if(el)el.classList.toggle("hidden",!show);};
      set("taskAssignCard",admin||sup);set("taskSentCard",admin||sup);set("taskAudienceField",admin);set("taskAdminTargets",admin);set("taskSupTargets",sup);
      set("giftRequestCard",mem);set("giftMineCard",mem);set("giftReviewCard",admin||sup);set("giftAllCard",admin||sup);
      byId("taskAssignHint").textContent=admin?"Send a task to teams. Choose whether supervisors, members or both receive it.":"Send a task to your whole team or to selected members.";
      byId("giftReviewHint").textContent=admin?"Requests approved by supervisors, waiting for your final decision.":"Your members' requests waiting for your decision. Approving sends the request to the administrator.";
    }
    // ---- Tasks ----
    const taskData={mine:[],sent:[],members:[],teams:[],names:new Map(),loaded:false};
    const fromWho=r=>r==="platform_admin"?"From the administrator":"From your supervisor";
    function taskDueTag(t,done){if(!t.due_date)return "";const late=!done&&t.due_date<todayISO();return `<span class="status-tag ${late?"suspended":"inactive"}">${late?"Overdue ·":"Due"} ${dayTag(t.due_date)}</span>`;}
    const taskUI={minePage:0,sentPage:0};
    async function loadTaskMine(){
      const f=byId("taskMineFilter").value||"open",q=byId("taskMineSearch").value.trim();
      const r=await supabaseClient.rpc("my_tasks_page",{p_status:f,p_search:q||null,p_offset:taskUI.minePage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{};
      if(!(d.rows||[]).length&&taskUI.minePage>0){taskUI.minePage=Math.max(0,Math.ceil((d.total||0)/PG_SIZE)-1);return loadTaskMine();}
      taskData.mine=d.rows||[];taskData.mineTotal=Number(d.total||0);taskData.mineCounts={open:Number(d.open||0),done:Number(d.done||0),archived:Number(d.archived||0)};
      renderTaskMine();
    }
    async function loadTaskSent(){
      if(currentProfile?.role==="member")return;
      const f=byId("taskSentFilter").value||"active",q=byId("taskSentSearch").value.trim();
      const r=await supabaseClient.rpc("sent_tasks_page",{p_filter:f,p_search:q||null,p_offset:taskUI.sentPage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{};
      if(!(d.rows||[]).length&&taskUI.sentPage>0){taskUI.sentPage=Math.max(0,Math.ceil((d.total||0)/PG_SIZE)-1);return loadTaskSent();}
      taskData.sent=d.rows||[];taskData.sentTotal=Number(d.total||0);taskData.sentCounts={active:Number(d.active||0),finished:Number(d.finished||0),archived:Number(d.archived||0)};
      taskData.sent.forEach(t=>{if(t.created_by&&t.created_by_name)taskData.names.set(t.created_by,t.created_by_name);(t.task_assignees||[]).forEach(a=>{if(a.name)taskData.names.set(a.user_id,a.name);});});
      renderTaskSent();
    }
    async function loadTasksData(){
      if(!supabaseClient||!currentProfile)return;
      const me=currentProfile.id,role=currentProfile.role,staff=role!=="member";
      try{
        const jobs=[loadTaskMine()];
        if(staff){jobs.push(loadTaskSent());
          jobs.push((role==="platform_admin"?supabaseClient.from("teams").select("id,name").eq("is_active",true).order("name"):supabaseClient.from("profiles").select("id,full_name,member_code").eq("role","member").eq("status","active").order("full_name")).then(x=>{if(x.error)throw x.error;if(role==="platform_admin"){taskData.teams=x.data||[];taskData.members=[];}else{taskData.members=x.data||[];taskData.teams=[];}}));}
        await Promise.all(jobs);
        taskData.loaded=true;renderTaskTargets();refreshNavBadges();
      }catch(err){taskData.loaded=false;byId("taskMineList").innerHTML='<div class="admin-empty">Tasks could not be loaded.</div>';toast("Could not load tasks: "+err.message,"error");}
    }
    function renderTasksSection(){if(!taskData.loaded)return;renderTaskMine();renderTaskSent();renderTaskTargets();}
    function renderTaskTargets(){
      byId("taskTeamBoxes").innerHTML=taskData.teams.length?taskData.teams.map(t=>`<label class="loc-opt"><input type="checkbox" value="${escapeHtml(t.id)}"> <span>${escapeHtml(t.name)}</span></label>`).join(""):'<div class="admin-empty">No teams yet.</div>';
      byId("taskMemberBoxes").innerHTML=taskData.members.length?taskData.members.map(m=>`<label class="loc-opt"><input type="checkbox" value="${escapeHtml(m.id)}"> <span>${escapeHtml(m.full_name)}${m.member_code?" · "+escapeHtml(m.member_code):""}</span></label>`).join(""):'<div class="admin-empty">No members in your team yet.</div>';
    }
    function renderTaskMine(){
      const f=byId("taskMineFilter").value,rows=taskData.mine.filter(a=>a.tasks),searching=!!byId("taskMineSearch").value.trim();
      byId("taskMineList").innerHTML=rows.length?rows.map(a=>{const t=a.tasks,done=a.status==="done";
        return `<div class="task-item ${done?"is-done":""}" data-record="${escapeHtml(a.task_id||t.id||"")}"><div class="task-main"><strong>${escapeHtml(t.title)}</strong>${done?'<span class="status-tag active">Done</span>':taskDueTag(t,false)}</div>${t.description?`<p class="task-text">${escapeHtml(t.description)}</p>`:""}<div class="metric-note">${fromWho(t.creator_role)} · ${dayTag(t.created_at)}</div>${done&&a.note?`<div class="metric-note">Your note: ${escapeHtml(a.note)}</div>`:""}<div class="admin-actions">${a.archived_at?`<button type="button" class="action-btn secondary" data-task-unarchive="${escapeHtml(t.id)}">Restore</button>`:done?`<button type="button" class="action-btn secondary" data-task-reopen="${escapeHtml(t.id)}">Reopen</button><button type="button" class="action-btn secondary" data-task-archive="${escapeHtml(t.id)}">Archive</button>`:`<button type="button" class="action-btn" data-task-done="${escapeHtml(t.id)}">Mark done</button>`}</div></div>`;}).join(""):`<div class="admin-empty">${searching?"No tasks match your search.":f==="open"?"You have no open tasks.":f==="archived"?"No archived tasks.":"No tasks to show."}</div>`;
      const c=taskData.mineCounts||{open:0,done:0,archived:0};byId("taskMineCount").textContent=`${c.open} open · ${c.done} done`+(c.archived?` · ${c.archived} archived`:"");
      pgRender("taskMinePager","taskMine",taskData.mineTotal||0,taskUI.minePage,dir=>{taskUI.minePage=Math.max(0,taskUI.minePage+dir);loadTaskMine().catch(err=>toast(err.message,"error"));});
    }
    function renderTaskSent(){
      if(currentProfile?.role==="member")return;
      const admin=currentProfile.role==="platform_admin",nm=id=>taskData.names.get(id)||"Member";
      const sc=taskData.sentCounts||{active:0,finished:0},searchingS=!!byId("taskSentSearch").value.trim();
      byId("taskSentCount").textContent=`${sc.active} in progress · ${sc.finished} finished`+(sc.archived?` · ${sc.archived} archived`:"");
      pgRender("taskSentPager","taskSent",taskData.sentTotal||0,taskUI.sentPage,dir=>{taskUI.sentPage=Math.max(0,taskUI.sentPage+dir);loadTaskSent().catch(err=>toast(err.message,"error"));});
      byId("taskSentList").innerHTML=taskData.sent.length?taskData.sent.map(t=>{const as=t.task_assignees||[],done=as.filter(a=>a.status==="done").length,pct=as.length?Math.round(done*100/as.length):0,cancelled=!!t.cancelled_at;
        return `<div class="task-item ${cancelled?"is-done":""}" data-record="${escapeHtml(t.id||"")}"><div class="task-main"><strong>${escapeHtml(t.title)}</strong>${cancelled?'<span class="status-tag inactive">Cancelled</span>':taskDueTag(t,done===as.length&&as.length>0)}</div>${t.description?`<p class="task-text">${escapeHtml(t.description)}</p>`:""}<div class="metric-note">${escapeHtml(t.target_label||"")}${admin?" · "+escapeHtml(nm(t.created_by)):""} · ${dayTag(t.created_at)}</div>
          <div class="stage8-barrow" style="grid-template-columns:1fr 90px;margin:8px 0"><div class="stage8-track"><div class="stage8-fill" style="width:${pct}%"></div></div><span>${done} of ${as.length} done</span></div>
          <details><summary>Who has finished</summary><div class="admin-table-wrap" style="margin-top:8px"><table class="admin-table"><thead><tr><th>Person</th><th>Status</th><th>Note</th></tr></thead><tbody>${as.map(a=>`<tr><td>${escapeHtml(nm(a.user_id))}</td><td><span class="status-tag ${a.status==="done"?"active":"pending"}">${a.status==="done"?"Done":"Open"}</span>${a.done_at?` ${dayTag(a.done_at)}`:""}</td><td>${escapeHtml(a.note||"—")}</td></tr>`).join("")}</tbody></table></div></details>
          <div class="admin-actions">${t.archived_at?`<button type="button" class="action-btn secondary" data-task-unarchive="${escapeHtml(t.id)}">Restore</button>`:(cancelled||t.finished)?`<button type="button" class="action-btn secondary" data-task-archive="${escapeHtml(t.id)}">Archive</button>`:`<button type="button" class="action-btn danger" data-task-cancel="${escapeHtml(t.id)}">Cancel task</button>`}</div></div>`;}).join(""):(byId("taskSentFilter").value==="archived"?'<div class="admin-empty">No archived tasks.</div>':searchingS||sc.active+sc.finished>0?'<div class="admin-empty">No tasks match these filters. Try “All”.</div>':emptyAction("You have not assigned any tasks yet.","Create a task","sub:tasks/assign/taskTitle"));
    }
    byId("taskMineFilter").addEventListener("change",()=>{taskUI.minePage=0;loadTaskMine().catch(err=>toast(err.message,"error"));});
    byId("taskMineSearch").addEventListener("input",debounce(()=>{taskUI.minePage=0;loadTaskMine().catch(err=>toast(err.message,"error"));},350));
    byId("taskSentFilter").addEventListener("change",()=>{taskUI.sentPage=0;loadTaskSent().catch(err=>toast(err.message,"error"));});
    byId("taskSentSearch").addEventListener("input",debounce(()=>{taskUI.sentPage=0;loadTaskSent().catch(err=>toast(err.message,"error"));},350));
    document.querySelectorAll('input[name="taskTeamMode"]').forEach(r=>r.addEventListener("change",()=>byId("taskTeamBoxes").classList.toggle("hidden",checkedRadio("taskTeamMode")!=="selected")));
    document.querySelectorAll('input[name="taskMemberMode"]').forEach(r=>r.addEventListener("change",()=>byId("taskMemberBoxes").classList.toggle("hidden",checkedRadio("taskMemberMode")!=="members")));
    byId("taskForm").addEventListener("submit",async e=>{
      e.preventDefault();const btn=byId("taskSubmit"),role=currentProfile.role;
      const args={p_title:byId("taskTitle").value.trim(),p_description:byId("taskDescription").value.trim()||null,p_due_date:byId("taskDue").value||null,p_audience:"members",p_all_teams:false,p_team_ids:[],p_member_ids:[]};
      if(role==="platform_admin"){args.p_audience=byId("taskAudience").value;if(checkedRadio("taskTeamMode")==="all")args.p_all_teams=true;else{args.p_team_ids=checkedIds(byId("taskTeamBoxes"));if(!args.p_team_ids.length){toast("Choose at least one team, or all teams.","error");return;}}}
      else if(checkedRadio("taskMemberMode")==="members"){args.p_member_ids=checkedIds(byId("taskMemberBoxes"));if(!args.p_member_ids.length){toast("Choose at least one member.","error");return;}}
      setButtonBusy(btn,true,"Assigning…");
      try{const {data,error}=await supabaseClient.rpc("create_task",args);if(error)throw error;
        toast(`Task assigned to ${data?.recipients??0} people.`);byId("taskForm").reset();byId("taskTeamBoxes").classList.add("hidden");byId("taskMemberBoxes").classList.add("hidden");
        subState.tasks="sent";showSub("tasks");await loadTasksData();
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(btn,false);}
    });
    ["taskMineList","taskSentList"].forEach(id=>byId(id).addEventListener("click",async e=>{
      const b=e.target.closest("[data-task-archive],[data-task-unarchive]");if(!b)return;const arch=b.dataset.taskArchive!==undefined,tid=b.dataset.taskArchive||b.dataset.taskUnarchive;
      b.disabled=true;try{const r=await supabaseClient.rpc(id==="taskMineList"?"archive_my_task":"archive_task",{p_task_id:tid,p_archive:arch});if(r.error)throw r.error;toast(arch?"Task archived.":"Task restored.");await loadTasksData();}
      catch(err){toast(err.message,"error");b.disabled=false;}}));
    byId("taskMineList").addEventListener("click",async e=>{
      const d=e.target.closest("[data-task-done]"),r=e.target.closest("[data-task-reopen]");if(!d&&!r)return;
      let note=null;
      if(d){const x=await askNote("Mark as done","Add a note for the person who assigned it (optional).",{okLabel:"Mark done"});if(!x)return;note=x.note||null;}
      const b=d||r;b.disabled=true;
      try{const {error}=await supabaseClient.rpc("set_task_done",{p_task_id:(d||r).dataset.taskDone||(d||r).dataset.taskReopen,p_done:!!d,p_note:note});if(error)throw error;toast(d?"Task marked as done.":"Task reopened.");await loadTasksData();}
      catch(err){toast(err.message,"error");b.disabled=false;}
    });
    byId("taskSentList").addEventListener("click",async e=>{
      const b=e.target.closest("[data-task-cancel]");if(!b)return;
      if(!await askConfirm("Cancel this task?","People who have not finished it will be notified that it was cancelled.","Cancel task",true))return;
      b.disabled=true;
      try{const {error}=await supabaseClient.rpc("cancel_task",{p_task_id:b.dataset.taskCancel});if(error)throw error;toast("Task cancelled.");await loadTasksData();}
      catch(err){toast(err.message,"error");b.disabled=false;}
    });
    // ---- Gift requests ----
    const giftData={locations:[],byLoc:new Map(),mine:[],review:[],all:[],loaded:false};
    const GIFT_SELECT="id,member_id,supervisor_id,location_id,doctor_id,description,estimated_price,purchaser,status,rejected_stage,supervisor_note,supervisor_reviewed_at,admin_note,admin_reviewed_at,created_at,member:profiles!gift_requests_member_id_fkey(full_name),doctor:doctors(full_name),location:locations(name)";
    const buyerLabel=p=>p==="office"?"Office buys it, ready at the office":"Member buys it";
    function giftStatus(r){
      if(r.status==="pending_supervisor")return ["pending","Waiting for supervisor"];
      if(r.status==="pending_admin")return ["pending","Waiting for administrator"];
      if(r.status==="approved")return ["active","Approved"];
      if(r.status==="cancelled")return ["inactive","Cancelled"];
      return ["suspended",r.rejected_stage==="admin"?"Rejected by administrator":"Rejected by supervisor"];
    }
    function giftCard(r,staff,actions){
      const [cls,label]=giftStatus(r);
      return `<div class="task-item" data-record="${escapeHtml(r.id||"")}"><div class="task-main"><strong>${escapeHtml(r.doctor?.full_name||"Doctor")}</strong><span class="status-tag ${cls}">${label}</span></div>
        <div class="metric-note">${escapeHtml(r.location?.name||"")}${staff?" · "+escapeHtml(r.member?.full_name||"Member"):""} · ${dayTag(r.created_at)}</div>
        <p class="task-text">${escapeHtml(r.description)}</p>
        <div class="metric-note">Estimated price: <bdi dir="ltr">${fmtMoney(r.estimated_price)}</bdi> · ${buyerLabel(r.purchaser)}</div>
        ${r.supervisor_note?`<div class="metric-note">Supervisor note: ${escapeHtml(r.supervisor_note)}</div>`:""}${r.admin_note?`<div class="metric-note">Administrator note: ${escapeHtml(r.admin_note)}</div>`:""}${(r.status==="pending_supervisor"||r.status==="pending_admin")?rqSlot("gift",r.id):""}${actions||""}</div>`;
    }
    async function loadGiftFormData(){
      const [scope,dls,docs]=await Promise.all([supabaseClient.rpc("doctor_scope_locations",{}),
        fetchAllStage8Rows(()=>supabaseClient.from("doctor_locations").select("doctor_id,location_id").order("doctor_id").order("location_id")),
        fetchAllStage8Rows(()=>supabaseClient.from("doctors").select("id,full_name,specialty").eq("status","active").order("full_name").order("id"))]);
      if(scope.error)throw scope.error;
      giftData.locations=(scope.data||[]).map(l=>({id:l.id,name:l.name}));
      const byDoc=new Map((docs||[]).map(d=>[d.id,d])),by=new Map();
      (dls||[]).forEach(x=>{const d=byDoc.get(x.doctor_id);if(!d)return;if(!by.has(x.location_id))by.set(x.location_id,[]);by.get(x.location_id).push(d);});
      giftData.byLoc=by;fillGiftLocations();
    }
    function fillGiftLocations(){
      const el=byId("giftLocation"),old=el.value;
      el.innerHTML='<option value="">Select a location</option>'+giftData.locations.map(l=>`<option value="${escapeHtml(l.id)}">${escapeHtml(l.name)} (${(giftData.byLoc&&giftData.byLoc.get(l.id)||[]).length})</option>`).join("");
      if(giftData.locations.some(l=>l.id===old))el.value=old;
      fillGiftDoctors();
    }
    function fillGiftDoctors(){
      const loc=byId("giftLocation").value,el=byId("giftDoctor"),docs=giftData.byLoc.get(loc)||[];
      el.innerHTML=!loc?'<option value="">Select a location first</option>':docs.length?'<option value="">Select a doctor</option>'+docs.map(d=>`<option value="${escapeHtml(d.id)}">${escapeHtml(d.full_name)}${d.specialty?" · "+escapeHtml(d.specialty):""}</option>`).join(""):'<option value="">No doctors at this location</option>';
    }
    byId("giftLocation").addEventListener("change",fillGiftDoctors);
    const giftUI={minePage:0,reviewPage:0,allPage:0},GIFT_PENDING=["pending_supervisor","pending_admin"];
    function giftRange(q,page,asc){return q.order("created_at",{ascending:!!asc}).range(page*PG_SIZE,page*PG_SIZE+PG_SIZE-1);}
    function giftFilter(q,f){
      if(f==="waiting"||f==="pending")return q.in("status",GIFT_PENDING);
      if(f==="finished")return q.not("status","in","("+GIFT_PENDING.concat("cancelled").join(",")+")");
      if(f==="approved"||f==="rejected"||f==="cancelled")return q.eq("status",f);
      return q;
    }
    async function giftPage(key,build,asc){
      const r=await giftRange(build(supabaseClient.from("gift_requests").select(GIFT_SELECT,{count:"exact"})),giftUI[key+"Page"],asc);if(r.error)throw r.error;
      const total=Number(r.count||0);
      if(!(r.data||[]).length&&giftUI[key+"Page"]>0){giftUI[key+"Page"]=Math.max(0,Math.ceil(total/PG_SIZE)-1);return giftPage(key,build,asc);}
      giftData[key]=r.data||[];giftData[key+"Total"]=total;
    }
    async function loadGiftsData(){
      if(!supabaseClient||!currentProfile)return;
      const role=currentProfile.role,staff=role!=="member";
      try{
        if(!staff){
          await Promise.all([giftPage("mine",q=>giftFilter(q,byId("giftMineFilter").value||"waiting")),loadGiftFormData()]);
        }else{
          const pending=role==="platform_admin"?"pending_admin":"pending_supervisor";
          await Promise.all([giftPage("all",q=>giftFilter(q,byId("giftAllFilter").value||"all")),giftPage("review",q=>q.eq("status",pending),true)]);
        }
        giftData.loaded=true;renderGiftsSection();refreshNavBadges();
      }catch(err){giftData.loaded=false;toast("Could not load gift requests: "+err.message,"error");}
    }
    const reloadGiftList=key=>giftPage(key,key==="mine"?q=>giftFilter(q,byId("giftMineFilter").value||"waiting"):key==="all"?q=>giftFilter(q,byId("giftAllFilter").value||"all"):q=>q.eq("status",currentProfile.role==="platform_admin"?"pending_admin":"pending_supervisor"),key==="review").then(renderGiftsSection).catch(err=>toast("Could not load gift requests: "+err.message,"error"));
    function renderGiftsSection(){
      if(!giftData.loaded)return;const staff=currentProfile.role!=="member";
      if(!staff){const mf=byId("giftMineFilter").value||"waiting";byId("giftMineCount").textContent=giftData.mineTotal?`${giftData.mineTotal} ${giftData.mineTotal===1?"request":"requests"}`:"";pgRender("giftMinePager","giftmine",giftData.mineTotal,giftUI.minePage,d=>{giftUI.minePage=Math.max(0,giftUI.minePage+d);reloadGiftList("mine");});byId("giftMineList").innerHTML=giftData.mine.length?giftData.mine.map(r=>giftCard(r,false,(r.status==="pending_supervisor"||r.status==="pending_admin")?`<div class="admin-actions"><button type="button" class="action-btn secondary" data-gift-cancel="${escapeHtml(r.id)}">Cancel request</button></div>`:"")).join(""):(mf==="all"?emptyAction("You have not requested any gifts yet.","Request a gift","sub:gifts/request/giftLocation"):`<div class="admin-empty">${mf==="waiting"?"No requests are awaiting a decision. Choose Decided or All to see earlier ones.":"No decided requests yet."}</div>`);return;}
      const admin=currentProfile.role==="platform_admin";
      pgRender("giftReviewPager","giftreview",giftData.reviewTotal,giftUI.reviewPage,d=>{giftUI.reviewPage=Math.max(0,giftUI.reviewPage+d);reloadGiftList("review");});
      pgRender("giftAllPager","giftall",giftData.allTotal,giftUI.allPage,d=>{giftUI.allPage=Math.max(0,giftUI.allPage+d);reloadGiftList("all");});
      byId("giftAllCount").textContent=giftData.allTotal?`${giftData.allTotal} ${giftData.allTotal===1?"request":"requests"}`:"";
      byId("giftReviewList").innerHTML=giftData.review.length?giftData.review.map(r=>giftCard(r,true,`<div class="admin-actions"><button type="button" class="action-btn" data-gift-approve="${escapeHtml(r.id)}">${admin?"Approve":"Approve and send to administrator"}</button><button type="button" class="action-btn danger" data-gift-reject="${escapeHtml(r.id)}">Reject</button></div>`)).join(""):'<div class="admin-empty">Nothing is waiting for your decision.</div>';
      const rows=giftData.all;
      byId("giftAllTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Doctor</th><th>Location</th><th>Gift</th><th>Price</th><th>Buyer</th><th>Status</th></tr></thead><tbody>${rows.map(r=>{const [cls,label]=giftStatus(r);return `<tr data-record="${escapeHtml(r.id)}"><td>${dayTag(r.created_at)}</td><td>${escapeHtml(r.member?.full_name||"Member")}</td><td>${escapeHtml(r.doctor?.full_name||"")}</td><td>${escapeHtml(r.location?.name||"")}</td><td>${escapeHtml(r.description)}</td><td><bdi dir="ltr">${fmtMoney(r.estimated_price)}</bdi></td><td>${r.purchaser==="office"?"Office":"Member"}</td><td><span class="status-tag ${cls}">${label}</span></td></tr>`;}).join("")}</tbody></table>`:'<div class="admin-empty">No requests match these filters. Try “All”.</div>';
    }
    byId("giftAllFilter").addEventListener("change",()=>{giftUI.allPage=0;reloadGiftList("all");});
    byId("giftMineFilter").addEventListener("change",()=>{giftUI.minePage=0;reloadGiftList("mine");});
    byId("giftForm").addEventListener("submit",async e=>{
      e.preventDefault();const btn=byId("giftSubmit"),price=Number(byId("giftPrice").value);
      if(!byId("giftLocation").value||!byId("giftDoctor").value){toast("Choose a location and a doctor.","error");return;}
      if(!(price>=0)||byId("giftPrice").value===""){toast("Enter the estimated price.","error");return;}
      setButtonBusy(btn,true,"Sending…");
      try{const {data,error}=await supabaseClient.rpc("member_request_gift",{p_location_id:byId("giftLocation").value,p_doctor_id:byId("giftDoctor").value,p_description:byId("giftDescription").value.trim(),p_price:price,p_purchaser:checkedRadio("giftBuyer")||"member"});if(error)throw error;
        toast(data?.status==="pending_admin"?"Gift request sent to the administrator.":"Gift request sent to your supervisor.");
        byId("giftForm").reset();fillGiftDoctors();subState.gifts="mine";showSub("gifts");await loadGiftsData();
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(btn,false);}
    });
    byId("giftMineList").addEventListener("click",async e=>{
      const b=e.target.closest("[data-gift-cancel]");if(!b)return;
      if(!await askConfirm("Cancel this request?","The request will be withdrawn and nobody will review it.","Cancel request",true))return;
      b.disabled=true;
      try{const {error}=await supabaseClient.rpc("member_cancel_gift",{p_request_id:b.dataset.giftCancel});if(error)throw error;toast("Request cancelled.");await loadGiftsData();}catch(err){toast(err.message,"error");b.disabled=false;}
    });
    byId("giftReviewList").addEventListener("click",async e=>{
      const a=e.target.closest("[data-gift-approve]"),r=e.target.closest("[data-gift-reject]");if(!a&&!r)return;
      const admin=currentProfile.role==="platform_admin",b=a||r,id=a?a.dataset.giftApprove:r.dataset.giftReject;
      const x=a?await askNote(admin?"Approve this gift":"Approve and send to the administrator",admin?"The member and supervisor will be notified.":"The administrator will make the final decision.",{okLabel:admin?"Approve":"Approve and send",placeholder:"Optional note"})
              :await askNote("Reject this request","The member will see your reason.",{required:true,okLabel:"Reject",danger:true,placeholder:"Reason"});
      if(!x)return;b.disabled=true;
      try{const {data,error}=await supabaseClient.rpc(admin?"admin_decide_gift":"supervisor_review_gift",{p_request_id:id,p_approve:!!a,p_note:x.note||null});if(error)throw error;
        toast(a?(admin?"Gift approved.":"Approved and sent to the administrator."):"Request rejected.");await loadGiftsData();
      }catch(err){toast(err.message,"error");b.disabled=false;}
    });
    // ---- Navigation badges ----
    function setNavBadge(page,n){const b=document.querySelector(`[data-page="${page}"] .navbadge`);if(!b)return;b.textContent=n>99?"99+":String(n);b.classList.toggle("hidden",!(n>0));}
    async function refreshNavBadges(){
      if(!supabaseClient||!currentProfile)return;annCheck();
      try{
        const me=currentProfile.id,role=currentProfile.role;
        const [t,r]=await Promise.all([
          homeGet("badge_tasks",()=>supabaseClient.from("task_assignees").select("task_id,tasks!inner(cancelled_at)",{count:"exact",head:true}).eq("user_id",me).eq("status","open").is("tasks.cancelled_at",null)),
          role==="member"?Promise.resolve(null):homeGet("badge_gifts",()=>supabaseClient.from("gift_requests").select("id",{count:"exact",head:true}).eq("status",role==="platform_admin"?"pending_admin":"pending_supervisor"))]);
        setNavBadge("tasks",t&&!t.error?Number(t.count||0):0);
        setNavBadge("gifts",r&&!r.error?Number(r.count||0):0);
      }catch(_){}
    }
    // ---- Doctors: gifts received (administrator) ----
    function giftCell(id){
      const g=(doctorData.gifts||[]).filter(x=>x.doctor_id===id);if(!g.length)return "<td>—</td>";
      const total=g.reduce((s,x)=>s+Number(x.estimated_price||0),0),tip=g.map(x=>`${fmtDay(x.admin_reviewed_at||x.created_at)} · ${x.description} · ${fmtMoney(x.estimated_price)}`).join("\n");
      return `<td><button type="button" class="gift-pill" data-doctor-gifts="${escapeHtml(id)}" title="${escapeHtml(tip)}">🎁 ${g.length} · ${fmtMoney(total)}</button></td>`;
    }
    async function loadDoctorGifts(){
      if(currentProfile?.role!=="platform_admin")return;
      try{doctorData.gifts=await fetchAllStage8Rows(()=>supabaseClient.from("gift_requests").select("id,doctor_id,description,estimated_price,purchaser,admin_reviewed_at,created_at,member:profiles!gift_requests_member_id_fkey(full_name)").eq("status","approved").order("admin_reviewed_at",{ascending:false}).order("id"));renderDoctorDirectory();}
      catch(err){console.warn("Gifts could not be loaded:",err);}
    }
    byId("doctorDirectoryTable").addEventListener("click",e=>{
      const b=e.target.closest("[data-doctor-gifts]");if(!b)return;
      const id=b.dataset.doctorGifts,doc=doctorData.doctors.find(d=>d.id===id),g=(doctorData.gifts||[]).filter(x=>x.doctor_id===id);
      showInfoDialog(`<h2 style="margin:0 0 4px;font-size:17px">Gifts received</h2><p class="hint" style="margin:0 0 12px">${escapeHtml(doc?.full_name||"")}</p><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Date</th><th>Gift</th><th>Price</th><th>Requested by</th></tr></thead><tbody>${g.map(x=>`<tr><td>${dayTag(x.admin_reviewed_at||x.created_at)}</td><td>${escapeHtml(x.description)}</td><td><bdi dir="ltr">${fmtMoney(x.estimated_price)}</bdi></td><td>${escapeHtml(x.member?.full_name||"Member")}</td></tr>`).join("")}</tbody></table></div>`);
    });
    // ---- Locations: current list with remove buttons ----
    const chipHtml=(name,attr,id)=>{const l=doctorData.locations.find(x=>x.id===id),n=l?locDoctorCount(l):null;return `<span class="chip"><bdi>${escapeHtml(name)}</bdi>${n==null?"":` <b class="loc-n">${n}</b>`} <button type="button" class="chip-x" ${attr}="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(name)}" title="Remove">✕</button></span>`;};
    function renderLocChips(){
      const locOf=id=>doctorData.locations.find(l=>l.id===id),none=t=>`<span class="metric-note">${t}</span>`;
      const mid=byId("memLocMember").value;
      const mem=doctorData.assignments.filter(a=>a.member_id===mid&&!a.removed_at).map(a=>locOf(a.location_id)).filter(Boolean);
      byId("memLocCurrent").innerHTML=!mid?none("Select a member to see their locations."):mem.length?mem.map(l=>chipHtml(l.name,"data-rm-member-loc",l.id)).join("")+`<span class="metric-note loc-tot">${escapeHtml(T(`${locDoctorsTogether(mem.map(l=>l.id))} doctors in total`))}</span>`:none("No locations assigned yet.");
      if(currentProfile.role==="platform_admin"){
        const sid=byId("supLocSupervisor").value;
        const sl=doctorData.supLocs.filter(r=>r.supervisor_id===sid).map(r=>locOf(r.location_id)).filter(Boolean);
        byId("supLocCurrent").innerHTML=!sid?none("Select a supervisor to see their locations."):sl.length?sl.map(l=>chipHtml(l.name,"data-rm-sup-loc",l.id)).join("")+`<span class="metric-note loc-tot">${escapeHtml(T(`${locDoctorsTogether(sl.map(l=>l.id))} doctors in total`))}</span>`:none("No locations assigned yet.");
      }
    }
    byId("memLocCurrent").addEventListener("click",async e=>{
      const b=e.target.closest("[data-rm-member-loc]");if(!b)return;
      const mid=byId("memLocMember").value,lid=b.dataset.rmMemberLoc,l=doctorData.locations.find(x=>x.id===lid),m=doctorData.members.find(x=>x.id===mid);
      if(!await askConfirm("Remove this location?",`This removes "${l?.name||""}" from ${m?.full_name||"the member"}. They will no longer see its doctors.`,"Remove",true))return;
      b.disabled=true;
      try{const {error}=await supabaseClient.rpc("remove_member_location",{p_member_id:mid,p_location_id:lid});if(error)throw error;await refreshDoctorsWithMessage("Location removed.");}
      catch(err){showDoctorMessage(err.message,"error");b.disabled=false;}
    });
    byId("supLocCurrent").addEventListener("click",async e=>{
      const b=e.target.closest("[data-rm-sup-loc]");if(!b)return;
      const sid=byId("supLocSupervisor").value,lid=b.dataset.rmSupLoc,l=doctorData.locations.find(x=>x.id===lid),s=doctorData.supervisors.find(x=>x.id===sid);
      if(!await askConfirm("Remove this location?",`This removes "${l?.name||""}" from ${s?.full_name||"the supervisor"} and from every member of their team who has it.`,"Remove",true))return;
      b.disabled=true;
      try{const {data,error}=await supabaseClient.rpc("admin_remove_supervisor_location",{p_supervisor_id:sid,p_location_id:lid});if(error)throw error;await refreshDoctorsWithMessage(`Location removed. ${Number(data?.members_affected||0)} member(s) were updated.`);}
      catch(err){showDoctorMessage(err.message,"error");b.disabled=false;}
    });

    // ---- Questions on pending requests (gifts, day off, late entry, day exceptions, doctor changes, registrations) ----
    // A list row includes rqSlot(kind,id); the watcher below fills every new slot with notes for the person deciding,
    // the question status and an "Ask a question" / "Reply" button. Everything is checked again in the database.
    const RQ_LABEL={gift:"Gift request",day_off:"Leave request",late_entry:"Late-entry request",late_report:"Late report",exception:"Day exception",doctor_edit:"Doctor change request",registration:"Member registration"};
    function rqSlot(kind,id){return id?`<div class="rq-slot" data-rq-kind="${escapeHtml(kind)}" data-rq-id="${escapeHtml(id)}"></div>`:"";}
    function rqNoteText(n){
      switch(n&&n.t){
        case "gift_given":return `This doctor was given a gift on ${n.d}.`;
        case "gift_pending":return `${n.n} other gift request(s) for this doctor are waiting.`;
        case "dayoff_month":return `Already ${n.n} approved day(s) off this month (last: ${n.d}).`;
        case "late_recent":return `${n.n} other late-entry request(s) in the last 30 days.`;
        case "late_report_recent":return `${n.n} other late report(s) in the last 30 days.`;
        case "exception_recent":return `${n.n} other day exception(s) in the last 30 days.`;
        case "edit_pending":return `${n.n} other change request(s) for this doctor are waiting.`;
        case "reg_exists":return "An account with this email or member code already exists.";
        default:return "";}
    }
    function rqNotesHtml(notes){const t=(notes||[]).map(rqNoteText).filter(Boolean);return t.length?`<div class="rq-notes">${t.map(x=>`<div class="rq-note"><span aria-hidden="true">⚠</span> <span>${escapeHtml(x)}</span></div>`).join("")}</div>`:"";}
    function rqFill(slot,s){
      if(!s){slot.innerHTML="";return;}
      const tag=s.count>0?(s.last==="reviewer"?'<span class="status-tag pending">Waiting for reply</span>':'<span class="status-tag active">Replied</span>'):"";
      const btn=s.can_reply?'<button type="button" class="action-btn" data-rq-open>Reply</button>'
        :s.can_ask?'<button type="button" class="action-btn secondary" data-rq-open>Ask a question</button>'
        :s.count>0?`<button type="button" class="action-btn secondary" data-rq-open>Questions (${s.count})</button>`:"";
      slot.innerHTML=rqNotesHtml(s.notes)+(tag||btn?`<div class="rq-bar">${tag}${btn}</div>`:"");
    }
    let rqTimer=null;
    async function rqScan(){
      rqTimer=null;if(!currentProfile)return;
      const slots=[...document.querySelectorAll(".rq-slot:not([data-rq-done])")];if(!slots.length)return;
      const byKind={};slots.forEach(s=>{s.dataset.rqDone="1";(byKind[s.dataset.rqKind]=byKind[s.dataset.rqKind]||[]).push(s);});
      for(const [kind,list] of Object.entries(byKind)){
        const ids=[...new Set(list.map(s=>s.dataset.rqId))];
        for(let i=0;i<ids.length;i+=200){
          try{const r=await supabaseClient.rpc("request_summaries",{p_kind:kind,p_ids:ids.slice(i,i+200)});if(r.error)throw r.error;
            const map=new Map((r.data||[]).map(x=>[x.id,x])),chunk=new Set(ids.slice(i,i+200));list.filter(s=>chunk.has(s.dataset.rqId)).forEach(s=>rqFill(s,map.get(s.dataset.rqId)));
          }catch(_){}}
      }
    }
    function rqQueue(){if(!rqTimer)rqTimer=setTimeout(rqScan,60);}
    new MutationObserver(muts=>{for(const m of muts){for(const n of m.addedNodes){if(n.nodeType===1&&(n.matches?.(".rq-slot")||n.querySelector?.(".rq-slot:not([data-rq-done])"))){rqQueue();return;}}}}).observe(document.body,{childList:true,subtree:true});
    function rqRefresh(kind,id){document.querySelectorAll(".rq-slot").forEach(s=>{if(s.dataset.rqKind===kind&&s.dataset.rqId===id)s.removeAttribute("data-rq-done");});rqQueue();}
    async function rqOpenThread(kind,id){
      let th;try{const r=await supabaseClient.rpc("request_thread",{p_kind:kind,p_id:id});if(r.error)throw r.error;th=r.data;}catch(err){toast(err.message,"error");return;}
      const e=escapeHtml;
      const body=t=>`<div class="rq-notes-wrap">${t.notes&&t.notes.length?`<div class="fine"><strong>For the person deciding</strong></div>`+rqNotesHtml(t.notes):""}</div>
        <div class="rq-thread">${(t.messages||[]).length?t.messages.map(m=>`<div class="rq-msg ${m.role==="reviewer"?"q":"a"}"><div class="fine"><bdi>${e(m.name||"")}</bdi> · <bdi dir="ltr">${e(new Date(m.at).toLocaleString())}</bdi></div><div dir="auto">${e(m.body)}</div></div>`).join(""):`<div class="admin-empty">No questions yet.</div>`}</div>
        ${t.can_ask||t.can_reply?`<textarea data-rq-text maxlength="1000" dir="auto" placeholder="${t.can_reply?"Write your reply…":"Write your question…"}" style="min-height:76px"></textarea><p class="hidden" data-rq-err style="margin:0;color:var(--badfg)"></p>`:""}
        <div class="admin-actions">${t.can_ask||t.can_reply?`<button type="button" class="action-btn" data-rq-send>${t.can_reply?"Send reply":"Send question"}</button>`:""}<button type="button" class="action-btn secondary" data-cancel>Close</button></div>`;
      await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><span>${e(RQ_LABEL[kind]||"Request")}</span> · <span>Questions and replies</span></h2><div data-rq-body>${body(th)}</div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="560px";dlg.style.width="95%";const wire=()=>{
          dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(true));
          const send=dlg.querySelector("[data-rq-send]");if(!send)return;
          send.addEventListener("click",async()=>{const txt=dlg.querySelector("[data-rq-text]").value.trim(),err=dlg.querySelector("[data-rq-err]");
            if(!txt){err.textContent=T(th.can_reply?"Write a reply (up to 1000 characters).":"Write a question (up to 1000 characters).");err.classList.remove("hidden");return;}
            setButtonBusy(send,true,"Sending…");
            try{const r=await supabaseClient.rpc(th.can_reply?"request_reply":"request_ask",{p_kind:kind,p_id:id,p_text:txt});if(r.error)throw r.error;
              toast(th.can_reply?"Reply sent.":"Question sent.");th=r.data;dlg.querySelector("[data-rq-body]").innerHTML=body(th);wire();rqRefresh(kind,id);
            }catch(x){err.textContent=x.message;err.classList.remove("hidden");setButtonBusy(send,false);}});};
          wire();});
    }
    document.addEventListener("click",e=>{const b=e.target.closest("[data-rq-open]");if(!b)return;const s=b.closest(".rq-slot");if(s)rqOpenThread(s.dataset.rqKind,s.dataset.rqId);});
