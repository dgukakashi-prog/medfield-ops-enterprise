    // ---- Report pack: one-click week / month pack for admins and supervisors ----
    function T(s){if(getLang()!=="ar"||s==null)return s;const v=trAr(String(s));return v==null?s:v;}
    const GIFT_STATUS={pending_supervisor:"Waiting for supervisor",pending_admin:"Waiting for admin",approved:"Approved",rejected:"Rejected",cancelled:"Cancelled"};
    function packRange(){
      const v=byId("packPeriod").value,t=todayISO();
      if(v==="custom")return [byId("packFrom").value,byId("packTo").value];
      if(v==="this_week"){const s0=weekStartISO(t);return [s0,shiftISO(s0,6)];}
      if(v==="last_week"){const s0=shiftISO(weekStartISO(t),-7);return [s0,shiftISO(s0,6)];}
      const [y,m]=t.split("-").map(Number),first=(yy,mm)=>`${yy}-${String(mm).padStart(2,"0")}-01`;
      if(v==="this_month")return [first(y,m),shiftISO(m===12?first(y+1,1):first(y,m+1),-1)];
      return [m===1?first(y-1,12):first(y,m-1),shiftISO(first(y,m),-1)];
    }
    function showPackRange(){const custom=byId("packPeriod").value==="custom";byId("packFromField").classList.toggle("hidden",!custom);byId("packToField").classList.toggle("hidden",!custom);const [f,t]=packRange();byId("packRange").innerHTML=f&&t?`<bdi dir="ltr">${escapeHtml(f)}</bdi> → <bdi dir="ltr">${escapeHtml(t)}</bdi>`:"";}
    async function setupPack(){
      const show=!!currentProfile&&currentProfile.role!=="member";byId("packCard").classList.toggle("hidden",!show);if(!show)return;
      if(!byId("packFrom").value){byId("packFrom").value=shiftISO(todayISO(),-29);byId("packTo").value=todayISO();}
      showPackRange();await fillScope("packTeam","packMember","packTeamField");
    }
    async function fetchPack(){
      const [f,t]=packRange();if(!f||!t||f>t)throw new Error("Choose a valid date range.");
      const member=byId("packMember").value||null,team=member?null:(byId("packTeam").value||null);
      const {data,error}=await supabaseClient.rpc("report_pack",{p_from:f,p_to:t,p_member_id:member,p_team_id:team});if(error)throw error;
      return data||{};
    }
    function packScope(d){const sc=d.scope||{};return sc.member||sc.team||T(currentProfile.role==="platform_admin"?"All members":"Whole team");}
    function packSections(d){
      const s=d.summary||{},n=x=>Number(x||0),pct=(a,b)=>b?Math.round(a*100/b)+"%":"—",cov=n(s.doctors_covered),tot=n(s.doctors_in_scope);
      const raw=[
        ["Summary",[["Measure","Value"],["Period",`${d.from} → ${d.to}`],["Scope",packScope(d)],["Doctor visits",n(s.doctor_visits)],["Pharmacy visits",n(s.pharmacy_visits)],["Reports submitted",n(s.reports_submitted)],["Late reports",n(s.reports_late)],["Doctors in scope",tot],["Doctors visited",cov],["Coverage",pct(cov,tot)],["Sample units given",n(s.sample_units)],["Gifts requested",n(s.gifts_requested)],["Gifts approved",n(s.gifts_approved)],["Approved gifts value",n(s.gifts_approved_value)],["Days off (approved)",n(s.days_off)],["Admin days (approved)",n(s.admin_days)]],[30,26]],
        ["Members",[["Member","Code","Team","Reports","Doctor visits","Pharmacy visits","Different doctors","Sample units","Gifts approved","Days off","Admin days"],...(d.members||[]).map(m=>[m.name,m.code||"",m.team||"",n(m.reports),n(m.doctor_visits),n(m.pharmacy_visits),n(m.doctors_seen),n(m.sample_units),n(m.gifts_approved),n(m.days_off),n(m.admin_days)])],[26,9,12,9,12,13,13,12,12,9,10]],
        ["Coverage",[["Class","Doctors","Visited","Not visited","Coverage"],...(d.coverage||[]).map(c=>[c.class,n(c.total),n(c.covered),n(c.total)-n(c.covered),pct(n(c.covered),n(c.total))]),...((d.coverage||[]).length?[["Total",tot,cov,tot-cov,pct(cov,tot)]]:[])],[10,10,10,12,10]],
        ["Samples",[["Product","Units","Doctors"],...(d.samples||[]).map(x=>[x.product,n(x.units),n(x.doctors)])],[34,10,10]],
        ["Gifts",[["Date","Member","Doctor","Gift","Price","Bought by","Status"],...(d.gifts||[]).map(g=>[g.date,g.member,g.doctor||"",g.description,n(g.price),T(g.purchaser==="office"?"Office":"Member"),T(GIFT_STATUS[g.status]||g.status)])],[11,22,22,34,10,10,18]],
        ["Days off",[["Date","Member","Type","Status","Note"],...(d.days_off||[]).map(o=>[o.date,o.member,T(o.kind),T(o.status),o.note||""])],[11,22,16,12,36]],
        ["Visits",[["Date","Member","Type","Doctor / pharmacy","Specialty","Class","Location","Samples","Missing products","Notes"],...(d.visits||[]).map(v=>[v.date,v.member,T(v.type==="pharmacy"?"Pharmacy":"Doctor"),v.name||"",v.specialty||"",v.class||"",v.location||"",v.samples||"",v.missing||"",v.notes||""])],[11,22,9,26,16,7,16,28,28,30]]
      ];
      return raw.map(([name,rows,w])=>({key:name,name:T(name),rows:rows.map((r,i)=>r.map((c,j)=>(i===0||((name==="Summary"||name==="Coverage")&&j===0&&typeof c==="string"&&c==="Total")||(name==="Summary"&&j===0))&&typeof c==="string"?T(c):c)),widths:w}));
    }
    async function packExcel(){
      const b=byId("packExcelBtn");setButtonBusy(b,true,"Preparing…");
      try{
        const d=await fetchPack();await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        const wb=XLSX.utils.book_new();if(getLang()==="ar")wb.Workbook={Views:[{RTL:true}]};
        packSections(d).forEach(sec=>{const ws=XLSX.utils.aoa_to_sheet(sec.rows);ws["!cols"]=sec.widths.map(x=>({wch:x}));XLSX.utils.book_append_sheet(wb,ws,String(sec.name).replace(/[:\\/?*\[\]]/g," ").slice(0,31));});
        XLSX.writeFile(wb,`medfield-report-${d.from}-to-${d.to}.xlsx`);toast("Excel file ready.");
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    async function packPdf(){
      const b=byId("packPdfBtn");setButtonBusy(b,true,"Preparing…");
      try{
        const d=await fetchPack(),ar=getLang()==="ar",e=escapeHtml,secs=packSections(d),s=d.summary||{},n=x=>Number(x||0);
        const css=`@page{size:A4;margin:12mm}body{font:11.5px/1.45 ${ar?"Tahoma,":""}Arial,sans-serif;color:#172b40;margin:0}h1{font-size:19px;margin:0 0 2px}h2{font-size:14px;margin:18px 0 6px;color:#0f8b83;page-break-after:avoid}.meta{color:#607286;margin-bottom:10px}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kpi{border:1px solid #d9e2ea;border-radius:8px;padding:8px 10px}.kpi b{display:block;font-size:17px}table{width:100%;border-collapse:collapse}tr{page-break-inside:avoid}th,td{border:1px solid #d9e2ea;padding:4px 6px;text-align:${ar?"right":"left"};vertical-align:top}th{background:#f2f6f9}.empty{color:#607286;font-style:italic;margin:0}`;
        const tot=n(s.doctors_in_scope),cov=n(s.doctors_covered);
        const kpi=(v,l)=>`<div class="kpi"><b>${e(String(v))}</b>${e(T(l))}</div>`;
        const kpis=[[n(s.doctor_visits),"Doctor visits"],[n(s.pharmacy_visits),"Pharmacy visits"],[tot?Math.round(cov*100/tot)+"%":"—","Coverage"],[n(s.sample_units),"Sample units given"],[n(s.reports_submitted),"Reports submitted"],[n(s.gifts_approved),"Gifts approved"],[n(s.days_off),"Days off (approved)"],[n(s.admin_days),"Admin days (approved)"]].map(([v,l])=>kpi(v,l)).join("");
        const table=sec=>sec.rows.length>1?`<table><thead><tr>${sec.rows[0].map(h=>`<th>${e(String(h))}</th>`).join("")}</tr></thead><tbody>${sec.rows.slice(1).map(r=>`<tr>${r.map(c=>`<td>${e(String(c??""))}</td>`).join("")}</tr>`).join("")}</tbody></table>`:`<p class="empty">${e(T("Nothing in this period."))}</p>`;
        const title=T("Zyara — Report pack");
        const html=`<!doctype html><html lang="${ar?"ar":"en"}" dir="${ar?"rtl":"ltr"}"><head><meta charset="utf-8"><title>${e(title)} ${e(d.from)} – ${e(d.to)}</title><style>${css}</style></head><body><h1>${e(title)}</h1><div class="meta">${e(T("Period"))}: <bdi dir="ltr">${e(d.from)} → ${e(d.to)}</bdi> · ${e(T("Scope"))}: ${e(packScope(d))} · ${e(T("Generated"))}: <bdi dir="ltr">${e(todayISO())}</bdi></div><div class="kpis">${kpis}</div>${secs.filter(x=>x.key!=="Summary").map(sec=>`<h2>${e(sec.name)}</h2>${table(sec)}`).join("")}</body></html>`;
        window.__lastPackHtml=html;
        const frame=document.createElement("iframe");frame.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";document.body.appendChild(frame);
        frame.onload=()=>{try{frame.contentWindow.focus();frame.contentWindow.print();}catch(err){toast(err.message,"error");}setTimeout(()=>frame.remove(),60000);};
        frame.srcdoc=html;toast("In the print window, choose “Save as PDF”.");
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    byId("packPeriod").addEventListener("change",showPackRange);
    ["packFrom","packTo"].forEach(id=>byId(id).addEventListener("change",showPackRange));
    byId("packTeam").addEventListener("change",()=>fillScope("packTeam","packMember","packTeamField").catch(err=>console.warn(err)));
    byId("packExcelBtn").addEventListener("click",packExcel);byId("packPdfBtn").addEventListener("click",packPdf);

    // ---- Coaching notes: private per-member notes (writer + administrator only) ----
    const coach={notes:[],member:null,authors:{}};
    const COACH_KIND={note:"Note",joint_visit:"Joint visit",feedback:"Feedback",goal:"Goal"};
    const COACH_COLS="id,member_id,author_id,note_date,kind,body,follow_up_date,done,created_at,updated_at";
    async function loadCoaching(){
      if(!currentProfile||currentProfile.role==="member")return;
      const sd=await loadScopeLists(),isAdmin=currentProfile.role==="platform_admin",ts=byId("coachTeam"),showTeam=isAdmin||sd.teams.length>1;
      ts.classList.toggle("hidden",!showTeam);
      if(showTeam){const old=ts.value;ts.innerHTML=`<option value="">${isAdmin?"All teams":"All my teams"}</option>`+sd.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if(sd.teams.some(t=>t.id===old))ts.value=old;applyTeamDefault(ts,sd.teams);}
      coach.notes=await fetchAllStage8Rows(()=>supabaseClient.from("coaching_notes").select(COACH_COLS).order("note_date",{ascending:false}).order("created_at",{ascending:false}));
      const others=[...new Set(coach.notes.map(x=>x.author_id).filter(id=>id!==currentProfile.id&&!coach.authors[id]))];
      if(others.length){const r=await supabaseClient.from("profiles").select("id,full_name").in("id",others);(r.data||[]).forEach(p=>{coach.authors[p.id]=p.full_name;});}
      renderCoachList();if(coach.member)renderCoachDetail();
    }
    function coachMembers(){
      const sd=scopeData,tf=byId("coachTeam").value,q=(byId("coachSearch").value||"").trim().toLowerCase();
      const ids=tf?new Set((sd.mta||[]).filter(r=>r.team_id===tf).map(r=>r.member_id)):null;
      return (sd.members||[]).filter(m=>(!ids||ids.has(m.id))&&(!q||`${m.full_name} ${m.member_code||""}`.toLowerCase().includes(q)));
    }
    function followChip(x){
      if(!x.follow_up_date)return "";
      if(x.done)return '<span class="status-tag active">Done</span>';
      const t=todayISO(),late=x.follow_up_date<t,soon=x.follow_up_date<=shiftISO(t,2);
      return `<span class="status-tag ${late?"suspended":soon?"pending":"inactive"}"><span>${late?"Overdue":x.follow_up_date===t?"Due today":"Follow up"}</span> · <bdi dir="ltr">${escapeHtml(x.follow_up_date)}</bdi></span>`;
    }
    function renderCoachList(){
      const members=coachMembers(),ids=new Set(members.map(m=>m.id)),t=todayISO(),by={};coach.notes.forEach(x=>{(by[x.member_id]=by[x.member_id]||[]).push(x);});
      const nameOf=id=>((scopeData.members||[]).find(m=>m.id===id)||{}).full_name||"Member";
      const due=coach.notes.filter(x=>!x.done&&x.follow_up_date&&x.follow_up_date<=shiftISO(t,2)&&x.author_id===currentProfile.id&&ids.has(x.member_id)).sort((a,b)=>a.follow_up_date.localeCompare(b.follow_up_date));
      byId("coachDue").innerHTML=due.length?`<div class="admin-note"><strong>Follow-ups due</strong>${due.map(x=>`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">${followChip(x)} <strong>${escapeHtml(nameOf(x.member_id))}</strong> <span dir="auto">${escapeHtml(x.body.length>90?x.body.slice(0,90)+"…":x.body)}</span> <button type="button" class="action-btn secondary" data-coach-open="${escapeHtml(x.member_id)}">Open</button> <button type="button" class="action-btn secondary" data-coach-done="${escapeHtml(x.id)}">Mark done</button></div>`).join("")}</div>`:"";
      const teamOf=id=>{const a=(scopeData.mta||[]).find(r=>r.member_id===id);return a?((scopeData.teams||[]).find(x=>x.id===a.team_id)||{}).name||"":"";};
      byId("coachMembers").innerHTML=members.length?`<table class="admin-table"><thead><tr><th>Member</th><th>Team</th><th>Notes</th><th>Last note</th><th>Open follow-ups</th><th>Action</th></tr></thead><tbody>${members.map(m=>{const ns=by[m.id]||[],open=ns.filter(x=>!x.done&&x.follow_up_date).sort((a,b)=>a.follow_up_date.localeCompare(b.follow_up_date));
        return `<tr><td><strong>${escapeHtml(m.full_name)}</strong>${m.member_code?`<div class="metric-note">${escapeHtml(m.member_code)}</div>`:""}</td><td>${escapeHtml(teamOf(m.id)||"—")}</td><td>${ns.length}</td><td>${ns[0]?`<bdi dir="ltr">${escapeHtml(ns[0].note_date)}</bdi> · <span>${escapeHtml(COACH_KIND[ns[0].kind]||"Note")}</span>`:'<span class="fine">None yet</span>'}</td><td>${open.length?followChip(open[0])+(open.length>1?` <span class="fine">+${open.length-1}</span>`:""):"0"}</td><td><button type="button" class="action-btn" data-coach-open="${escapeHtml(m.id)}">Open notes</button></td></tr>`;}).join("")}</tbody></table>`:'<div class="admin-empty">No members in your scope.</div>';
    }
    async function openCoachMember(id){
      coach.member=id;byId("coachListCard").classList.add("hidden");byId("coachDetail").classList.remove("hidden");
      byId("coachDate").value=todayISO();renderCoachDetail();byId("coachDetail").scrollIntoView?.({block:"start"});
      byId("coachStats").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{
        const t=todayISO(),{data,error}=await supabaseClient.rpc("report_pack",{p_from:shiftISO(t,-29),p_to:t,p_member_id:id,p_team_id:null});if(error)throw error;if(coach.member!==id)return;
        const s=(data&&data.summary)||{},n=x=>Number(x||0),tot=n(s.doctors_in_scope),cov=n(s.doctors_covered);
        const tile=(l,v,sub)=>`<div class="stage8-stat"><small>${escapeHtml(l)}</small><strong>${escapeHtml(String(v))}</strong>${sub?`<span>${escapeHtml(sub)}</span>`:""}</div>`;
        byId("coachStats").innerHTML=tile("Doctor visits",n(s.doctor_visits),"Last 30 days")+tile("Reports submitted",n(s.reports_submitted),n(s.reports_late)?`${n(s.reports_late)} late`:"")+tile("Coverage",tot?Math.round(cov*100/tot)+"%":"—",`${cov} of ${tot} doctors`)+tile("Sample units given",n(s.sample_units),"");
      }catch(err){byId("coachStats").innerHTML="";console.warn(err);}
    }
    function renderCoachDetail(){
      const m=(scopeData.members||[]).find(x=>x.id===coach.member);if(!m)return;
      const notes=coach.notes.filter(x=>x.member_id===m.id);
      byId("coachName").textContent=m.full_name;
      byId("coachMeta").innerHTML=`${m.member_code?`<bdi>${escapeHtml(m.member_code)}</bdi> · `:""}<span>${notes.length} ${notes.length===1?"note":"notes"}</span>`;
      byId("coachNotes").innerHTML=notes.length?notes.map(x=>{const mine=x.author_id===currentProfile.id;
        return `<div class="coach-note${x.done?" done":""}"><div class="head"><span class="coach-kind">${escapeHtml(COACH_KIND[x.kind]||"Note")}</span><bdi dir="ltr">${escapeHtml(x.note_date)}</bdi>${mine?"":` · <span><span>By</span> ${escapeHtml(coach.authors[x.author_id]||"Supervisor")}</span>`}${followChip(x)}</div><div class="body" dir="auto">${escapeHtml(x.body)}</div>${mine?`<div class="admin-actions" style="gap:6px;margin-top:4px">${x.follow_up_date?`<button type="button" class="action-btn secondary" data-coach-done="${escapeHtml(x.id)}">${x.done?"Reopen":"Mark done"}</button> `:""}<button type="button" class="action-btn secondary" data-coach-edit="${escapeHtml(x.id)}">Edit</button> <button type="button" class="action-btn danger" data-coach-del="${escapeHtml(x.id)}">Delete</button></div>`:""}</div>`;}).join(""):'<div class="admin-empty">No notes yet. Add the first one above.</div>';
    }
    function editCoachNote(x){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr 1fr;min-width:0"><h2 style="margin:0;font-size:17px;grid-column:1/-1">Edit note</h2>
        <div><label for="ceDate">Date *</label><input id="ceDate" type="date" value="${escapeHtml(x.note_date)}"></div>
        <div><label for="ceKind">Type</label><select id="ceKind">${Object.entries(COACH_KIND).map(([k,l])=>`<option value="${k}"${k===x.kind?" selected":""}>${escapeHtml(l)}</option>`).join("")}</select></div>
        <div style="grid-column:1/-1"><label for="ceFollow">Follow up on (optional)</label><input id="ceFollow" type="date" value="${escapeHtml(x.follow_up_date||"")}"></div>
        <div style="grid-column:1/-1"><label for="ceBody">Note *</label><textarea id="ceBody" maxlength="2000" rows="4" dir="auto">${escapeHtml(x.body)}</textarea></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg);grid-column:1/-1"></p>
        <div class="admin-actions" style="grid-column:1/-1"><button type="button" class="action-btn" data-ok>Save</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="560px";const $=q=>dlg.querySelector(q),err=t=>{$("[data-err]").textContent=t;$("[data-err]").classList.toggle("hidden",!t);};
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const body=$("#ceBody").value.trim(),dt=$("#ceDate").value,f=$("#ceFollow").value||null;
            if(!body||!dt){err("Enter a date and a note.");return;}if(f&&f<dt){err("The follow-up date must be on or after the note date.");return;}
            const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            const r=await supabaseClient.from("coaching_notes").update({note_date:dt,kind:$("#ceKind").value,body,follow_up_date:f}).eq("id",x.id).select(COACH_COLS).single();
            if(r.error){err(r.error.message);setButtonBusy(b,false);return;}Object.assign(x,r.data);fin(true);});})
        .then(ok=>{if(ok){coach.notes.sort((a,b)=>b.note_date.localeCompare(a.note_date));renderCoachDetail();toast("Note saved.");}});
    }
    byId("coachTeam").addEventListener("change",renderCoachList);
    byId("coachSearch").addEventListener("input",debounce(renderCoachList,200));
    byId("coachBack").addEventListener("click",()=>{coach.member=null;byId("coachDetail").classList.add("hidden");byId("coachListCard").classList.remove("hidden");renderCoachList();});
    byId("coachingManagementPage").addEventListener("click",async e=>{
      const o=e.target.closest("[data-coach-open]");if(o){openCoachMember(o.dataset.coachOpen);return;}
      const d=e.target.closest("[data-coach-done]");
      if(d){const x=coach.notes.find(n=>n.id===d.dataset.coachDone);if(!x)return;setButtonBusy(d,true,"Saving…");
        const r=await supabaseClient.from("coaching_notes").update({done:!x.done}).eq("id",x.id);
        if(r.error){toast(r.error.message,"error");setButtonBusy(d,false);return;}x.done=!x.done;renderCoachList();if(coach.member)renderCoachDetail();return;}
      const ed=e.target.closest("[data-coach-edit]");if(ed){const x=coach.notes.find(n=>n.id===ed.dataset.coachEdit);if(x)editCoachNote(x);return;}
      const del=e.target.closest("[data-coach-del]");
      if(del){const id=del.dataset.coachDel;if(!await askConfirm("Delete this note?","The note will be removed for good.","Delete",true))return;
        const r=await supabaseClient.from("coaching_notes").delete().eq("id",id);if(r.error){toast(r.error.message,"error");return;}
        coach.notes=coach.notes.filter(n=>n.id!==id);renderCoachDetail();toast("Note deleted.");}
    });
    byId("coachForm").addEventListener("submit",async e=>{
      e.preventDefault();const b=byId("coachSave"),body=byId("coachBody").value.trim();if(!body||!coach.member)return;
      const dt=byId("coachDate").value||todayISO(),f=byId("coachFollow").value||null;
      if(f&&f<dt){toast("The follow-up date must be on or after the note date.","error");return;}
      setButtonBusy(b,true,"Saving…");
      try{
        const r=await supabaseClient.from("coaching_notes").insert({member_id:coach.member,author_id:currentProfile.id,note_date:dt,kind:byId("coachKind").value,body,follow_up_date:f}).select(COACH_COLS).single();if(r.error)throw r.error;
        coach.notes.unshift(r.data);coach.notes.sort((a,c)=>c.note_date.localeCompare(a.note_date));
        byId("coachBody").value="";byId("coachFollow").value="";byId("coachKind").value="note";renderCoachDetail();toast("Note saved.");
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    });

