    // Shows temporary passwords once, with copy and download, so they are not lost.
    function showPasswordResults(host,rows,title){
      const okRows=rows.filter(r=>r.ok);
      host.classList.remove("hidden");
      host.innerHTML=`<div class="admin-note"><strong>${escapeHtml(title||"Temporary passwords are shown only now.")}</strong> Copy or download them now and give each person theirs. They are not stored and cannot be shown again; if lost, use Reset password. People should change it in My profile after signing in.</div>
        <table class="admin-table" style="margin-top:10px"><thead><tr><th>Name</th><th>Email</th><th>Code</th><th>Temporary password</th><th>Result</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(r.full_name||"")}</td><td><bdi>${escapeHtml(r.email||"")}</bdi></td><td>${escapeHtml(r.member_code||"—")}</td><td>${r.ok?`<code dir="ltr" style="font-size:14px;user-select:all">${escapeHtml(r.password)}</code>`:"—"}</td><td>${r.ok?(r.warning?`<span class="status-tag pending">${escapeHtml(r.warning)}</span>`:'<span class="status-tag active">Done</span>'):`<span class="status-tag suspended">${escapeHtml(r.error||"Failed")}</span>`}</td></tr>`).join("")}</tbody></table>
        <div class="admin-actions" style="margin-top:10px">${okRows.length?'<button type="button" class="action-btn" data-pw-download>Download as file</button> <button type="button" class="action-btn secondary" data-pw-copy>Copy names, emails and passwords</button> ':""}<button type="button" class="action-btn secondary" data-pw-hide>Hide passwords</button></div>`;
      host.querySelector("[data-pw-hide]")?.addEventListener("click",()=>{host.innerHTML="";host.classList.add("hidden");});
      const text=okRows.map(r=>`${r.full_name}\t${r.email}\t${r.password}`).join("\n");
      host.querySelector("[data-pw-copy]")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(text);toast("Copied.");}catch(_){toast("Copy failed. Select the passwords in the table instead.","warning");}});
      host.querySelector("[data-pw-download]")?.addEventListener("click",()=>{
        const csv="﻿Name,Email,Member code,Temporary password\n"+okRows.map(r=>[r.full_name,r.email,r.member_code||"",r.password].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
        const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=`medfield-passwords-${todayISO()}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);});
    }
    async function resetPasswords(ids,label){
      if(!ids.length){toast("No one to reset.","warning");return;}
      if(!await askConfirm("Reset passwords?",`${label}: the current password stops working and a new temporary password is created.`,"Reset",true))return;
      if(!await confirmPassword("Enter your password to reset passwords."))return;
      const {data,error}=await supabaseClient.functions.invoke("admin-reset-passwords",{body:{user_ids:ids}});
      if(error){let msg=error.message;try{const j=await error.context?.json?.();if(j?.error)msg=j.error;}catch(_){}throw new Error(msg);}
      const rows=data?.results||[];showPasswordResults(byId("peopleResetResult"),rows,"New temporary passwords are shown only now.");
      const nowIso=new Date().toISOString();orgData.pwStatus=orgData.pwStatus||{};rows.filter(r=>r.ok&&r.id).forEach(r=>{orgData.pwStatus[r.id]={user_id:r.id,temp_issued_at:nowIso,changed_at:null};});renderPeopleTable();
      byId("peopleResetResult").scrollIntoView?.({behavior:"smooth",block:"start"});
      toast(`${rows.filter(r=>r.ok).length} of ${rows.length} password(s) reset.`);
    }
    byId("peopleTable").addEventListener("click",async e=>{const b=e.target.closest("[data-reset-password]");if(!b)return;
      const p=orgData.profiles.find(x=>x.id===b.dataset.resetPassword);setButtonBusy(b,true,"Resetting…");
      try{await resetPasswords([b.dataset.resetPassword],p?.full_name||"This person");}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("peopleResetAllBtn").addEventListener("click",async()=>{const b=byId("peopleResetAllBtn");
      const ids=[...byId("peopleTable").querySelectorAll("[data-reset-password]")].map(x=>x.dataset.resetPassword);
      setButtonBusy(b,true,"Resetting…");try{await resetPasswords(ids,`${ids.length} people shown in the list`);}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    // ---- Create member accounts (admin): sign-in + profile + team in one step ----
    byId("bulkMemberRole").addEventListener("change",()=>{const sup=byId("bulkMemberRole").value==="supervisor";byId("bulkMemberTeamLabel").textContent=sup?"Team (optional)":"Team *";byId("bulkMemberLinesLabel").textContent=sup?"People * (one per line: Full name, email)":"People * (one per line: Full name, email, member code optional)";});
    function parseMemberLines(text){
      return text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const parts=l.split(/[,\t;]/).map(x=>x.trim()).filter(Boolean);const email=parts.find(x=>x.includes("@"))||"";const rest=parts.filter(x=>x!==email);return {full_name:rest[0]||"",email,member_code:rest[1]||""};});
    }
    byId("bulkMemberForm").addEventListener("submit",async e=>{
      e.preventDefault();const b=byId("bulkMemberButton"),out=byId("bulkMemberResult");
      const role=byId("bulkMemberRole").value==="supervisor"?"supervisor":"member";
      const team=byId("bulkMemberTeam").value,members=parseMemberLines(byId("bulkMemberLines").value);
      if((role==="member"&&!team)||!members.length){toast(role==="member"?"Choose a team and add at least one member.":"Add at least one supervisor.","error");return;}
      const bad=members.filter(m=>!m.full_name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
      if(bad.length){toast(`Check these lines: ${bad.map(m=>m.full_name||m.email||"(empty)").join(", ")}`,"error");return;}
      if(!await askConfirm("Create these accounts?",`${members.length} ${role==="supervisor"?"supervisor":"member"} account(s) will be created${team?` in ${teamLabel(team)}`:""}.`,"Create"))return;
      if(!await confirmPassword("Enter your password to create accounts."))return;
      setButtonBusy(b,true,"Creating…");
      try{
        const {data,error}=await supabaseClient.functions.invoke("admin-create-members",{body:{role,team_id:team||null,members}});
        if(error){let msg=error.message;try{const j=await error.context?.json?.();if(j?.error)msg=j.error;}catch(_){}throw new Error(msg);}
        const rows=data?.results||[],okRows=rows.filter(r=>r.ok);
        showPasswordResults(out,rows);
        if(okRows.length)byId("bulkMemberLines").value=rows.filter(r=>!r.ok).map(r=>`${r.full_name}, ${r.email}`).join("\n");
        toast(`${okRows.length} of ${rows.length} account(s) created.`,okRows.length===rows.length?"success":"warning");
        peopleCache.p=null;await loadOrganizationData();
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    });
    const svUI={page:0};
    async function loadSupervisorReports(withQueue){
      const box=byId("supervisorReportsTable");box.innerHTML='<div class="skel" role="status"><span class="sr-only">Loading reports…</span><i></i><i></i><i></i></div>';
      let rows=[],d={};
      try{
        if(svPreset){const ps=svPreset;svPreset=null;const sdp=await loadScopeLists();const tm=sdp.mta.find(r=>r.member_id===ps.member)?.team_id;if(tm&&byId("svTeam").querySelector(`option[value="${tm}"]`))byId("svTeam").value=tm;else byId("svTeam").value="";
          await fillScope("svTeam","svMember","svTeamField");byId("svMember").value=ps.member;byId("visitsPMode").value="range";byId("visitsPFrom").value=ps.from;byId("visitsPTo").value=ps.to;byId("visitsPMode").dispatchEvent(new Event("sync"));
          byId("visitsPeriod").querySelectorAll("[data-r]").forEach(x=>x.classList.remove("hidden"));byId("visitsPeriod").querySelectorAll("[data-m]").forEach(x=>x.classList.add("hidden"));}
        await fillScope("svTeam","svMember","svTeamField");
        const sd=await loadScopeLists(),member=byId("svMember").value||null,team=byId("svTeam").value||null,mode=byId("visitsPMode").value;
        let from,to;
        {let teams=team?sd.teams.filter(t=>t.id===team):sd.teams;
          if(member){const t=sd.mta.find(r=>r.member_id===member)?.team_id;teams=sd.teams.filter(x=>x.id===t);}
          const p=await resolvePeriod("visits",(teams[0]||sd.teams[0]||{}).id);from=p.from;to=p.to;showPeriodInfo("visits",from,to);}
        byId("svRange").textContent=`${from} → ${to}`;
        const r=await supabaseClient.rpc("reports_page",{p_from:from,p_to:to,p_member_id:member,p_team_id:member?null:team,p_filter:byId("svFilter").value||"all",p_search:byId("svSearch").value.trim(),p_offset:svUI.page*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
        d=r.data||{};rows=Array.isArray(d.rows)?d.rows:[];
        if(!rows.length&&svUI.page>0){svUI.page=Math.max(0,Math.ceil(Number(d.total||0)/PG_SIZE)-1);return loadSupervisorReports(withQueue);}
      }catch(err){box.innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return;}
      byId("tvReports").textContent=Number(d.reports||0);byId("tvDoctors").textContent=Number(d.doctors||0);byId("tvPharmacy").textContent=Number(d.pharmacies||0);
      byId("tvReview").textContent=Number(d.review||0);byId("tvLate").textContent=Number(d.late||0);
      byId("svCount").textContent=Number(d.total||0)?`${Number(d.total)} ${Number(d.total)===1?"report":"reports"}`:"";
      pgRender("svPager","svreports",Number(d.total||0),svUI.page,dir=>{svUI.page=Math.max(0,svUI.page+dir);loadSupervisorReports(false);});
      visitData.reports=rows;
      const html=rows.map(r=>{const canReview=r.status==="submitted";return `<tr><td><bdi dir="ltr">${escapeHtml(r.visit_date)}</bdi></td><td>${escapeHtml(r.member_name||"Member")}</td><td>${escapeHtml(r.member_code||"—")}</td><td>${Number(r.doctors)}</td><td>${Number(r.pharmacies)}</td><td>${statusTag(r.status)}${r.is_late?' <span class="status-tag pending">Late</span>':''}</td><td>${r.submitted_at?new Date(r.submitted_at).toLocaleString():"—"}</td><td><button class="action-btn secondary" data-open-report="${escapeHtml(r.id)}">View</button> ${canReview?`<button class="action-btn" data-review-report="${escapeHtml(r.id)}">Mark reviewed</button>`:""}</td></tr>`;}).join("");
      box.innerHTML=html?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Code</th><th>Doctors</th><th>Pharmacy</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${html}</tbody></table>`:`<div class="admin-empty">${byId("svSearch").value.trim()||byId("svFilter").value!=="all"?"No reports match.":"No daily reports in this period."}</div>`;
    }
    byId("svTeam").addEventListener("change",()=>{svUI.page=0;fillScope("svTeam","svMember","svTeamField").then(()=>loadSupervisorReports(false));});
    byId("svMember").addEventListener("change",()=>{svUI.page=0;loadSupervisorReports(false);});
    byId("svFilter").addEventListener("change",()=>{svUI.page=0;loadSupervisorReports(false);});
    byId("svSearch").addEventListener("input",debounce(()=>{svUI.page=0;loadSupervisorReports(false);},350));
    byId("visitType").addEventListener("change",()=>{byId("visitMissingField").classList.toggle("hidden",byId("visitType").value!=="pharmacy");const doctor=byId("visitType").value==="doctor";byId("visitDoctorField").classList.toggle("hidden",!doctor);byId("visitPharmacyField").classList.toggle("hidden",doctor);byId("visitDoctor").required=doctor;byId("visitLocation").required=doctor&&currentProfile?.role==="member";byId("visitPharmacy").required=!doctor;byId("visitSpecialty").disabled=!doctor;byId("visitLocationField").classList.toggle("hidden",!doctor);byId("visitSpecialtyField").classList.toggle("hidden",!doctor);if(!doctor){byId("visitLocation").value="";byId("visitSpecialty").value="";}fillVisitDoctors();});
    byId("visitDoctor").addEventListener("change",()=>{const opt=byId("visitDoctor").selectedOptions[0];byId("visitSpecialty").value=opt?.dataset.specialty||"";});
    byId("openVisitReportButton").addEventListener("click",()=>openOrLoadVisitReport(true));
    function resetVisitFormKeepLocation(){
      const loc=byId("visitLocation").value,form=byId("visitEntryForm");
      form.reset();mp.picked=[];renderMissingChips();vsPicked=[];renderVisitSampleChips();pendingPick=null;byId("visitType").dispatchEvent(new Event("change"));
      if(loc&&[...byId("visitLocation").options].some(o=>o.value===loc)){byId("visitLocation").value=loc;byId("visitLocation").dispatchEvent(new Event("change"));}
    }
    byId("visitEntryForm").addEventListener("submit",async e=>{
      e.preventDefault();if(!navigator.onLine||!visitData.report){queueVisitFromForm();return;}if(visitData.report.status!=="open")return;const button=byId("addVisitButton");setButtonBusy(button,true,"Saving…");
      try{const samples=collectVisitSamples(),fromPlan=!!pendingPick;
        window.__visitCid=crypto.randomUUID();const rid=await ensureVisitReport(visitData.report.visit_date||byId("visitReportDate").value);const {data:newVisitId,error}=await supabaseClient.rpc("member_add_visit",{p_client_id:window.__visitCid,p_daily_report_id:rid,p_visit_type:byId("visitType").value,p_doctor_id:byId("visitType").value==="doctor"?byId("visitDoctor").value:null,p_doctor_name:null,p_specialty:byId("visitType").value==="doctor"?(byId("visitSpecialty").value.trim()||null):null,p_pharmacy_name:byId("visitType").value==="pharmacy"?byId("visitPharmacy").value.trim():null,p_location_id:byId("visitType").value==="doctor"?(byId("visitLocation").value||null):null,p_notes:byId("visitNotes").value.trim()||null,p_samples:samples});if(error)throw error;
        if(byId("visitType").value==="pharmacy"&&mp.picked.length)await saveMissingFor(newVisitId,mp.picked.slice());
        resetVisitFormKeepLocation();await openOrLoadVisitReport(false);await applyMemberStock();loadMemberWeeklyTarget();if(fromPlan)toast("Visit saved.","success",{actions:[{label:"Back to my plan",run:()=>goPage("plan",["plan","mine"])}]});else showVisitsMessage("Visit saved. Any distributed samples were deducted from your inventory.");
      }catch(err){if(isNetworkError(err)){const has=byId("visitType").value==="doctor"?byId("visitDoctor").value:byId("visitPharmacy").value.trim();if(has)queueVisitFromForm(window.__visitCid);else showVisitsMessage("Connection lost while refreshing. Your visit was saved; reload the report when online.","warning");}else showVisitsMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("submitVisitReportButton").addEventListener("click",async()=>{if(!visitData.report?.id)return;const button=byId("submitVisitReportButton");if(!await askConfirm("Submit this daily report?","You will not be able to add more visits after submission.","Submit"))return;setButtonBusy(button,true,"Submitting…");try{let {data,error}=await supabaseClient.rpc("member_submit_daily_report",{p_daily_report_id:visitData.report.id});if(error&&error.hint==="late_reason"){setButtonBusy(button,false);const why=await askNote("Why is this report late?","The deadline for this report has passed. Your supervisor will read your reason and decide whether to accept it.",{required:true,okLabel:"Submit",placeholder:"For example: no internet on that day"});if(!why)return;setButtonBusy(button,true,"Submitting…");({data,error}=await supabaseClient.rpc("member_submit_daily_report",{p_daily_report_id:visitData.report.id,p_late_reason:why.note}));}if(error)throw error;await openOrLoadVisitReport(false);if(data?.late_review==="pending"){showVisitsMessage("Report submitted. Your supervisor will decide whether to accept the reason it is late.","warning");loadMemberExceptionHistory().catch(()=>null);return;}const alerts=data?.alerts||[];showVisitsMessage(alerts.length?`Report submitted. Supervisor alert: ${alerts.join("; ")}`:"Daily report submitted successfully.",alerts.length?"warning":"success");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(button,false);}});
    byId("refreshVisitReportsButton").addEventListener("click",loadSupervisorReports);
    byId("supervisorReportsTable").addEventListener("click",async e=>{const review=e.target.closest("[data-review-report]");const id=review?.dataset.reviewReport;if(!id)return;
      if(review){const btn=review;setButtonBusy(btn,true,"Saving…");try{const {error}=await supabaseClient.rpc("supervisor_review_daily_report",{p_daily_report_id:id,p_review_note:null});if(error)throw error;await loadSupervisorReports(false);showVisitsMessage("Report marked as reviewed and member notified.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(btn,false);}return;}
    });

    async function loadMemberExceptionHistory(){
      const [exceptions,lateRequests,lateReports]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("member_day_exceptions").select("id,exception_date,exception_type,status,review_note,created_at").eq("member_id",currentProfile.id).order("exception_date",{ascending:false}).order("id",{ascending:false})),
        fetchAllStage8Rows(()=>supabaseClient.from("late_entry_requests").select("id,requested_date,reason,status,review_note,created_at").eq("member_id",currentProfile.id).order("requested_date",{ascending:false}).order("id",{ascending:false})),
        fetchAllStage8Rows(()=>supabaseClient.from("daily_reports").select("id,visit_date,late_reason,late_review,late_review_note,submitted_at").eq("member_id",currentProfile.id).not("late_review","is",null).order("visit_date",{ascending:false}).order("id",{ascending:false}))
      ]);
      const rows=[...(exceptions||[]).map(x=>({...x,kind:x.exception_type.replaceAll("_"," "),date:x.exception_date})),...(lateRequests||[]).map(x=>({...x,kind:"late entry",date:x.requested_date})),...(lateReports||[]).map(x=>({id:x.id,kind:"late report",date:x.visit_date,status:x.late_review,review_note:x.late_review_note,created_at:x.submitted_at}))].sort((a,b)=>b.date.localeCompare(a.date)||String(b.created_at).localeCompare(String(a.created_at)));
      byId("memberExceptionHistory").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Date</th><th>Request</th><th>Status</th><th>Review note</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.kind)}</td><td><span class="status-tag ${x.status==='approved'?'active':x.status==='rejected'?'suspended':'pending'}">${escapeHtml(x.status)}</span>${x.status==='pending'?rqSlot(x.kind==='late entry'?"late_entry":x.kind==='late report'?"late_report":"exception",x.id):""}</td><td>${escapeHtml(x.review_note||"—")}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No attendance or late-entry requests yet.</div>';
    }
    async function loadSupervisorExceptionQueue(){
      const [lateRes,exRes,repRes]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("late_entry_requests").select("id,member_id,requested_date,reason,status,created_at").eq("status","pending").order("created_at",{ascending:true}).order("id",{ascending:true})),
        fetchAllStage8Rows(()=>supabaseClient.from("member_day_exceptions").select("id,member_id,exception_date,exception_type,other_member_id,doctors_visited,reason,status,created_at").eq("status","pending").order("created_at",{ascending:true}).order("id",{ascending:true})),
        fetchAllStage8Rows(()=>supabaseClient.from("daily_reports").select("id,member_id,visit_date,late_reason,submitted_at").eq("late_review","pending").order("submitted_at",{ascending:true}).order("id",{ascending:true}))
      ]);
      const all=[...(lateRes||[]).map(x=>({...x,kind:"late entry",date:x.requested_date})),...(repRes||[]).map(x=>({id:x.id,member_id:x.member_id,kind:"late report",date:x.visit_date,reason:x.late_reason,created_at:x.submitted_at})),...(exRes||[]).map(x=>({...x,kind:x.exception_type.replaceAll("_"," "),date:x.exception_date}))];
      all.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
      const people=await peopleIndex();
      const peopleMap=new Map((people||[]).map(p=>[p.id,p]));
      const name=id=>peopleMap.get(id)?.full_name||"Member";
      byId("supervisorExceptionQueue").innerHTML=all.length?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Request</th><th>Details</th><th>Decision</th></tr></thead><tbody>${all.map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(name(x.member_id))}</td><td>${escapeHtml(x.kind)}</td><td>${escapeHtml(x.reason|| (x.other_member_id?`Other: ${name(x.other_member_id)} · Doctors: ${x.doctors_visited}`:"—"))}${x.kind==='late report'?` <button type="button" class="link-btn" data-open-report="${escapeHtml(x.id)}">Open report</button>`:""}</td><td><button class="action-btn" data-approve-request="${escapeHtml(x.id)}" data-request-kind="${x.kind==='late entry'?'late':x.kind==='late report'?'latereport':'exception'}" data-approve="true">Approve</button> <button class="action-btn danger" data-approve-request="${escapeHtml(x.id)}" data-request-kind="${x.kind==='late entry'?'late':x.kind==='late report'?'latereport':'exception'}" data-approve="false">Reject</button>${rqSlot(x.kind==='late entry'?"late_entry":x.kind==='late report'?"late_report":"exception",x.id)}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No pending attendance or late-entry approvals.</div>';
    }
    byId("exceptionType").addEventListener("change",()=>{const isDouble=byId("exceptionType").value==="double_visit";byId("exceptionOtherMemberField").classList.toggle("hidden",!isDouble);byId("exceptionDoctorCountField").classList.toggle("hidden",!isDouble);byId("exceptionOtherMember").required=isDouble;byId("exceptionDoctorCount").required=isDouble;});
    byId("dayExceptionForm").addEventListener("submit",async e=>{e.preventDefault();const btn=byId("submitExceptionButton");setButtonBusy(btn,true,"Submitting…");try{const isDouble=byId("exceptionType").value==="double_visit";const {error}=await supabaseClient.rpc("member_submit_day_exception",{p_exception_date:byId("exceptionDate").value,p_exception_type:byId("exceptionType").value,p_other_member_id:isDouble?byId("exceptionOtherMember").value:null,p_doctors_visited:isDouble?Number(byId("exceptionDoctorCount").value):null,p_reason:byId("exceptionReason").value.trim()||null});if(error)throw error;byId("dayExceptionForm").reset();byId("exceptionType").dispatchEvent(new Event("change"));await loadMemberExceptionHistory();showVisitsMessage("Day exception submitted for supervisor approval.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(btn,false);}});
    byId("lateEntryForm").addEventListener("submit",async e=>{e.preventDefault();const btn=byId("lateEntryButton");setButtonBusy(btn,true,"Requesting…");try{const {error}=await supabaseClient.rpc("member_request_late_entry",{p_requested_date:byId("lateEntryDate").value,p_reason:byId("lateEntryReason").value.trim()});if(error)throw error;byId("lateEntryForm").reset();await loadMemberExceptionHistory();showVisitsMessage("Late-entry request sent to your supervisor.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(btn,false);}});
    byId("svGoRequests").addEventListener("click",()=>goPage("dayoff"));
    byId("refreshExceptionQueueButton").addEventListener("click",()=>loadSupervisorExceptionQueue().catch(e=>showVisitsMessage(e.message,"error")));
    byId("supervisorExceptionQueue").addEventListener("click",async e=>{const b=e.target.closest("[data-approve-request]");if(!b)return;const picked=await askNote(b.dataset.approve==="true"?"Approve this request?":"Reject this request?","The member will be notified.",{okLabel:b.dataset.approve==="true"?"Approve":"Reject",placeholder:"Optional review note",danger:b.dataset.approve!=="true"});if(!picked)return;const note=picked.note||null;setButtonBusy(b,true,"Saving…");try{const approve=b.dataset.approve==="true",args={p_approve:approve,p_review_note:note};const rk=b.dataset.requestKind,fn=rk==="late"?"supervisor_decide_late_entry":rk==="latereport"?"supervisor_decide_late_report":"supervisor_decide_day_exception";args[rk==="late"?"p_request_id":rk==="latereport"?"p_report_id":"p_exception_id"]=b.dataset.approveRequest;const {error}=await supabaseClient.rpc(fn,args);if(error)throw error;await loadSupervisorExceptionQueue();showVisitsMessage(approve?"Request approved and member notified.":"Request rejected and member notified.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(b,false);}});
    function visitCorrectionDialog(v){return new Promise(resolve=>{
      const dlg=document.createElement("dialog");dlg.style.cssText="background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:22px;max-width:460px;width:92%";
      const isDoc=v.visit_type==="doctor";
      const docs=visitData.doctors.map(d=>`<option value="${escapeHtml(d.id)}" ${d.id===v.doctor_id?"selected":""}>${escapeHtml(d.full_name)}</option>`).join("");
      const locs='<option value="">No location</option>'+visitData.locations.map(l=>`<option value="${escapeHtml(l.id)}" ${l.id===v.location_id?"selected":""}>${locLabel(l)}</option>`).join("");
      dlg.innerHTML=`<form method="dialog" class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Correct visit</h2>${isDoc?`<div><label>Doctor (your assigned doctors)</label><select name="doc" required>${docs}</select></div><div><label>Specialty</label><input name="sp" maxlength="160" value="${escapeHtml(v.specialty_snapshot||"")}"></div>`:`<div><label>Pharmacy name</label><input name="ph" required maxlength="180" value="${escapeHtml(v.pharmacy_name||"")}"></div>`}<div><label>Location</label><select name="loc">${locs}</select></div><div><label>Notes</label><textarea name="nt" maxlength="2000">${escapeHtml(v.notes||"")}</textarea></div><div><label>Samples distributed</label><div data-cv-rows style="display:grid;gap:6px"></div><button type="button" class="action-btn secondary" data-cv-add style="margin-top:6px">+ Add another sample</button></div><p data-cv-err role="alert" class="hidden" style="margin:0;color:var(--badfg)"></p><div class="admin-actions"><button class="action-btn" value="ok">Save correction</button><button class="action-btn secondary" value="cancel" formnovalidate>Cancel</button></div></form>`;
      document.body.appendChild(dlg);
      const had=(visitData.visitSamples||[]).filter(x=>x.visit_id===v.id).map(x=>({product_id:x.product_id,quantity:Number(x.quantity)})),box=dlg.querySelector("[data-cv-rows]");
      const max=pid=>{const a=sampleAvailable(pid);return a===null?null:a+(had.find(x=>x.product_id===pid)?.quantity||0);};
      const addRow=s=>{const r=document.createElement("div");r.style.cssText="display:grid;grid-template-columns:1fr 90px;gap:6px";
        const list=visitData.products.filter(p=>p.id===s?.product_id||max(p.id)===null||max(p.id)>0);
        r.innerHTML=`<select data-cv-p aria-label="Sample product"><option value="">No sample</option>${list.map(p=>`<option value="${escapeHtml(p.id)}"${p.id===s?.product_id?" selected":""}>${escapeHtml(p.name)}</option>`).join("")}</select><input data-cv-q type="number" min="1" step="1" aria-label="Quantity" value="${s?s.quantity:""}">`;box.appendChild(r);};
      had.forEach(addRow);dlg.querySelector("[data-cv-add]").addEventListener("click",()=>addRow(null));
      // null when the samples were not touched, so they stay as they are.
      const readSamples=()=>{const list=mergeSamples([...box.children].map(r=>({product_id:r.querySelector("[data-cv-p]").value,quantity:Number(r.querySelector("[data-cv-q]").value)})).filter(x=>x.product_id));
        const key=a=>a.map(x=>x.product_id+":"+x.quantity).sort().join();return key(list)===key(had)?null:list;};
      dlg.querySelector("form").addEventListener("submit",e=>{if(e.submitter&&e.submitter.value!=="ok")return;const l=readSamples()||[];
        const bad=l.find(x=>!Number.isInteger(x.quantity)||x.quantity<=0),over=l.find(x=>max(x.product_id)!==null&&x.quantity>max(x.product_id));
        if(bad||over){e.preventDefault();const x=dlg.querySelector("[data-cv-err]");x.textContent=bad?"Enter a valid positive sample quantity.":`Only ${max(over.product_id)} available in your inventory for this sample.`;x.classList.remove("hidden");}});
      dlg.addEventListener("close",()=>{const f=dlg.querySelector("form");const ok=dlg.returnValue==="ok";const out=ok?{doctorId:f.elements.doc?.value||null,specialty:f.elements.sp?.value.trim()||null,pharmacy:f.elements.ph?.value.trim()||null,locationId:f.elements.loc.value||null,notes:f.elements.nt.value.trim()||null,samples:readSamples()}:null;dlg.remove();resolve(out);});
      if(typeof dlg.showModal==="function")dlg.showModal();else dlg.setAttribute("open","");});}
    byId("dailyVisitRows").addEventListener("click",async e=>{const b=e.target.closest("[data-delete-visit]");if(!b)return;const v=visitData.visits.find(x=>x.id===b.dataset.deleteVisit);if(!v)return;
      if(!await askConfirm("Delete this visit?",`${v.doctor_name_snapshot||v.pharmacy_name||""} — ${T("It is removed from this report, and its samples go back to your inventory.")}`,"Delete",true))return;
      setButtonBusy(b,true,"Deleting…");try{const {error}=await supabaseClient.rpc("member_delete_visit",{p_visit_id:v.id});if(error)throw error;await openOrLoadVisitReport(false);await applyMemberStock();loadMemberWeeklyTarget();showVisitsMessage("Visit deleted.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("dailyVisitRows").addEventListener("click",async e=>{const b=e.target.closest("[data-correct-visit]");if(!b)return;const v=visitData.visits.find(x=>x.id===b.dataset.correctVisit);if(!v)return;const r=await visitCorrectionDialog(v);if(!r)return;setButtonBusy(b,true,"Saving…");try{const {error}=await supabaseClient.rpc("member_correct_visit",{p_visit_id:v.id,p_doctor_id:v.visit_type==="doctor"?r.doctorId:null,p_doctor_name:null,p_specialty:r.specialty,p_pharmacy_name:v.visit_type==="pharmacy"?r.pharmacy:null,p_location_id:r.locationId,p_notes:r.notes,p_samples:r.samples});if(error)throw error;await openOrLoadVisitReport(false);if(r.samples)await applyMemberStock();loadMemberWeeklyTarget();showVisitsMessage("Visit corrected.");}catch(err){showVisitsMessage(err.message,"error");}finally{setButtonBusy(b,false);}});

    function showDayOffMessage(message,type="success"){toast(message,type);}
    function localTimezone(){return DAMASCUS_TZ;}
    function todayLocal(){return todayISO();}
    const dayOffUI={qPage:0,cPage:0};
    async function loadDayOffPage(){
      const role=currentProfile?.role,isMember=role==="member",isSupervisor=role==="supervisor",isAdmin=role==="platform_admin";
      byId("memberDayOffRequestCard").classList.toggle("hidden",!isMember);
      byId("supervisorDayOffQueueCard").classList.toggle("hidden",!(isSupervisor||isAdmin));byId("exceptionQueueCard").classList.toggle("hidden",!(isSupervisor||isAdmin));
      byId("dayOffCalendarTitle").textContent=isMember?"My day-off requests": "Approved day-off calendar & request history";
      byId("dayOffDate").min=todayLocal();
      const jobs=[loadDayOffCalendar(isMember)];
      if(isSupervisor||isAdmin)jobs.push(loadDayOffQueue(),loadSupervisorExceptionQueue().catch(err=>{byId("supervisorExceptionQueue").innerHTML='<div class="admin-empty">Could not load these requests. Press Refresh.</div>';console.warn(err);}));
      await Promise.all(jobs);
    }
    async function loadDayOffQueue(){
      const r=await supabaseClient.rpc("day_off_page",{p_kind:"pending",p_when:"all",p_search:"",p_offset:dayOffUI.qPage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{},rows=d.rows||[];
      if(!rows.length&&dayOffUI.qPage>0){dayOffUI.qPage=Math.max(0,Math.ceil((d.total||0)/PG_SIZE)-1);return loadDayOffQueue();}
      byId("supervisorDayOffQueue").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Requested</th><th>Member</th><th>Date off</th><th>Type</th><th>Reason</th><th>Decision</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${escapeHtml(new Date(x.created_at).toLocaleDateString())}</td><td>${escapeHtml(x.member_name)}</td><td>${escapeHtml(x.request_date)}</td><td>${escapeHtml(x.leave_type)}</td><td>${escapeHtml(x.reason)}</td><td><button class="action-btn" data-dayoff-decision="approve" data-dayoff-id="${escapeHtml(x.id)}">Approve</button> <button class="action-btn danger" data-dayoff-decision="reject" data-dayoff-id="${escapeHtml(x.id)}">Reject</button>${rqSlot("day_off",x.id)}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No pending day-off requests in your supervision scope.</div>';
      pgRender("dayOffQueuePager","dayoffq",Number(d.total||0),dayOffUI.qPage,dir=>{dayOffUI.qPage=Math.max(0,dayOffUI.qPage+dir);loadDayOffQueue().catch(e=>showDayOffMessage(e.message,"error"));});
    }
    async function loadDayOffCalendar(isMember){
      const when=byId("dayOffWhen").value||"upcoming",q=byId("dayOffSearch").value.trim();
      const r=await supabaseClient.rpc("day_off_page",{p_kind:"calendar",p_when:when,p_search:q,p_offset:dayOffUI.cPage*PG_SIZE,p_limit:PG_SIZE});if(r.error)throw r.error;
      const d=r.data||{},rows=d.rows||[],total=Number(d.total||0);
      if(!rows.length&&dayOffUI.cPage>0){dayOffUI.cPage=Math.max(0,Math.ceil(total/PG_SIZE)-1);return loadDayOffCalendar(isMember);}
      byId("dayOffCount").textContent=total?`${total} ${total===1?"record":"records"}`:"";
      byId("dayOffCalendarTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Status</th><th>Reason</th><th>Review note</th></tr></thead><tbody>${rows.map(x=>`<tr data-record="${escapeHtml(x.id||"")}"><td>${escapeHtml(x.request_date)}</td><td>${escapeHtml(x.member_name)}</td><td>${escapeHtml(x.leave_type)}</td><td><span class="status-tag ${x.status==='approved'?'active':x.status==='rejected'?'suspended':'pending'}">${escapeHtml(x.status)}</span>${x.status==='pending'?rqSlot("day_off",x.id):""}</td><td>${escapeHtml(x.reason)}</td><td>${escapeHtml(x.review_note||"—")}</td></tr>`).join("")}</tbody></table>`:`<div class="admin-empty">${q?"No records match your search.":when==="upcoming"?"No upcoming day-off records. Choose Past or All to see earlier ones.":"No day-off requests or approved days to display."}</div>`;
      pgRender("dayOffCalPager","dayoffc",total,dayOffUI.cPage,dir=>{dayOffUI.cPage=Math.max(0,dayOffUI.cPage+dir);loadDayOffCalendar(isMember).catch(e=>showDayOffMessage(e.message,"error"));});
    }
    byId("dayOffWhen").addEventListener("change",()=>{dayOffUI.cPage=0;loadDayOffCalendar(currentProfile?.role==="member").catch(e=>showDayOffMessage(e.message,"error"));});
    byId("dayOffSearch").addEventListener("input",debounce(()=>{dayOffUI.cPage=0;loadDayOffCalendar(currentProfile?.role==="member").catch(e=>showDayOffMessage(e.message,"error"));},350));
    byId("dayOffRequestForm").addEventListener("submit",async e=>{
      e.preventDefault();const date=byId("dayOffDate").value;if(!date)return;
      const day=new Date(`${date}T12:00:00`).getDay();if(day===5){showDayOffMessage("Friday is the weekly holiday and cannot be requested.","error");return;}
      const btn=byId("dayOffSubmitButton");setButtonBusy(btn,true,"Submitting…");
      try{const {data,error}=await supabaseClient.rpc("member_submit_day_off_request",{p_request_date:date,p_leave_type:byId("dayOffType").value,p_reason:byId("dayOffReason").value.trim(),p_timezone:localTimezone()});if(error)throw error;
        byId("dayOffRequestForm").reset();byId("dayOffDate").min=todayLocal();await loadDayOffPage();showDayOffMessage(data?.message||"Day-off request submitted.",data?.overlap_warning?"warning":"success");
      }catch(err){showDayOffMessage(err.message,"error");}finally{setButtonBusy(btn,false);}
    });
    byId("supervisorDayOffQueue").addEventListener("click",async e=>{const btn=e.target.closest("[data-dayoff-decision]");if(!btn)return;const picked=await askNote(btn.dataset.dayoffDecision==="approve"?"Approve this day off?":"Reject this day off?","The member will be notified.",{okLabel:btn.dataset.dayoffDecision==="approve"?"Approve":"Reject",placeholder:"Optional review note",danger:btn.dataset.dayoffDecision!=="approve"});if(!picked)return;const note=picked.note||null;setButtonBusy(btn,true,"Saving…");try{const {error}=await supabaseClient.rpc("supervisor_decide_day_off_request",{p_request_id:btn.dataset.dayoffId,p_approve:btn.dataset.dayoffDecision==="approve",p_review_note:note});if(error)throw error;await loadDayOffPage();showDayOffMessage(btn.dataset.dayoffDecision==="approve"?"Day-off request approved and member notified.":"Day-off request rejected and member notified.");}catch(err){showDayOffMessage(err.message,"error");}finally{setButtonBusy(btn,false);}});
    byId("refreshDayOffQueueButton").addEventListener("click",()=>loadDayOffPage().catch(e=>showDayOffMessage(e.message,"error")));
    byId("refreshDayOffCalendarButton").addEventListener("click",()=>loadDayOffPage().catch(e=>showDayOffMessage(e.message,"error")));

