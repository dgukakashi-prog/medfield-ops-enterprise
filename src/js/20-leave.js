    // ---- Leave (Days off & requests): asking, deciding, balances and the leave types ----
    // Every rule is checked in the database (_leave_problem / _leave_hard); the screens only show the answer.
    const LEAVE_BUCKET="leave-notes",dayOffUI={qPage:0,cPage:0},lv={types:[],who:null,seq:0,setup:null,bal:null};
    const lvName=x=>getLang()==="ar"&&(x.name_ar||x.type_ar)?(x.name_ar||x.type_ar):(x.name||x.type);
    const lvSpan=(a,b)=>`<bdi dir="ltr">${escapeHtml(a)}${b&&b!==a?" – "+escapeHtml(b):""}</bdi>`;
    const lvDays=n=>`<span>${Number(n)} ${Number(n)===1?"day":"days"}</span>`;
    const lvLeft=n=>`<span>${Number(n)} ${Math.abs(Number(n))===1?"day":"days"} left</span>`;
    const LV_STATUS={pending_supervisor:["pending","Waiting for the supervisor"],pending_admin:["pending","Waiting for the administrator"],approved:["active","Approved"],rejected:["suspended","Not approved"],cancelled:["inactive","Cancelled"]};
    const lvTag=s=>`<span class="status-tag ${(LV_STATUS[s]||["inactive"])[0]}">${(LV_STATUS[s]||["",s])[1]}</span>`;
    function showDayOffMessage(message,type="success"){toast(message,type);}
    // Which parts each role gets; runs when the menu is built, so links straight to a sub-page work.
    function leaveRoles(){
      const role=currentProfile?.role,staff=role==="supervisor"||role==="platform_admin",adm=role==="platform_admin",show=(id,on)=>byId(id).classList.toggle("hidden",!on);
      show("leaveBalanceTiles",!adm);show("supervisorDayOffQueueCard",staff);show("exceptionQueueCard",staff);show("leaveBalancesCard",staff);show("leaveSetupCard",adm);show("leaveBlocksCard",adm);show("leaveReportBar",adm);
      show("leavePersonField",adm);byId("leaveFormTitle").textContent=adm?"Add leave for someone":"Ask for leave";
      byId("leaveFormHint").textContent=adm?"Leave you add is approved at once, and the person is told.":role==="supervisor"?"Your own leave goes to the administrator.":"Your supervisor answers, and you get a notification.";
      byId("dayOffReason").required=!adm;byId("dayOffSubmitButton").textContent=adm?"Add leave":"Send request";
      byId("dayOffCalendarTitle").textContent=role==="member"?"My leave":"Leave records";byId("leaveMineField").classList.toggle("hidden",role!=="supervisor");
    }
    async function loadDayOffPage(){
      leaveRoles();applySub("dayoff");
      const staff=currentProfile?.role!=="member",jobs=[loadLeaveHome(),loadDayOffCalendar()];
      if(staff)jobs.push(loadDayOffQueue(),loadSupervisorExceptionQueue().catch(err=>{byId("supervisorExceptionQueue").innerHTML='<div class="admin-empty">Could not load these requests. Press Refresh.</div>';console.warn(err);}));
      await Promise.all(jobs);
      if(activeSub("dayoff")==="calendar")loadLeaveCalendar().catch(()=>null);
      if(activeSub("dayoff")==="balances")loadLeaveBalances().catch(()=>null);
    }
    // ---- Asking ----
    async function loadLeaveHome(){
      const adm=currentProfile?.role==="platform_admin",seq=++lv.seq;
      if(adm){const people=(await peopleIndex()||[]).filter(p=>p.status!=="inactive"&&(p.role==="member"||p.role==="supervisor")),s=byId("leavePerson"),cur=s.value;s.innerHTML='<option value="">Choose a person</option>'+people.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.full_name)}</option>`).join("");if([...s.options].some(o=>o.value===cur))s.value=cur;}
      const r=await supabaseClient.rpc("leave_home",{p_person:adm?(byId("leavePerson").value||null):null});if(seq!==lv.seq)return;if(r.error)throw r.error;
      lv.types=Array.isArray(r.data?.types)?r.data.types:[];
      const sel=byId("dayOffType"),cur=sel.value;sel.innerHTML='<option value="">Choose the type</option>'+lv.types.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(lvName(t))}</option>`).join("");if([...sel.options].some(o=>o.value===cur))sel.value=cur;
      renderLeaveTiles();renderLeaveRules();
    }
    function renderLeaveTiles(){
      byId("leaveBalanceTiles").innerHTML=lv.types.filter(t=>t.balance).map(t=>{const b=t.balance,p=[];
        if(b.opening==null)p.push(`<span>${Number(b.yearly)} a year</span>`);if(Number(b.carried))p.push(`<span>${Number(b.carried)} from last year</span>`);p.push(`<span>${Number(b.used)} used</span>`);if(Number(b.pending))p.push(`<span>${Number(b.pending)} waiting</span>`);
        return `<div class="doctor-stat"><small>${escapeHtml(lvName(t))}</small><strong>${lvLeft(b.left)}</strong><div class="fine">${p.join(" · ")}</div></div>`;}).join("");
    }
    const lvType=()=>lv.types.find(t=>t.id===byId("dayOffType").value);
    function renderLeaveRules(){
      const t=lvType(),box=byId("leaveRules");if(!t){box.innerHTML="";return;}const p=[`<span>${t.is_paid?"Paid":"Not paid"}</span>`];
      if(t.monthly_cap)p.push(`<span>Up to ${Number(t.monthly_cap)} in one month</span>`);if(t.max_days)p.push(`<span>Up to ${Number(t.max_days)} at a time</span>`);
      if(t.min_notice_days)p.push(`<span>Ask ${Number(t.min_notice_days)} day(s) before</span>`);if(t.past_days)p.push(`<span>Can be asked up to ${Number(t.past_days)} day(s) after it started</span>`);
      if(t.count_calendar)p.push("<span>Fridays and holidays count too</span>");if(t.note_after_days!=null)p.push(`<span>Doctor's note needed for more than ${Number(t.note_after_days)} day(s)</span>`);
      box.innerHTML=p.join(" · ");
    }
    let lvCheckSeq=0;
    async function checkLeave(){
      const box=byId("leaveCheck"),t=lvType(),a=byId("dayOffDate").value,b=byId("leaveTo").value||a,adm=currentProfile?.role==="platform_admin",who=adm?byId("leavePerson").value:null,seq=++lvCheckSeq;
      if(!t||!a||(adm&&!who)){box.classList.add("hidden");return;}
      const r=await supabaseClient.rpc("request_leave",{p_type:t.id,p_from:a,p_to:b,p_reason:null,p_person:who||null,p_force:false,p_dry:true});if(seq!==lvCheckSeq)return;
      const d=r.data||{},left=d.left==null?null:Number(d.left)-Number(d.days||0),ok=!r.error&&d.ok;box.className="leave-check "+(ok?"ok":"bad");
      box.innerHTML=r.error||!ok?`<strong>${escapeHtml(r.error?.message||d.problem||"")}</strong>${d.days?` <span class="fine">(${lvDays(d.days)})</span>`:""}`
        :`<strong>${lvDays(d.days)}</strong>${left==null?"":` · <span>${left} left after this</span>`}${Number(d.others)?` · <span>${Number(d.others)} teammate(s) off on these dates</span>`:""}${d.note_due?` · <span>Doctor's note until</span> ${lvSpan(d.note_due)}`:""}`;
    }
    const checkLeaveSoon=debounce(()=>checkLeave().catch(()=>null),250);
    ["dayOffType","dayOffDate","leaveTo"].forEach(id=>byId(id).addEventListener("change",()=>{
      if(id==="dayOffDate"){const a=byId("dayOffDate").value,b=byId("leaveTo");b.min=a;if(!b.value||b.value<a)b.value=a;}
      if(id==="dayOffType")renderLeaveRules();checkLeaveSoon();}));
    byId("leavePerson").addEventListener("change",()=>loadLeaveHome().then(checkLeaveSoon).catch(e=>toast(e.message,"error")));
    // Runs an action; when the database says the administrator may go on anyway, asks first.
    async function leaveCall(fn,args,anyway){
      let r=await supabaseClient.rpc(fn,args);
      if(r.error&&r.error.hint==="leave_force"){if(!await askConfirm("Go on anyway?",r.error.message,anyway||"Go on"))return null;r=await supabaseClient.rpc(fn,{...args,p_force:true});}
      if(r.error)throw r.error;return r.data??{};
    }
    byId("dayOffRequestForm").addEventListener("submit",async e=>{
      e.preventDefault();const adm=currentProfile?.role==="platform_admin",t=lvType(),a=byId("dayOffDate").value,b=byId("leaveTo").value||a;if(!t||!a)return;
      if(adm&&!byId("leavePerson").value){toast("Choose a person.","error");return;}
      const btn=byId("dayOffSubmitButton"),file=byId("leaveNoteFile").files[0]||null;setButtonBusy(btn,true,"Sending…");
      try{const pre=file?await prepareDocFile(file):null;
        const d=await leaveCall("request_leave",{p_type:t.id,p_from:a,p_to:b,p_reason:byId("dayOffReason").value.trim()||null,p_person:adm?byId("leavePerson").value:null,p_force:false,p_dry:false},"Add anyway");if(!d)return;
        let noteErr=null;if(pre)try{await sendLeaveNote(d.id,adm?byId("leavePerson").value:currentProfile.id,pre);}catch(err){noteErr=err;}
        byId("dayOffRequestForm").reset();byId("leaveCheck").classList.add("hidden");await loadDayOffPage();
        if(noteErr)toast(`${T("The leave was saved, but the doctor's note was not:")} ${T(noteErr.message)}`,"warning");
        else toast(d.status==="approved"?"Leave approved.":d.note_due&&!pre?"Request sent. Add the doctor's note when you have it.":"Request sent.");
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(btn,false);}
    });
    async function sendLeaveNote(id,person,pre){
      const path=`${person}/${crypto.randomUUID()}.${pre.ext}`,up=await supabaseClient.storage.from(LEAVE_BUCKET).upload(path,pre.blob,{upsert:false,contentType:pre.type});if(up.error)throw up.error;
      const r=await supabaseClient.rpc("attach_leave_note",{p_id:id,p_path:path});if(r.error){Promise.resolve(supabaseClient.storage.from(LEAVE_BUCKET).remove([path])).catch(()=>{});throw r.error;}
    }
    // ---- Deciding ----
    async function loadDayOffQueue(){
      const e=escapeHtml,r=await supabaseClient.rpc("leave_page",{p_kind:"decide",p_when:"all",p_search:"",p_offset:dayOffUI.qPage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{},rows=d.rows||[];
      if(!rows.length&&dayOffUI.qPage>0){dayOffUI.qPage=Math.max(0,Math.ceil((d.total||0)/PG_SIZE)-1);return loadDayOffQueue();}
      byId("supervisorDayOffQueue").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Person</th><th>Leave</th><th>Dates</th><th>Reason</th><th>Decision</th></tr></thead><tbody>${rows.map(x=>`<tr data-record="${e(x.id)}"><td><strong>${e(x.person)}</strong><div class="metric-note"><span>Asked on</span> ${lvSpan(x.created)}</div></td><td><div class="leave-cell">${e(lvName(x))}${x.left==null?"":`<div class="metric-note"><span>${Number(x.left)} left if approved</span></div>`}</div></td>
        <td><div class="leave-cell">${lvSpan(x.from,x.to)}<div class="metric-note">${lvDays(x.days)}</div>${x.others?`<div class="metric-note leave-warn"><span>Also off:</span> ${x.others.map(n=>`<bdi>${e(n)}</bdi>`).join(ttSep())}</div>`:""}</div></td><td><div class="leave-cell"><span dir="auto">${e(x.reason||"—")}</span>${lvNoteCell(x)}</div></td>
        <td><button class="action-btn" data-dayoff-decision="approve" data-dayoff-id="${e(x.id)}">Approve</button> <button class="action-btn danger" data-dayoff-decision="reject" data-dayoff-id="${e(x.id)}">Reject</button>${x.to_admin?'<div class="metric-note">After you approve, it goes to the administrator.</div>':x.status==="pending_admin"&&x.decided_by?`<div class="metric-note"><span>Approved by</span> <bdi>${e(x.decided_by)}</bdi></div>`:""}${rqSlot("day_off",x.id)}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No leave requests are waiting for you.</div>';
      pgRender("dayOffQueuePager","dayoffq",Number(d.total||0),dayOffUI.qPage,dir=>{dayOffUI.qPage=Math.max(0,dayOffUI.qPage+dir);loadDayOffQueue().catch(err=>toast(err.message,"error"));});
    }
    function lvNoteCell(x){
      if(x.note_path)return `<div><button type="button" class="link-btn" data-lv="note" data-path="${escapeHtml(x.note_path)}">Doctor's note</button></div>`;
      if(!x.note_due||x.status==="rejected"||x.status==="cancelled")return "";const late=x.note_due<todayISO();
      return `<div class="metric-note${late?" leave-warn":""}"><span>${late?"Doctor's note missing since":"Doctor's note until"}</span> ${lvSpan(x.note_due)}</div>`;
    }
    async function decideLeave(btn,id,approve,changing){
      const picked=await askNote(approve?"Approve this leave?":"Reject this leave?",changing?"This changes the earlier decision. The person and the supervisor are told.":"The person will be notified.",{okLabel:approve?"Approve":"Reject",placeholder:changing?"Reason *":"Optional note",danger:!approve,required:!!changing});
      if(!picked)return;
      setButtonBusy(btn,true,"Saving…");
      try{const d=await leaveCall("decide_leave",{p_id:id,p_approve:approve,p_note:picked.note||null,p_force:false},"Approve anyway");if(!d)return;await loadDayOffPage();toast(d.status==="pending_admin"?"Approved. It now goes to the administrator.":d.status==="approved"?"Leave approved.":"Leave rejected.");}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(btn,false);}
    }
    byId("supervisorDayOffQueue").addEventListener("click",ev=>{const b=ev.target.closest("[data-dayoff-decision]");if(b)decideLeave(b,b.dataset.dayoffId,b.dataset.dayoffDecision==="approve",false);});
    // ---- Records ----
    async function loadDayOffCalendar(){
      const e=escapeHtml,role=currentProfile?.role,isMember=role==="member",mine=isMember||(role==="supervisor"&&byId("leaveMine").checked),when=byId("dayOffWhen").value||"upcoming",q=byId("dayOffSearch").value.trim();
      const r=await supabaseClient.rpc("leave_page",{p_kind:mine?"mine":"all",p_when:when,p_search:q,p_offset:dayOffUI.cPage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{},rows=d.rows||[],total=Number(d.total||0);
      if(!rows.length&&dayOffUI.cPage>0){dayOffUI.cPage=Math.max(0,Math.ceil(total/PG_SIZE)-1);return loadDayOffCalendar();}
      byId("dayOffCount").textContent=total?`${total} ${total===1?"record":"records"}`:"";
      byId("dayOffCalendarTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr>${mine?"":"<th>Person</th>"}<th>Leave</th><th>Dates</th><th>Status</th><th>Reason</th><th></th></tr></thead><tbody>${rows.map(x=>{const a=(k,l,c)=>`<button type="button" class="link-btn${c||""}" data-lv="${k}" data-id="${e(x.id)}">${l}</button>`,acts=[];
        if(x.note_due&&!x.note_path&&x.person_id===currentProfile.id&&x.status!=="rejected"&&x.status!=="cancelled")acts.push(a("addnote","Add doctor's note"));
        if(x.can_change)acts.push(a(x.status==="approved"?"unapprove":"approve",x.status==="approved"?"Change to not approved":"Approve instead"));
        if(x.can_dates)acts.push(a("dates","Change dates"));if(x.can_cancel)acts.push(a("cancel",x.status==="approved"?"Cancel leave":"Cancel request"));acts.push(a("log","History"));
        return `<tr data-record="${e(x.id)}">${mine?"":`<td><strong>${e(x.person)}</strong></td>`}<td>${e(lvName(x))}</td><td><div class="leave-cell">${lvSpan(x.from,x.to)}<div class="metric-note">${lvDays(x.days)}</div></div></td><td><div class="leave-cell">${lvTag(x.status)}${x.review_note?`<div class="metric-note" dir="auto">${e(x.review_note)}</div>`:""}${x.status.startsWith("pending")?rqSlot("day_off",x.id):""}</div></td><td><div class="leave-cell"><span dir="auto">${e(x.reason||"—")}</span>${lvNoteCell(x)}</div></td><td class="leave-acts">${acts.join(" ")}</td></tr>`;}).join("")}</tbody></table>`
        :`<div class="admin-empty">${q?"No records match your search.":when==="upcoming"?"No upcoming leave. Choose Past or All to see earlier records.":"No leave records yet."}</div>`;
      pgRender("dayOffCalPager","dayoffc",total,dayOffUI.cPage,dir=>{dayOffUI.cPage=Math.max(0,dayOffUI.cPage+dir);loadDayOffCalendar().catch(err=>toast(err.message,"error"));});
    }
    const LV_LOG={asked:"Asked",added:"Added by the administrator",approved_auto:"Approved without a decision (this type needs none)",supervisor_ok:"Approved by the supervisor, sent to the administrator",approved:"Approved",rejected:"Not approved",changed_approved:"Decision changed to approved",changed_rejected:"Decision changed to not approved",cancelled:"Cancelled",dates:"Dates changed",note_added:"Doctor's note added"};
    async function openLeaveNote(path,btn){const w=window.open("","_blank");setButtonBusy(btn,true,"Opening…");const r=await supabaseClient.storage.from(LEAVE_BUCKET).createSignedUrl(path,300);setButtonBusy(btn,false);
      if(r.error||!r.data?.signedUrl){w?.close();toast(r.error?.message||"The file could not be opened.","error");return;}if(w){w.opener=null;w.location=r.data.signedUrl;}else location.href=r.data.signedUrl;}
    async function leaveAction(b){
      const e=escapeHtml,id=b.dataset.id,k=b.dataset.lv,adm=currentProfile?.role==="platform_admin",done=async m=>{await loadDayOffPage();toast(m);};
      if(k==="note")return openLeaveNote(b.dataset.path,b);
      if(k==="approve"||k==="unapprove")return decideLeave(b,id,k==="approve",true);
      if(k==="log"){const r=await supabaseClient.rpc("leave_history",{p_id:id});if(r.error)throw r.error;
        return openDialog(`<h2 style="margin:0 0 8px;font-size:17px">Leave history</h2><ul class="hr-hist">${(r.data||[]).map(l=>`<li><span class="hr-when" dir="ltr">${e(fmtStamp(l.at).slice(0,10))}</span><div><strong>${LV_LOG[l.action]||e(l.action)}</strong>${l.by?` <span class="fine">· <bdi>${e(l.by)}</bdi></span>`:""}${l.note?`<div dir="auto">${e(l.note)}</div>`:""}</div></li>`).join("")}</ul><div class="admin-actions" style="margin-top:12px"><button type="button" class="action-btn secondary" data-x>Close</button></div>`,(d,f)=>d.querySelector("[data-x]").addEventListener("click",()=>f(null)));}
      if(k==="cancel"){let note=null;if(adm){const p=await askNote("Cancel this leave?","The person and the supervisor are told, and the days go back to the balance.",{okLabel:"Cancel leave",placeholder:"Reason *",danger:true,required:true});if(!p)return;note=p.note;}
        else if(!await askConfirm("Cancel this leave?","The days go back to your balance, and your supervisor is told.","Yes, cancel it",true))return;
        setButtonBusy(b,true,"Saving…");try{const d=await leaveCall("cancel_leave",{p_id:id,p_note:note||null,p_force:false});if(d)await done("Leave cancelled.");}finally{setButtonBusy(b,false);}return;}
      if(k==="dates"){const cell=b.closest("tr").querySelector("bdi[dir=ltr]").textContent.split(" – "),out=await openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">Change dates</h2><div><label for="lcFrom">First day *</label><input id="lcFrom" type="date" value="${e(cell[0])}"></div><div><label for="lcTo">Last day *</label><input id="lcTo" type="date" value="${e(cell[1]||cell[0])}"></div><div class="wide"><label for="lcNote">Reason *</label><input id="lcNote" maxlength="300" dir="auto" placeholder="For example: came back early"></div>${hrFoot("Save dates")}</div>`,(d,f)=>{
          d.querySelector("[data-cancel]").addEventListener("click",()=>f(null));d.querySelector("[data-ok]").addEventListener("click",()=>{const v=x=>d.querySelector(x).value.trim();if(!v("#lcFrom")||!v("#lcTo")||v("#lcTo")<v("#lcFrom"))return hrFail(d,"Choose the first and the last day.");if(!v("#lcNote"))return hrFail(d,"Write a short reason for the change.");f({a:v("#lcFrom"),b:v("#lcTo"),n:v("#lcNote")});});});
        if(!out)return;const d=await leaveCall("admin_change_leave_dates",{p_id:id,p_from:out.a,p_to:out.b,p_note:out.n,p_force:false});if(d)await done("Dates changed.");return;}
      if(k==="addnote"){const f=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Add doctor's note</h2><div><label for="lnFile">Photo or PDF *</label><input id="lnFile" type="file" accept="image/*,application/pdf"></div>${hrFoot("Send")}</div>`,(d,fin)=>{d.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
          d.querySelector("[data-ok]").addEventListener("click",async()=>{setButtonBusy(d.querySelector("[data-ok]"),true,"Uploading…");try{await sendLeaveNote(id,currentProfile.id,await prepareDocFile(d.querySelector("#lnFile").files[0]));fin(true);}catch(err){hrFail(d,err.message);}});});
        if(f)await done("Doctor's note added.");}
    }
    ["dayOffCalendarTable","supervisorDayOffQueue"].forEach(h=>byId(h).addEventListener("click",ev=>{const b=ev.target.closest("[data-lv]");if(b)Promise.resolve(leaveAction(b)).catch(err=>toast(err.message,"error"));}));
    byId("dayOffWhen").addEventListener("change",()=>{dayOffUI.cPage=0;loadDayOffCalendar().catch(e=>toast(e.message,"error"));});
    byId("leaveMine").addEventListener("change",()=>{dayOffUI.cPage=0;loadDayOffCalendar().catch(e=>toast(e.message,"error"));});
    byId("dayOffSearch").addEventListener("input",debounce(()=>{dayOffUI.cPage=0;loadDayOffCalendar().catch(e=>toast(e.message,"error"));},350));
    byId("refreshDayOffQueueButton").addEventListener("click",()=>loadDayOffPage().catch(e=>toast(e.message,"error")));
    byId("refreshDayOffCalendarButton").addEventListener("click",()=>loadDayOffPage().catch(e=>toast(e.message,"error")));
    // ---- Balances ----
    async function loadLeaveBalances(){
      if(currentProfile?.role==="member")return;const r=await supabaseClient.rpc("leave_balances");if(r.error)throw r.error;lv.bal=r.data||{types:[],people:[]};renderLeaveBalances();
    }
    function renderLeaveBalances(){
      const e=escapeHtml,adm=currentProfile?.role==="platform_admin",q=arNorm(byId("leaveBalQ").value.trim()),B=lv.bal||{types:[],people:[]},rows=B.people.filter(p=>!q||arNorm(p.name).includes(q));
      byId("leaveBalTable").innerHTML=!B.types.length?'<div class="admin-empty">No leave type has a yearly balance.</div>':rows.length?`<table class="admin-table"><thead><tr><th>Person</th>${B.types.map(t=>`<th>${e(lvName(t))}</th>`).join("")}</tr></thead><tbody>${rows.map(p=>`<tr><td><div class="person-cell">${miniAvatar({...p,full_name:p.name})}<div><strong>${e(p.name)}</strong>${p.role==="supervisor"?'<div class="metric-note">Supervisor</div>':""}${adm&&!p.start_date?'<div class="metric-note leave-warn">No start date</div>':""}</div></div></td>${B.types.map(t=>{const b=p.balances[t.id];if(!b)return "<td>—</td>";const x=[`<span>${Number(b.yearly)} a year</span>${b.personal?" ★":""}`,`<span>${Number(b.used)} used</span>`];if(Number(b.carried))x.push(`<span>${Number(b.carried)} from last year</span>`);if(Number(b.pending))x.push(`<span>${Number(b.pending)} waiting</span>`);
        return `<td><div class="leave-cell"><strong>${lvLeft(b.left)}</strong><div class="metric-note">${x.join(" · ")}</div>${adm?`<button type="button" class="link-btn" data-lvb="${e(p.id)}" data-type="${e(t.id)}">Change</button>`:""}</div></td>`;}).join("")}</tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No one matches.</div>';
    }
    async function openLeaveBalance(pid,tid){
      const e=escapeHtml,p=lv.bal.people.find(x=>x.id===pid),t=lv.bal.types.find(x=>x.id===tid);let changed=false;
      for(;;){const r=await supabaseClient.rpc("admin_leave_person",{p_person:pid,p_type:tid});if(r.error){toast(r.error.message,"error");break;}const d=r.data,b=d.balance;
        const act=await openDialog(`<div class="fin-file"><h2 style="margin:0;font-size:17px"><bdi>${e(p.name)}</bdi> · <bdi>${e(lvName(t))}</bdi></h2>
          <div class="stage8-grid person-grid" style="margin-top:12px"><div class="stage8-stat"><small>Left now</small><strong>${Number(b.left)}</strong></div>${b.opening!=null?`<div class="stage8-stat"><small>You wrote on ${e(b.opening_on)}</small><strong>${Number(b.opening)}</strong></div>`:`<div class="stage8-stat"><small>This year</small><strong>${Number(b.granted)}</strong></div>`}<div class="stage8-stat"><small>From last year</small><strong>${Number(b.carried)}</strong></div><div class="stage8-stat"><small>Changed by hand</small><strong dir="ltr">${Number(b.adjusted)>0?"+":""}${Number(b.adjusted)}</strong></div><div class="stage8-stat"><small>Used</small><strong>${Number(b.used)}</strong></div><div class="stage8-stat"><small>Waiting</small><strong>${Number(b.pending)}</strong></div></div>
          <section class="fin-sec"><div class="fin-sec-h"><h3>Set what is left now</h3></div><p class="fine" style="margin:0 0 8px">Use this once to start: write the days this person really has left today. Zyara counts on from there. Leave already taken is not counted again.</p><div class="leave-inline"><input id="lbLeft" type="number" min="0" max="366" step="1" aria-label="Days left now" placeholder="${Number(b.left)}"><button type="button" class="action-btn" data-a="left">Set</button></div></section>
          <section class="fin-sec"><div class="fin-sec-h"><h3>Days a year for this person</h3></div><p class="fine" style="margin:0 0 8px"><span>Empty means the usual number:</span> ${Number(b.yearly&&d.personal==null?b.yearly:d.standard)}</p><div class="leave-inline"><input id="lbYear" type="number" min="0" max="366" step="1" aria-label="Days a year for this person" value="${d.personal==null?"":Number(d.personal)}"><button type="button" class="action-btn" data-a="yearly">Save</button></div></section>
          <section class="fin-sec"><div class="fin-sec-h"><h3>Add or take away days</h3></div><div class="leave-inline"><input id="lbAdj" type="number" min="-366" max="366" step="1" aria-label="Days to add or take away" placeholder="+2 / -1" dir="ltr"><input id="lbWhy" maxlength="300" dir="auto" aria-label="Reason" placeholder="Reason *"><button type="button" class="action-btn" data-a="adjust">Save</button></div></section>
          ${d.changes.length?`<section class="fin-sec"><div class="fin-sec-h"><h3>Changes</h3></div><ul class="hr-hist">${d.changes.map(c=>`<li><span class="hr-when" dir="ltr">${e(c.date)}</span><div>${c.kind?`<strong>${c.kind==="set"?"Set by hand":"From last year"}</strong>: ${Number(c.days)}`:`<strong dir="ltr">${Number(c.days)>0?"+":""}${Number(c.days)}</strong> <span class="fine" dir="ltr">(${Number(c.year)})</span>`}${c.reason?` <span dir="auto">${e(c.reason)}</span>`:""}${c.id?` <button type="button" class="link-btn" data-a="undo" data-id="${e(c.id)}">Undo</button>`:""}</div></li>`).join("")}</ul></section>`:""}
          <p class="hidden" data-err role="alert" style="color:var(--badfg)"></p><div class="admin-actions" style="margin-top:12px"><button type="button" class="action-btn secondary" data-a="close">Close</button></div></div>`,(dlg,f)=>{dlg.style.maxWidth="620px";dlg.style.width="94%";
            dlg.addEventListener("click",ev=>{const x=ev.target.closest("[data-a]");if(!x)return;const a=x.dataset.a,v=s=>dlg.querySelector(s).value.trim(),bad=m=>{const q=dlg.querySelector("[data-err]");q.textContent=T(m);q.classList.remove("hidden");},whole=s=>/^-?[0-9]{1,3}$/.test(s);
              if(a==="close")return f(null);if(a==="undo")return f({a,id:x.dataset.id});
              if(a==="left"){if(!whole(v("#lbLeft"))||Number(v("#lbLeft"))<0)return bad("Enter a number of days between 0 and 366.");return f({a,d:Number(v("#lbLeft"))});}
              if(a==="yearly"){if(v("#lbYear")&&(!whole(v("#lbYear"))||Number(v("#lbYear"))<0))return bad("Enter a number of days between 0 and 366.");return f({a,d:v("#lbYear")===""?null:Number(v("#lbYear"))});}
              const n=v("#lbAdj").replace("+","");if(!whole(n)||!Number(n))return bad("Enter how many days to add or take away.");if(!v("#lbWhy"))return bad("A reason is required");f({a,d:Number(n),r:v("#lbWhy")});});});
        if(!act)break;const x=await supabaseClient.rpc("admin_set_leave_person",{p_person:pid,p_type:tid,p_action:act.a,p_days:act.d??null,p_reason:act.r||null,p_id:act.id||null});if(x.error)toast(x.error.message,"error");else{changed=true;toast("Saved.");}
      }
      if(changed)await loadLeaveBalances();
    }
    byId("leaveBalQ").addEventListener("input",debounce(renderLeaveBalances,150));
    byId("leaveBalTable").addEventListener("click",ev=>{const b=ev.target.closest("[data-lvb]");if(b)openLeaveBalance(b.dataset.lvb,b.dataset.type).catch(err=>toast(err.message,"error"));});
    // ---- Leave setup: the types and their rules ----
    async function loadLeaveSetup(){
      if(currentProfile?.role!=="platform_admin")return;const r=await supabaseClient.rpc("admin_leave_setup");if(r.error)throw r.error;lv.setup=r.data||{types:[]};renderLeaveSetup();
    }
    function lvSummary(t){const p=[`<span>${t.is_paid?"Paid":"Not paid"}</span>`];
      if(t.uses_balance)p.push(`<span>${Number(t.yearly_days)} a year</span>`,t.carry_over?(t.carry_cap==null?"<span>unused days move to next year</span>":`<span>up to ${Number(t.carry_cap)} move to next year</span>`):"<span>unused days are lost</span>");
      if((t.seniority||[]).length)p.push("<span>more days with years of work</span>");if(t.monthly_cap)p.push(`<span>Up to ${Number(t.monthly_cap)} in one month</span>`);if(t.max_days)p.push(`<span>Up to ${Number(t.max_days)} at a time</span>`);if(t.once_only)p.push("<span>once only</span>");
      if(t.min_months)p.push(`<span>after ${Number(t.min_months)} month(s) of work</span>`);if(t.count_calendar)p.push("<span>Fridays and holidays count too</span>");
      p.push(t.admin_only?"<span>only you can add it</span>":!t.needs_approval?"<span>no approval needed</span>":t.supervisor_max_days==null?"<span>the supervisor decides</span>":Number(t.supervisor_max_days)===0?"<span>you decide after the supervisor</span>":`<span>the supervisor decides up to ${Number(t.supervisor_max_days)} day(s), then you</span>`);
      if(t.note_after_days!=null)p.push(`<span>Doctor's note needed for more than ${Number(t.note_after_days)} day(s)</span>`);return p.join(" · ");}
    function renderLeaveSetup(){
      const e=escapeHtml,S=lv.setup;byId("leaveCutoff").value=S.settings?.same_day_until||"14:00";
      byId("leaveTypeList").innerHTML=S.types.map(t=>`<div class="leave-type${t.is_active?"":" off"}"><div><strong>${e(lvName(t))}</strong>${t.is_active?"":' <span class="status-tag inactive">Switched off</span>'}<div class="metric-note">${lvSummary(t)}</div></div><div class="admin-actions"><button type="button" class="action-btn secondary" data-lt="${e(t.id)}">Edit</button></div></div>`).join("");
    }
    function leaveTypeDialog(t){
      const e=escapeHtml,v=(k,d)=>t?t[k]??"":d??"",num=(k,l,h,d)=>`<div><label for="lt_${k}">${l}</label><input id="lt_${k}" type="number" min="0" max="999" step="1" inputmode="numeric" value="${e(v(k,d))}">${h?`<p class="fine" style="margin:4px 0 0">${h}</p>`:""}</div>`,
        chk=(k,l,h,d)=>`<label class="wide pick pick-plain leave-pick"><input type="checkbox" id="lt_${k}"${(t?t[k]:d)?" checked":""}><span>${l}</span><small>${h||""}</small></label>`,head=x=>`<h3 class="wide leave-h">${x}</h3>`,steps=(t?.seniority||[]).slice();
      const step=(y,d)=>`<div class="leave-inline" data-step><span>After</span><input type="number" min="1" max="50" data-y aria-label="Years of work" value="${y??""}"><span>years:</span><input type="number" min="0" max="366" data-d aria-label="Days a year" value="${d??""}"><span>days a year</span><button type="button" class="link-btn" data-stepx>Remove</button></div>`;
      return openDialog(`<div class="doctor-form leave-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${t?"Edit leave type":"New leave type"}</h2>
        <div><label for="lt_name">Name (English) *</label><input id="lt_name" maxlength="80" dir="ltr" value="${e(v("name"))}"></div><div><label for="lt_name_ar">Name (Arabic)</label><input id="lt_name_ar" maxlength="80" dir="rtl" value="${e(v("name_ar"))}"></div>
        <div><label for="lt_paid">Pay</label><select id="lt_paid"><option value="1"${!t||t.is_paid?" selected":""}>Paid</option><option value="0"${t&&!t.is_paid?" selected":""}>Not paid</option></select><p class="fine" style="margin:4px 0 0">Unpaid days show up in the payroll by themselves.</p></div>
        ${head("Yearly days")}${chk("uses_balance","Each person has a number of days a year","Without this, there is no counting down.",false)}
        <div class="wide doctor-form" data-bal style="padding:0">${num("yearly_days","Days a year *","You can give one person a different number in Leave balances.")}<div><label for="lt_grant_mode">When are they given?</label><select id="lt_grant_mode"><option value="yearly">All in January</option><option value="monthly"${t?.grant_mode==="monthly"?" selected":""}>A part each month</option></select></div>
          ${chk("prorate_first_year","New people get a share for the part of the year they work","",true)}<div class="wide"><label>More days with years of work</label><div data-steps>${steps.map(s=>step(s.years,s.days)).join("")}</div><button type="button" class="link-btn" data-stepadd>+ Add a step</button></div>
          ${chk("carry_over","Unused days move to the next year","",true)}${num("carry_cap","Most days that can move","Empty means all of them.")}</div>
        ${head("Limits")}${num("monthly_cap","Most days in one month","Empty means no limit.")}${num("max_days","Most days at a time","Empty means no limit.")}${num("min_months","Months of work before it opens","0 means from the first day.",0)}${num("min_notice_days","Days to ask before","0 means the same day is fine.",0)}${num("past_days","Days it can be asked late","For example 3 for sick leave: ask up to 3 days after it started.",0)}
        ${chk("count_calendar","Count Fridays and holidays too","Usual for maternity leave.",false)}${chk("once_only","Can be taken only once","For example marriage leave.",false)}
        ${head("Approval")}${chk("needs_approval","Needs approval","",true)}${num("supervisor_max_days","Days the supervisor can approve alone","Longer leave then goes to you. Empty means any length, 0 means always you.",3)}${chk("admin_only","Only the administrator can add it","Members do not see it in their form.",false)}
        ${head("Doctor's note")}${num("note_after_days","Needed when longer than (days)","Empty means never. 0 means always.")}${num("note_within_days","Days to send it after the leave","The person and the supervisor get one reminder if it is missing.",3)}
        ${chk("is_active","In use","Switched off: nobody can ask for it, old records stay.",true)}${hrFoot("Save leave type")}${t&&!Number(t.used)?'<div class="wide"><button type="button" class="link-btn" data-del>Delete this leave type</button></div>':""}</div>`,(d,fin)=>{d.style.maxWidth="680px";d.style.width="94%";
        const g=k=>d.querySelector("#lt_"+k),sync=()=>{d.querySelector("[data-bal]").classList.toggle("hidden",!g("uses_balance").checked);g("carry_cap").disabled=!g("carry_over").checked;g("supervisor_max_days").disabled=!g("needs_approval").checked||g("admin_only").checked;};sync();d.addEventListener("change",sync);
        d.querySelector("[data-stepadd]").addEventListener("click",()=>d.querySelector("[data-steps]").insertAdjacentHTML("beforeend",step()));
        d.addEventListener("click",ev=>{const x=ev.target.closest("[data-stepx]");if(x)x.closest("[data-step]").remove();});
        d.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
        d.querySelector("[data-del]")?.addEventListener("click",async()=>{if(!await askConfirm("Delete this leave type?","It was never used, so nothing else is lost.","Delete",true))return;const r=await supabaseClient.rpc("admin_delete_leave_type",{p_id:t.id});if(r.error)return hrFail(d,r.error.message);toast("Deleted.");fin(true);});
        d.querySelector("[data-ok]").addEventListener("click",async()=>{const data={is_paid:g("paid").value==="1",grant_mode:g("grant_mode").value,seniority:[...d.querySelectorAll("[data-step]")].map(s=>({years:s.querySelector("[data-y]").value,days:s.querySelector("[data-d]").value})).filter(s=>s.years!==""&&s.days!=="")};
          ["name","name_ar","yearly_days","carry_cap","monthly_cap","max_days","min_months","min_notice_days","past_days","supervisor_max_days","note_after_days","note_within_days"].forEach(k=>data[k]=g(k).value.trim());["uses_balance","prorate_first_year","carry_over","count_calendar","once_only","needs_approval","admin_only","is_active"].forEach(k=>data[k]=g(k).checked);
          if(!data.name)return hrFail(d,"Write a name for this leave.");if(data.uses_balance&&!(Number(data.yearly_days)>0))return hrFail(d,"Write how many days a year.");
          if([...d.querySelectorAll("input[type=number]")].some(i=>i.value!==""&&!/^[0-9]{1,3}$/.test(i.value)))return hrFail(d,"Use whole numbers of days.");
          setButtonBusy(d.querySelector("[data-ok]"),true,"Saving…");const r=await supabaseClient.rpc("admin_save_leave_type",{p_id:t?.id||null,p_data:data});if(r.error)return hrFail(d,r.error.message);toast("Leave type saved.");fin(true);});});
    }
    const leaveSaved=async ok=>{if(ok){await loadLeaveSetup();loadLeaveHome().catch(()=>null);}};
    byId("leaveTypeAdd").addEventListener("click",()=>leaveTypeDialog(null).then(leaveSaved).catch(err=>toast(err.message,"error")));
    byId("leaveTypeList").addEventListener("click",ev=>{const b=ev.target.closest("[data-lt]");if(b)leaveTypeDialog(lv.setup.types.find(t=>t.id===b.dataset.lt)).then(leaveSaved).catch(err=>toast(err.message,"error"));});
    byId("leaveCutoff").addEventListener("change",async()=>{const v=byId("leaveCutoff").value;if(!v)return;const r=await supabaseClient.rpc("admin_save_leave_settings",{p_same_day_until:v});toast(r.error?r.error.message:"Saved.",r.error?"error":"success");});
    // ---- Leave calendar: one month, who is off, holidays and blocked dates ----
    const lc={month:null,data:null,day:null,seq:0};
    async function loadLeaveCalendar(){
      const staff=currentProfile?.role!=="member",sel=byId("lcTeam");sel.classList.toggle("hidden",!staff);
      if(staff){await loadScopeLists();const cur=sel.value;sel.innerHTML='<option value="">All teams</option>'+scopeData.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if([...sel.options].some(o=>o.value===cur))sel.value=cur;}
      if(!lc.month)lc.month=todayISO().slice(0,7)+"-01";
      const [y,m]=lc.month.split("-").map(Number),last=`${lc.month.slice(0,8)}${String(new Date(y,m,0).getDate()).padStart(2,"0")}`,seq=++lc.seq;
      const r=await supabaseClient.rpc("leave_calendar",{p_from:lc.month,p_to:last,p_team:staff?(sel.value||null):null});if(seq!==lc.seq)return;if(r.error)throw r.error;
      lc.data={...(r.data||{}),last};if(!lc.day||lc.day<lc.month||lc.day>last)lc.day=todayISO()>=lc.month&&todayISO()<=last?todayISO():lc.month;renderLeaveCalendar();
    }
    function renderLeaveCalendar(){
      const e=escapeHtml,d=lc.data;if(!d)return;const L=d.leaves||[],H=d.holidays||[],B=d.blocks||[],off=new Set(d.off||[]),on=(x,day)=>x.from<=day&&x.to>=day,ar=getLang()==="ar";
      byId("lcTitle").textContent=finMonthLabel(lc.month);
      // The week starts on Saturday, like the work week.
      const lead=(new Date(lc.month+"T12:00:00").getDay()+1)%7,n=Number(d.last.slice(8)),names=ar?["سبت","أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة"]:["Sat","Sun","Mon","Tue","Wed","Thu","Fri"];
      let h=names.map(x=>`<div class="lc-h">${x}</div>`).join("")+'<div class="lc-pad"></div>'.repeat(lead);
      for(let i=1;i<=n;i++){const day=lc.month.slice(0,8)+String(i).padStart(2,"0"),who=L.filter(x=>on(x,day)),hol=H.find(x=>on(x,day)),blk=B.find(x=>on(x,day));
        h+=`<button type="button" class="lc-d${off.has(day)?" off":""}${blk?" blk":""}${day===todayISO()?" today":""}${day===lc.day?" sel":""}" data-lcd="${day}" aria-pressed="${day===lc.day}" aria-label="${e(`${day}: ${who.length} ${T("people off")}`)}"><b>${i}</b>${hol?`<span class="lc-hol">${e(hol.name)}</span>`:""}${off.has(day)?"":who.slice(0,2).map(x=>`<span class="lc-n${x.waiting?" wait":""}"><bdi>${e(x.person.split(" ")[0])}</bdi></span>`).join("")+(who.length>2?`<span class="lc-n more" dir="ltr">+${who.length-2}</span>`:"")+(who.length?`<i class="lc-c">${who.length}</i>`:"")}</button>`;}
      byId("lcGrid").innerHTML=h;
      const day=lc.day,who=L.filter(x=>on(x,day)),hol=H.filter(x=>on(x,day)),blk=B.filter(x=>on(x,day));
      byId("lcDay").innerHTML=`<h3 style="margin:0 0 6px;font-size:15px"><bdi dir="ltr">${e(day)}</bdi></h3>${hol.map(x=>`<p style="margin:0 0 6px"><span class="status-tag active">Holiday</span> <span dir="auto">${e(x.name)}</span></p>`).join("")}${blk.map(x=>`<p style="margin:0 0 6px"><span class="status-tag suspended">No leave</span> <span dir="auto">${e(x.name)}</span>${x.team?` · <bdi>${e(x.team)}</bdi>`:""}</p>`).join("")}
        ${who.length?`<ul class="hr-hist">${who.map(x=>`<li><div><strong><bdi>${e(x.person)}</bdi></strong> · ${e(lvName(x))} · ${lvSpan(x.from,x.to)}${x.waiting?' <span class="status-tag pending">Waiting</span>':""}</div></li>`).join("")}</ul>`:`<p class="fine" style="margin:0">${off.has(day)?"Nobody works on this day.":"Nobody is off on this day."}</p>`}`;
    }
    function lcMove(n){const [y,m]=lc.month.split("-").map(Number),d=new Date(y,m-1+n,1);lc.month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-01`;loadLeaveCalendar().catch(e=>toast(e.message,"error"));}
    byId("lcPrev").addEventListener("click",()=>lcMove(-1));byId("lcNext").addEventListener("click",()=>lcMove(1));
    byId("lcToday").addEventListener("click",()=>{lc.month=todayISO().slice(0,7)+"-01";lc.day=todayISO();loadLeaveCalendar().catch(e=>toast(e.message,"error"));});
    byId("lcTeam").addEventListener("change",()=>loadLeaveCalendar().catch(e=>toast(e.message,"error")));
    byId("lcGrid").addEventListener("click",ev=>{const b=ev.target.closest("[data-lcd]");if(b){lc.day=b.dataset.lcd;renderLeaveCalendar();byId("lcGrid").querySelector(`[data-lcd="${lc.day}"]`)?.focus();}});
    // ---- Blocked dates (Leave setup) ----
    async function loadLeaveBlocks(){
      const e=escapeHtml,r=await supabaseClient.rpc("admin_leave_blocks");if(r.error)throw r.error;const rows=Array.isArray(r.data)?r.data:[];
      byId("leaveBlockList").innerHTML=rows.length?rows.map(k=>`<div class="leave-type"><div><strong dir="auto">${e(k.name)}</strong><div class="metric-note">${lvSpan(k.from,k.to)} · ${k.team?`<bdi>${e(k.team)}</bdi>`:"<span>All teams</span>"}</div></div><button type="button" class="link-btn" data-lkdel="${e(k.id)}">Delete</button></div>`).join(""):'<p class="fine">No blocked dates.</p>';
      await loadScopeLists();byId("lkTeam").innerHTML='<option value="">All teams</option>'+scopeData.teams.map(t=>`<option value="${e(t.id)}">${e(t.name)}</option>`).join("");
    }
    byId("leaveBlockForm").addEventListener("submit",async ev=>{ev.preventDefault();const b=ev.submitter||byId("leaveBlockForm").querySelector("button"),v=id=>byId(id).value.trim();
      if(v("lkTo")<v("lkFrom")){toast("Choose the first and the last day.","error");return;}setButtonBusy(b,true,"Saving…");
      try{const r=await supabaseClient.rpc("admin_add_leave_block",{p_name:v("lkName"),p_from:v("lkFrom"),p_to:v("lkTo"),p_team:v("lkTeam")||null});if(r.error)throw r.error;byId("leaveBlockForm").reset();await loadLeaveBlocks();
        if(Number(r.data))toast(`Saved. Leaves already on these dates: ${Number(r.data)}. They stay as they are.`,"warning");else toast("Saved.");}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("lkFrom").addEventListener("change",()=>{const a=byId("lkFrom").value,b=byId("lkTo");b.min=a;if(!b.value||b.value<a)b.value=a;});
    byId("leaveBlockList").addEventListener("click",async ev=>{const b=ev.target.closest("[data-lkdel]");if(!b||!await askConfirm("Delete these blocked dates?","People can ask for leave on them again.","Delete",true))return;const r=await supabaseClient.rpc("admin_delete_leave_block",{p_id:b.dataset.lkdel});if(r.error)toast(r.error.message,"error");else loadLeaveBlocks().catch(()=>null);});
    // ---- Yearly report ----
    function leaveReportSheets(d){
      const nm=t=>lvName(t),bal=d.types.filter(t=>t.uses_balance),rest=d.types.filter(t=>!t.uses_balance),n=v=>Number(v||0);
      const head=["Name","Code","Role","Start date"].map(T);bal.forEach(t=>["Given this year","From last year","Changed by hand","Used","Left"].forEach(k=>head.push(`${nm(t)} · ${T(k)}`)));rest.forEach(t=>head.push(nm(t)));head.push(T("All leave days"),T("Unpaid days"));
      const people=d.people.map(p=>{const row=[p.name,p.code||"",T(p.role==="supervisor"?"Supervisor":"Member"),p.start_date||""];bal.forEach(t=>{const b=p.balances[t.id]||{};row.push(n(b.granted)+n(b.opening),n(b.carried),n(b.adjusted),n(b.used),n(b.left));});rest.forEach(t=>row.push(n(p.days[t.id])));
        row.push(d.types.reduce((s,t)=>s+n(p.days[t.id]),0),d.types.filter(t=>!t.is_paid).reduce((s,t)=>s+n(p.days[t.id]),0));return row;});
      const list=[["Name","Leave","First day","Last day","Days","Pay","Reason","Doctor's note","Approved by"].map(T),...d.leaves.map(l=>[l.person,lvName(l),l.from,l.to,n(l.days),T(l.paid?"Paid":"Not paid"),l.reason||"",l.note?T("Yes"):"",l.decided_by||""])];
      return {people:[head,...people],list};
    }
    byId("leaveReportBtn").addEventListener("click",async ev=>{const b=ev.currentTarget,y=Number(byId("leaveReportYear").value);setButtonBusy(b,true,"Preparing…");
      try{const r=await supabaseClient.rpc("admin_leave_report",{p_year:y});if(r.error)throw r.error;const X=await ensureXLSX();if(!X)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        const s=leaveReportSheets(r.data),wb=X.utils.book_new(),add=(rows,name)=>{const ws=X.utils.aoa_to_sheet(rows);ws["!cols"]=rows[0].map((h,i)=>({wch:Math.min(40,Math.max(10,...rows.map(x=>String(x[i]??"").length+2)))}));X.utils.book_append_sheet(wb,ws,name.slice(0,31));};
        if(getLang()==="ar")wb.Workbook={Views:[{RTL:true}]};add(s.people,T("Balances"));add(s.list,T("Leaves"));X.writeFile(wb,`Leave report ${y}.xlsx`);toast("Excel file ready.");}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("leaveReportYear").innerHTML=(()=>{const y=new Date().getFullYear();return [y+1,y,y-1,y-2].filter(x=>x>=2026).map(x=>`<option${x===y?" selected":""}>${x}</option>`).join("");})();
