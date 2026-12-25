    // ------------------------------------------------------------------
    // STAGE 9: REGISTRATION, DELEGATED AUTHORITY, SCHEDULE & PROFILE
    // ------------------------------------------------------------------
    const scheduleData={teams:[],rows:[],canManage:false};
    let meetingData=[];
    const weekdayName=iso=>meetingDayNames[new Date(iso+"T12:00:00Z").getUTCDay()];
    function meetingCountdown(next){
      const days=Math.round((Date.parse(next.date)-Date.parse(todayISO()))/864e5);
      if(days>1)return `In ${days} days`;
      if(days===1)return "Tomorrow";
      if(!next.time)return "Today";
      const mins=Math.ceil((Date.parse(`${next.date}T${next.time}:00+03:00`)-Date.now())/60000);
      if(mins>=60)return `Today, in ${Math.floor(mins/60)} h ${mins%60} min`;
      return mins>0?`Today, in ${mins} min`:"Now";
    }
    function meetingCards(list){
      if(!list.length)return '<div class="admin-empty">You are not assigned to a team yet.</div>';
      return `<div class="stage8-grid">${list.map(m=>{const n=m.next;
        const body=n?`<strong style="font-size:17px"><bdi>${weekdayName(n.date)}</bdi> <bdi dir="ltr" style="white-space:nowrap">${escapeHtml(n.date)}</bdi>${n.time?` · <bdi dir="ltr" style="white-space:nowrap">${escapeHtml(n.time)}</bdi>`:""}</strong><span>${escapeHtml(meetingCountdown(n))}</span>${n.changed?`<span><bdi class="status-tag pending">Changed</bdi> <bdi>Normal date</bdi>: <bdi dir="ltr">${escapeHtml(n.default_date)}</bdi></span>${n.reason?`<span>${escapeHtml(n.reason)}</span>`:""}`:""}`:'<strong style="font-size:15px">Meeting day not set</strong>';
        return `<div class="stage8-stat"><small>${escapeHtml(m.team_name)}</small>${body}</div>`;}).join("")}</div>`;
    }
    async function fetchMeetings(){
      const {data,error}=await homeGet("meetings",()=>supabaseClient.rpc("meeting_overview"));
      if(error)throw error;
      meetingData=Array.isArray(data)?data:[];
    }
    async function loadDashboardMeeting(){
      const section=byId("dashMeetingSection");
      if(currentProfile?.role==="platform_admin"){section.classList.add("hidden");return;}
      section.classList.remove("hidden");
      try{await fetchMeetings();byId("dashMeeting").innerHTML=meetingCards(meetingData);}
      catch(err){byId("dashMeeting").innerHTML='<div class="admin-empty">The next meeting could not be loaded.</div>';console.warn(err);}
    }
    function fillTeamSelect(id,list){
      const el=byId(id),old=el.value;
      el.innerHTML=list.map(m=>`<option value="${escapeHtml(m.team_id)}">${escapeHtml(m.team_name)}</option>`).join("");
      if(list.some(m=>m.team_id===old))el.value=old;
    }
    function prefillMeetingForms(){
      const change=meetingData.find(m=>m.team_id===byId("meetingChangeTeam").value);
      byId("meetingChangeDate").value=change?.next?.date||"";byId("meetingChangeTime").value=change?.next?.time||change?.default_time||"";
      byId("meetingChangeDate").min=todayISO();
      byId("meetingResetButton").classList.toggle("hidden",!(change?.next?.changed&&change.next.default_date>=todayISO()));
      byId("meetingTimeValue").value=meetingData.find(m=>m.team_id===byId("meetingTimeTeam").value)?.default_time||"";
    }
    async function loadMeetingPanel(){
      try{await fetchMeetings();}
      catch(err){byId("upcomingMeetings").innerHTML='<div class="admin-empty">The next meeting could not be loaded.</div>';byId("meetingChangeCard").classList.add("hidden");byId("meetingTimeCard").classList.add("hidden");throw err;}
      byId("upcomingMeetings").innerHTML=meetingCards(meetingData);
      const changeable=meetingData.filter(m=>m.can_change&&m.next),timed=meetingData.filter(m=>m.can_set_default);
      byId("meetingChangeCard").classList.toggle("hidden",!changeable.length);byId("meetingTimeCard").classList.toggle("hidden",!timed.length);
      fillTeamSelect("meetingChangeTeam",changeable);fillTeamSelect("meetingTimeTeam",timed);prefillMeetingForms();
    }
    async function meetingAction(button,name,args,done){
      setButtonBusy(button,true,"Saving…");
      try{const {error}=await supabaseClient.rpc(name,args);if(error)throw error;await loadMeetingPanel();showScheduleMessage(done);}
      catch(err){showScheduleMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    }
    byId("meetingChangeTeam").addEventListener("change",prefillMeetingForms);
    byId("meetingTimeTeam").addEventListener("change",prefillMeetingForms);
    byId("meetingChangeForm").addEventListener("submit",e=>{e.preventDefault();meetingAction(e.submitter,"set_next_meeting",{p_team_id:byId("meetingChangeTeam").value,p_new_date:byId("meetingChangeDate").value,p_new_time:byId("meetingChangeTime").value,p_reason:byId("meetingChangeReason").value.trim()||null},"Meeting changed. The team has been notified.");});
    byId("meetingResetButton").addEventListener("click",e=>meetingAction(e.currentTarget,"reset_next_meeting",{p_team_id:byId("meetingChangeTeam").value},"The meeting is back to its normal date. The team has been notified."));
    byId("meetingTimeForm").addEventListener("submit",e=>{e.preventDefault();meetingAction(e.submitter,"set_team_meeting_time",{p_team_id:byId("meetingTimeTeam").value,p_time:byId("meetingTimeValue").value},"Normal meeting time saved.");});
    // Keeps the countdown current, and fetches the following meeting once this one has passed.
    function refreshCountdowns(){
      if(!currentProfile||!meetingData.length)return;
      const passed=meetingData.some(m=>m.next&&(m.next.date<todayISO()||(m.next.date===todayISO()&&m.next.time&&Date.parse(`${m.next.date}T${m.next.time}:00+03:00`)<=Date.now())));
      const draw=()=>{if(!byId("dashMeetingSection").classList.contains("hidden"))byId("dashMeeting").innerHTML=meetingCards(meetingData);if(!byId("scheduleManagementPage").classList.contains("hidden"))byId("upcomingMeetings").innerHTML=meetingCards(meetingData);};
      if(passed&&navigator.onLine)fetchMeetings().then(draw).catch(()=>{});else draw();
    }
    setInterval(refreshCountdowns,60000);
    function localDateInputValue(){return todayISO();}
    function showScheduleMessage(message,type="success"){toast(message,type);}
    function showProfileMessage(message,type="success"){toast(message,type);}
    function showApprovalsMessage(message,type="success"){toast(message,type);}
    async function loadSchedulePage(){
      loadHolidays().catch(err=>console.warn("holidays failed:",err));
      await loadMeetingPanel();
      const [teams,scheduleRes,permissionRes]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("teams").select("id,name,normal_meeting_day,is_active").eq("is_active",true).order("name").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("team_meeting_schedule").select("id,team_id,meeting_date,meeting_day,is_temporary,reason,created_at").order("meeting_date",{ascending:false}).order("id",{ascending:false})),
        currentProfile.role==="supervisor"?supabaseClient.rpc("supervisor_has_permission",{p_permission_key:"manage_meeting_schedule"}):Promise.resolve({data:currentProfile.role==="platform_admin",error:null})
      ]);
      if(permissionRes.error)throw permissionRes.error;
      scheduleData.teams=teams||[];scheduleData.rows=scheduleRes||[];scheduleData.canManage=currentProfile.role==="platform_admin"||(currentProfile.role==="supervisor"&&permissionRes.data===true);
      await loadApprovedDaysSchedule();
      const old=byId("scheduleTeam").value;byId("scheduleTeam").innerHTML='<option value="">Select team</option>'+scheduleData.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if(scheduleData.teams.some(t=>t.id===old))byId("scheduleTeam").value=old;
      byId("scheduleForm").classList.toggle("hidden",!scheduleData.canManage);
      byId("schedulePermissionNote").textContent=scheduleData.canManage?(currentProfile.role==="platform_admin"?"Platform Administrator access: you can manage schedules for all active teams.":"Your delegated authority is active. You can change schedules for teams you supervise until the grant expires or is revoked."):currentProfile.role==="supervisor"?"You can view your team's schedule. A Platform Administrator must grant you 'Manage weekly meeting schedule' authority before you can change it.":"You can view your team's schedule here.";
      renderScheduleHistory();
      if(!byId("scheduleEffectiveDate").value)byId("scheduleEffectiveDate").value=localDateInputValue();
    }
    function renderScheduleHistory(){
      const dayNames=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
      const rows=scheduleData.rows.map(r=>{const team=scheduleData.teams.find(t=>t.id===r.team_id);return `<tr><td>${escapeHtml(team?.name||"Team")}</td><td>${escapeHtml(r.meeting_date)}</td><td>${escapeHtml(dayNames[r.meeting_day]||"—")}</td><td>${r.is_temporary?"Temporary override":"Standard"}</td><td>${escapeHtml(r.reason||"—")}</td></tr>`;}).join("");
      byId("scheduleHistoryTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Team</th><th>Effective from</th><th>Meeting day</th><th>Type</th><th>Reason</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No dated meeting schedule changes have been recorded.</div>';
    }
    async function loadApprovedDaysSchedule(){
      const target=byId("approvedDaysScheduleTable");
      target.innerHTML='<div class="skel" role="status"><span class="sr-only">Loading approved days off…</span><i></i><i></i><i></i></div>';
      const today=localDateInputValue();
      const days=await fetchAllStage8Rows(()=>supabaseClient.from("day_off_requests").select("id,member_id,team_id,request_date,leave_type").eq("status","approved").gte("request_date",today).order("request_date",{ascending:true}).order("id",{ascending:true}));
      const people=await peopleIndex();
      const personMap=new Map((people||[]).map(p=>[p.id,p]));
      const teamMap=new Map(scheduleData.teams.map(t=>[t.id,t.name]));
      const rows=(days||[]).map(d=>{const person=personMap.get(d.member_id);return `<tr><td>${escapeHtml(d.request_date)}</td><td>${escapeHtml(person?.full_name||"Member")}${person?.member_code?`<div class="metric-note">${escapeHtml(person.member_code)}</div>`:""}</td><td>${escapeHtml(teamMap.get(d.team_id)||"—")}</td><td>${escapeHtml(d.leave_type)}</td></tr>`;}).join("");
      target.innerHTML=rows?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Team</th><th>Leave type</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No approved upcoming days off are currently recorded in your access scope.</div>';
    }
    byId("scheduleForm").addEventListener("submit",async e=>{
      e.preventDefault();if(Number(byId("scheduleMeetingDay").value)===5){showScheduleMessage("Friday is the weekly holiday and cannot be selected.","error");return;}
      const button=e.submitter;setButtonBusy(button,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("supervisor_set_team_meeting_day",{p_team_id:byId("scheduleTeam").value,p_meeting_date:byId("scheduleEffectiveDate").value,p_meeting_day:Number(byId("scheduleMeetingDay").value),p_reason:byId("scheduleReason").value.trim()||null});if(error)throw error;byId("scheduleReason").value="";await loadSchedulePage();showScheduleMessage("Weekly meeting schedule saved.");}
      catch(err){showScheduleMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("refreshScheduleButton").addEventListener("click",()=>loadSchedulePage().catch(e=>showScheduleMessage(e.message,"error")));
    byId("refreshApprovedDaysButton").addEventListener("click",()=>loadApprovedDaysSchedule().catch(e=>showScheduleMessage(e.message,"error")));

    function showHistoryError(error){
      const message=error?.message||String(error||"History could not be loaded.");
      ["historyAuditTable","historyVisitsTable","historyReportsTable","historyAttendanceTable","historyInventoryTable"].forEach(id=>{const el=byId(id);if(el)el.innerHTML=`<div class="admin-empty">${escapeHtml(message)}</div>`;});
    }
    function historyTable(headers,rows,empty){
      if(!rows.length)return `<div class="admin-empty">${escapeHtml(empty)}</div>`;
      return `<table class="admin-table"><thead><tr>${headers.map(h=>`<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
    }
    const histState={};
    function histPaged(hostId,headers,rows,empty,extra){
      const st=histState[hostId]=histState[hostId]||{page:0};
      const draw=()=>{const max=Math.max(0,Math.ceil(rows.length/PG_SIZE)-1);if(st.page>max)st.page=max;
        byId(hostId).innerHTML=historyTable(headers,rows.slice(st.page*PG_SIZE,(st.page+1)*PG_SIZE),empty)+(extra||"")+`<div id="${hostId}Pager" class="pager hidden"></div>`;
        pgRender(hostId+"Pager",hostId,rows.length,st.page,d=>{st.page=Math.max(0,st.page+d);draw();});};
      draw();
    }
    async function loadAccountHistory(){
      if(!supabaseClient||!currentProfile)return;
      const role=currentProfile.role,isMember=role==="member",id=currentProfile.id;
      byId("historyAccountPanel").classList.toggle("hidden",!isMember);byId("historyInventoryPanel").classList.toggle("hidden",!isMember);
      byId("hsMemberField").classList.toggle("hidden",isMember);if(isMember)byId("hsTeamField").classList.add("hidden");
      let period;try{period=readPeriod("history");}catch(err){toast(err.message,"error");return;}
      Object.keys(histState).forEach(k=>delete histState[k]);
      ["historyVisitsTable","historyReportsTable","historyAttendanceTable"].forEach(k=>byId(k).innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>');
      if(!isMember)await fillScope("hsTeam","hsMember","hsTeamField");
      const member=isMember?null:(byId("hsMember").value||null),team=isMember||member?null:(byId("hsTeam").value||null);
      if(isMember)byId("historyAccountSummary").innerHTML=`<strong>${escapeHtml(currentProfile.full_name||"Medfield member")}</strong><br>Account status: <strong>${escapeHtml(currentProfile.status)}</strong> · Member code: ${escapeHtml(currentProfile.member_code||"—")}<br>${currentProfile.status==="suspended"?"Your access is read-only. You can view your own historical records, but cannot submit or change operational data.":"This page contains your personal activity history."}`;
      const tasks=await Promise.allSettled([
        supabaseClient.rpc("period_activity",{p_from:period.from,p_to:period.to,p_member_id:member,p_team_id:team}),
        isMember?supabaseClient.rpc("member_get_own_audit_history"):Promise.resolve({data:[]}),
        isMember?Promise.all([
          fetchAllStage8Rows(()=>supabaseClient.from("member_inventory_ledger").select("created_at,quantity_delta,product_id").eq("member_id",id).order("created_at",{ascending:false})),
          fetchAllStage8Rows(()=>supabaseClient.from("sample_products").select("id,name").order("name"))
        ]):Promise.resolve([[],[]])
      ]);
      const value=i=>{if(tasks[i].status==="rejected")throw tasks[i].reason;return tasks[i].value;};
      const act=value(0);if(act.error)throw act.error;const a=act.data||{};
      const visits=a.visits||[],reports=a.reports||[],leave=a.leave||[],e=escapeHtml;
      const vh=isMember?["Date","Type","Name","Specialty","Location","Notes"]:["Date","Member","Type","Name","Specialty","Location","Notes"];
      histPaged("historyVisitsTable",vh,visits.map(v=>`<tr><td><bdi dir="ltr">${e(v.date)}</bdi></td>${isMember?"":`<td>${e(v.member_name||"")}</td>`}<td>${e(v.type)}</td><td>${e(v.name||"—")}</td><td>${e(v.specialty||"—")}</td><td>${e(v.location||"—")}</td><td>${e(v.notes||"—")}</td></tr>`),"No visits recorded in this period.",(Number(a.visits_total)>visits.length?`<p class="hint">Showing the latest ${visits.length} of ${Number(a.visits_total)} visits. Choose a shorter period to see the rest.</p>`:""));
      histPaged("historyReportsTable",isMember?["Date","Status","Doctors","Pharmacy","Submitted","Action"]:["Date","Member","Status","Doctors","Pharmacy","Submitted","Action"],reports.map(r=>`<tr><td><bdi dir="ltr">${e(r.visit_date)}</bdi></td>${isMember?"":`<td>${e(r.member_name||"")}</td>`}<td>${statusTag(r.status)}${r.is_late?' <span class="status-tag pending">Late</span>':""}</td><td>${Number(r.doctors)}</td><td>${Number(r.pharmacies)}</td><td>${r.submitted_at?e(new Date(r.submitted_at).toLocaleString()):"—"}</td><td><button type="button" class="action-btn secondary" data-open-report="${e(r.id)}">Open</button></td></tr>`),"No daily reports in this period.");
      histPaged("historyAttendanceTable",isMember?["Date","Record","Status","Doctors"]:["Date","Member","Record","Status","Doctors"],leave.map(x=>`<tr><td><bdi dir="ltr">${e(x.date)}</bdi></td>${isMember?"":`<td>${e(x.member_name||"")}</td>`}<td>${e(String(x.kind||"").replaceAll("_"," "))}</td><td>${e(x.status)}</td><td>${Number(x.doctors||0)||"—"}</td></tr>`),"No attendance or day-off records in this period.");
      if(isMember){
        const audit=value(1);if(audit.error)throw audit.error;
        histPaged("historyAuditTable",["Date","Activity","Area"],(audit.data||[]).map(x=>`<tr><td>${e(new Date(x.created_at).toLocaleString())}</td><td>${e(String(x.action||"Activity").replaceAll("_"," "))}</td><td>${e(x.table_name||"Account")}</td></tr>`),"No account activity has been recorded yet.");
        const [ledger,products]=value(2),names=new Map(products.map(p=>[p.id,p.name]));
        histPaged("historyInventoryTable",["Date","Sample","Quantity change"],ledger.map(x=>`<tr><td>${e(new Date(x.created_at).toLocaleString())}</td><td>${e(names.get(x.product_id)||"Sample")}</td><td>${Number(x.quantity_delta)>0?"+":""}${Number(x.quantity_delta)}</td></tr>`),"No sample inventory movements recorded.");
      }
    }
    byId("hsTeam").addEventListener("change",()=>loadAccountHistory().catch(showHistoryError));
    byId("hsMember").addEventListener("change",()=>loadAccountHistory().catch(showHistoryError));
    byId("refreshHistoryButton").addEventListener("click",()=>loadAccountHistory().catch(showHistoryError));

    // ---- Profile: about me, team list, organisation pickers ----
    function personCardHTML(i){
      const e=escapeHtml,roleName={platform_admin:"Platform Admin",supervisor:"Supervisor",member:"Member"}[i.role]||i.role;
      const cell=(label,value)=>value==null||value===""?"":`<div class="stage8-stat"><small>${label}</small><strong>${value}</strong></div>`;
      const teams=Array.isArray(i.teams)&&i.teams.length?i.teams.map(t=>e(t.name)).join(", "):(i.team?e(i.team.name):"");
      const isSup=i.role==="supervisor",isMem=i.role==="member";
      return `${i.photo_path?`<img class="person-photo" src="${e(photoUrl(i.photo_path))}" alt="" onerror="this.remove()">`:""}<div class="stage8-grid person-grid">${cell("Name",e(i.full_name))}${cell("Role",e(roleName))}${cell("Status",e(i.status))}${cell("Member code",e(i.member_code))}${cell("Phone",i.phone?`<bdi dir="ltr">${e(i.phone)}</bdi>`:"")}${cell("Email",i.email?`<bdi dir="ltr">${e(i.email)}</bdi>`:"")}${cell("Job title",i.job_title?`<bdi>${e(i.job_title)}</bdi>`:"")}${cell("Joining date",i.joining_date?`<bdi dir="ltr">${e(i.joining_date)}</bdi>`:"")}${cell(isSup?"Teams":"Team",teams)}${cell("Supervisor",i.supervisor?e(i.supervisor.name)+(i.supervisor.phone?` · <bdi dir="ltr">${e(i.supervisor.phone)}</bdi>`:""):"")}${isSup?cell("Members",Number(i.members_count||0)):""}${isMem||isSup?cell("Locations",Number(i.locations_count||0))+cell("Doctors",Number(i.doctors_count||0)):""}${cell("Date of birth",i.date_of_birth?`<bdi dir="ltr">${e(i.date_of_birth)}</bdi>`:"")}${cell("Address",e(i.address))}</div>`;
    }
    async function showPerson(id){
      const panel=byId("profilePersonPanel"),body=byId("profilePersonBody");panel.classList.remove("hidden");body.innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>';
      try{const {data,error}=await supabaseClient.rpc("person_info",{p_id:id});if(error)throw error;body.innerHTML=personCardHTML(data);}
      catch(err){body.innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;}
    }
    async function loadProfileOverview(){
      const role=currentProfile.role;
      byId("profilePersonPanel").classList.add("hidden");
      byId("profileTeamPanel").classList.toggle("hidden",role!=="supervisor");byId("profileAdminPanel").classList.toggle("hidden",role!=="platform_admin");
      try{const {data,error}=await supabaseClient.rpc("person_info");if(error)throw error;byId("profileInfoBody").innerHTML=personCardHTML(data);}
      catch(err){byId("profileInfoBody").innerHTML='<div class="admin-empty">Your details could not be loaded.</div>';console.warn(err);}
      if(role==="member")return;
      const sd=await loadScopeLists(),e=escapeHtml;
      if(role==="supervisor")byId("profileTeamList").innerHTML=sd.members.length?sd.members.map(m=>`<button type="button" class="action-btn secondary" data-person="${e(m.id)}">${e(m.full_name)}${m.member_code?" · "+e(m.member_code):""}</button>`).join(""):'<div class="admin-empty">No team members yet.</div>';
      else{
        try{const {data,error}=await supabaseClient.rpc("admin_org_counts");if(error)throw error;
          byId("profileOrgCounts").innerHTML=`<div class="stage8-stat"><small>Teams</small><strong>${Number(data.teams)}</strong></div><div class="stage8-stat"><small>Supervisors</small><strong>${Number(data.supervisors)}</strong></div><div class="stage8-stat"><small>Members</small><strong>${Number(data.members)}</strong></div>`;}
        catch(err){byId("profileOrgCounts").innerHTML='<div class="admin-empty">Counts could not be loaded.</div>';}
        byId("profPickSup").innerHTML='<option value="">Select supervisor</option>'+sd.supervisors.map(p=>`<option value="${e(p.id)}">${e(p.full_name)}</option>`).join("");
        byId("profPickMem").innerHTML='<option value="">Select member</option>'+sd.members.map(m=>`<option value="${e(m.id)}">${e(m.full_name)}${m.member_code?" · "+e(m.member_code):""}</option>`).join("");
      }
    }
    byId("profileTeamList").addEventListener("click",ev=>{const b=ev.target.closest("[data-person]");if(b)showPerson(b.dataset.person);});
    byId("profPickSup").addEventListener("change",ev=>{if(ev.target.value){byId("profPickMem").value="";showPerson(ev.target.value);}});
    byId("profPickMem").addEventListener("change",ev=>{if(ev.target.value){byId("profPickSup").value="";showPerson(ev.target.value);}});
    // ---- Notification channels: web push and Telegram ----
    const VAPID_PUBLIC="BM8xjmrdrY5otg58IDPKWUH1osIU02ev6dC6i_l5cjMZ6u6rfJ4p-5dPFbcL8AmwF-xrGLAgtBiEuimVFEv0HCE";
    const pushSupported=()=>typeof navigator!=="undefined"&&"serviceWorker" in navigator&&typeof window!=="undefined"&&"PushManager" in window&&"Notification" in window&&/^https:$/.test(location.protocol);
    function b64ToBytes(b){const p="=".repeat((4-b.length%4)%4),r=atob((b+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)));}
    async function currentPushSub(){if(!pushSupported())return null;try{const reg=await navigator.serviceWorker.ready;return await reg.pushManager.getSubscription();}catch(_){return null;}}
    async function refreshChannels(){
      if(!currentProfile||!byId("pushState"))return;
      const st=byId("pushState"),btn=byId("pushToggleButton");
      if(!pushSupported()){st.textContent="This browser does not support alerts. On iPhone, add the app to your Home Screen first.";btn.disabled=true;}
      else if(Notification.permission==="denied"){st.textContent="Alerts are blocked for this site in your browser settings.";btn.disabled=true;}
      else{const sub=await currentPushSub();st.textContent=sub?"Alerts are on for this device.":"Alerts are off for this device.";btn.textContent=sub?"Turn off alerts":"Turn on alerts";btn.dataset.on=sub?"1":"";btn.disabled=false;}
      const tg=byId("tgState"),lb=byId("tgLinkButton"),ub=byId("tgUnlinkButton");
      try{const r=await supabaseClient.rpc("telegram_status");if(r.error)throw r.error;const d=r.data||{};
        ub.classList.toggle("hidden",!d.linked);lb.classList.toggle("hidden",!!d.linked);lb.dataset.bot=d.bot||"";
        if(d.linked){tg.textContent="Telegram is linked.";}
        else if(!d.bot){tg.textContent="Telegram is not set up yet. Ask the Platform Administrator.";lb.disabled=true;}
        else{tg.textContent="Not linked.";lb.disabled=false;}
      }catch(err){tg.textContent=err.message;}
    }
    byId("pushToggleButton").addEventListener("click",async e=>{
      const b=e.currentTarget;setButtonBusy(b,true,"Working…");
      try{
        const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
        if(sub){await supabaseClient.rpc("delete_push_subscription",{p_endpoint:sub.endpoint});await sub.unsubscribe();toast("Alerts turned off for this device.","info");}
        else await turnOnAlerts();
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);await refreshChannels();}
    });
    async function turnOnAlerts(){
          const reg=await navigator.serviceWorker.ready;
          const perm=await Notification.requestPermission();if(perm!=="granted")throw new Error("Permission was not given.");
          const ns=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToBytes(VAPID_PUBLIC)}),j=ns.toJSON();
          const r=await supabaseClient.rpc("save_push_subscription",{p_endpoint:ns.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_user_agent:navigator.userAgent});if(r.error)throw r.error;
          toast("Alerts turned on for this device.","success");
    }
    // ---- Overview: a member or supervisor with neither phone alerts nor Telegram is asked to turn one on ----
    const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent||"");
    const alertsKey=()=>`zy.alerts.later.${currentProfile?.id}`;
    async function loadAlertsCard(){
      const c=byId("alertsCard");if(!c)return;const uid=currentProfile?.id,hide=()=>{c.classList.add("hidden");c.innerHTML="";};
      if(!["member","supervisor"].includes(currentProfile?.role)||currentProfile.status!=="active"||Date.now()-Number(lsGet(alertsKey())||0)<7*864e5)return hide();
      let tg={};try{const r=await homeGet("telegram",()=>supabaseClient.rpc("telegram_status"));if(!r.error&&r.data&&typeof r.data==="object")tg=r.data;}catch(_){}
      if(tg.linked||await currentPushSub())return hide();
      if(currentProfile?.id!==uid)return;
      const can=pushSupported(),blocked=can&&Notification.permission==="denied",iosFirst=!can&&isIOS();
      if(!can&&!iosFirst&&!tg.bot)return hide();
      const why=blocked?"Alerts are blocked for this site in your browser settings.":iosFirst?"On iPhone, first add Zyara to your Home Screen: tap Share, then Add to Home Screen, and open it from there.":"";
      c.innerHTML=`<h2 style="margin:0 0 4px;font-size:17px">Turn on alerts</h2><p class="hint" style="margin:0">Get report reminders, answers to your requests and new tasks on this phone, even when Zyara is closed.</p>${why?`<p class="fine" style="margin:8px 0 0">${why}</p>`:""}
        <div class="admin-actions" style="margin-top:12px">${can&&!blocked?'<button type="button" class="action-btn" data-al="push">Turn on alerts</button>':""}${tg.bot?'<button type="button" class="action-btn secondary" data-al="tg">Use Telegram</button>':""}<button type="button" class="action-btn secondary" data-al="later">Not now</button></div>`;
      c.dataset.bot=tg.bot||"";c.classList.remove("hidden");
    }
    byId("alertsCard").addEventListener("click",async e=>{const b=e.target.closest("[data-al]");if(!b)return;
      if(b.dataset.al==="later"){lsSet(alertsKey(),String(Date.now()));byId("alertsCard").classList.add("hidden");toast("You can turn alerts on any time in My profile.","info");return;}
      if(b.dataset.al==="tg"){linkTelegram(b,byId("alertsCard").dataset.bot);return;}
      setButtonBusy(b,true,"Working…");try{await turnOnAlerts();}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}await loadAlertsCard();});
    byId("tgLinkButton").addEventListener("click",e=>linkTelegram(e.currentTarget,e.currentTarget.dataset.bot));
    async function linkTelegram(b,bot){
      if(!bot)return;setButtonBusy(b,true,"Working…");
      try{const r=await supabaseClient.rpc("telegram_new_link_code");if(r.error)throw r.error;
        window.open(`https://t.me/${encodeURIComponent(bot)}?start=${encodeURIComponent(r.data)}`,"_blank","noopener");
        toast("Press Start in Telegram, then come back here.","info");
        let n=0;const t=setInterval(async()=>{n++;await refreshChannels();const done=byId("tgLinkButton").classList.contains("hidden");if(done||n>20)clearInterval(t);if(done)loadAlertsCard();},4000);
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    byId("tgUnlinkButton").addEventListener("click",async e=>{
      const b=e.currentTarget;if(!await askConfirm("Unlink Telegram?","You will stop receiving notifications in Telegram.","Unlink",true))return;
      setButtonBusy(b,true,"Working…");try{const r=await supabaseClient.rpc("telegram_unlink");if(r.error)throw r.error;toast("Telegram unlinked.","info");}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);await refreshChannels();}
    });
    async function loadMyProfile(){
      const {data,error}=await supabaseClient.from("profiles").select("id,full_name,email,phone,address,date_of_birth,photo_path,member_code,role").eq("id",currentProfile.id).single();if(error)throw error;
      currentProfile={...currentProfile,...data};if(currentProfile.status!=="active"){byId("myProfileForm").classList.add("hidden");}byId("myProfileName").value=data.full_name||"";byId("myProfileEmail").value=data.email||"";byId("myProfilePhone").value=data.phone||"";byId("myProfileAddress").value=data.address||"";byId("myProfileDob").value=data.date_of_birth||"";
      showPhotoPreview(data.photo_path?photoUrl(data.photo_path):null,false);renderAvatar(currentProfile);
      refreshChannels().catch(()=>{});refreshMfaPanel().catch(()=>{});
    }
    byId("myProfileForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;const mailTo=byId("myProfileEmail").value.trim();if(mailTo&&mailTo.toLowerCase()!==String(currentProfile.email||"").toLowerCase()&&!await confirmPassword("Enter your password to change your email address."))return;setButtonBusy(button,true,"Saving…");
      try{
        let photoPath=currentProfile.photo_path||null;const oldPath=photoPath;let uploadedPath=null;
        if(pendingPhotoBlob){const ext=pendingPhotoBlob.type==="image/webp"?"webp":"jpg";const path=`${currentProfile.id}/profile-${Date.now()}.${ext}`;const {error:uploadError}=await supabaseClient.storage.from(PHOTO_BUCKET).upload(path,pendingPhotoBlob,{upsert:false,contentType:pendingPhotoBlob.type,cacheControl:"31536000"});if(uploadError)throw uploadError;photoPath=path;uploadedPath=path;}
        const update={phone:byId("myProfilePhone").value.trim()||null,address:byId("myProfileAddress").value.trim()||null,date_of_birth:byId("myProfileDob").value||null,photo_path:photoPath};
        const {error}=await supabaseClient.from("profiles").update(update).eq("id",currentProfile.id);
        if(error){if(uploadedPath)Promise.resolve(supabaseClient.storage.from(PHOTO_BUCKET).remove([uploadedPath])).catch(()=>{});throw error;}
        if(uploadedPath&&oldPath&&oldPath!==uploadedPath)Promise.resolve(supabaseClient.storage.from(PHOTO_BUCKET).remove([oldPath])).catch(()=>{});
        const newEmail=byId("myProfileEmail").value.trim();let emailMessage="";
        if(newEmail&&newEmail.toLowerCase()!==String(currentProfile.email||"").toLowerCase()){
          const {error:authError}=await supabaseClient.auth.updateUser({email:newEmail});if(authError)throw authError;emailMessage=" A confirmation link has been sent to the new email address; the profile email will update after confirmation.";
        }
        currentProfile={...currentProfile,...update};pendingPhotoBlob=null;byId("myProfilePhoto").value="";await loadMyProfile();showProfileMessage("Profile details saved."+emailMessage);
      }catch(err){showProfileMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });

    async function loadApprovalsPage(){
      const isSupervisor=currentProfile.role==="supervisor",isAdmin=currentProfile.role==="platform_admin";
      byId("memberRegistrationCard").classList.toggle("hidden",!isSupervisor);
      byId("regAdminHint")?.classList.toggle("hidden",!isAdmin);byId("regSupHint")?.classList.toggle("hidden",!isSupervisor);
      if(isSupervisor){
        const [allTeams,assignments]=await Promise.all([
          fetchAllStage8Rows(()=>supabaseClient.from("teams").select("id,name,is_active").eq("is_active",true).order("name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("supervisor_team_assignments").select("team_id").eq("supervisor_id",currentProfile.id).eq("is_active",true).order("team_id"))
        ]);
        const allowed=new Set((assignments||[]).map(x=>x.team_id));const teams=(allTeams||[]).filter(t=>allowed.has(t.id));
        byId("regTeam").innerHTML='<option value="">Select team</option>'+teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if(!byId("regJoinDate").value)byId("regJoinDate").value=localDateInputValue();
      }
      const rows=await fetchAllStage8Rows(()=>supabaseClient.from("member_registration_requests").select("id,full_name,email,phone,member_code,address,date_of_birth,joining_date,team_id,supervisor_id,status,review_note,created_at").order("created_at",{ascending:false}).order("id",{ascending:false}));
      const teams=await fetchAllStage8Rows(()=>supabaseClient.from("teams").select("id,name").order("id"));
      const teamMap=new Map((teams||[]).map(t=>[t.id,t.name]));
      const teamName=id=>teamMap.get(id)||"Team";
      byId("registrationRequestsTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Submitted</th><th>Member</th><th>Member code</th><th>Team</th><th>Status</th><th>${isAdmin?"Admin action":"Review"}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(new Date(r.created_at).toLocaleDateString())}</td><td><strong>${escapeHtml(r.full_name)}</strong><div>${escapeHtml(r.email)}</div><small>${escapeHtml(r.phone||"")}</small></td><td>${escapeHtml(r.member_code)}</td><td>${escapeHtml(teamName(r.team_id))}</td><td><span class="status-tag ${r.status==='approved'?'active':r.status==='rejected'?'suspended':'pending'}">${escapeHtml(r.status)}</span>${r.review_note?`<div>${escapeHtml(r.review_note)}</div>`:""}${r.status==='pending'?rqSlot("registration",r.id):""}</td><td>${isAdmin&&r.status==='pending'?`<input class="inline-select" style="max-width:230px" data-auth-user-for="${escapeHtml(r.id)}" placeholder="Auth user UUID"><button class="action-btn" data-approve-registration="${escapeHtml(r.id)}">Approve</button> <button class="action-btn danger" data-reject-registration="${escapeHtml(r.id)}">Reject</button>`:escapeHtml(r.status==='pending'?'Awaiting administrator review':'Reviewed')}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No member registration requests yet.</div>';
    }
    byId("memberRegistrationForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true,"Submitting…");
      try{const {error}=await supabaseClient.rpc("supervisor_submit_member_registration",{p_full_name:byId("regFullName").value.trim(),p_email:byId("regEmail").value.trim(),p_phone:byId("regPhone").value.trim()||null,p_member_code:byId("regMemberCode").value.trim(),p_address:byId("regAddress").value.trim()||null,p_date_of_birth:byId("regDob").value||null,p_joining_date:byId("regJoinDate").value||localDateInputValue(),p_team_id:byId("regTeam").value});if(error)throw error;byId("memberRegistrationForm").reset();byId("regJoinDate").value=localDateInputValue();await loadApprovalsPage();showApprovalsMessage("Member registration submitted for Platform Administrator approval.");}
      catch(err){showApprovalsMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("registrationRequestsTable").addEventListener("click",async e=>{
      const approve=e.target.closest("[data-approve-registration]"),reject=e.target.closest("[data-reject-registration]");if(!approve&&!reject)return;const button=approve||reject;let rejectNote=null;
      if(reject){const picked=await askNote("Reject this registration?","The supervisor who submitted it will be notified.",{okLabel:"Reject",placeholder:"Optional reason",danger:true});if(!picked)return;rejectNote=picked.note||null;}
      setButtonBusy(button,true,"Saving…");
      try{if(approve){const id=approve.dataset.approveRegistration;const authId=byId("registrationRequestsTable").querySelector(`[data-auth-user-for="${id}"]`)?.value.trim();if(!authId)throw new Error("Enter the matching Supabase Auth user UUID. Create the Auth user first in Supabase Dashboard → Authentication → Users.");const {error}=await supabaseClient.rpc("admin_approve_member_registration",{p_request_id:id,p_auth_user_id:authId});if(error)throw error;}
        else{const {error}=await supabaseClient.rpc("admin_reject_member_registration",{p_request_id:reject.dataset.rejectRegistration,p_review_note:rejectNote});if(error)throw error;}
        await loadApprovalsPage();showApprovalsMessage(approve?"Registration approved. The active member profile and team assignment have been created.":"Registration rejected and supervisor notified.");
      }catch(err){showApprovalsMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("refreshApprovalsButton").addEventListener("click",()=>loadApprovalsPage().catch(e=>showApprovalsMessage(e.message,"error")));
    document.getElementById("approvalsManagementPage").addEventListener("click",e=>{const b=e.target.closest("[data-open-page]");if(b)document.querySelector(`[data-page="${b.dataset.openPage}"]`)?.click();});

