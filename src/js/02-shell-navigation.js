    // ---- Speed: warm sections ahead of the click (preload after sign-in, prefetch on hover/touch) ----
    const PAGE_LOADERS={/* finance asks for the password, so it never loads ahead of the click */coaching:()=>loadCoaching(),plan:()=>loadPlanPage(),dayoff:()=>loadDayOffPage(),reports:()=>loadAnalytics(),notifications:()=>loadNotifications(),schedule:()=>loadSchedulePage(),approvals:()=>loadApprovalsPage(),coverage:()=>loadCoverage(),tasks:()=>loadTasksData(),gifts:()=>loadGiftsData(),doctors:()=>loadDoctorsData(),inventory:()=>loadInventoryData(),visits:()=>loadVisitsData(),history:()=>loadAccountHistory()};
    // Only the screens opened most, one at a time and after the Overview is ready; every other one loads on touch or hover.
    const PRELOAD_BY_ROLE={member:["visits","tasks"],supervisor:["visits","coverage"],platform_admin:["visits"]};
    let pageWarm={};let preloadTimers=[];
    function pageIsWarm(page,maxAge){const t=pageWarm[page];return !!t&&Date.now()-t<(maxAge||20000);}
    function warmPage(page){
      if(!currentProfile||endingSession||currentProfile.status==="suspended")return false;
      const fn=PAGE_LOADERS[page];if(!fn)return false;
      const btn=document.querySelector('#navigation button[data-page="'+page+'"]');
      if(!btn||btn.classList.contains("hidden"))return false;
      if(pageIsWarm(page,30000))return false;
      pageWarm[page]=Date.now();
      try{Promise.resolve(fn()).catch(()=>{pageWarm[page]=0;});}catch(_){pageWarm[page]=0;}
      return true;
    }
    function schedulePreload(){
      preloadTimers.forEach(clearTimeout);preloadTimers=[];pageWarm={};
      const conn=navigator.connection;if(conn&&conn.saveData)return;
      const list=PRELOAD_BY_ROLE[currentProfile&&currentProfile.role]||[];
      list.forEach((page,i)=>preloadTimers.push(setTimeout(()=>warmPage(page),4000+i*2000)));
    }
    (function(){
      const nav=document.getElementById("navigation");if(!nav)return;
      const hint=event=>{const b=event.target.closest&&event.target.closest("button[data-page]");if(b)warmPage(b.dataset.page);};
      nav.addEventListener("pointerover",event=>{if(event.pointerType==="touch")return;hint(event);});
      nav.addEventListener("touchstart",hint,{passive:true});
      nav.addEventListener("focusin",hint);
    })();
    document.getElementById("navigation").addEventListener("click", async event => {
      const button = event.target.closest("button[data-page]");
      if (!button) return;
      document.querySelectorAll(".navitem").forEach(item => item.classList.toggle("active", item === button));
      const labels = {finance:"Finance",coaching:"Coaching",plan:"Visit plan",overview:"Overview",teams:"Teams & people",schedule:"Team schedule",profile:"My profile",history:"My history",doctors:"Doctors",coverage:"Coverage",visits:"Visits & reports",dayoff:"Days off & requests",inventory:"Inventory",approvals:"Approvals",reports:"Analytics",notifications:"Notifications",audit:"Audit log",tasks:"Tasks",gifts:"Gifts"};
      const page = button.dataset.page;
      if (currentProfile?.status === "suspended" && page !== "history") return;
      const warmNow = pageIsWarm(page);pageWarm[page]=Date.now();
      const label = labels[page];
      document.getElementById("crumbPage").textContent = label;
      document.getElementById("pageTitle").textContent = label;
      document.getElementById("pageSubtitle").textContent = page === "overview" ? "Your operational workspace at a glance." : page === "teams" ? "Manage teams, supervisor assignments, accounts and delegated authority." : "Medical Promotion Field Management";
      document.getElementById("overviewPage").classList.toggle("hidden", page !== "overview");
      const canManageTeams = page === "teams" && currentProfile?.role === "platform_admin";
      const canOpenDoctors = page === "doctors";
      const canOpenInventory = page === "inventory";
      const canOpenVisits = page === "visits";
      const canOpenDayOff = page === "dayoff"; if (canOpenDayOff) leaveRoles();
      const canOpenAnalytics = page === "reports";
      const canOpenNotifications = page === "notifications";
      const canOpenSchedule = page === "schedule";
      const canOpenProfile = page === "profile";
      const canOpenApprovals = page === "approvals";
      const canOpenAudit = page === "audit" && currentProfile?.role === "platform_admin";
      const canOpenCoverage = page === "coverage";
      const canOpenTasks = page === "tasks";
      const canOpenGifts = page === "gifts";
      const canOpenPlan = page === "plan";
      const canOpenCoaching = page === "coaching" && currentProfile?.role !== "member";
      const canOpenFinance = page === "finance" && currentProfile?.role === "platform_admin";
      document.getElementById("teamsManagementPage").classList.toggle("hidden", !canManageTeams);
      document.getElementById("doctorsManagementPage").classList.toggle("hidden", !canOpenDoctors);
      document.getElementById("inventoryManagementPage").classList.toggle("hidden", !canOpenInventory);
      document.getElementById("visitsManagementPage").classList.toggle("hidden", !canOpenVisits);
      document.getElementById("dayOffManagementPage").classList.toggle("hidden", !canOpenDayOff);
      document.getElementById("analyticsManagementPage").classList.toggle("hidden", !canOpenAnalytics);
      document.getElementById("notificationsManagementPage").classList.toggle("hidden", !canOpenNotifications);
      document.getElementById("scheduleManagementPage").classList.toggle("hidden", !canOpenSchedule);
      document.getElementById("minutesCard")?.classList.toggle("hidden", currentProfile?.role !== "supervisor");
      document.getElementById("profileManagementPage").classList.toggle("hidden", !canOpenProfile);
      document.getElementById("historyPage").classList.toggle("hidden", page !== "history");
      document.getElementById("approvalsManagementPage").classList.toggle("hidden", !canOpenApprovals);
      document.getElementById("auditManagementPage").classList.toggle("hidden", !canOpenAudit);
      document.getElementById("coverageManagementPage").classList.toggle("hidden", !canOpenCoverage);
      document.getElementById("tasksManagementPage").classList.toggle("hidden", !canOpenTasks);
      document.getElementById("giftsManagementPage").classList.toggle("hidden", !canOpenGifts);
      document.getElementById("planManagementPage").classList.toggle("hidden", !canOpenPlan);
      document.getElementById("coachingManagementPage").classList.toggle("hidden", !canOpenCoaching);
      document.getElementById("financeManagementPage").classList.toggle("hidden", !canOpenFinance);
      document.getElementById("modulePage").classList.toggle("hidden", page === "overview" || page === "history" || canManageTeams || canOpenDoctors || canOpenInventory || canOpenVisits || canOpenDayOff || canOpenAnalytics || canOpenNotifications || canOpenSchedule || canOpenProfile || canOpenApprovals || canOpenAudit || canOpenCoverage || canOpenTasks || canOpenGifts || canOpenPlan || canOpenCoaching || canOpenFinance);
      if (canOpenDayOff && !warmNow) loadDayOffPage().catch(err => showDayOffMessage(err.message,"error"));
      if (canOpenAnalytics && !warmNow) loadAnalytics().catch(err => showAnalyticsMessage(err.message,"error"));
      if (canOpenNotifications && !warmNow) loadNotifications().catch(err => showNotificationMessage(err.message,"error"));
      if (canOpenSchedule && !warmNow) loadSchedulePage().catch(err => showScheduleMessage(err.message,"error"));
      if (canOpenProfile) { loadMyProfile().catch(err => showProfileMessage(err.message,"error")); loadProfileOverview().catch(err => console.warn(err)); }
      if (page === "history" && !warmNow) loadAccountHistory().catch(err => showHistoryError(err));
      if (canOpenApprovals && !warmNow) loadApprovalsPage().catch(err => showApprovalsMessage(err.message,"error"));
      if (canOpenAudit) loadAuditLog(0).catch(err => showAuditMessage(err.message,"error"));
      if (canOpenCoverage && !warmNow) loadCoverage().catch(err => toast(err.message,"error"));
      if (canOpenTasks && !warmNow) loadTasksData().catch(err => toast(err.message,"error"));
      if (canOpenGifts && !warmNow) loadGiftsData().catch(err => toast(err.message,"error"));
      if (canOpenPlan && !warmNow) loadPlanPage().catch(err => toast(err.message,"error"));
      if (canOpenCoaching && !warmNow) loadCoaching().catch(err => toast(err.message,"error"));
      document.getElementById("moduleHeading").textContent = label;
      if (page === "teams" && currentProfile?.role === "platform_admin") { await loadOrganizationData(); }
      if (page === "doctors" && !warmNow) { await loadDoctorsData(); }
      if (page === "inventory" && !warmNow) { await loadInventoryData(); }
      if (page === "visits" && !warmNow) { await loadVisitsData(); }
      if (page !== "overview") homeBusy(false);
      if (page === "overview") loadDashboardData().catch(err => console.warn("Dashboard refresh failed:",err));
    });


    const meetingDayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const byId = id => document.getElementById(id);
    function toast(message,type="success",opts){
      const host=byId("toastHost"),msg=String(message??"");if(type==="error"&&ERR_TECH.test(msg))noteError(msg,"message");
      [...host.children].filter(t=>t.dataset.msg===msg).forEach(t=>t.remove());
      const el=document.createElement("div"),text=document.createElement("span"),close=document.createElement("button");
      el.className=`toast ${type}`;el.dataset.msg=msg;el.setAttribute("role",type==="error"?"alert":"status");
      text.textContent=msg;close.type="button";close.textContent="×";close.title="Close";close.addEventListener("click",()=>el.remove());
      el.append(text);
      if(opts&&opts.actions&&opts.actions.length){const bar=document.createElement("span");bar.className="toast-actions";bar.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px";opts.actions.forEach(a=>{const b=document.createElement("button");b.type="button";b.textContent=a.label;b.addEventListener("click",()=>{el.remove();try{a.run();}catch(err){console.warn(err);}});bar.append(b);});text.style.display="block";text.append(bar);}
      el.append(close);host.append(el);
      while(host.children.length>4)host.firstElementChild.remove();
      setTimeout(()=>el.remove(),opts&&opts.actions?15000:type==="error"?12000:type==="warning"?8000:4000);
    }
    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    }
    function showAdminMessage(message,type="success"){toast(message,type);}
    function setButtonBusy(button, busy, busyText="Working…") {
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      button.disabled = busy; button.textContent = busy ? busyText : button.dataset.originalText;
    }
    function activePeople(role) {
      return orgData.profiles.filter(p => p.role === role && p.status === "active");
    }
    function teamLabel(id) { return orgData.teams.find(t => t.id === id)?.name || "Unknown team"; }
    function personLabel(id) { return orgData.profiles.find(p => p.id === id)?.full_name || "Unknown user"; }
    function populateSelect(selectId, rows, placeholder, labelFn) {
      const el = byId(selectId); const previous = el.value;
      el.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + rows.map(row => `<option value="${escapeHtml(row.id)}">${escapeHtml(labelFn(row))}</option>`).join("");
      if (rows.some(row => row.id === previous)) el.value = previous;
    }
    async function loadOrganizationData() {
      if (!supabaseClient || currentProfile?.role !== "platform_admin") return;
      ["teamsTable","peopleTable","supervisorAssignments"].forEach(id => byId(id).innerHTML = '<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>');
      try {
        // Load every RLS-visible organization record in stable pages. Supabase's default
        // response cap must never silently truncate people, teams or assignment history.
        const [teams, profiles, supervisorAssignments, memberAssignments, permissionGrants, pwStatus, targets] = await Promise.all([
          fetchAllStage8Rows(()=>supabaseClient.from("teams").select("id,name,description,normal_meeting_day,is_active,created_at,updated_at").order("name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,role,status,full_name,email,phone,member_code,address,date_of_birth,photo_path,joining_date,created_at").order("full_name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("supervisor_team_assignments").select("id,supervisor_id,team_id,is_active,assigned_at,ended_at").order("assigned_at",{ascending:false}).order("id",{ascending:false})),
          fetchAllStage8Rows(()=>supabaseClient.from("member_team_assignments").select("id,member_id,team_id,supervisor_id,is_current,assigned_at,ended_at").eq("is_current",true).order("assigned_at",{ascending:false}).order("id",{ascending:false})),
          fetchAllStage8Rows(()=>supabaseClient.from("permission_grants").select("id,supervisor_id,permission_key,starts_at,expires_at,revoked_at,reason,created_at").order("created_at",{ascending:false}).order("id",{ascending:false})),
          fetchAllStage8Rows(()=>supabaseClient.from("password_status").select("user_id,temp_issued_at,changed_at").order("user_id")).catch(()=>[]),
          fetchAllStage8Rows(()=>supabaseClient.from("member_targets").select("member_id,weekly,part_time").order("member_id")).catch(()=>[])
        ]);
        orgData = {teams,profiles,supervisorAssignments,memberAssignments,permissionGrants,pwStatus:Object.fromEntries((pwStatus||[]).map(x=>[x.user_id,x])),targets:Object.fromEntries((targets||[]).map(x=>[x.member_id,x]))};
        renderOrganizationData();
        return true;
      } catch (error) {
        showAdminMessage(`Could not load organization data: ${error.message}`,"error");
        ["teamsTable","peopleTable","supervisorAssignments"].forEach(id => byId(id).innerHTML = '<div class="admin-empty">Data could not be loaded. Check access policies and try Refresh data.</div>');
        return false;
      }
    }
    function renderOrganizationData() {
      const activeTeams = orgData.teams.filter(t=>t.is_active).length;
      byId("statTeams").textContent = activeTeams;
      byId("statSupervisors").textContent = activePeople("supervisor").length;
      byId("statMembers").textContent = activePeople("member").length;
      populateSelect("editTeamSelect",orgData.teams,"Select a team",t=>`${t.name}${t.is_active?"":" (inactive)"}`);
      populateSelect("supervisorTeamSelect",orgData.teams.filter(t=>t.is_active),"Select active team",t=>t.name);
      populateSelect("memberTeamSelect",orgData.teams.filter(t=>t.is_active),"Select active team",t=>t.name);
      populateSelect("bulkMemberTeam",orgData.teams.filter(t=>t.is_active),"Select active team",t=>t.name);
      {const f=byId("peopleTeamFilter"),cur=f.value;f.innerHTML='<option value="">All teams</option>'+orgData.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("")+'<option value="none">No team</option>';if([...f.options].some(o=>o.value===cur))f.value=cur;}
      populateSelect("supervisorSelect",activePeople("supervisor"),"Select active supervisor",p=>`${p.full_name} · ${p.email}`);
      populateSelect("memberSelect",activePeople("member"),"Select active member",p=>`${p.full_name} · ${p.member_code||p.email}`);
      renderTeamsTable(); renderSupervisorAssignments(); renderPeopleTable(); updateMemberSupervisorOptions();
      populateSelect("grantSupervisor",activePeople("supervisor"),"Select active supervisor",p=>`${p.full_name} · ${p.email}`);
      renderPermissionGrants();
      loadEditTeamDetails();
    }
    function renderTeamsTable() {
      const rows = orgData.teams.map(team=>{
        const supervisors=orgData.supervisorAssignments.filter(a=>a.team_id===team.id&&a.is_active).length;
        const members=orgData.memberAssignments.filter(a=>a.team_id===team.id).length;
        return `<tr><td><strong>${escapeHtml(team.name)}</strong><div style="color:var(--muted);margin-top:3px">${escapeHtml(team.description||"No description")}</div></td><td>${escapeHtml(meetingDayNames[team.normal_meeting_day]||"Not set")}</td><td>${supervisors}</td><td>${members}</td><td><span class="status-tag ${team.is_active?"active":"inactive"}">${team.is_active?"Active":"Inactive"}</span></td><td><button class="action-btn ${team.is_active?"danger":"secondary"}" data-team-toggle="${escapeHtml(team.id)}" data-active="${team.is_active?"true":"false"}">${team.is_active?"Deactivate":"Activate"}</button></td></tr>`;
      }).join("");
      byId("teamsTable").innerHTML = rows ? `<table class="admin-table"><thead><tr><th>Team</th><th>Meeting day</th><th>Supervisors</th><th>Current members</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="admin-empty">No teams found.</div>';
    }
    function renderSupervisorAssignments() {
      const rows=orgData.supervisorAssignments.filter(a=>a.is_active).map(a=>`<tr><td>${escapeHtml(personLabel(a.supervisor_id))}</td><td>${escapeHtml(teamLabel(a.team_id))}</td><td><button class="action-btn danger" data-remove-supervisor="${escapeHtml(a.id)}">Remove</button></td></tr>`).join("");
      byId("supervisorAssignments").innerHTML=rows?`<table class="admin-table" style="min-width:420px"><thead><tr><th>Supervisor</th><th>Team</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No active supervisor assignments.</div>';
    }
    function renderPermissionGrants() {
      const now=Date.now();
      const rows=(orgData.permissionGrants||[]).map(g=>{
        const supervisor=personLabel(g.supervisor_id);
        const expired=g.expires_at && new Date(g.expires_at).getTime()<=now;
        const active=!g.revoked_at&&!expired&&new Date(g.starts_at).getTime()<=now;
        const status=g.revoked_at?"Revoked":expired?"Expired":active?"Active":"Scheduled";
        return `<tr><td>${escapeHtml(supervisor)}</td><td>${escapeHtml(g.permission_key.replaceAll("_"," "))}</td><td>${escapeHtml(new Date(g.starts_at).toLocaleString())}</td><td>${g.expires_at?escapeHtml(new Date(g.expires_at).toLocaleString()):"Until revoked"}</td><td><span class="${active?'grant-active':expired||g.revoked_at?'grant-expired':''}">${status}</span></td><td>${!g.revoked_at&&!expired?`<button class="action-btn danger" data-revoke-grant="${escapeHtml(g.id)}">Revoke</button>`:"—"}</td></tr>`;
      }).join("");
      byId("permissionGrantTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Supervisor</th><th>Authority</th><th>Starts</th><th>Expires</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No delegated authority grants yet.</div>';
    }
    function pwWhen(x){const d=new Date(x);if(isNaN(d))return "";return d.toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"Asia/Damascus"})+" "+d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Damascus"});}
    function pwStatusTag(id){
      const st=(orgData.pwStatus||{})[id];if(!st)return "";
      if(st.changed_at&&(!st.temp_issued_at||st.changed_at>=st.temp_issued_at))return ` <span class="pw-state ok" title="The person chose their own password. Only they know it."><span>Changed by user</span> · <bdi dir="ltr">${escapeHtml(pwWhen(st.changed_at))}</bdi></span>`;
      if(st.temp_issued_at)return ` <span class="pw-state warn" title="The person has not changed the temporary password yet."><span>Temporary password</span> · <bdi dir="ltr">${escapeHtml(pwWhen(st.temp_issued_at))}</bdi></span>`;
      return "";
    }
    // ---- Weekly visit target per member: 60 unless the administrator sets another; a field day is a fifth of it ----
    const targetOf=id=>{const t=(orgData.targets||{})[id];return {weekly:Number(t?.weekly||60),part:!!t?.part_time};};
    const targetLabel=id=>{const t=targetOf(id);return `Visit target: ${t.weekly}${t.part?" (part-time)":""}`;};
    async function editMemberTarget(id){
      const p=orgData.profiles.find(x=>x.id===id),t=targetOf(id);if(!p)return;
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px"><span>Visit target</span> · <bdi>${escapeHtml(p.full_name)}</bdi></h2>
        <div><label for="mtType">Work type</label><select id="mtType"><option value="full"${t.part?"":" selected"}>Full-time</option><option value="part"${t.part?" selected":""}>Part-time</option></select></div>
        <div><label for="mtWeekly">Doctor visits a week</label><input id="mtWeekly" type="number" min="5" max="200" step="1" value="${t.weekly}"></div>
        <p class="fine" style="margin:0"><span>Doctor visits on a field day:</span> <strong id="mtDay"></strong></p>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save target</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,(d,fin)=>{
        const w=d.querySelector("#mtWeekly"),ty=d.querySelector("#mtType"),day=()=>{d.querySelector("#mtDay").textContent=Number(w.value)>0?String(Math.ceil(Number(w.value)/5)):"—";};day();
        w.addEventListener("input",day);ty.addEventListener("change",()=>{if(ty.value==="part"&&Number(w.value)===60)w.value=30;else if(ty.value==="full"&&Number(w.value)===30)w.value=60;day();});
        d.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
        d.querySelector("[data-ok]").addEventListener("click",()=>{const n=Number(w.value);if(!Number.isInteger(n)||n<5||n>200){const x=d.querySelector("[data-err]");x.textContent="Enter a weekly target between 5 and 200";x.classList.remove("hidden");return;}fin({weekly:n,part:ty.value==="part"});});});
      if(!out)return;
      try{const {error}=await supabaseClient.rpc("admin_set_member_target",{p_member_id:id,p_weekly:out.weekly,p_part_time:out.part});if(error)throw error;
        orgData.targets={...(orgData.targets||{}),[id]:{member_id:id,weekly:out.weekly,part_time:out.part}};renderPeopleTable();toast("Visit target saved.","success");}
      catch(err){toast(err.message,"error");}
    }
    byId("peopleTable").addEventListener("click",e=>{const b=e.target.closest("[data-target-person]");if(b)editMemberTarget(b.dataset.targetPerson);});
    function renderPeopleTable() {
      const term=(byId("peopleSearch").value||"").trim().toLowerCase();
      const tf=byId("peopleTeamFilter")?.value||"";
      const teamsOf=p=>p.role==="member"?orgData.memberAssignments.filter(a=>a.member_id===p.id).map(a=>a.team_id):orgData.supervisorAssignments.filter(a=>a.supervisor_id===p.id&&a.is_active).map(a=>a.team_id);
      const rows=orgData.profiles.filter(p=>{if(tf){const ts=teamsOf(p);if(tf==="none"?ts.length:!ts.includes(tf))return false;}return `${p.full_name} ${p.email} ${p.member_code||""} ${p.role} ${p.status}`.toLowerCase().includes(term);});
      const html=limitRows("people",rows,term,renderPeopleTable).map(p=>`<tr><td><div class="person-cell">${miniAvatar(p)}<div><strong>${escapeHtml(p.full_name)}</strong><div style="color:var(--muted)">${escapeHtml(p.email)}</div></div></div></td><td>${escapeHtml(p.role.replaceAll("_"," "))}</td><td>${escapeHtml(p.member_code||"—")}</td><td><span class="status-tag ${escapeHtml(p.status)}">${escapeHtml(p.status)}</span></td><td>${p.id===currentProfile.id?'<span style="color:var(--muted)">Current account</span>':`<select class="inline-select" data-status-select="${escapeHtml(p.id)}"><option value="active" ${p.status==="active"?"selected":""}>Active</option><option value="inactive" ${p.status==="inactive"?"selected":""}>Inactive</option><option value="suspended" ${p.status==="suspended"?"selected":""}>Suspended</option><option value="pending" ${p.status==="pending"?"selected":""}>Pending</option></select> <button class="action-btn secondary" data-save-status="${escapeHtml(p.id)}">Save</button>${p.role!=="platform_admin"?` <button class="action-btn secondary" data-reset-password="${escapeHtml(p.id)}">Reset password</button>${pwStatusTag(p.id)}`:""} <button class="action-btn secondary" data-signout-person="${escapeHtml(p.id)}">Sign out of all devices</button>${p.role==="member"?` <button class="action-btn secondary" data-target-person="${escapeHtml(p.id)}">${targetLabel(p.id)}</button>`:""}`}</td></tr>`).join("");
      byId("peopleTable").innerHTML=html?`<table class="admin-table"><thead><tr><th>Person</th><th>Role</th><th>Member code</th><th>Status</th><th>Change status</th></tr></thead><tbody>${html}</tbody></table>${moreBar("people",rows.length)}`:emptyAction("No matching profiles.",term?"Clear search":"","clear:peopleSearch");
    }
    function loadEditTeamDetails() {
      const team=orgData.teams.find(t=>t.id===byId("editTeamSelect").value);
      if(!team) {byId("editTeamName").value="";byId("editTeamDescription").value="";return;}
      byId("editTeamName").value=team.name;
      byId("editTeamDescription").value=team.description||"";
      byId("editTeamMeeting").value=team.normal_meeting_day==null?"":String(team.normal_meeting_day);
    }
    function updateMemberSupervisorOptions() {
      const teamId=byId("memberTeamSelect").value;
      const activeIds=new Set(orgData.supervisorAssignments.filter(a=>a.is_active&&a.team_id===teamId).map(a=>a.supervisor_id));
      const supervisors=activePeople("supervisor").filter(p=>activeIds.has(p.id));
      populateSelect("memberSupervisorSelect",supervisors,"Select supervisor for this team",p=>`${p.full_name} · ${p.email}`);
    }
    async function callAdminRpc(name,args,successMessage) {
      const {error}=await supabaseClient.rpc(name,args);
      if(error) throw error;
      const loaded = await loadOrganizationData();
      if (loaded) showAdminMessage(successMessage,"success");
    }

    byId("createTeamForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;if(Number(byId("newTeamMeeting").value)===5){showAdminMessage("Friday is the weekly holiday and cannot be selected as a team meeting day.","error");return;}setButtonBusy(button,true);
      try {await callAdminRpc("admin_create_team",{p_name:byId("newTeamName").value.trim(),p_description:byId("newTeamDescription").value.trim()||null,p_normal_meeting_day:Number(byId("newTeamMeeting").value)},"Team created successfully.");byId("createTeamForm").reset();}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("editTeamSelect").addEventListener("change",loadEditTeamDetails);
    byId("editTeamForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;if(byId("editTeamMeeting").value===""){showAdminMessage("Choose the normal meeting day for this team.","error");return;}if(Number(byId("editTeamMeeting").value)===5){showAdminMessage("Friday is the weekly holiday. Please choose another meeting day before saving.","error");return;}setButtonBusy(button,true);
      try {await callAdminRpc("admin_update_team_details",{p_team_id:byId("editTeamSelect").value,p_name:byId("editTeamName").value.trim(),p_description:byId("editTeamDescription").value.trim()||null,p_normal_meeting_day:Number(byId("editTeamMeeting").value)},"Team details updated successfully.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("assignSupervisorForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try {await callAdminRpc("admin_assign_supervisor_to_team",{p_supervisor_id:byId("supervisorSelect").value,p_team_id:byId("supervisorTeamSelect").value},"Supervisor assigned to the team.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("assignMemberForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try {await callAdminRpc("admin_assign_member_to_team",{p_member_id:byId("memberSelect").value,p_team_id:byId("memberTeamSelect").value,p_supervisor_id:byId("memberSupervisorSelect").value},"Member assignment saved. Previous assignment history is retained.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("memberTeamSelect").addEventListener("change",updateMemberSupervisorOptions);
    byId("refreshOrgButton").addEventListener("click",()=>{loadOrganizationData();});
    byId("peopleSearch").addEventListener("input",renderPeopleTable);
    byId("peopleTeamFilter").addEventListener("change",renderPeopleTable);
    byId("teamsTable").addEventListener("click",async e=>{
      const button=e.target.closest("[data-team-toggle]");if(!button)return;
      const isActive=button.dataset.active==="true";
      if(!await askConfirm(isActive?"Deactivate this team?":"Activate this team?",isActive?"Any current members must be reassigned first.":"The team becomes available again for assignments.",isActive?"Deactivate":"Activate",isActive))return;
      setButtonBusy(button,true);
      try {await callAdminRpc("admin_set_team_active",{p_team_id:button.dataset.teamToggle,p_is_active:!isActive},`Team ${isActive?"deactivated":"activated"} successfully.`);}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("supervisorAssignments").addEventListener("click",async e=>{
      const button=e.target.closest("[data-remove-supervisor]");if(!button)return;
      if(!await askConfirm("Remove this supervisor from the team?","Reassign their current members first.","Remove",true))return;
      setButtonBusy(button,true);
      try {await callAdminRpc("admin_remove_supervisor_from_team",{p_assignment_id:button.dataset.removeSupervisor},"Supervisor removed from the team.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("peopleTable").addEventListener("click",async e=>{
      const button=e.target.closest("[data-save-status]");if(!button)return;
      const profileId=button.dataset.saveStatus;const select=byId("peopleTable").querySelector(`[data-status-select="${profileId}"]`);
      const status=select?.value;if(!status)return;
      const picked=await askNote("Change account status?",`The account will be set to "${status}". This is recorded in the audit log.`,{okLabel:"Change status",placeholder:"Optional reason",danger:status!=="active"});if(!picked||!await confirmPassword("Enter your password to change this account."))return;const reason=picked.note||"";
      setButtonBusy(button,true);
      try {await callAdminRpc("admin_set_profile_status",{p_profile_id:profileId,p_status:status,p_reason:reason},"Account status updated.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("peopleTable").addEventListener("click",async e=>{
      const button=e.target.closest("[data-signout-person]");if(!button)return;const p=orgData.profiles.find(x=>x.id===button.dataset.signoutPerson);
      if(!await askConfirm("Sign this person out everywhere?",`${p?.full_name||""}: ${T("use this for a lost or stolen phone. They need their password to sign in again.")}`,"Sign out of all devices",true))return;
      if(!await confirmPassword("Enter your password to sign this person out."))return;
      setButtonBusy(button,true);
      try{const {data,error}=await supabaseClient.rpc("sign_out_person",{p_user:button.dataset.signoutPerson});if(error)throw error;toast(data?"Signed out of all devices.":"This person was not signed in anywhere.");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("profileRole").addEventListener("change",()=>{
      const isMember=byId("profileRole").value==="member";
      byId("memberCodeField").classList.toggle("hidden",!isMember);
      byId("profileMemberCode").required=isMember;
    });
    byId("createProfileForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;if(!await confirmPassword("Enter your password to create an account."))return;setButtonBusy(button,true);
      const role=byId("profileRole").value;
      try {
        const {error}=await supabaseClient.rpc("admin_create_profile_for_auth_user",{
          p_user_id:byId("profileAuthId").value.trim(),p_role:role,p_full_name:byId("profileFullName").value.trim(),p_email:byId("profileEmail").value.trim(),p_member_code:role==="member"?byId("profileMemberCode").value.trim():null
        });
        if(error)throw error;
        byId("createProfileForm").reset();byId("memberCodeField").classList.remove("hidden");byId("profileMemberCode").required=true;
        const loaded = await loadOrganizationData();
        if (loaded) showAdminMessage("Medfield profile created. Assign the new member or supervisor to a team when appropriate.");
      }catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });


    byId("grantDuration").addEventListener("change",()=>{
      const custom=byId("grantDuration").value==="custom";
      byId("grantCustomExpiryField").classList.toggle("hidden",!custom);
      byId("grantCustomExpiry").required=custom;
    });
    byId("grantPermissionForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;if(!await confirmPassword("Enter your password to give this authority."))return;setButtonBusy(button,true,"Granting…");
      try{
        const now=new Date();let expires=null;const duration=byId("grantDuration").value;
        if(duration==="day")expires=new Date(now.getTime()+24*60*60*1000).toISOString();
        else if(duration==="week")expires=new Date(now.getTime()+7*24*60*60*1000).toISOString();
        else if(duration==="custom"){const value=byId("grantCustomExpiry").value;if(!value)throw new Error("Choose an expiry date and time.");expires=new Date(value).toISOString();if(new Date(expires)<=new Date(now.getTime()+24*60*60*1000))throw new Error("A custom authority period must be longer than one day.");}
        const {error}=await supabaseClient.rpc("admin_grant_supervisor_permission",{p_supervisor_id:byId("grantSupervisor").value,p_permission_key:byId("grantPermissionKey").value,p_starts_at:now.toISOString(),p_expires_at:expires,p_reason:byId("grantReason").value.trim()||null});
        if(error)throw error;byId("grantPermissionForm").reset();byId("grantCustomExpiryField").classList.add("hidden");await loadOrganizationData();showAdminMessage("Supervisor authority granted successfully.","success");
      }catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("permissionGrantTable").addEventListener("click",async e=>{
      const button=e.target.closest("[data-revoke-grant]");if(!button)return;
      if(!await askConfirm("Revoke this authority?","The supervisor loses it immediately.","Revoke",true))return;setButtonBusy(button,true,"Revoking…");
      try{const {error}=await supabaseClient.rpc("admin_revoke_supervisor_permission",{p_grant_id:button.dataset.revokeGrant,p_reason:"Revoked by Platform Administrator"});if(error)throw error;await loadOrganizationData();showAdminMessage("Authority revoked immediately.","success");}
      catch(err){showAdminMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });

