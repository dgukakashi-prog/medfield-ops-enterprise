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
        ${canReview?`<div class="doctor-form" style="margin-top:12px"><div class="wide"><label for="rvNote">Review note (optional)</label><textarea id="rvNote" maxlength="1000" placeholder="Feedback for the member"></textarea></div><div class="wide"><button type="button" class="action-btn" id="rvReviewNext">Reviewed, next report</button> <button type="button" class="action-btn secondary" id="rvReview">Mark reviewed</button></div></div>`:""}`;
    }
    byId("rvClose").addEventListener("click",closeReportViewer);
    byId("reportViewer").addEventListener("click",async e=>{
      if(e.target===byId("reportViewer")){closeReportViewer();return;}
      const lb=e.target.closest("[data-rv-late]");if(lb&&rvCurrent){const id=rvCurrent.report.id;if(await decideLateReport(id,lb.dataset.rvLate==="1",lb))await openReportViewer(id);return;}
      const btn=e.target.closest("#rvReview,#rvReviewNext");if(!btn||!rvCurrent)return;
      const id=rvCurrent.report.id,goNext=btn.id==="rvReviewNext";setButtonBusy(btn,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("supervisor_review_daily_report",{p_daily_report_id:id,p_review_note:byId("rvNote").value.trim()||null});if(error)throw error;toast("Report marked as reviewed and member notified.");if(goNext)await openNextReview(id);else await openReportViewer(id);if(!byId("visitsManagementPage").classList.contains("hidden"))loadSupervisorReports(false);if(!byId("overviewPage").classList.contains("hidden"))loadDashboardData();}
      catch(err){toast(err.message,"error");setButtonBusy(btn,false);}
    });
    // The next submitted report of the last 60 days that nobody has reviewed yet.
    async function openNextReview(doneId){
      const r=await supabaseClient.rpc("reports_page",{p_from:shiftISO(todayISO(),-60),p_to:todayISO(),p_member_id:null,p_team_id:null,p_filter:"review",p_search:"",p_offset:0,p_limit:15});if(r.error)throw r.error;
      const next=(Array.isArray(r.data?.rows)?r.data.rows:[]).find(x=>x.id!==doneId&&x.status==="submitted");
      if(!next){closeReportViewer();toast("All submitted reports are reviewed.","success");return;}
      await openReportViewer(next.id);byId("rvBody").closest("[role=dialog],.report-sheet,#reportViewer")?.scrollTo?.(0,0);
    }
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!byId("reportViewer").classList.contains("hidden"))closeReportViewer();});
    // ---- A report sent after the deadline carries the member's reason; the supervisor accepts it or not ----
    function lateReviewTag(st){return st==="approved"?'<span class="status-tag active">Late reason accepted</span>':st==="rejected"?'<span class="status-tag suspended">Late reason not accepted</span>':'<span class="status-tag pending">Late reason waiting</span>';}
    async function decideLateReport(id,approve,btn){
      const picked=await askNote(approve?"Accept the reason?":"Do not accept the reason?",approve?"The report will not count as late at payroll. The member will be notified.":"The report stays as submitted after the deadline. The member will be notified.",{okLabel:approve?"Accept reason":"Do not accept",placeholder:"Optional note",danger:!approve});
      if(!picked)return false;if(btn)setButtonBusy(btn,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("supervisor_decide_late_report",{p_report_id:id,p_approve:approve,p_review_note:picked.note||null});if(error)throw error;
        toast(approve?"Reason accepted and member notified.":"Reason not accepted and member notified.");
        if(!byId("dayOffManagementPage").classList.contains("hidden"))loadSupervisorExceptionQueue().catch(()=>null);return true;}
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
      try{const {data,error}=await homeGet("person",()=>supabaseClient.rpc("person_info"));if(error)throw error;const e=escapeHtml;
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
    function ttNoPlan(m,st){return !st.off&&!st.exempt&&!m.plan_block&&!m.meeting_today&&!m.meeting_day&&!Number(m.planned||0);}
    function ttSep(){return document.documentElement.lang==="ar"?"، ":", ";}
    function ttPlaces(m){return (m.places||[]).map(p=>p.name==="Other"?T("Other"):p.name);}
    function renderTeamToday(data){
      const list=(data&&data.members)||[],e=escapeHtml,admin=currentProfile?.role==="platform_admin";
      const states=list.map(m=>({m,st:teamTodayState(m)})),active=states.filter(x=>!x.st.off&&!x.st.exempt),done=active.filter(x=>x.st.key==="submitted").length,away=states.filter(x=>x.st.off).length,meet=states.filter(x=>x.st.exempt).length;
      states.forEach(x=>{x.np=ttNoPlan(x.m,x.st);});
      tt.members=new Map(states.map(x=>[x.m.member_id,x]));
      const sum=byId("teamTodaySummary");
      if(!list.length)sum.textContent="No members in your scope.";
      else if(data&&data.holiday_name)sum.innerHTML=`<span>National holiday</span>: <bdi>${e(data.holiday_name)}</bdi>. <span>No reports are expected today.</span>`;
      else if(data&&data.is_friday)sum.innerHTML="<span>Friday is the weekly holiday. No reports are expected today.</span>";
      else sum.textContent=`${done} of ${active.length} submitted`+(away?` · ${away} on leave`:"")+(meet?` · ${meet} meeting day`:"");
      tt.scLabel=list.length&&!(data&&(data.holiday_name||data.is_friday))?`${done} of ${active.length} submitted`:"";scSet("team",tt.scLabel);
      const counts={};states.filter(x=>!x.st.off).forEach(x=>{counts[x.st.key]=(counts[x.st.key]||0)+1;});
      byId("teamTodayChips").innerHTML=["report_pending","not_started","preparing","in_field","meeting_done","submitted"].filter(k=>counts[k]).map(k=>`<span class="status-tag ${TODAY_STATES[k].cls}"><bdi>${counts[k]}</bdi> <span>${TODAY_STATES[k].label}</span></span>`).join("");
      states.sort((a,b)=>(b.np-a.np)||a.st.rank-b.st.rank||String(a.m.name).localeCompare(String(b.m.name)));
      const action=({m,st,np})=>{const id=e(m.member_id);
        if(admin)return np?(m.flagged?'<span class="metric-note">Supervisor noted</span>':`<button class="action-btn secondary" type="button" data-tt-flag="${id}">Note supervisor</button>`):"";
        if(np)return (m.plan_reminded?'<span class="metric-note">Reminded</span> ':"")+`<button class="action-btn secondary" type="button" data-tt-plan="${id}">Remind to plan</button>`;
        return st.remind?(m.reminded?'<span class="metric-note">Reminded</span> ':"")+`<button class="action-btn secondary" type="button" data-remind-member="${id}">Remind to report</button>`:"";};
      const row=x=>{const {m,st,np}=x,t=hhmm(st.key==="report_pending"?m.finished_at:st.key==="in_field"?m.in_field_at:st.key==="preparing"?m.preparing_at:null),pl=ttPlaces(m);
        const where=st.off||st.exempt?"—":pl.length?pl.map(n=>`<bdi>${e(n)}</bdi>`).join(ttSep()):np?'<span class="status-tag pending">No plan</span>':"—";
        return `<tr class="row-link" tabindex="0" data-record="${e(m.member_id)}" data-tt-member="${e(m.member_id)}"><td><strong>${e(m.name||"—")}</strong>${np?' <span class="tt-bang" title="No plan today" aria-label="No plan today">!</span>':""}</td><td><span class="tt-cell"><span class="status-tag ${st.cls}">${e(st.label)}</span>${m.is_late?' <span class="status-tag pending">Late</span>':""}${m.meeting_day&&st.key!=="meeting_done"?' <span class="status-tag info">Meeting day</span>':m.meeting_today&&st.key!=="meeting_done"&&!st.off?' <span class="status-tag info">Meeting day today</span>':""}${t?` <span class="metric-note"><bdi dir="ltr">${e(t)}</bdi></span>`:""}</span></td><td class="tt-where"><span class="tt-cell">${where}</span></td><td>${action(x)}</td></tr>`;};
      const table=arr=>`<table class="admin-table tt-table"><thead><tr><th>Member</th><th>Today</th><th>Where</th><th>Action</th></tr></thead><tbody>${arr.map(row).join("")}</tbody></table>`;
      const groups=new Map();states.forEach(x=>{const tid=x.m.team_id||ttTeamOf(x.m);if(!groups.has(tid))groups.set(tid,[]);groups.get(tid).push(x);});
      if(!list.length){byId("teamTodayList").innerHTML="";return;}
      const single=groups.size<=1,cards=ttView()==="cards",at={};byId("teamTodayList").querySelectorAll(".tt-team").forEach(d=>{const s=d.querySelector("tbody");if(s)at[d.dataset.tt]=s.scrollLeft;});
      byId("teamTodayList").innerHTML=[...groups.entries()].sort((x,y)=>String(ttTeamInfo(x[0],x[1]).name).localeCompare(String(ttTeamInfo(y[0],y[1]).name),undefined,{numeric:true})).map(([tid,arr])=>{
        const info=ttTeamInfo(tid,arr),act=arr.filter(x=>!x.st.off).length,np=arr.filter(x=>x.np).length;
        const areas=[];arr.forEach(x=>ttPlaces(x.m).forEach(n=>{if(!areas.includes(n))areas.push(n);}));
        const isOpen=tt.open.has(tid)||(single&&!admin&&!tt.closed.has(tid));
        return `<details class="tt-team" data-tt="${e(tid)}"${isOpen?" open":""}><summary><span class="tt-name"><strong><bdi>${e(info.name)}</bdi></strong>${info.sup?` <span class="tt-sup"><bdi>${e(info.sup)}</bdi></span>`:""}</span><span class="tt-sum"><span><bdi>${act}</bdi> <span>active today</span></span>${np?`<span class="status-tag pending tt-np"><b aria-hidden="true">!</b> <bdi>${np}</bdi> <span>without a plan</span></span>`:""}</span></summary><div class="tt-body"><p class="tt-areas"><strong>Today's areas:</strong> ${areas.length?areas.map(n=>`<bdi>${e(n)}</bdi>`).join(ttSep()):'<span class="metric-note">No plans yet</span>'}</p>${arr.length>1?ttBar(arr.length,cards):""}${table(arr)}</div></details>`;}).join("");
      byId("teamTodayList").classList.toggle("tt-cards",cards);
      byId("teamTodayList").querySelectorAll(".tt-team").forEach(d=>{const s=d.querySelector("tbody");if(at[d.dataset.tt])s.scrollLeft=at[d.dataset.tt];ttCount(s);});
    }
    // Two ways to see a team: one person at a time (swipe), or everyone in rows. The choice is remembered on the device.
    const ttViewKey=()=>`zy.tt.view.${currentProfile?.id}`,ttView=()=>lsGet(ttViewKey())==="list"?"list":"cards";
    const TT_VI={list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',cards:'<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M2.5 7v10M21.5 7v10"/>'};
    function ttBar(n,cards){const ic=k=>`<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TT_VI[k]}</svg>`,b=(k,l)=>`<button type="button" class="tt-vb" data-tt-view="${k}" aria-pressed="${(k==="cards")===cards}" aria-label="${l}" title="${l}">${ic(k)}</button>`;
      return `<div class="tt-bar"><div class="tt-step"><button type="button" class="tt-vb" data-tt-step="-1" aria-label="Previous person">‹</button><span class="tt-i" dir="ltr">1 / ${n}</span><button type="button" class="tt-vb" data-tt-step="1" aria-label="Next person">›</button></div><div class="tt-views" role="group" aria-label="View">${b("cards","One by one")}${b("list","Everyone in rows")}</div></div>`;}
    // Which card is in front: the one nearest to the starting edge, or the last when the end is reached.
    function ttIndex(s){const r=[...s.children];if(!r.length||!s.clientWidth)return 0;if(Math.abs(s.scrollLeft)+s.clientWidth>=s.scrollWidth-4&&Math.abs(s.scrollLeft)>4)return r.length-1;const w=r.length>1?Math.abs(r[1].offsetLeft-r[0].offsetLeft):1;return Math.min(r.length-1,Math.round(Math.abs(s.scrollLeft)/(w||1)));}
    function ttCount(s){const x=s?.closest(".tt-body")?.querySelector(".tt-i");if(x)x.textContent=`${ttIndex(s)+1} / ${s.children.length}`;}
    byId("teamTodayList")?.addEventListener("scroll",ev=>{if(ev.target.tagName==="TBODY")ttCount(ev.target);},true);
    byId("teamTodayList")?.addEventListener("click",ev=>{
      const v=ev.target.closest("[data-tt-view]"),st=ev.target.closest("[data-tt-step]");
      if(v){lsSet(ttViewKey(),v.dataset.ttView);const cards=ttView()==="cards";byId("teamTodayList").classList.toggle("tt-cards",cards);byId("teamTodayList").querySelectorAll("[data-tt-view]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.ttView==="cards")===cards)));byId("teamTodayList").querySelectorAll("tbody").forEach(s=>{s.scrollLeft=0;ttCount(s);});}
      else if(st){const s=st.closest(".tt-body").querySelector("tbody"),r=s.children,w=r.length>1?r[1].offsetLeft-r[0].offsetLeft:0;s.scrollBy({left:w*Number(st.dataset.ttStep),behavior:"smooth"});}});
    async function ttNote(memberId,to,kind,body){
      const {data,error}=await supabaseClient.rpc("overview_send_note",{p_member_id:memberId,p_to:to,p_kind:kind,p_body:body||null});if(error)throw error;
      if(data&&data.sent)toast(to==="supervisor"?"The supervisor was told.":"Note sent.","success");
      else toast(({recent:"Already sent today.",has_plan:"This member now has a plan.",not_working:"This member is not working today.",no_supervisor:"This member has no supervisor."})[data&&data.reason]||"Nothing was sent.","info");
      return data;
    }
    async function openTtMember(id){
      const x=tt.members&&tt.members.get(id);if(!x)return;const {m,st}=x,e=escapeHtml,admin=currentProfile?.role==="platform_admin";
      const times=[["Preparing",m.preparing_at],["In the field",m.in_field_at],["Finished",m.finished_at]].filter(t=>t[1]).map(t=>`<span>${T(t[0])} <bdi dir="ltr">${e(hhmm(t[1]))}</bdi></span>`).join(" · ");
      await openDialog(`<h2 style="margin:0 0 4px"><bdi>${e(m.name||"—")}</bdi></h2><p class="fine" style="margin:0 0 12px">${m.team?`<bdi>${e(m.team)}</bdi> · `:""}<span class="status-tag ${st.cls}">${e(T(st.label))}</span>${times?`<br>${times}`:""}</p>
        <div class="stage8-grid tt-dgrid"><div class="stage8-stat"><small>Doctors today</small><strong>${st.off?"—":Number(m.doctors||0)}</strong></div><div class="stage8-stat"><small>This week</small><strong>${m.week_target!=null?`<bdi dir="ltr">${Number(m.week_done)} / ${Number(m.week_target)}</bdi>`:"—"}</strong></div><div class="stage8-stat"><small>Pharmacies today</small><strong>${st.off?"—":Number(m.pharmacies||0)}</strong></div></div>
        <div id="ttDay" class="tt-day"><div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div></div>
        <label for="ttNoteText" style="display:block;margin-top:14px;font-weight:600">Note</label><textarea id="ttNoteText" maxlength="500" rows="3" dir="auto" style="width:100%" placeholder="Write a note"></textarea>
        <p class="fine" style="margin:4px 0 0">${admin?"A note to the member also goes to their supervisor.":"The member gets this note in their notifications."}</p>
        <div class="admin-actions" style="margin-top:12px">${admin?'<button class="action-btn secondary" type="button" data-tt-send="supervisor">Note to supervisor</button>':""}<button class="action-btn" type="button" data-tt-send="member">Note to member</button><button class="action-btn secondary" type="button" data-tt-close>Close</button></div>`,(dlg,finish)=>{
        dlg.querySelector("[data-tt-close]").addEventListener("click",()=>finish(null));
        dlg.querySelectorAll("[data-tt-send]").forEach(b=>b.addEventListener("click",async()=>{const txt=dlg.querySelector("#ttNoteText").value.trim();if(!txt){toast("Write the note first.","error");return;}
          setButtonBusy(b,true,"Sending…");try{const r=await ttNote(id,b.dataset.ttSend,"note",txt);if(r&&r.sent)finish(true);}catch(err){toast(err.message||"Could not send the note.","error");}finally{setButtonBusy(b,false);}}));
        (async()=>{const host=dlg.querySelector("#ttDay");
          try{const {data,error}=await supabaseClient.rpc("overview_member_day",{p_member_id:id});if(error)throw error;host.innerHTML=ttDayHtml(data||{},m,st);}
          catch(err){host.innerHTML='<div class="admin-empty">The plan could not be loaded.</div>';console.warn(err);}})();
      });
    }
    function ttDayHtml(d,m,st){
      const e=escapeHtml,plan=d.plan||[],by=new Map();plan.forEach(p=>{const k=p.location==="Other"?T("Other"):p.location;if(!by.has(k))by.set(k,[]);by.get(k).push(p);});
      const prev=d.prev_block?T("Not a working day"):d.prev_status==null?T("No report"):d.prev_status==="open"?T("Not submitted"):(d.prev_late_review==="pending"?T("Submitted after deadline · waiting for a decision"):d.prev_late_review==="rejected"?T("Submitted after deadline"):d.prev_late?T("Submitted late"):T("Submitted"));
      const prevCls=d.prev_status==null||d.prev_status==="open"?(d.prev_block?"inactive":"pending"):"active";
      const planHtml=plan.length?[...by.entries()].map(([loc,arr])=>`<div class="tt-ploc"><strong><bdi>${e(loc)}</bdi></strong> <span class="metric-note"><bdi>${arr.length}</bdi></span><ul>${arr.map(p=>`<li>${p.visited?'<span class="tt-done" aria-label="Visited">✓</span> ':""}<bdi>${e(p.doctor||"—")}</bdi>${p.specialty?` <span class="metric-note"><bdi>${e(p.specialty)}</bdi></span>`:""}</li>`).join("")}</ul></div>`).join(""):`<div class="admin-empty">${st.off||st.exempt||m.plan_block?T("No plan is needed today."):T("No plan for today.")}</div>`;
      return `<h3 class="tt-h">Today's plan</h3>${planHtml}<h3 class="tt-h">Last working day's report</h3><p style="margin:0"><bdi dir="ltr">${e(d.prev_date||"")}</bdi> <span class="status-tag ${prevCls}">${e(prev)}</span>${d.prev_report_id?` <button type="button" class="link-btn" data-open-report="${e(d.prev_report_id)}">Open report</button>`:""}</p>`;
    }
    const tt={open:new Set(),closed:new Set(),supByTeam:null,members:null};
    function ttTeamOf(m){const a=(scopeData.mta||[]).find(r=>r.member_id===m.member_id);return a?a.team_id:("name:"+(m.team||""));}
    function ttTeamInfo(tid,arr){const t=(scopeData.teams||[]).find(x=>x.id===tid);return {name:t?t.name:((arr[0]&&arr[0].m.team)||T("No team")),sup:(tt.supByTeam&&tt.supByTeam[tid])||""};}
    document.addEventListener("toggle",ev=>{const d=ev.target;if(d&&d.classList&&d.classList.contains("tt-team")){if(d.open){tt.open.add(d.dataset.tt);tt.closed.delete(d.dataset.tt);}else{tt.open.delete(d.dataset.tt);tt.closed.add(d.dataset.tt);}}},true);
    async function loadTeamToday(){
      const sec=byId("teamTodaySection");if(!sec)return;
      if(!currentProfile||currentProfile.role==="member"||!supabaseClient){sec.classList.add("hidden");return;}
      sec.classList.remove("hidden");
      const pick=byId("teamTodayTeam"),admin=currentProfile.role==="platform_admin";
      try{
        if(admin){
          if(!pick.options.length){const sd=await loadScopeLists();pick.innerHTML='<option value="">All teams</option>'+sd.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");}
        }
        pick.classList.add("hidden");
        await loadScopeLists();
        const supJob=(async()=>{if(!tt.supByTeam){tt.supByTeam={};try{const r=await homeGet("sup_assign",()=>supabaseClient.from("supervisor_team_assignments").select("team_id,supervisor_id").eq("is_active",true));(r.data||[]).forEach(x=>{const n=((scopeData.supervisors||[]).find(p=>p.id===x.supervisor_id)||{}).full_name;if(n)tt.supByTeam[x.team_id]=tt.supByTeam[x.team_id]?tt.supByTeam[x.team_id]+", "+n:n;});}catch(_){}
          if(currentProfile.role==="supervisor")(scopeData.teams||[]).forEach(t=>{if(!tt.supByTeam[t.id])tt.supByTeam[t.id]=byId("userName").textContent||"";});}})();
        const [{data,error}]=await Promise.all([homeGet("team_today",()=>supabaseClient.rpc("team_today_status",{p_team_id:null})),supJob]);if(error)throw error;renderTeamToday(data);
      }
      catch(err){byId("teamTodaySummary").textContent="Could not load today's team.";byId("teamTodayList").innerHTML="";byId("teamTodayChips").innerHTML="";console.warn("team_today_status failed:",err);}
    }
    byId("teamTodayTeam")?.addEventListener("change",()=>loadTeamToday());
    byId("teamTodayList")?.addEventListener("keydown",e=>{const r=e.target.closest&&e.target.closest("[data-tt-member]");if(r&&e.target===r&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openTtMember(r.dataset.ttMember);}});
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
      try{const {data,error}=await homeGet("my_today",()=>supabaseClient.rpc("my_today_state"));if(error)throw error;renderMyDay(data);}catch(err){card.classList.add("hidden");console.warn("my_today_state failed:",err);}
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
      if(!await askConfirm("Add this national holiday?","Members and supervisors will be notified. No report is needed on these days and the visit target is lowered by one day's visits for each working day.","Add holiday"))return;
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
      const f=e.target.closest("[data-tt-flag],[data-tt-plan]");
      if(f){e.stopPropagation();f.disabled=true;try{const sup=!!f.dataset.ttFlag;await ttNote(sup?f.dataset.ttFlag:f.dataset.ttPlan,sup?"supervisor":"member","no_plan");await loadTeamToday();}catch(err){toast(err.message||"Could not send.","error");f.disabled=false;}return;}
      const rowEl=!e.target.closest("button,a,summary")&&e.target.closest("[data-tt-member]");if(rowEl){openTtMember(rowEl.dataset.ttMember);return;}
      const b=e.target.closest("[data-remind-member]");if(!b)return;
      b.disabled=true;
      try{const {data,error}=await supabaseClient.rpc("remind_member_report",{p_member_id:b.dataset.remindMember});if(error)throw error;
        if(data&&data.sent)toast("Reminder sent.","success");else toast(data&&data.reason==="already_submitted"?"This member has already submitted today.":"A reminder was sent less than an hour ago.","info");
        await loadTeamToday();
      }catch(err){toast(err.message||"Could not send the reminder.","error");b.disabled=false;}
    });

    // ---- "Needs your attention" strip on the home page ----
    // ---- Shortcuts on the Overview: the screens members and supervisors open every day ----
    const SC_GO=new URLSearchParams(location.search).get("go");let scPending=SC_GO;
    const SC={
      plan:{t:"My plan",i:"🗓",go:()=>goPage("plan",["plan","mine"])},
      gift:{t:"Request a gift",i:"🎁",go:()=>goPage("gifts",["gifts","request"])},
      tasks:{t:"My tasks",i:"☑",go:()=>goPage("tasks",["tasks","mine"])},
      collect:{t:"Collect samples",i:"📦",go:()=>{goPage("inventory",["inventory","mine"]);setTimeout(()=>{const c=byId("memberCollectionCard");if(c&&!c.classList.contains("hidden")){c.scrollIntoView({behavior:"smooth",block:"start"});byId("collectProduct")?.focus({preventScroll:true});}},250);}},
      approvals:{t:"Requests to decide",i:"✅",go:()=>goPage("dayoff",["dayoff","requests"])},
      team:{t:"Team today",i:"👥",go:()=>{const s=byId("teamTodaySection");if(s&&!s.classList.contains("hidden"))s.scrollIntoView({behavior:"smooth",block:"start"});}},
      minutes:{t:"Meeting minutes",i:"🗒",go:()=>goPage("schedule",["schedule","minutes"])},
      reporting:{t:"Reporting",i:"📊",go:()=>goPage("coaching",["coaching","reporting"])}
    };
    function scSet(k,txt,cls){const el=document.querySelector(`#scBar [data-sc="${k}"] .sc-s`);if(!el)return;el.textContent=txt?T(txt):"";el.className="sc-s"+(cls?" "+cls:"");}
    function renderShortcuts(d){
      tabCount("requests",Number(d&&d.approvals||0));
      const bar=byId("scBar");if(!bar)return;const role=currentProfile?.role;
      const keys=role==="member"&&currentProfile.status!=="suspended"?["plan","gift","tasks","collect"]:role==="supervisor"?["approvals","team","minutes","reporting"]:[];
      if(!keys.length){bar.classList.add("hidden");bar.innerHTML="";return;}
      bar.innerHTML=keys.map(k=>`<button type="button" class="sc-btn" data-sc="${k}"><span class="sc-i" aria-hidden="true">${SC[k].i}</span><span class="sc-x"><span class="sc-t">${escapeHtml(T(SC[k].t))}</span><span class="sc-s"></span></span></button>`).join("");
      bar.classList.remove("hidden");
      const n=k=>Number(d[k]||0);
      if(role==="member"){
        scSet("tasks",n("tasks_overdue")?`${n("tasks_overdue")} overdue`:n("tasks_open")?`${n("tasks_open")} open`:"No open tasks",n("tasks_overdue")?"bad":n("tasks_open")?"warn":"ok");
        loadScPlan();loadScGifts();
      }else{
        scSet("approvals",n("approvals")?`${n("approvals")} waiting`:"Nothing waiting",n("approvals")?"warn":"ok");
        scSet("reporting",n("missing")?`${n("missing")} not submitted`:"",n("missing")?"bad":"");
        if(tt.scLabel)scSet("team",tt.scLabel);
      }
      if(scPending&&keys.includes(scPending)){const k=scPending;scPending=null;try{history.replaceState(null,"",location.pathname+location.hash);}catch(_){}setTimeout(()=>SC[k].go(),50);}
    }
    async function loadScPlan(){
      try{const r=await homeGet("plan_week",()=>supabaseClient.rpc("plan_week",{p_member_id:null,p_week_start:null}));if(r.error)throw r.error;
        const day=(r.data?.days||[]).find(x=>x.today);
        if(!day){scSet("plan","");return;}
        if(day.blocked){scSet("plan","Nothing planned today");return;}
        const c=(day.items||[]).length,left=(day.items||[]).filter(i=>i.status!=="visited").length;
        scSet("plan",!c?"Nothing planned today":!left?"✓ All visited":`${c} ${c===1?"doctor":"doctors"} today`,!c?"warn":!left?"ok":"");
      }catch(_){scSet("plan","");}
    }
    async function loadScGifts(){
      try{const r=await homeGet("gifts_waiting",()=>supabaseClient.from("gift_requests").select("id",{count:"exact",head:true}).eq("member_id",currentProfile.id).in("status",["pending_supervisor","pending_admin"]));if(r.error)throw r.error;
        const c=Number(r.count||0);scSet("gift",c?`${c} waiting`:"");}catch(_){scSet("gift","");}
    }
    byId("scBar")?.addEventListener("click",e=>{const b=e.target.closest("[data-sc]");if(b&&SC[b.dataset.sc])SC[b.dataset.sc].go();});

    function goPage(page,sub,before){if(sub){const [k,v]=sub;subState[k]=v;}if(before)before();document.querySelector(`[data-page="${page}"]`)?.click();}
    async function loadAttention(){
      const host=byId("attnStrip");if(!currentProfile){host.classList.add("hidden");return;}
      let d;try{const r=await homeGet("attention",()=>supabaseClient.rpc("dashboard_attention"));if(r.error)throw r.error;d=r.data||{};}catch(err){host.classList.add("hidden");console.warn(err);renderShortcuts({});return;}
      renderShortcuts(d);
      const e=escapeHtml,items=[],n=k=>Number(d[k]||0),add=(cls,text,go)=>items.push({cls,text,go});
      const isM=currentProfile.role==="member";
      if(isM){
        if(d.report_last_open)add("bad",`${T("Report not submitted for")} <bdi dir="ltr">${e(d.report_last_open)}</bdi> · ${T("you have until midnight")}`,["visits",["visits","report"],()=>{byId("visitReportDate").value=d.report_last_open;window.__keepVisitDate=true;}]);
        if(d.report_today==="open")add("warn",T("Today's report: not submitted yet"),["visits",["visits","report"],()=>{byId("visitReportDate").value=todayISO();window.__keepVisitDate=true;}]);else if(d.report_today==="submitted")add("ok",T("Today's report submitted"),null);
        // Reports that were started but never sent, older than yesterday: the visits are saved, only the submit is missing.
        (Array.isArray(d.reports_unsent)?d.reports_unsent:[]).forEach(r=>add("bad",`${T("Never submitted:")} <bdi dir="ltr">${e(r.date)}</bdi> · <b>${Number(r.visits)}</b> ${T("visit(s) saved")}`,["visits",["visits","report"],()=>{byId("visitReportDate").value=r.date;window.__keepVisitDate=true;}]));
        (Array.isArray(d.double_reports)?d.double_reports:[]).forEach(r=>add(r.state==="overdue"?"bad":"warn",`${T(r.state==="overdue"?"Double visit report not submitted:":"Double visit report to send:")} <bdi>${e(r.member_name)}</bdi> · <bdi dir="ltr">${e(r.date)}</bdi>`,["visits",["visits","attend"],()=>setTimeout(()=>openDoubleReport(r.id).catch(err=>toast(err.message,"error")),0)]));
        if(n("my_requests_pending"))add("info",`<b>${n("my_requests_pending")}</b> ${T("request(s) waiting for a decision")}`,["dayoff",["dayoff","requests"]]);
      }else{
        if(n("missing"))add("bad",`<b>${n("missing")}</b> ${T("report(s) not submitted for")} <bdi dir="ltr">${e(d.missing_day||"")}</bdi>`,["coaching",["coaching","reporting"]]);
        if(n("approvals"))add("warn",`<b>${n("approvals")}</b> ${T("request(s) to decide")}`,["dayoff",["dayoff","requests"]]);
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
    byId("attnStrip").addEventListener("click",ev=>{const b=ev.target.closest("[data-attn]");if(!b)return;const it=byId("attnStrip")._items[Number(b.dataset.attn)];if(it&&it.go)goPage(it.go[0],it.go[1],it.go[2]);});
    // ---- Setup checklist for the administrator: what still stops the team from working ----
    const SETUP_ITEMS=[
      ["no_backup",()=>"There is no backup from the last 3 days",null],
      ["never_signed_in",n=>`People who have never signed in: ${n}`,["teams",["teams","people"]]],
      ["no_start_date",n=>`People without a start date in their employee file: ${n}`,["teams",["teams","hr"]]],
      ["no_team",n=>`Members without a team: ${n}`,["teams",["teams","people"]]],
      ["no_supervisor",n=>`Teams with members but no supervisor: ${n}`,["teams",["teams","sup"]]],
      ["no_locations",n=>`Members without locations, who cannot record doctor visits: ${n}`,["doctors",["doctors","assign"]]],
      ["no_alerts",n=>`People using Zyara without phone alerts or Telegram: ${n}`,null],
      ["empty_teams",n=>`Teams without members: ${n}`,["teams",["teams","dir"]]],
      ["no_stock",()=>"The office sample stock is empty, so members cannot collect samples",["inventory",["inventory","stock"]]],
      ["no_selling_points",n=>`Products without selling points in Product info: ${n}`,["inventory",["inventory","cards"]]]];
    const setupKey=()=>`zy.setup.hide.${currentProfile?.id}`;
    const setupHidden=()=>{try{return JSON.parse(lsGet(setupKey())||"[]");}catch(_){return [];}};
    async function loadSetupCard(){
      const c=byId("setupCard");if(!c)return;if(currentProfile?.role!=="platform_admin"){c.classList.add("hidden");return;}
      const r=await homeGet("setup",()=>supabaseClient.rpc("admin_setup_status"));if(r.error||!r.data||typeof r.data!=="object"){c.classList.add("hidden");return;}
      const hid=setupHidden(),e=escapeHtml,count=v=>Array.isArray(v)?v.length:Number(v||0);
      const all=SETUP_ITEMS.map(([k,t,go])=>({k,go,v:r.data[k],n:count(r.data[k]),t})).filter(x=>x.n>0),open=all.filter(x=>!hid.includes(x.k));
      if(!open.length){c.classList.add("hidden");return;}
      const wasOpen=c.querySelector("details")?.open===true;
      c.innerHTML=`<details${wasOpen?" open":""}><summary style="cursor:pointer"><strong style="font-size:17px">Setup checklist</strong> <span class="status-tag pending"><bdi>${open.length}</bdi> <span>left</span></span></summary><ul class="setup-list">${open.map(x=>{const i=SETUP_ITEMS.findIndex(s=>s[0]===x.k),names=Array.isArray(x.v)?x.v:[];
        return `<li><div class="setup-t"><strong>${e(x.t(x.n))}</strong>${names.length?`<div class="fine">${names.slice(0,6).map(nm=>`<bdi>${e(nm)}</bdi>`).join(ttSep())}${names.length>6?` <span dir="ltr">+${names.length-6}</span>`:""}</div>`:""}</div><div class="setup-a">${x.go?`<button type="button" class="action-btn secondary" data-setup-go="${i}">Open</button>`:""}<button type="button" class="action-btn secondary" data-setup-hide="${e(x.k)}">Not needed</button></div></li>`;}).join("")}</ul></details>`;
      c.classList.remove("hidden");
    }
    byId("setupCard").addEventListener("click",ev=>{const g=ev.target.closest("[data-setup-go]"),h=ev.target.closest("[data-setup-hide]");
      if(g){const go=SETUP_ITEMS[Number(g.dataset.setupGo)][2];goPage(go[0],go[1]);}
      else if(h){lsSet(setupKey(),JSON.stringify([...setupHidden(),h.dataset.setupHide]));loadSetupCard().catch(()=>null);}});
    // ---- The Overview in one request ----
    // home_bundle returns every card's data together. Each card asks homeGet for its part; a part that is missing is asked for on its own, as before.
    // The last answer is kept on the device: the same day, it is shown at once while the fresh one is on its way.
    const home={p:null,seq:0,shown:null};
    async function homeGet(key,ask){const b=home.p?await home.p:null;return b&&b[key]!=null?{data:b[key],count:b[key],error:null}:ask();}
    async function homeAsk(args){try{const r=await supabaseClient.rpc("home_bundle",args);return !r.error&&r.data&&r.data.v===1?{b:r.data}:{err:r.error};}catch(err){return {err};}}
    const homeBusy=on=>byId("homeFresh").classList.toggle("hidden",!on||byId("overviewPage").classList.contains("hidden"));
    async function loadDashboardData(){
      if(!supabaseClient||!currentProfile)return;
      if(currentProfile.status==="suspended")return drawDashboard();
      let period;try{period=readPeriod("dash");}catch(_){return drawDashboard();}
      const uid=currentProfile.id,seq=++home.seq,args={p_from:period.from,p_to:period.to,p_recent:period.mode==="today"?recentWorkdaysFrom():period.from},key=[todayISO(),args.p_from,args.p_to,args.p_recent].join("|");
      const asked=homeAsk(args),mine=()=>seq===home.seq&&currentProfile?.id===uid;
      if(home.shown!==uid){
        const old=swrGet("home",864e5);
        if(old&&old.key===key&&old.b&&old.b.v===1){home.shown=uid;homeBusy(true);const p=home.p=Promise.resolve(old.b);try{await drawDashboard();}catch(err){console.warn(err);}if(home.p===p)home.p=null;}
      }
      const fresh=asked.then(r=>r.b||null),p=home.p=fresh;
      const got=await asked;if(!mine()){if(home.p===p)home.p=null;return;}
      homeBusy(false);
      if(!got.b&&home.shown===uid&&isNetworkError(got.err)){home.p=null;return;} // no connection: the last view stays
      if(got.b){home.shown=uid;swrSet("home",{key,b:got.b});if(got.b.scope)applyScope(got.b.scope);tt.supByTeam=null;}
      refreshNavBadges();
      try{await drawDashboard();}finally{setTimeout(()=>{if(home.p===p)home.p=null;},300);}
    }
    async function drawDashboard(){
      {const pg=byId("overviewPage"),pq=byId("pqCard");if(pg&&pq){if(currentProfile.role==="member")pg.prepend(pq);else pg.appendChild(pq);const oc=byId("objCard");if(oc)pg.prepend(oc);const sc=byId("scBar");if(sc&&oc)oc.after(sc);}if(typeof loadObjectiveCard==="function")loadObjectiveCard();const h=byId("teamTodaySection")?.querySelector("h2");if(h)h.textContent=currentProfile.role==="platform_admin"?"Teams today":"Today's team";}
      loadAttention();loadAlertsCard().catch(()=>null);loadSetupCard().catch(()=>null);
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
        const all=await homeGet("pending",async()=>({data:null}));
        const counts=all.data?all.data.map(count=>({count})):await Promise.all([supabaseClient.from("leave_requests").select("id",{count:"exact",head:true}).in("status",["pending_supervisor","pending_admin"]),pendingCount("member_day_exceptions"),pendingCount("late_entry_requests"),supabaseClient.from("daily_reports").select("id",{count:"exact",head:true}).eq("late_review","pending")]);
        const bad=counts.find(c=>c.error);if(bad)throw bad.error;
        const pending=counts.reduce((sum,c)=>sum+Number(c.count||0),0);byId("dashPending").textContent=pending.toLocaleString();
      }catch(_){byId("dashPending").textContent="—";}
        })(),
        (async()=>{
      byId("dashLowStockNote").textContent=currentProfile.role==='member'?"Your inventory · 5 units or fewer":"Central office stock · Admin/supervisor";
      if(currentProfile.role==='member'){
        try{
          const own=(await homeGet("ledger",async()=>({data:await fetchAllStage8Rows(()=>supabaseClient.from("member_inventory_ledger").select("product_id,quantity_delta").eq("member_id",currentProfile.id).order("id",{ascending:true}))}))).data;
          byId("dashLowStock").textContent=ownLowStockCount(own).toLocaleString();
        }catch(_){byId("dashLowStock").textContent="—";}
      }else{
        try{
          const stock=(await homeGet("stock",async()=>({data:await fetchAllStage8Rows(()=>supabaseClient.from("central_stock").select("product_id,quantity,minimum_quantity").order("product_id",{ascending:true}))}))).data;
          const low=stock.filter(x=>isLowStock(Number(x.quantity),Number(x.minimum_quantity))).length,withMin=stock.filter(x=>Number(x.minimum_quantity)>0).length;byId("dashLowStock").textContent=low.toLocaleString();byId("dashLowStockNote").textContent=withMin?"Below their minimum · "+withMin+" products have a minimum":"No minimum stock set yet";
        }catch(_){byId("dashLowStock").textContent="—";}
      }
        })(),
        (async()=>{
      try{const [recent,unread]=await Promise.all([
        homeGet("notes",()=>supabaseClient.from("notifications").select("id,event_type,title,body,related_record_id,created_at,read_at").eq("recipient_id",currentProfile.id).order("created_at",{ascending:false}).limit(4)),
        homeGet("unread",()=>supabaseClient.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",currentProfile.id).is("read_at",null))]);
        if(recent.error)throw recent.error;if(unread.error)throw unread.error;
        setUnreadBadge(Number(unread.count||0));renderNotificationItems("dashboardRecentNotifications",recent.data||[],true);}catch(err){byId("dashboardRecentNotifications").innerHTML='<div class="stage8-empty">Notifications could not be loaded.</div>';console.warn(err);}
            })()];
      const sidePromise=Promise.all(sideJobs());
      const [sumRes,recentRes,memberRes]=await Promise.all([
        homeGet("analytics",()=>supabaseClient.rpc("analytics_summary",{p_from:from,p_to:to})),
        homeGet("recent",()=>supabaseClient.rpc("recent_reports",{p_from:period.mode==="today"?recentWorkdaysFrom():from,p_to:to,p_limit:100})),
        homeGet("members_count",()=>supabaseClient.from("profiles").select("id",{count:"exact",head:true}).eq("role","member").eq("status","active"))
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
