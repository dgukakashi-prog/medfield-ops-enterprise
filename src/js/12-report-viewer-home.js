    // ---- Report viewer ----
    let rvCurrent=null;
    function closeReportViewer(){byId("reportViewer").classList.add("hidden");rvCurrent=null;}
    async function openReportViewer(id){
      byId("reportViewer").classList.remove("hidden");byId("rvBody").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>';
      try{const {data,error}=await supabaseClient.rpc("report_detail",{p_report_id:id});if(error)throw error;rvCurrent=data;renderReportViewer();}
      catch(err){byId("rvBody").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;}
    }
    function renderReportViewer(){
      const d=rvCurrent,r=d.report,visits=d.visits||[],e=escapeHtml,credit=Number(r.credited_doctor_visits||0);
      const doc=visits.filter(v=>v.type==="doctor").length+credit,ph=visits.filter(v=>v.type==="pharmacy").length;
      const canReview=currentProfile.role!=="member"&&r.status==="submitted";
      byId("rvBody").innerHTML=`<p><strong>${e(d.member?.name||"Member")}</strong>${d.member?.code?" · "+e(d.member.code):""} · <bdi dir="ltr">${e(r.visit_date)}</bdi> ${statusTag(r.status)}${r.is_late?' <span class="status-tag pending">Late</span>':""}</p>
        <div class="stage8-grid stat-chips"><div class="stage8-stat"><small>Doctor visits</small><strong>${doc}</strong>${credit?`<span>Includes ${credit} credited</span>`:""}</div><div class="stage8-stat"><small>Pharmacy visits</small><strong>${ph}</strong></div></div>
        ${r.review_note?`<div class="admin-note" style="margin-top:12px"><strong>Review note:</strong> ${e(r.review_note)}</div>`:""}
        ${r.late_review?`<div class="admin-note rv-late" style="margin-top:12px"><div><strong>Reason it is late:</strong> <span>${e(r.late_reason||"—")}</span> ${lateReviewTag(r.late_review)}</div>${r.late_review_note?`<div class="fine"><span>Decision note:</span> ${e(r.late_review_note)}</div>`:""}${r.late_can_decide?`<div class="admin-actions" style="margin-top:8px"><button type="button" class="action-btn" data-rv-late="1">Accept reason</button><button type="button" class="action-btn danger" data-rv-late="0">Do not accept</button></div>${rqSlot("late_report",r.id)}`:""}</div>`:""}
        <div class="admin-table-wrap" style="margin-top:12px">${visits.length?`<table class="admin-table"><thead><tr><th>Type</th><th>Name</th><th>Specialty</th><th>Location</th><th>Samples distributed</th><th>Notes</th></tr></thead><tbody>${visits.map(v=>`<tr><td>${e(v.type)}</td><td>${e(v.name||"—")}</td><td>${e(v.specialty||"—")}</td><td>${e(v.location||"—")}</td><td>${(v.samples||[]).map(x=>`${e(x.name)} × ${Number(x.quantity)}`).join("; ")||"—"}</td><td>${e(v.notes||"—")}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No visits were recorded in this report.</div>'}</div>
        ${canReview?`<div class="doctor-form" style="margin-top:12px"><div class="wide"><label for="rvNote">Review note (optional)</label><textarea id="rvNote" maxlength="1000" placeholder="Feedback for the member"></textarea></div><div class="wide"><button type="button" class="action-btn" id="rvReview">Mark reviewed</button></div></div>`:""}`;
    }
    byId("rvClose").addEventListener("click",closeReportViewer);
    byId("reportViewer").addEventListener("click",async e=>{
      if(e.target===byId("reportViewer")){closeReportViewer();return;}
      const lb=e.target.closest("[data-rv-late]");if(lb&&rvCurrent){const id=rvCurrent.report.id;if(await decideLateReport(id,lb.dataset.rvLate==="1",lb))await openReportViewer(id);return;}
      const btn=e.target.closest("#rvReview");if(!btn||!rvCurrent)return;
      const id=rvCurrent.report.id;setButtonBusy(btn,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("supervisor_review_daily_report",{p_daily_report_id:id,p_review_note:byId("rvNote").value.trim()||null});if(error)throw error;toast("Report marked as reviewed and member notified.");await openReportViewer(id);if(!byId("visitsManagementPage").classList.contains("hidden"))loadSupervisorReports(false);if(!byId("overviewPage").classList.contains("hidden"))loadDashboardData();}
      catch(err){toast(err.message,"error");setButtonBusy(btn,false);}
    });
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!byId("reportViewer").classList.contains("hidden"))closeReportViewer();});
    // ---- A report sent after the deadline carries the member's reason; the supervisor accepts it or not ----
    function lateReviewTag(st){return st==="approved"?'<span class="status-tag active">Late reason accepted</span>':st==="rejected"?'<span class="status-tag suspended">Late reason not accepted</span>':'<span class="status-tag pending">Late reason waiting</span>';}
    async function decideLateReport(id,approve,btn){
      const picked=await askNote(approve?"Accept the reason?":"Do not accept the reason?",approve?"The report will not count as late at payroll. The member will be notified.":"The report stays as submitted after the deadline. The member will be notified.",{okLabel:approve?"Accept reason":"Do not accept",placeholder:"Optional note",danger:!approve});
      if(!picked)return false;if(btn)setButtonBusy(btn,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("supervisor_decide_late_report",{p_report_id:id,p_approve:approve,p_review_note:picked.note||null});if(error)throw error;
        toast(approve?"Reason accepted and member notified.":"Reason not accepted and member notified.");
        if(!byId("visitsManagementPage").classList.contains("hidden"))loadSupervisorExceptionQueue().catch(()=>null);return true;}
      catch(err){toast(err.message,"error");return false;}finally{if(btn&&btn.isConnected)setButtonBusy(btn,false);}
    }
    document.addEventListener("click",e=>{const b=e.target.closest("[data-open-report]");if(b)openReportViewer(b.dataset.openReport);});
    function statusTag(st){return `<span class="status-tag ${st==='submitted'||st==='under_review'||st==='corrected'||st==='reviewed'?'active':st==='open'?'pending':''}">${escapeHtml(st==="under_review"?"reviewed":String(st||"").replaceAll('_',' '))}</span>`;}
    function renderDashboardReports(rows){
      const showMember=currentProfile?.role!=="member";
      byId("dashboardRecentReports").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Date</th>${showMember?"<th>Member</th>":""}<th>Doctors</th><th>Pharmacy</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(r=>`<tr><td><bdi dir="ltr">${escapeHtml(r.visit_date)}</bdi></td>${showMember?`<td>${escapeHtml(r.member_name||'Member')}</td>`:""}<td>${Number(r.doctors)}</td><td>${Number(r.pharmacies)}</td><td>${statusTag(r.status)}${r.is_late?' <span class="status-tag pending">Late</span>':''}</td><td><button type="button" class="action-btn secondary" data-open-report="${escapeHtml(r.id)}">Open</button></td></tr>`).join('')}</tbody></table>`:'<div class="admin-empty">No daily reports in this period. Try a longer period.</div>';
    }
    function recentWorkdaysFrom(){let d=todayISO(),n=0,from=d;while(n<4){d=shiftISO(d,-1);if(new Date(d+"T12:00:00Z").getUTCDay()!==5){n++;from=d;}}return from;}
    async function loadDashPerson(){
      const sec=byId("dashPersonSection");if(currentProfile?.role!=="member"){sec.classList.add("hidden");return;}
      sec.classList.remove("hidden");
      try{const {data,error}=await supabaseClient.rpc("person_info");if(error)throw error;const e=escapeHtml;
        byId("dashPerson").innerHTML=`<div class="stage8-stat"><small>Team</small><strong style="font-size:17px">${e(data.team?.name||"Not assigned")}</strong></div><div class="stage8-stat"><small>Supervisor</small><strong style="font-size:17px">${e(data.supervisor?.name||"—")}</strong>${data.supervisor?.phone?`<span dir="ltr">${e(data.supervisor.phone)}</span>`:""}</div><div class="stage8-stat"><small>Doctors assigned to me</small><strong>${Number(data.doctors_count||0)}</strong><span>${Number(data.locations_count||0)} location(s)</span></div>`;}
      catch(err){byId("dashPerson").innerHTML='<div class="admin-empty">Your team details could not be loaded.</div>';console.warn(err);}
    }
    const TODAY_STATES={
      report_pending:{label:"Report pending",cls:"pending",remind:true,rank:0},
      not_started:{label:"Not started",cls:"inactive",remind:true,rank:1},
      preparing:{label:"Preparing",cls:"info",remind:false,rank:2},
      in_field:{label:"In the field",cls:"teal",remind:false,rank:3},
      submitted:{label:"Submitted",cls:"active",remind:false,rank:4},
      day_off:{label:"Day off",cls:"inactive",remind:false,rank:5,off:true},
      holiday:{label:"National holiday",cls:"inactive",remind:false,rank:6,off:true},
      friday:{label:"Weekly holiday",cls:"inactive",remind:false,rank:7,off:true},
      meeting_done:{label:"Meeting day",cls:"info",remind:false,rank:4.5,exempt:true}
    };
    function teamTodayState(m){const k=TODAY_STATES[m.state]?m.state:"not_started";return {key:k,...TODAY_STATES[k]};}
    const hhmm=iso=>{if(!iso)return "";const d=new Date(iso);return isNaN(d)?"":new Intl.DateTimeFormat("en-GB",{timeZone:DAMASCUS_TZ,hour:"2-digit",minute:"2-digit"}).format(d);};
    function renderTeamToday(data){
      const list=(data&&data.members)||[],target=Number(data?.target||12),e=escapeHtml;
      const states=list.map(m=>({m,st:teamTodayState(m)})),active=states.filter(x=>!x.st.off&&!x.st.exempt),done=active.filter(x=>x.st.key==="submitted").length,away=states.filter(x=>x.st.off).length,meet=states.filter(x=>x.st.exempt).length;
      const sum=byId("teamTodaySummary");
      if(!list.length)sum.textContent="No members in your scope.";
      else if(data&&data.holiday_name)sum.innerHTML=`<span>National holiday</span>: <bdi>${e(data.holiday_name)}</bdi>. <span>No reports are expected today.</span>`;
      else if(data&&data.is_friday)sum.innerHTML="<span>Friday is the weekly holiday. No reports are expected today.</span>";
      else sum.textContent=`${done} of ${active.length} submitted`+(away?` · ${away} on leave`:"")+(meet?` · ${meet} meeting day`:"");
      const counts={};states.filter(x=>!x.st.off).forEach(x=>{counts[x.st.key]=(counts[x.st.key]||0)+1;});
      byId("teamTodayChips").innerHTML=["report_pending","not_started","preparing","in_field","meeting_done","submitted"].filter(k=>counts[k]).map(k=>`<span class="status-tag ${TODAY_STATES[k].cls}"><bdi>${counts[k]}</bdi> <span>${TODAY_STATES[k].label}</span></span>`).join("");
      states.sort((a,b)=>a.st.rank-b.st.rank||String(a.m.name).localeCompare(String(b.m.name)));
      const ttTable=arr=>`<table class="admin-table"><thead><tr><th>Member</th><th>Status</th><th>Doctors today</th><th>This week</th><th>Pharmacy</th><th>Action</th></tr></thead><tbody>${arr.map(({m,st})=>{const t=hhmm(st.key==="report_pending"?m.finished_at:st.key==="in_field"?m.in_field_at:st.key==="preparing"?m.preparing_at:null);return `<tr data-record="${e(m.member_id)}"><td><strong>${e(m.name||"—")}</strong>${m.team?`<div class="metric-note">${e(m.team)}</div>`:""}</td><td><span class="status-tag ${st.cls}">${e(st.label)}</span>${m.is_late?' <span class="status-tag pending">Late</span>':""}${m.meeting_day&&st.key!=="meeting_done"?' <span class="status-tag info">Meeting day</span>':m.meeting_today&&st.key!=="meeting_done"&&!st.off?' <span class="status-tag info">Meeting day today</span>':""}${t?`<div class="metric-note"><bdi dir="ltr">${e(t)}</bdi></div>`:""}</td><td>${st.off?"—":Number(m.doctors)}</td><td>${m.week_target!=null?`<bdi dir="ltr">${Number(m.week_done)} / ${Number(m.week_target)}</bdi>`:"—"}</td><td>${st.off?"—":Number(m.pharmacies)}</td><td>${st.remind?(m.reminded?'<span class="metric-note">Reminded</span> ':"")+`<button class="action-btn secondary" type="button" data-remind-member="${e(m.member_id)}">Remind</button>`:"—"}</td></tr>`;}).join("")}</tbody></table>`;
      const groups=new Map();states.forEach(x=>{const tid=ttTeamOf(x.m);if(!groups.has(tid))groups.set(tid,[]);groups.get(tid).push(x);});
      if(!list.length){byId("teamTodayList").innerHTML="";}
      else if(groups.size<=1){byId("teamTodayList").innerHTML=ttTable(states);}
      else{const open=tt.open;byId("teamTodayList").innerHTML=[...groups.entries()].sort((x,y)=>String(ttTeamInfo(x[0],x[1]).name).localeCompare(String(ttTeamInfo(y[0],y[1]).name),undefined,{numeric:true})).map(([tid,arr])=>{const info=ttTeamInfo(tid,arr),act=arr.filter(x=>!x.st.off&&!x.st.exempt),dn=act.filter(x=>x.st.key==="submitted").length,c={};arr.filter(x=>!x.st.off).forEach(x=>{c[x.st.key]=(c[x.st.key]||0)+1;});
        return `<details class="tt-team" data-tt="${e(tid)}"${open.has(tid)?" open":""}><summary><span class="tt-name"><strong><bdi>${e(info.name)}</bdi></strong>${info.sup?` <span class="tt-sup"><bdi>${e(info.sup)}</bdi></span>`:""}</span><span class="tt-sum"><span>${dn} <span>of</span> ${act.length} <span>submitted</span></span>${["report_pending","not_started","in_field","submitted"].filter(k=>c[k]).map(k=>`<span class="status-tag ${TODAY_STATES[k].cls}"><bdi>${c[k]}</bdi> <span>${TODAY_STATES[k].label}</span></span>`).join("")}</span></summary>${ttTable(arr)}</details>`;}).join("");}
    }
    const tt={open:new Set(),supByTeam:null};
    function ttTeamOf(m){const a=(scopeData.mta||[]).find(r=>r.member_id===m.member_id);return a?a.team_id:("name:"+(m.team||""));}
    function ttTeamInfo(tid,arr){const t=(scopeData.teams||[]).find(x=>x.id===tid);return {name:t?t.name:((arr[0]&&arr[0].m.team)||T("No team")),sup:(tt.supByTeam&&tt.supByTeam[tid])||""};}
    document.addEventListener("toggle",ev=>{const d=ev.target;if(d&&d.classList&&d.classList.contains("tt-team")){d.open?tt.open.add(d.dataset.tt):tt.open.delete(d.dataset.tt);}},true);
    async function loadTeamToday(){
      const sec=byId("teamTodaySection");if(!sec)return;
      if(!currentProfile||currentProfile.role==="member"||!supabaseClient){sec.classList.add("hidden");return;}
      sec.classList.remove("hidden");
      const pick=byId("teamTodayTeam"),admin=currentProfile.role==="platform_admin";
      try{
        if(admin){
          if(!pick.options.length){const sd=await loadScopeLists();pick.innerHTML='<option value="">All teams</option>'+sd.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");}
          pick.classList.remove("hidden");
        }else pick.classList.add("hidden");
        await loadScopeLists();
        const supJob=(async()=>{if(!tt.supByTeam){tt.supByTeam={};try{const r=await supabaseClient.from("supervisor_team_assignments").select("team_id,supervisor_id").eq("is_active",true);(r.data||[]).forEach(x=>{const n=((scopeData.supervisors||[]).find(p=>p.id===x.supervisor_id)||{}).full_name;if(n)tt.supByTeam[x.team_id]=tt.supByTeam[x.team_id]?tt.supByTeam[x.team_id]+", "+n:n;});}catch(_){}
          if(currentProfile.role==="supervisor")(scopeData.teams||[]).forEach(t=>{if(!tt.supByTeam[t.id])tt.supByTeam[t.id]=byId("userName").textContent||"";});}})();
        const [{data,error}]=await Promise.all([supabaseClient.rpc("team_today_status",{p_team_id:admin&&pick.value?pick.value:null}),supJob]);if(error)throw error;renderTeamToday(data);
      }
      catch(err){byId("teamTodaySummary").textContent="Could not load today's team.";byId("teamTodayList").innerHTML="";byId("teamTodayChips").innerHTML="";console.warn("team_today_status failed:",err);}
    }
    byId("teamTodayTeam")?.addEventListener("change",()=>loadTeamToday());
    // ---- Member: My day status ----
    const MYDAY_STEPS=["preparing","in_field","finished"];
    function renderMyDay(s){
      const card=byId("myDayCard");
      if(!s){card.classList.add("hidden");return;}
      card.classList.remove("hidden");
      const msg={friday:"Friday is the weekly holiday. Nothing to report today.",holiday:"National holiday. No status or report is needed today.",day_off:"You are on a day off today. No status or report is needed."};
      const steps=byId("myDaySteps"),hint=byId("myDayHint"),hol=byId("myDayHoliday"),act=byId("myDayAction");
      const mt=byId("myDayMeeting");
      if(s.block){mt.classList.add("hidden");steps.classList.add("hidden");act.classList.add("hidden");hint.textContent=msg[s.block]||"";hol.textContent=s.block==="holiday"&&s.holiday_name?s.holiday_name:"";hol.classList.toggle("hidden",!hol.textContent);return;}
      hol.classList.add("hidden");steps.classList.remove("hidden");
      const idx=MYDAY_STEPS.indexOf(s.status),times={preparing:s.preparing_at,in_field:s.in_field_at,finished:s.finished_at};
      steps.querySelectorAll("[data-field-status]").forEach((b,i)=>{
        const doneStep=!!s.submitted||i<idx;
        b.classList.toggle("is-current",i===idx&&!s.submitted);b.classList.toggle("is-done",doneStep);
        b.setAttribute("aria-pressed",i===idx?"true":"false");b.disabled=!!s.submitted;
        b.querySelector(".dsnum").textContent=b.classList.contains("is-done")?"✓":String(i+1);
        b.querySelector(".dstime").textContent=hhmm(times[MYDAY_STEPS[i]]);
      });
      const showMeet=!!s.meeting_today&&(!!s.meeting_submitted||!s.meeting_used_week);
      mt.classList.toggle("hidden",!showMeet);byId("myDayMeetingButton").classList.toggle("hidden",!!s.meeting_submitted);byId("myDayMeetingDone").classList.toggle("hidden",!s.meeting_submitted);
      byId("myDayMeetingButton").disabled=!!s.submitted;
      if(s.submitted){hint.textContent="Report submitted. Your day is complete.";act.classList.add("hidden");}
      else if(s.meeting_submitted&&!s.status){hint.textContent="Meeting day submitted. No report is required today. If you do visits, you can still submit a report.";act.classList.add("hidden");}
      else if(s.status==="finished"){hint.textContent="Report pending. Submit your daily report to complete your day.";act.classList.remove("hidden");}
      else{act.classList.add("hidden");hint.textContent=s.status==="in_field"?"Tap Finished when you have completed today's visits.":s.status==="preparing"?"Tap In the field when you arrive at your first location.":"Tap Preparing when you start getting ready for the field.";}
    }
    async function loadMyDay(){
      const card=byId("myDayCard");if(!card)return;
      if(!currentProfile||currentProfile.role!=="member"||currentProfile.status==="suspended"||!supabaseClient){card.classList.add("hidden");return;}
      try{const {data,error}=await supabaseClient.rpc("my_today_state");if(error)throw error;renderMyDay(data);}catch(err){card.classList.add("hidden");console.warn("my_today_state failed:",err);}
    }
    byId("myDaySteps")?.addEventListener("click",async e=>{
      const b=e.target.closest("[data-field-status]");if(!b||b.disabled)return;
      const all=byId("myDaySteps").querySelectorAll("button");all.forEach(x=>{x.disabled=true;});
      try{const {data,error}=await supabaseClient.rpc("member_set_field_status",{p_status:b.dataset.fieldStatus});if(error)throw error;renderMyDay(data);
        toast(b.dataset.fieldStatus==="finished"?"Marked as finished. Please submit your report.":"Status updated.","success");}
      catch(err){toast(err.message||"Could not update your status.","error");await loadMyDay();}
    });
    byId("myDayMeetingButton")?.addEventListener("click",async e=>{
      const b=e.currentTarget;setButtonBusy(b,true);
      try{const {data,error}=await supabaseClient.rpc("member_submit_meeting_day");if(error)throw error;renderMyDay(data);toast("Meeting day submitted.","success");}
      catch(err){toast(err.message||"Could not submit the meeting day.","error");await loadMyDay();}
      finally{setButtonBusy(b,false);}
    });
    byId("myDayReportButton")?.addEventListener("click",()=>{document.querySelector('#navigation [data-page="visits"]')?.click();});
    // ---- National holidays (admin edits, everyone reads) ----
    let holidayRows=[];
    const holidayDays=h=>Math.round((Date.parse(h.end_date+"T00:00:00Z")-Date.parse(h.start_date+"T00:00:00Z"))/86400000)+1;
    function renderHolidays(){
      const e=escapeHtml,admin=currentProfile?.role==="platform_admin",host=byId("holidayList"),today=todayISO();
      byId("holidayForm").classList.toggle("hidden",!admin);
      if(!holidayRows.length){host.innerHTML='<div class="admin-empty">No national holidays are set.</div>';return;}
      host.innerHTML=`<table class="admin-table"><thead><tr><th>Holiday</th><th>First day</th><th>Last day</th><th>Days</th>${admin?"<th>Action</th>":""}</tr></thead><tbody>${holidayRows.map(h=>`<tr data-record="${e(h.id)}"><td>${e(h.name)}${h.end_date<today?' <span class="status-tag inactive">Past</span>':h.start_date<=today?' <span class="status-tag pending">Now</span>':""}</td><td><bdi dir="ltr">${e(h.start_date)}</bdi></td><td><bdi dir="ltr">${e(h.end_date)}</bdi></td><td>${holidayDays(h)}</td>${admin?`<td><button class="action-btn secondary" type="button" data-delete-holiday="${e(h.id)}">Delete</button></td>`:""}</tr>`).join("")}</tbody></table>`;
    }
    async function loadHolidays(){
      if(!supabaseClient||!currentProfile)return;
      const r=await supabaseClient.from("national_holidays").select("id,name,start_date,end_date").order("start_date",{ascending:false}).limit(100);if(r.error)throw r.error;
      holidayRows=r.data||[];renderHolidays();
    }
    byId("holidayForm")?.addEventListener("submit",async e=>{
      e.preventDefault();const name=byId("holidayName").value.trim(),from=byId("holidayFrom").value,to=byId("holidayTo").value;
      if(!name||!from||!to||to<from){toast("Choose a valid date range.","error");return;}
      if(!await askConfirm("Add this national holiday?","Members and supervisors will be notified. No report is needed on these days and the visit target is reduced by 12 for each working day.","Add holiday"))return;
      const b=byId("holidaySaveButton");setButtonBusy(b,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("admin_add_national_holiday",{p_name:name,p_start:from,p_end:to});if(error)throw error;
        byId("holidayForm").reset();toast("National holiday added.","success");await loadHolidays();}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    });
    byId("holidayList")?.addEventListener("click",async e=>{
      const b=e.target.closest("[data-delete-holiday]");if(!b)return;
      if(!await askConfirm("Delete this national holiday?","Targets and reminders go back to normal for these days.","Delete",true))return;
      b.disabled=true;
      try{const {error}=await supabaseClient.rpc("admin_delete_national_holiday",{p_id:b.dataset.deleteHoliday});if(error)throw error;toast("National holiday deleted.","info");await loadHolidays();}
      catch(err){toast(err.message,"error");b.disabled=false;}
    });
    byId("teamTodayRefresh")?.addEventListener("click",()=>loadTeamToday());
    byId("teamTodayList")?.addEventListener("click",async e=>{
      const b=e.target.closest("[data-remind-member]");if(!b)return;
      b.disabled=true;
      try{const {data,error}=await supabaseClient.rpc("remind_member_report",{p_member_id:b.dataset.remindMember});if(error)throw error;
        if(data&&data.sent)toast("Reminder sent.","success");else toast(data&&data.reason==="already_submitted"?"This member has already submitted today.":"A reminder was sent less than an hour ago.","info");
        await loadTeamToday();
      }catch(err){toast(err.message||"Could not send the reminder.","error");b.disabled=false;}
    });

    // ---- "Needs your attention" strip on the home page ----
    function goPage(page,sub,before){if(sub){const [k,v]=sub;subState[k]=v;}if(before)before();document.querySelector(`[data-page="${page}"]`)?.click();}
    async function loadAttention(){
      const host=byId("attnStrip");if(!currentProfile){host.classList.add("hidden");return;}
      let d;try{const r=await supabaseClient.rpc("dashboard_attention");if(r.error)throw r.error;d=r.data||{};}catch(err){host.classList.add("hidden");console.warn(err);return;}
      const e=escapeHtml,items=[],n=k=>Number(d[k]||0),add=(cls,text,go)=>items.push({cls,text,go});
      const isM=currentProfile.role==="member";
      if(isM){
        if(d.report_last_open)add("bad",`${T("Report not submitted for")} <bdi dir="ltr">${e(d.report_last_open)}</bdi> · ${T("you have until midnight")}`,["visits"]);
        if(d.report_today==="open")add("warn",T("Today's report: not submitted yet"),["visits"]);else if(d.report_today==="submitted")add("ok",T("Today's report submitted"),null);
        if(n("my_requests_pending"))add("info",`<b>${n("my_requests_pending")}</b> ${T("request(s) waiting for a decision")}`,["dayoff"]);
      }else{
        if(n("missing"))add("bad",`<b>${n("missing")}</b> ${T("report(s) not submitted for")} <bdi dir="ltr">${e(d.missing_day||"")}</bdi>`,["coaching",["coaching","reporting"]]);
        if(n("approvals"))add("warn",`<b>${n("approvals")}</b> ${T("request(s) to decide")}`,["dayoff"]);
        if(n("gifts"))add("warn",`<b>${n("gifts")}</b> ${T("gift request(s) to review")}`,["gifts",["gifts","review"]]);
        if(n("registrations"))add("warn",`<b>${n("registrations")}</b> ${T("member registration(s) to review")}`,["approvals"]);
        if(n("tasks_sent_overdue"))add("bad",`<b>${n("tasks_sent_overdue")}</b> ${T("task(s) you assigned are overdue")}`,["tasks",["tasks","sent"]]);
      }
      if(n("tasks_overdue"))add("bad",`<b>${n("tasks_overdue")}</b> ${T("overdue task(s)")}`,["tasks",["tasks","mine"]]);
      else if(n("tasks_open"))add("info",`<b>${n("tasks_open")}</b> ${T("open task(s)")}`,["tasks",["tasks","mine"]]);
      if(n("ann_unread"))add("info",`<b>${n("ann_unread")}</b> ${T("announcement(s) to read")}`,["notifications",["notifications","ann"]]);
      if(!items.length)add("ok",T("Nothing needs your attention right now."),null);
      host.innerHTML=`<h2>${e(T("Needs your attention"))}</h2><div class="attn-list">${items.map((x,i)=>x.go?`<button type="button" class="attn-item ${x.cls}" data-attn="${i}"><span class="attn-t">${x.text}</span></button>`:`<span class="attn-item static ${x.cls}"><span class="attn-t">${x.text}</span></span>`).join("")}</div>`;
      host.classList.remove("hidden");host._items=items;
    }
    byId("attnStrip").addEventListener("click",ev=>{const b=ev.target.closest("[data-attn]");if(!b)return;const it=byId("attnStrip")._items[Number(b.dataset.attn)];if(it&&it.go)goPage(it.go[0],it.go[1]);});
    async function loadDashboardData(){
      if(!supabaseClient||!currentProfile)return;
      loadAttention();
      loadDashboardMeeting();
      {const m=currentProfile.role==="member";["dashMembers","dashPending","dashLowStock"].forEach(id=>byId(id).closest(".stage8-stat").classList.toggle("hidden",m&&id!=="dashLowStock"));byId("dashUnread").closest(".stage8-stat").classList.add("hidden");}
      loadTeamToday();
      loadMyDay();
      loadDashPerson();
      loadTodayPlan();
      let period;try{period=readPeriod("dash");}catch(err){toast(err.message,"error");return;}
      const from=period.from,to=period.to;
      const sideJobs=()=>[
        (async()=>{
      try{
        const pendingCount=t=>supabaseClient.from(t).select("id",{count:"exact",head:true}).eq("status","pending");
        const counts=await Promise.all([pendingCount("day_off_requests"),pendingCount("member_day_exceptions"),pendingCount("late_entry_requests"),supabaseClient.from("daily_reports").select("id",{count:"exact",head:true}).eq("late_review","pending")]);
        const bad=counts.find(c=>c.error);if(bad)throw bad.error;
        const pending=counts.reduce((sum,c)=>sum+Number(c.count||0),0);byId("dashPending").textContent=pending.toLocaleString();
      }catch(_){byId("dashPending").textContent="—";}
        })(),
        (async()=>{
      byId("dashLowStockNote").textContent=currentProfile.role==='member'?"Your inventory · 5 units or fewer":"Central office stock · Admin/supervisor";
      if(currentProfile.role==='member'){
        try{
          const own=await fetchAllStage8Rows(()=>supabaseClient.from("member_inventory_ledger").select("product_id,quantity_delta").eq("member_id",currentProfile.id).order("id",{ascending:true}));
          byId("dashLowStock").textContent=ownLowStockCount(own).toLocaleString();
        }catch(_){byId("dashLowStock").textContent="—";}
      }else{
        try{
          const stock=await fetchAllStage8Rows(()=>supabaseClient.from("central_stock").select("product_id,quantity,minimum_quantity").order("product_id",{ascending:true}));
          const low=stock.filter(x=>isLowStock(Number(x.quantity),Number(x.minimum_quantity))).length,withMin=stock.filter(x=>Number(x.minimum_quantity)>0).length;byId("dashLowStock").textContent=low.toLocaleString();byId("dashLowStockNote").textContent=withMin?"Below their minimum · "+withMin+" products have a minimum":"No minimum stock set yet";
        }catch(_){byId("dashLowStock").textContent="—";}
      }
        })(),
        (async()=>{
      try{const [recent,unread]=await Promise.all([
        supabaseClient.from("notifications").select("id,event_type,title,body,related_record_id,created_at,read_at").eq("recipient_id",currentProfile.id).order("created_at",{ascending:false}).limit(4),
        supabaseClient.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",currentProfile.id).is("read_at",null)]);
        if(recent.error)throw recent.error;if(unread.error)throw unread.error;
        setUnreadBadge(Number(unread.count||0));renderNotificationItems("dashboardRecentNotifications",recent.data||[],true);}catch(err){byId("dashboardRecentNotifications").innerHTML='<div class="stage8-empty">Notifications could not be loaded.</div>';console.warn(err);}
            })()];
      const sidePromise=Promise.all(sideJobs());
      const [sumRes,recentRes,memberRes]=await Promise.all([
        supabaseClient.rpc("analytics_summary",{p_from:from,p_to:to}),
        supabaseClient.rpc("recent_reports",{p_from:period.mode==="today"?recentWorkdaysFrom():from,p_to:to,p_limit:100}),
        supabaseClient.from("profiles").select("id",{count:"exact",head:true}).eq("role","member").eq("status","active")
      ]);
      if(sumRes.error)throw sumRes.error;if(recentRes.error)throw recentRes.error;const a=sumRes.data;
      byId("dashDoctorVisits").textContent=Number(a.doctor_visits).toLocaleString();byId("dashPharmacyVisits").textContent=Number(a.pharmacy_visits).toLocaleString();byId("dashReports").textContent=Number(a.reports_total).toLocaleString();byId("dashSubmittedNote").textContent=`${Number(a.reports_submitted).toLocaleString()} submitted or reviewed`;
      byId("dashMembers").textContent=Number(memberRes.count||0).toLocaleString();
      renderDashboardReports(Array.isArray(recentRes.data)?recentRes.data:[]);
      await sidePromise;
    }
    // ---- Navigation menu: collapses on desktop (remembered), slides in on phones ----
    const phoneNav=()=>!!(window.matchMedia&&window.matchMedia("(max-width:680px)").matches);
    const navOpen=()=>phoneNav()?byId("appPage").classList.contains("nav-open"):!byId("appPage").classList.contains("nav-collapsed");
    function setNav(open){
      const shell=byId("appPage"),phone=phoneNav();
      shell.classList.toggle("nav-open",phone&&open);shell.classList.toggle("nav-collapsed",!phone&&!open);
      byId("menuButton").setAttribute("aria-expanded",String(open));
      if(!phone){try{localStorage.setItem("medfield_nav",open?"open":"closed");}catch(_){}}
    }
    function initNav(){let saved=null;try{saved=localStorage.getItem("medfield_nav");}catch(_){}const phone=phoneNav();shell_reset();setNav(phone?false:saved!=="closed");}
    function shell_reset(){const s=byId("appPage");s.classList.remove("nav-open","nav-collapsed");}
    byId("menuButton").addEventListener("click",()=>setNav(!navOpen()));
    byId("navScrim").addEventListener("click",()=>setNav(false));
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&phoneNav()&&navOpen())setNav(false);});
    try{const mq=window.matchMedia&&window.matchMedia("(max-width:680px)");if(mq&&mq.addEventListener)mq.addEventListener("change",initNav);}catch(_){}
    initNav();
