    // ---- Phone helpers: table cards, number keypad, installing the app ----
    function labelTables(){
      document.querySelectorAll("table.admin-table").forEach(t=>{
        const heads=[...t.querySelectorAll("thead th")].map(h=>h.textContent.trim());if(!heads.length)return;
        t.querySelectorAll("tbody tr").forEach(tr=>[...tr.children].forEach((td,i)=>{if(td.tagName==="TD"&&td.colSpan<=1){const l=heads[i]||"";if(td.dataset.label!==l)td.dataset.label=l;}}));
      });
    }
    let labelTimer=null;
    try{new MutationObserver(()=>{clearTimeout(labelTimer);labelTimer=setTimeout(labelTables,60);}).observe(document.body,{childList:true,subtree:true,characterData:true});}catch(_){}
    document.querySelectorAll('input[type=number][step="1"]').forEach(i=>i.setAttribute("inputmode","numeric"));
    let installEvt=null;
    const standaloneApp=()=>!!((window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true);
    function showInstallHint(){
      const ios=/iPad|iPhone|iPod/.test(navigator.userAgent||"")||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
      byId("installHint").classList.toggle("hidden",!(ios&&!standaloneApp()));
    }
    window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;if(!standaloneApp())byId("installButton").classList.remove("hidden");});
    window.addEventListener("appinstalled",()=>{installEvt=null;byId("installButton").classList.add("hidden");byId("installHint").classList.add("hidden");});
    byId("installButton").addEventListener("click",async()=>{if(!installEvt)return;const e=installEvt;installEvt=null;byId("installButton").classList.add("hidden");try{e.prompt();await e.userChoice;}catch(_){}});
    showInstallHint();
    // ---- Coverage lists ----
    mountPeriod("coverage",true,"cycle",()=>loadCoverage().catch(err=>toast(err.message,"error")));
    let coverageData=[];
    async function coverageTargets(){
      const isMember=currentProfile.role==="member",mode=byId("coveragePMode").value;
      let member=null,team=null;
      byId("cvMemberField").classList.toggle("hidden",isMember);
      if(isMember)byId("cvTeamField").classList.add("hidden");
      else{await fillScope("cvTeam","cvMember","cvTeamField");member=byId("cvMember").value||null;team=byId("cvTeam").value||null;}
      if(mode!=="cycle"&&mode!=="last_cycle"){const p=readPeriod("coverage");showPeriodInfo("coverage",p.from,p.to);return [{label:"",from:p.from,to:p.to,member,team:member?null:team}];}
      let teams;
      if(isMember){const r=await supabaseClient.from("member_team_assignments").select("team_id").eq("member_id",currentProfile.id).eq("is_current",true).maybeSingle();if(r.error)throw r.error;teams=r.data?[{id:r.data.team_id,name:""}]:[];}
      else{const sd=await loadScopeLists();teams=team?sd.teams.filter(t=>t.id===team):sd.teams;if(member){const t=sd.mta.find(r=>r.member_id===member)?.team_id;teams=sd.teams.filter(x=>x.id===t);}}
      const out=await Promise.all(teams.map(async t=>{const c=await teamCycleCached(t.id);const sh=mode==="last_cycle"?-7:0;return {label:t.name,from:shiftISO(c.start,sh),to:shiftISO(c.end,sh),member,team:member?null:t.id};}));
      if(out[0])showPeriodInfo("coverage",out[0].from,out[0].to);return out;
    }
    async function loadCoverage(){
      if(!supabaseClient||!currentProfile)return;
      byId("wkSummarySection").classList.toggle("hidden",currentProfile.role==="member");if(currentProfile.role!=="member")wkDefaults();
      let cvShownCache=false;const box=byId("cvResults");if(!box.querySelector("table"))box.innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>';
      try{
        const targets=await coverageTargets();
        if(!targets.length){coverageData=[];box.innerHTML='<div class="admin-empty">You are not assigned to a team yet.</div>';return;}
        const ck="cov:"+JSON.stringify(targets.map(t=>[t.from,t.to,t.member,t.team]));const cc=swrGet(ck,864e5);
        if(cc){cvShownCache=true;coverageData=cc;Object.keys(cvPages).forEach(k=>delete cvPages[k]);fillCoverageFilters();renderCoverage();}
        const fresh=await Promise.all(targets.map(async t=>{const r=await supabaseClient.rpc("coverage_list",{p_from:t.from,p_to:t.to,p_member_id:t.member,p_team_id:t.team});if(r.error)throw r.error;return {t,d:r.data};}));
        coverageData=fresh;swrSet(ck,fresh);if(cc){fillCoverageFilters();renderCoverage();return;}
      }catch(err){if(cvShownCache&&box.querySelector("table"))return;coverageData=[];box.innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return;}
      Object.keys(cvPages).forEach(k=>delete cvPages[k]);fillCoverageFilters();renderCoverage();
    }
    function fillCoverageFilters(){
      const all=coverageData.flatMap(({d})=>d.rows||[]),uniq=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>String(x).localeCompare(String(y)));
      const fill=(id,vals,label)=>{const sel=byId(id),old=sel.value;sel.innerHTML=`<option value="">${escapeHtml(T(label))}</option>`+vals.map(v=>`<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");if(vals.includes(old))sel.value=old;};
      fill("cvClass",uniq(all.map(r=>r.classification||"—")).sort((a,b)=>classRank(a)-classRank(b)),"All classes");
      fill("cvSpec",uniq(all.map(r=>r.specialty||"—")),"All specialties");
      fill("cvArea",uniq(all.flatMap(r=>String(r.locations||"").split(", "))),"All areas");
      {let names=all.flatMap(r=>String(r.visited_by||"").split(", "));
        if(currentProfile&&currentProfile.role!=="member"&&scopeData&&scopeData.members){const mid=byId("cvMember").value,tid=byId("cvTeam").value;names=names.concat(scopeMembersOf(scopeData,tid||null).filter(m=>!mid||m.id===mid).map(m=>m.full_name));}
        fill("cvBy",uniq(names),"Anyone");}
      byId("cvBy").closest("div").classList.toggle("hidden",currentProfile&&currentProfile.role==="member");
    }
    const CLASS_RANK={"A+":0,"A":1,"B":2,"C":3,"Z":4,"X":5};
    function classRank(c){const v=String(c||"").trim().toUpperCase();return v in CLASS_RANK?CLASS_RANK[v]:9;}
    function daysSince(iso,today){if(!iso)return null;const a=Date.parse(iso+"T00:00:00Z"),b=Date.parse((today||todayISO())+"T00:00:00Z");return isNaN(a)||isNaN(b)?null:Math.max(0,Math.round((b-a)/86400000));}
    function sortCoverageRows(rows,mode,today){
      const list=rows.slice();
      if(mode==="name")return list.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
      return list.sort((a,b)=>{
        const ra=classRank(a.classification),rb=classRank(b.classification);if(ra!==rb)return ra-rb;
        const da=daysSince(a.last_any,today),db=daysSince(b.last_any,today),xa=da===null?1e9:da,xb=db===null?1e9:db;if(xa!==xb)return xb-xa;
        return String(a.name).localeCompare(String(b.name));
      });
    }
    const cvPages={};
    function renderCoverage(){
      const show=byId("cvShow").value,e=escapeHtml,sortMode=byId("cvSort")?.value||"priority";
      if(!coverageData.length)return;const pagers=[];
      byId("cvResults").innerHTML=coverageData.map(({t,d},ci)=>{
        const fc=byId("cvClass").value,fs=byId("cvSpec").value,fa=byId("cvArea").value,fb=byId("cvBy").value,fq=arNorm(byId("cvSearch").value||"");
        const rows=(d.rows||[]).filter(r=>(show==="all"?true:show==="visited"?Number(r.visits)>0:Number(r.visits)===0)&&(!fc||(r.classification||"—")===fc)&&(!fs||(r.specialty||"—")===fs)&&(!fa||String(r.locations||"").split(", ").includes(fa))&&(!fb||String(r.visited_by||"").split(", ").includes(fb))&&(!fq||arNorm(r.name||"").includes(fq))),pct=d.total?Math.round(d.covered*100/d.total):0;
        const pages=Math.max(1,Math.ceil(rows.length/PG_SIZE));let pg=Math.min(cvPages[ci]||0,pages-1);cvPages[ci]=pg;pagers.push([ci,rows.length,pg]);
        const sorted=sortCoverageRows(rows,sortMode).slice(pg*PG_SIZE,(pg+1)*PG_SIZE);
        return `<section style="margin-bottom:22px">${t.label?`<h3 style="margin:0 0 4px">${e(t.label)}</h3>`:""}<p class="hint"><bdi dir="ltr">${e(d.from)}</bdi> → <bdi dir="ltr">${e(d.to)}</bdi></p>
          <div class="stage8-grid stat-chips"><div class="stage8-stat"><small>Doctors in scope</small><strong>${Number(d.total)}</strong></div><div class="stage8-stat"><small>Visited</small><strong>${Number(d.covered)}</strong><span>${pct}% covered</span></div><div class="stage8-stat"><small>Not visited</small><strong>${Number(d.missed)}</strong></div></div>
          ${d.truncated?'<div class="admin-note">The list is limited to the first 1,500 doctors.</div>':""}
          ${Number(d.unassigned)>0?`<div class="admin-note" style="margin-top:10px"><strong><span>${Number(d.unassigned)} doctors are in areas no member is assigned to</span></strong><div style="margin-top:4px">${(d.unassigned_areas||[]).map(a=>`<span class="facet static"><bdi>${e(a.name)}</bdi> <b>${Number(a.doctors)}</b></span>`).join(" ")}</div><div class="fine" style="margin-top:4px">Assign these areas to members under Doctors, Assign locations.</div></div>`:""}
          <div class="admin-table-wrap" style="margin-top:12px">${rows.length?`<table class="admin-table"><thead><tr><th>Doctor</th><th>Specialty</th><th>Classification</th><th>Location</th><th>Visits in period</th><th>Visited by</th><th>Last visit</th><th>Days since</th></tr></thead><tbody>${sorted.map(r=>`<tr class="row-link" tabindex="0" role="button" data-cv-doc="${e(r.id)}" data-ci="${ci}" aria-label="${e(T("Show visits"))}: ${e(r.name)}"><td><strong>${e(r.name)}</strong></td><td>${e(r.specialty||"—")}</td><td>${e(r.classification||"—")}</td><td>${e(r.locations||"—")}${r.unassigned?' <span class="status-tag pending">No member</span>':""}</td><td>${Number(r.visits)}</td><td>${r.visited_by?`<bdi>${e(r.visited_by)}</bdi>`:"—"}</td><td>${r.last_any?`<bdi dir="ltr">${e(r.last_any)}</bdi>`:"—"}</td><td>${r.last_any?Number(daysSince(r.last_any)):"Never"}</td></tr>`).join("")}</tbody></table>`:`<div class="admin-empty">${d.total?"No doctors match this filter.":"No doctors are in your scope for this period."}</div>`}</div><div id="cvPager${ci}" class="pager hidden"></div></section>`;}).join("");
      refreshFilterBars();pagers.forEach(([ci,total,pg])=>pgRender("cvPager"+ci,"cv"+ci,total,pg,dir=>{cvPages[ci]=Math.max(0,(cvPages[ci]||0)+dir);renderCoverage();byId("cvPager"+ci)?.scrollIntoView?.({block:"nearest"});}));
    }
    byId("cvTeam").addEventListener("change",()=>{fillScope("cvTeam","cvMember","cvTeamField").then(()=>loadCoverage());});
    byId("cvMember").addEventListener("change",()=>loadCoverage());
    const cvReset=()=>{Object.keys(cvPages).forEach(k=>delete cvPages[k]);renderCoverage();};["cvShow","cvSort","cvClass","cvSpec","cvArea","cvBy"].forEach(id=>byId(id).addEventListener("change",cvReset));
    {let qt=null;byId("cvSearch").addEventListener("input",()=>{clearTimeout(qt);qt=setTimeout(cvReset,250);});}
    async function openDoctorVisits(docId,ci){
      const ent=coverageData[Number(ci)]||coverageData[0];if(!ent)return;const {t,d}=ent,row=(d.rows||[]).find(r=>r.id===docId)||{},e=escapeHtml;
      openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><bdi>${e(row.name||"")}</bdi></h2>
        <p class="hint" style="margin:0">${e([row.specialty,row.classification,row.locations].filter(Boolean).join(" · "))}<br><bdi dir="ltr">${e(d.from)} → ${e(d.to)}</bdi></p>
        <div data-v><div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div></div>
        <div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,
        async(dlg,fin)=>{dlg.style.maxWidth="620px";dlg.style.width="95%";dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
          const box=dlg.querySelector("[data-v]");
          try{const r=await supabaseClient.rpc("doctor_visit_history",{p_doctor_id:docId,p_from:d.from,p_to:d.to,p_member_id:t.member||null,p_team_id:t.member?null:(t.team||null)});if(r.error)throw r.error;
            const v=(r.data&&r.data.visits)||[],full=!!(r.data&&r.data.full);
            if(!v.length){box.innerHTML=`<div class="admin-empty">${e(T("No visits to this doctor in this period."))}</div>`;return;}
            const by={};v.forEach(x=>{by[x.member]=(by[x.member]||0)+1;});
            box.innerHTML=`<div class="rp-chips" style="margin:0 0 10px"><span class="rp-chip"><span>${e(T("Visits"))}</span> <b>${v.length}</b></span>${Object.entries(by).map(([n,c])=>`<span class="rp-chip"><bdi>${e(n)}</bdi> <b>${c}</b></span>`).join("")}</div>
              <div class="dv-list">${v.map(x=>{const head=`<span class="dv-date" dir="ltr">${e(x.date)}${x.time?" · "+e(x.time):""}</span><span class="dv-who"><bdi>${e(x.member)}</bdi>${x.location?` · <bdi>${e(x.location)}</bdi>`:""}</span>`;
                if(!full)return `<div class="dv-item">${head}</div>`;
                const sm=(x.samples||[]);return `<details class="dv-item"><summary>${head}<span class="fine">${sm.length?`${sm.reduce((a,b)=>a+Number(b.quantity||0),0)} <span>sample units</span>`:e(T("No samples"))}</span></summary>
                  <div class="dv-body">${sm.length?`<div><strong>Samples</strong><ul>${sm.map(s=>`<li><bdi>${e(s.product)}</bdi> × ${Number(s.quantity)}</li>`).join("")}</ul></div>`:""}<div><strong>Notes</strong><p dir="auto">${x.notes?e(x.notes):`<span class="fine">${e(T("No notes"))}</span>`}</p></div></div></details>`;}).join("")}</div>`;
          }catch(err){box.innerHTML=`<div class="admin-empty">${e(err.message)}</div>`;}});
    }
    byId("cvResults").addEventListener("click",ev=>{const tr=ev.target.closest("[data-cv-doc]");if(tr)openDoctorVisits(tr.dataset.cvDoc,tr.dataset.ci);});
    byId("cvResults").addEventListener("keydown",ev=>{if(ev.key!=="Enter"&&ev.key!==" ")return;const tr=ev.target.closest("[data-cv-doc]");if(tr){ev.preventDefault();openDoctorVisits(tr.dataset.cvDoc,tr.dataset.ci);}});
    // ---- Weekly team summary ----
    let wkData=null;
    function wkDefaults(){const t=todayISO();if(!byId("wkTo").value)byId("wkTo").value=t;if(!byId("wkFrom").value){const d=new Date(t+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-6);byId("wkFrom").value=d.toISOString().slice(0,10);}}
    function renderWeeklySummary(d){
      const e=escapeHtml,host=byId("wkTable"),m=d&&d.members||[];wkData=d;
      if(!m.length){host.innerHTML='<div class="admin-empty">No members in your scope.</div>';return;}
      const n=v=>Number(v)||0,tot={doctor_visits:0,pharmacy_visits:0,doctors_covered:0,samples_used:0,reports_submitted:0,reports_late:0,day_offs:0};
      m.forEach(r=>Object.keys(tot).forEach(k=>tot[k]+=n(r[k])));
      const cov=r=>n(r.doctors_in_scope)?Math.round(n(r.doctors_covered)*100/n(r.doctors_in_scope))+"%":"—";
      host.innerHTML=`<table class="admin-table"><thead><tr><th>Member</th><th>Team</th><th>Doctor visits</th><th>Pharmacy visits</th><th>Doctors covered</th><th>Coverage</th><th>Samples used</th><th>Reports submitted</th><th>Late reports</th><th>Days off</th></tr></thead><tbody>${m.map(r=>`<tr><td>${e(r.name||"Member")}</td><td>${e(r.team||"—")}</td><td>${n(r.doctor_visits)}</td><td>${n(r.pharmacy_visits)}</td><td>${n(r.doctors_covered)} / ${n(r.doctors_in_scope)}</td><td>${cov(r)}</td><td>${n(r.samples_used)}</td><td>${n(r.reports_submitted)}</td><td>${n(r.reports_late)}</td><td>${n(r.day_offs)}</td></tr>`).join("")}<tr><td><strong>Total</strong></td><td></td><td>${tot.doctor_visits}</td><td>${tot.pharmacy_visits}</td><td>${tot.doctors_covered}</td><td></td><td>${tot.samples_used}</td><td>${tot.reports_submitted}</td><td>${tot.reports_late}</td><td>${tot.day_offs}</td></tr></tbody></table>`;
    }
    async function loadWeeklySummary(){
      if(!supabaseClient||!currentProfile||currentProfile.role==="member")return;
      wkDefaults();const f=byId("wkFrom").value,t=byId("wkTo").value;
      if(!f||!t||f>t){toast("Choose a valid date range.","error");return;}
      const b=byId("wkLoadButton");setButtonBusy(b,true,"Loading…");
      try{const team=byId("cvTeam")&&!byId("cvTeamField").classList.contains("hidden")?(byId("cvTeam").value||null):null;
        const r=await supabaseClient.rpc("weekly_team_summary",{p_from:f,p_to:t,p_team_id:team});if(r.error)throw r.error;renderWeeklySummary(r.data);}
      catch(err){byId("wkTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;}finally{setButtonBusy(b,false);}
    }
    byId("wkLoadButton").addEventListener("click",loadWeeklySummary);
    byId("cvRefreshButton").addEventListener("click",()=>loadCoverage());
    byId("cvXlsxButton").addEventListener("click",async()=>{
      if(!coverageData.length){toast("Nothing to export yet.","warning");return;}
      try{const X=await ensureXLSX();if(!X)throw new Error("The spreadsheet library did not load. Check your connection and try again.");const wb=X.utils.book_new();
        coverageData.forEach(({t,d},i)=>{const head=["Doctor","Specialty","Classification","Area","Visits in period","Visited by","Last visit in period","Last visit","Days since"].map(T);
          const rows=(d.rows||[]).map(r=>[r.name,r.specialty||"",r.classification||"",r.locations||"",Number(r.visits),r.visited_by||"",r.last_in_period||"",r.last_any||"",r.last_any?Number(daysSince(r.last_any)):T("Never")]);
          const ws=X.utils.aoa_to_sheet([[`${T("Coverage details")}${t.label?" · "+t.label:""}`],[periodLine("coverage")||`${d.from} → ${d.to}`],[`${T("Doctors in scope")}: ${d.total} · ${T("Visited")}: ${d.covered} · ${T("Not visited")}: ${d.missed}`],[],head,...rows]);
          ws["!cols"]=head.map((h,k)=>({wch:k===0?28:k===5?30:Math.max(12,String(h).length+2)}));X.utils.book_append_sheet(wb,ws,String(t.label||T("Coverage")).replace(/[\\/?*\[\]:]/g," ").slice(0,28)+(coverageData.length>1?" "+(i+1):""));});
        X.writeFile(wb,`Coverage ${coverageData[0].d.from} to ${coverageData[0].d.to}.xlsx`);
      }catch(err){toast(err.message,"error");}
    });
    byId("cvCsvButton").addEventListener("click",()=>{
      if(!coverageData.length){toast("Nothing to export yet.","warning");return;}
      const rows=[["Team","Period from","Period to","Doctor","Specialty","Classification","Location","Visits in period","Visited by","Last visit in period","Last visit"]];
      coverageData.forEach(({t,d})=>(d.rows||[]).forEach(r=>rows.push([t.label,d.from,d.to,r.name,r.specialty||"",r.classification||"",r.locations||"",r.visits,r.visited_by||"",r.last_in_period||"",r.last_any||""])));
      const csv="﻿"+rows.map(row=>row.map(v=>'"'+csvSafe(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
      const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"})),a=document.createElement("a");a.href=url;a.download=`medfield-coverage-${todayISO()}.csv`;a.click();URL.revokeObjectURL(url);
    });
    // ---- Live updates (Supabase Realtime). Rows only arrive if the signed-in user's RLS policy lets them read the row. ----
    let liveChannel=null,liveTimer=null;
    function scheduleLiveRefresh(){
      clearTimeout(liveTimer);
      liveTimer=setTimeout(async()=>{
        if(!currentProfile||endingSession)return;
        try{
          refreshNavBadges();
          if(!byId("overviewPage").classList.contains("hidden"))await loadDashboardData();
          else{
            const {count,error}=await supabaseClient.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",currentProfile.id).is("read_at",null);
            if(!error)setUnreadBadge(Number(count||0));
            const open=id=>!byId(id).classList.contains("hidden"),staff=currentProfile.role!=="member";
            if(open("notificationsManagementPage"))await loadNotifications();
            else if(staff&&open("visitsManagementPage"))await loadSupervisorReports();
            else if(staff&&open("dayOffManagementPage"))await loadDayOffPage();
            else if(open("tasksManagementPage"))await loadTasksData();
            else if(open("giftsManagementPage"))await loadGiftsData();
          }
        }catch(err){console.warn("Live refresh failed:",err);}
      },1200);
    }
    function startRealtime(){
      if(liveChannel||!supabaseClient||!currentProfile||typeof supabaseClient.channel!=="function")return;
      const uid=currentProfile.id,ch=supabaseClient.channel("medfield-live-"+uid);
      ch.on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"recipient_id=eq."+uid},p=>{if(p.eventType==="INSERT")toast(p.new?.title||"New notification");scheduleLiveRefresh();});
      ["daily_reports","leave_requests","late_entry_requests","member_day_exceptions","gift_requests","task_assignees"].forEach(t=>ch.on("postgres_changes",{event:"*",schema:"public",table:t},scheduleLiveRefresh));
      ch.subscribe();liveChannel=ch;refreshNavBadges();
    }
    function stopRealtime(){clearTimeout(liveTimer);if(liveChannel&&supabaseClient){try{supabaseClient.removeChannel(liveChannel);}catch(_){}}liveChannel=null;}
    const csvSafe=v=>{const t=String(v??"");return /^[=+\-@\t\r]/.test(t)?"'"+t:t;};
    async function analyticsCSV(){const f0=byId("analyticsFrom").value,t0=byId("analyticsTo").value;if(!f0||!t0||f0>t0){showAnalyticsMessage("Choose a valid date range.","error");return;}try{await fetchStage8Data(f0,t0);}catch(err){showAnalyticsMessage(err.message,"error");return;}
      const reports=stage8Data.reports,visits=stage8Data.visits,profiles=stage8Data.profiles,people=new Map(profiles.map(p=>[p.id,p]));const doctorCounts=stage8CountDoctors(visits,reports);
      const rows=[["Date","Member","Member Code","Report Status","Doctor Visits","Pharmacy Visits","Late"]];
      reports.forEach(r=>{const p=people.get(r.member_id);rows.push([r.visit_date,p?.full_name||"Member",p?.member_code||"",r.status,doctorCounts.get(r.id)||0,visits.filter(v=>v.daily_report_id===r.id&&v.visit_type==="pharmacy").length,r.is_late?"Yes":"No"]);});
      const csv=rows.map(row=>row.map(v=>'"'+csvSafe(v).replaceAll('"','""')+'"').join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`medfield-analytics-${byId('analyticsFrom').value}-to-${byId('analyticsTo').value}.csv`;a.click();URL.revokeObjectURL(url);
    }
    async function loadAnalytics(opts){
      if(!supabaseClient||!currentProfile)return;
      if(!byId("analyticsFrom").value)byId("analyticsFrom").value=stage8DateOffset(-29);if(!byId("analyticsTo").value)byId("analyticsTo").value=stage8Today();
      setupPack().catch(err=>console.warn(err));
      const from=byId("analyticsFrom").value,to=byId("analyticsTo").value;if(!from||!to||from>to)throw new Error("Choose a valid date range.");
      const btn=byId("runAnalyticsButton");setButtonBusy(btn,true,"Loading…");
      try{
        const {data:a,error}=await supabaseClient.rpc("analytics_summary",{p_from:from,p_to:to});if(error)throw error;
        const doctorTotal=Number(a.doctor_visits),pharmacyTotal=Number(a.pharmacy_visits),completed=Number(a.reports_submitted),total=Number(a.reports_total);
        const rate=completed?Math.round(Number(a.reports_target)/completed*100):0;
        byId("anDoctorVisits").textContent=doctorTotal.toLocaleString();byId("anPharmacyVisits").textContent=pharmacyTotal.toLocaleString();byId("anReportsSubmitted").textContent=completed.toLocaleString();byId("anReportsTotal").textContent=`${total.toLocaleString()} reports in total`;byId("anTargetRate").textContent=completed?`${rate}%`:"—";
        const sorted=(a.daily||[]).slice(-21);const max=Math.max(12,...sorted.map(x=>Number(x.doctors)));
        byId("analyticsDailyChart").innerHTML=sorted.length?sorted.map(x=>`<div class="stage8-barrow"><span>${escapeHtml(String(x.date).slice(5))}</span><div class="stage8-track"><div class="stage8-fill" style="width:${Math.min(100,Number(x.doctors)/max*100)}%"></div></div><strong>${Number(x.doctors)}</strong></div>`).join(''):'<div class="stage8-empty">No daily report data in this period.</div>';
        const mixMax=Math.max(1,doctorTotal,pharmacyTotal);byId("analyticsVisitMix").innerHTML=`<div class="stage8-barrow"><span>Doctor</span><div class="stage8-track"><div class="stage8-fill" style="width:${doctorTotal/mixMax*100}%"></div></div><strong>${doctorTotal}</strong></div><div class="stage8-barrow"><span>Pharmacy</span><div class="stage8-track"><div class="stage8-fill" style="width:${pharmacyTotal/mixMax*100}%"></div></div><strong>${pharmacyTotal}</strong></div>`;
        const memberRows=a.members||[];
        byId("analyticsMemberTable").innerHTML=memberRows.length?`<table class="admin-table"><thead><tr><th>Member</th><th>Code</th><th>Reports</th><th>Doctor visits</th><th>Pharmacy visits</th><th>Submitted</th></tr></thead><tbody>${memberRows.map(m=>`<tr><td>${escapeHtml(m.name||'Member')}</td><td>${escapeHtml(m.code||'—')}</td><td>${Number(m.reports)}</td><td><strong>${Number(m.doctors)}</strong></td><td>${Number(m.pharmacies)}</td><td>${Number(m.submitted)}</td></tr>`).join('')}</tbody></table>`:'<div class="stage8-empty">No member performance data in this period.</div>';
        if(opts&&opts.announce)showAnalyticsMessage(`Analytics updated for ${from} through ${to}. Data is limited to records your account is permitted to see.`);
      }finally{setButtonBusy(btn,false);}
    }
    byId("refreshDashboardButton").addEventListener("click",()=>loadDashboardData().catch(err=>alert(`Dashboard could not refresh: ${err.message}`)));
    byId("runAnalyticsButton").addEventListener("click",()=>loadAnalytics({announce:true}).catch(err=>showAnalyticsMessage(err.message,"error")));
    byId("exportAnalyticsButton").addEventListener("click",analyticsCSV);

    byId("signOutOthersButton").addEventListener("click",async e=>{const b=e.currentTarget;if(!await askConfirm("Sign out of your other devices?","This device stays signed in. The others will ask for your password again.","Sign out"))return;
      setButtonBusy(b,true,"Working…");try{const {error}=await supabaseClient.auth.signOut({scope:"others"});if(error)throw error;toast("Your other devices are signed out.");}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("changePasswordForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter,p=byId("newPassword").value;if(p!==byId("confirmPassword").value){showProfileMessage("Passwords do not match.","error");return;}if(!await confirmPassword("Enter your current password to change it."))return;setButtonBusy(b,true,"Updating…");try{const {error}=await supabaseClient.auth.updateUser({password:p});if(error)throw error;try{await supabaseClient.rpc("mark_password_changed");}catch(_){}byId("changePasswordForm").reset();showProfileMessage("Password updated.");}catch(err){showProfileMessage(err.message,"error");}finally{setButtonBusy(b,false);}});

