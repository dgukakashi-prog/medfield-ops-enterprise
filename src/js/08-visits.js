    // ------------------------------------------------------------------
    // VISITS & DAILY REPORTING
    // ------------------------------------------------------------------
    let visitData={doctors:[],locations:[],products:[],report:null,visits:[],reports:[],profiles:[],teamMembers:[]};
    const DAMASCUS_TZ="Asia/Damascus";
    const todayISO=()=>new Intl.DateTimeFormat("en-CA",{timeZone:DAMASCUS_TZ}).format(new Date());
    const shiftISO=(iso,days)=>{const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
    function showVisitsMessage(message,type="success"){
      if(type==="error"&&currentProfile?.role==="member"&&/supervisor approval|older than yesterday/i.test(String(message))){lateEntryPrompt();return;}
      toast(message,type);
    }
    function lateEntryPrompt(forDate){
      const date=forDate||byId("visitReportDate")?.value||"";
      toast("This date is older than yesterday, so your supervisor must approve it before you can enter visits.","warning",{actions:[
        {label:"Request late entry",run:()=>requestLateEntryHere(date)},
        {label:"Open the late-entry form",run:()=>openLateEntryForm(date)}]});
    }
    async function requestLateEntryHere(date){
      const d=date||"";
      const r=await askNote("Request a late entry",d?`Date: ${d}. Explain why this report is late. Your supervisor will review it.`:"Explain why this report is late. Your supervisor will review it.",{required:true,okLabel:"Send request",placeholder:"Reason"});
      if(!r)return;
      try{
        if(!d)throw new Error("Choose the date in the late-entry form first.");
        const {error}=await supabaseClient.rpc("member_request_late_entry",{p_requested_date:d,p_reason:r.note});if(error)throw error;
        toast("Late-entry request sent to your supervisor.","success");try{await loadMemberExceptionHistory();}catch(_){}
      }catch(err){toast(err.message||"Could not send the request.","error");}
    }
    async function openLateEntryForm(date){
      subState.visits="attend";document.querySelector('#navigation [data-page="visits"]')?.click();
      await new Promise(r=>setTimeout(r,80));
      if(date&&byId("lateEntryDate"))byId("lateEntryDate").value=date;
      byId("lateEntryForm")?.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>byId("lateEntryReason")?.focus(),350);
    }
    function renderVisitCounts(){const doctors=visitData.visits.filter(v=>v.visit_type==="doctor").length+Number(visitData.report?.credited_doctor_visits||0);const pharmacies=visitData.visits.filter(v=>v.visit_type==="pharmacy").length;byId("visitDoctorCount").textContent=doctors;byId("visitPharmacyCount").textContent=pharmacies;}
    function localDateISO(date){const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");return `${y}-${m}-${d}`;}
    async function loadMemberWeeklyTarget(){
      const card=byId("memberWeeklyTargetCard");
      if(currentProfile?.role!=="member"){card.classList.add("hidden");return;}
      card.classList.remove("hidden");
      const progress=byId("memberWeeklyProgress"),note=byId("memberWeeklyTargetNote");
      progress.textContent="…";note.textContent="Loading…";
      try{
        const {data,error}=await supabaseClient.rpc("member_cycle_progress",{p_member_id:currentProfile.id});
        if(error)throw error;
        const target=Number(data.target),done=Number(data.done);
        progress.textContent=target>0?`${done} / ${target}`:`${done} visits`;{const pc=target>0?Math.min(100,Math.round(done*100/target)):0,bar=byId("memberWeeklyBar");bar.style.width=pc+"%";bar.parentElement.setAttribute("aria-valuenow",String(pc));}
        const parts=[`Week ${data.start} to ${data.end}`,`Target ${target} doctors`];
        note.replaceChildren(...parts.flatMap((t,i)=>{const el=document.createElement("span");el.textContent=t;return i?[" · ",el]:[el];}));
      }catch(err){progress.textContent="—";note.textContent="Target could not be loaded";console.warn("Cycle target load failed:",err);}
    }
    function renderVisitRows(){
      const isOpen=visitData.report?.status==="open";
      // A visit can be corrected or deleted until the report is submitted; after that only within 10 minutes of saving it.
      const rows=visitData.visits.map(v=>{const editable=isOpen||(Date.now()-new Date(v.created_at).getTime())<=600000;const samples=(visitData.visitSamples||[]).filter(x=>x.visit_id===v.id).map(x=>{const product=visitData.products.find(p=>p.id===x.product_id);return `${escapeHtml(product?.name||"Sample")} × ${Number(x.quantity)}`;}).join("; ")||"—";const offPlan=v.visit_type==="doctor"&&(visitData.plan||[]).length&&visitData.planDate===visitData.report?.visit_date&&!(visitData.plan||[]).some(x=>x.doctor_id===v.doctor_id);return `<tr><td>${escapeHtml(v.visit_type)}</td><td>${escapeHtml(v.doctor_name_snapshot||v.pharmacy_name||"—")}${offPlan?' <span class="status-tag inactive" title="This doctor was not in the plan for this day">Not planned</span>':""}</td><td>${escapeHtml(v.specialty_snapshot||"—")}</td><td>${escapeHtml(visitData.locations.find(x=>x.id===v.location_id)?.name||"—")}</td><td>${escapeHtml(samples)}</td><td>${escapeHtml(v.notes||"—")}${(()=>{const ms=(visitData.missing||[]).filter(x=>x.visit_id===v.id);return ms.length?`<div class="mp-note"><span class="status-tag pending">Missing</span> ${ms.map(x=>escapeHtml(mpName(x.product_id))).join(", ")}</div>`:"";})()}</td><td>${editable?`<button class="action-btn secondary" data-correct-visit="${escapeHtml(v.id)}" data-current-notes="${escapeHtml(v.notes||"")}">Correct visit</button>${isOpen?` <button class="action-btn danger" data-delete-visit="${escapeHtml(v.id)}">Delete</button>`:""}`:'—'}</td></tr>`;}).join("");
      const credit=Number(visitData.report?.credited_doctor_visits||0);const creditRow=credit?`<tr><td>Double Visit credit</td><td>Additional doctor visits</td><td>—</td><td>—</td><td>—</td><td>${credit} credited after supervisor approval</td><td>—</td></tr>`:"";
      byId("dailyVisitRows").innerHTML=(rows||creditRow)?`<table class="admin-table"><thead><tr><th>Type</th><th>Name</th><th>Specialty</th><th>Location</th><th>Samples distributed</th><th>Notes</th><th>Correction</th></tr></thead><tbody>${rows}${creditRow}</tbody></table>`:'<div class="admin-empty">No visits have been added to this report yet.</div>'.replace("</div>",currentProfile?.role==="member"&&visitData.report?.status!=="submitted"?`<div class="empty-next"><button type="button" class="action-btn secondary" data-go="focus:visitType">Add a visit</button></div></div>`:"</div>");
      renderVisitCounts();byId("submitVisitReportButton").disabled=!visitData.report||visitData.report.status!=="open"||(visitData.visits.length===0&&credit===0);
    }
    function fillVisitPickers(){
      const member=currentProfile?.role==="member";
      byId("visitLocation").innerHTML='<option value="">'+(visitData.locations.length||!member?"Select location":"No locations assigned to you yet")+'</option>'+visitData.locations.map(l=>`<option value="${escapeHtml(l.id)}">${locLabel(l)}</option>`).join("");
      if(member){const last=lsGet(`medfield_last_loc_${currentProfile.id}`);if(last&&visitData.locations.some(l=>l.id===last))byId("visitLocation").value=last;}
      fillVisitDoctors();
    }
    // ---- Samples the member can hand out: only what is in their own inventory, with the number available ----
    // Several products can be left at one visit: the ones already added wait in vsPicked, the one in the form is added on save.
    let vsPicked=[];
    const queuedSamples=x=>Array.isArray(x.samples)?x.samples:x.sample?[x.sample]:[];
    function takeFormSample(){
      const product=byId("visitSampleProduct").value,raw=byId("visitSampleQuantity").value,qty=Number(raw);
      if(!product){if(raw)throw new Error("Select a sample product or clear the quantity.");return null;}
      if(!Number.isInteger(qty)||qty<=0)throw new Error("Enter a valid positive sample quantity.");
      const av=sampleAvailable(product);if(av!==null&&qty>av)throw new Error(`Only ${av} available in your inventory for this sample.`);
      return {product_id:product,quantity:qty};
    }
    const mergeSamples=list=>[...list.reduce((m,s)=>m.set(s.product_id,(m.get(s.product_id)||0)+s.quantity),new Map())].map(([product_id,quantity])=>({product_id,quantity}));
    function collectVisitSamples(){const s=takeFormSample();return mergeSamples(s?[...vsPicked,s]:vsPicked);}
    function renderVisitSampleChips(){const box=byId("visitSampleChips");box.classList.toggle("hidden",!vsPicked.length);
      box.innerHTML=vsPicked.map((s,i)=>`<span class="chip"><bdi>${escapeHtml(visitData.products.find(p=>p.id===s.product_id)?.name||"Sample")}</bdi> × ${s.quantity}<button type="button" class="chip-x" data-vs-x="${i}" aria-label="Remove">×</button></span>`).join("");}
    byId("visitSampleAdd").addEventListener("click",()=>{
      try{const s=takeFormSample();if(!s){toast("Choose a sample product first.","info");byId("visitSampleProduct").focus();return;}
        vsPicked=mergeSamples([...vsPicked,s]);byId("visitSampleProduct").value="";byId("visitSampleQuantity").value="";renderVisitSampleChips();fillSampleOptions();byId("visitSampleProduct").focus();
      }catch(err){showVisitsMessage(err.message,"error");}
    });
    byId("visitSampleChips").addEventListener("click",e=>{const x=e.target.closest("[data-vs-x]");if(x){vsPicked.splice(Number(x.dataset.vsX),1);renderVisitSampleChips();fillSampleOptions();}});
    // ---- "Record visit" on a planned doctor: opens the form for that day with the area and doctor chosen ----
    let pendingPick=null;
    function applyPendingPick(){
      const p=pendingPick;if(!p||Date.now()-p.at>20000||byId("visitReportDate").value!==p.date)return;
      if(visitData.report&&visitData.report.status!=="open"){pendingPick=null;toast("This day's report was already submitted.","warning");return;}
      const ty=byId("visitType"),l=byId("visitLocation"),d=byId("visitDoctor");
      if(ty.value!=="doctor"){ty.value="doctor";ty.dispatchEvent(new Event("change"));}
      l.value=p.loc;if(l.value!==p.loc)return;fillVisitDoctors();
      d.value=p.doc;if(d.value!==p.doc)return;d.dispatchEvent(new Event("change"));
      if(!p.done){p.done=true;byId("visitEntryForm").scrollIntoView?.({behavior:"smooth",block:"start"});setTimeout(()=>byId("visitNotes").focus({preventScroll:true}),350);}
    }
    ["visitLocation","visitDoctor","visitType"].forEach(id=>byId(id).addEventListener("change",e=>{if(e.isTrusted)pendingPick=null;}));
    async function recordPlannedVisit(doc,loc,date){
      pendingPick={doc,loc,date,at:Date.now(),done:false};
      goPage("visits",["visits","report"],()=>{byId("visitReportDate").value=date;window.__keepVisitDate=true;});
      await new Promise(r=>setTimeout(r,900));
      if(pendingPick&&!pendingPick.done&&visitData.locations.length)await openOrLoadVisitReport(false);
    }
    document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-plan-record]");if(b)recordPlannedVisit(b.dataset.planRecord,b.dataset.loc,b.dataset.date);});
    function queuedSampleTotals(){const t={};try{loadQueue().forEach(x=>{if(!x.fatal)queuedSamples(x).forEach(s=>{t[s.product_id]=(t[s.product_id]||0)+Number(s.quantity||0);});});}catch(_){}return t;}
    function sampleAvailable(pid){const p=visitData.products.find(x=>x.id===pid);if(!p||p.available===undefined)return null;return Math.max(0,Number(p.available)-(queuedSampleTotals()[pid]||0)-vsPicked.filter(s=>s.product_id===pid).reduce((n,s)=>n+s.quantity,0));}
    function fillSampleOptions(){
      const sel=byId("visitSampleProduct"),old=sel.value,member=currentProfile?.role==="member";
      const list=visitData.products.map(p=>({p,n:sampleAvailable(p.id)})).filter(x=>!member||x.n===null||x.n>0);
      sel.innerHTML=`<option value="">${member&&visitData.products.length&&!list.length?"No samples available":"No samples"}</option>`+list.map(x=>`<option value="${escapeHtml(x.p.id)}">${escapeHtml(x.p.name)}${x.n===null?"":` (${x.n} available)`}</option>`).join("");
      if(list.some(x=>x.p.id===old))sel.value=old;
    }
    async function applyMemberStock(){
      try{
        const led=await fetchAllStage8Rows(()=>supabaseClient.from("member_inventory_ledger").select("product_id,quantity_delta").eq("member_id",currentProfile.id).order("id",{ascending:true}));
        const avail={};led.forEach(r=>{avail[r.product_id]=(avail[r.product_id]||0)+Number(r.quantity_delta||0);});
        visitData.products=visitData.products.map(p=>({...p,available:avail[p.id]||0}));saveRefCache();
      }catch(err){console.warn("Could not load your sample inventory:",err);}
      fillSampleOptions();
    }
    function fillVisitDoctors(){
      const member=currentProfile?.role==="member",loc=byId("visitLocation").value;
      const list=member?visitData.doctors.filter(d=>loc&&(d.location_ids||[]).includes(loc)):visitData.doctors;
      const ph=!member?"Select doctor":!loc?"Select a location first":list.length?"Select doctor":"No doctors in this location";
      const opt=d=>`<option value="${escapeHtml(d.id)}" data-specialty="${escapeHtml(d.specialty||"")}">${escapeHtml(d.full_name)}</option>`;
      const planIds=new Set(member&&visitData.planDate===byId("visitReportDate").value?(visitData.plan||[]).map(x=>x.doctor_id):[]);
      const done=new Set((visitData.visits||[]).map(v=>v.doctor_id).filter(Boolean));
      const planned=list.filter(d=>planIds.has(d.id)).sort((a,b)=>(done.has(a.id)-done.has(b.id))||a.full_name.localeCompare(b.full_name,"ar"));
      const pOpt=d=>`<option value="${escapeHtml(d.id)}" data-specialty="${escapeHtml(d.specialty||"")}">${done.has(d.id)?"✓ ":""}${escapeHtml(d.full_name)}</option>`;
      const rec=recentDoctorIds(),recent=rec.map(id=>list.find(d=>d.id===id)).filter(d=>d&&!planIds.has(d.id)),rest=list.filter(d=>!recent.includes(d)&&!planIds.has(d.id));
      const groups=(planned.length?`<optgroup label="Today's plan">${planned.map(pOpt).join("")}</optgroup>`:"")+(recent.length?`<optgroup label="Recent">${recent.map(opt).join("")}</optgroup>`:"");
      byId("visitDoctor").innerHTML=`<option value="">${ph}</option>`+(groups?groups+`<optgroup label="All doctors">${rest.map(opt).join("")}</optgroup>`:list.map(opt).join(""));
      byId("visitSpecialty").value="";
    }
    byId("visitLocation").addEventListener("change",fillVisitDoctors);
    async function loadVisitsData(){
      if(!supabaseClient||!currentProfile)return;
      const isMember=currentProfile.role==="member";
      byId("memberVisitEntryCard").classList.toggle("hidden",!isMember);
      byId("memberExceptionsCard").classList.toggle("hidden",!isMember);
      byId("supervisorReportsCard").classList.toggle("hidden",isMember);
      if(isMember&&!navigator.onLine&&loadVisitsOffline())return;
      try{
        const [doctors,locations,products]=await Promise.all([
          fetchAllStage8Rows(()=>supabaseClient.from("doctors").select("id,full_name,specialty,status").eq("status","active").order("full_name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("locations").select("id,name,is_active").eq("is_active",true).order("name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("sample_products").select("id,name").eq("is_active",true).eq("is_sample",true).order("name").order("id"))
        ]);
        visitData.doctors=doctors||[];visitData.locations=locations||[];visitData.products=products||[];
        if(isMember){
          const [scope,dls]=await Promise.all([supabaseClient.rpc("doctor_scope_locations",{}),fetchAllStage8Rows(()=>supabaseClient.from("doctor_locations").select("doctor_id,location_id").order("doctor_id").order("location_id"))]);
          if(scope.error)throw scope.error;
          visitData.locations=(scope.data||[]).map(l=>({id:l.id,name:l.name,is_active:true,doctors:l.doctors}));
          const mineLoc=new Set(visitData.locations.map(l=>l.id)),by={};
          dls.forEach(x=>{if(mineLoc.has(x.location_id)){(by[x.doctor_id]=by[x.doctor_id]||[]).push(x.location_id);}});
          visitData.doctors=visitData.doctors.filter(d=>by[d.id]).map(d=>({...d,location_ids:by[d.id]}));
          await applyMemberStock();
        }
        if(isMember){
          const {data:assignment,error:assignmentError}=await supabaseClient.from("member_team_assignments").select("team_id").eq("member_id",currentProfile.id).eq("is_current",true).maybeSingle();if(assignmentError)throw assignmentError;
          {const {data:mates,error:matesError}=await supabaseClient.rpc("member_team_directory");if(matesError)throw matesError;visitData.teamMembers=mates||[];}
          byId("exceptionOtherMember").innerHTML='<option value="">Select member</option>'+visitData.teamMembers.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.full_name)}${p.member_code?' · '+escapeHtml(p.member_code):''}</option>`).join("");
          await loadMemberWeeklyTarget();
          byId("exceptionDate").value=todayISO();byId("lateEntryDate").max=shiftISO(todayISO(),-2);byId("exceptionType").dispatchEvent(new Event("change"));await loadMemberExceptionHistory();
        }
        fillVisitPickers();fillSampleOptions();
        byId("memberVisitStats").classList.toggle("hidden",!isMember);byId("teamVisitStats").classList.toggle("hidden",isMember);
        if(isMember){if(!byId("visitReportDate").value||!window.__keepVisitDate)byId("visitReportDate").value=todayISO();window.__keepVisitDate=false;byId("visitDateLabel").textContent=byId("visitReportDate").value;await openOrLoadVisitReport(false);renderOfflineQueue();syncOfflineQueue();}
        else await loadSupervisorReports();
      }catch(err){if(isMember&&isNetworkError(err)&&loadVisitsOffline())return;showVisitsMessage(`Could not load visits module: ${err.message}`,"error");}
    }
    async function ensureVisitReport(date){
      if(visitData.report?.id)return visitData.report.id;
      const isOlder=date<shiftISO(todayISO(),-1);
      const {data,error}=await supabaseClient.rpc(isOlder?"member_open_approved_late_report":"member_open_daily_report",{p_visit_date:date});if(error)throw error;
      if(visitData.report)visitData.report.id=data;
      return data;
    }
    byId("visitGoToday")?.addEventListener("click",()=>{byId("visitReportDate").value=todayISO();openOrLoadVisitReport(false);});
    async function openOrLoadVisitReport(showMessage=true){
      if(currentProfile?.role!=="member")return;
      const date=byId("visitReportDate").value;if(!date)return;
      byId("visitDateLabel").textContent=date;byId("visitReportStatus").textContent="Loading daily report…";
      {const pn=byId("visitPastNote"),past=date!==todayISO();if(pn){pn.classList.toggle("hidden",!past);if(past)pn.querySelector("[data-past-date]").textContent=date;}}
      try{
        const [viewRes,planRes,missRes]=await Promise.all([supabaseClient.rpc("member_report_view",{p_visit_date:date}),
          supabaseClient.from("visit_plan_items").select("doctor_id,location_id").eq("member_id",currentProfile.id).eq("plan_date",date),
          supabaseClient.from("pharmacy_missing_products").select("visit_id,product_id").eq("member_id",currentProfile.id).eq("visit_date",date)]);
        let {data:v,error}=viewRes;if(error)throw error;v=v||{};
        visitData.plan=(planRes&&!planRes.error&&Array.isArray(planRes.data))?planRes.data:[];visitData.planDate=date;
        if(visitData.plan.length&&!byId("visitLocation").value){const first=visitData.plan[0].location_id;if([...byId("visitLocation").options].some(o=>o.value===first)){byId("visitLocation").value=first;}}
        if(!v.report&&v.blocked)throw new Error(v.blocked);
        if(!v.report&&Number(v.pending_credit)>0){await ensureVisitReport(date);const again=await supabaseClient.rpc("member_report_view",{p_visit_date:date});if(again.error)throw again.error;v=again.data||{};}
        // No report yet: the form opens, and the report is created when the first visit is saved.
        const report=v.report||{id:null,visit_date:date,status:"open",is_late:!!v.late,submitted_at:null,credited_doctor_visits:0};
        visitData.report=report;visitData.visits=v.visits||[];visitData.visitSamples=v.samples||[];visitData.missing=(missRes&&!missRes.error&&Array.isArray(missRes.data))?missRes.data:[];if(visitData.missing.length)await ensureAllProducts().catch(()=>null);fillVisitDoctors();
        byId("visitEntryForm").classList.toggle("hidden",report.status!=="open");
        byId("visitReportStatus").textContent=report.status==="open"?`Report is open for ${date}. You can add visits and submit when finished.`:report.status==="submitted"?"This report was submitted and is read-only.":report.status==="corrected"?"This report was corrected and is read-only.":"This report was reviewed and is read-only.";
        renderVisitRows();applyPendingPick();if(showMessage)showVisitsMessage("Daily report loaded.");
      }catch(err){visitData.report=null;visitData.visits=[];byId("visitEntryForm").classList.add("hidden");byId("submitVisitReportButton").disabled=true;byId("visitReportStatus").textContent=err.message;renderVisitRows();if(showMessage)showVisitsMessage(err.message,"error");}
    }
    // ---- Shared paging helpers (15 per page, server-side) ----
    const PG_SIZE=15,pgHandlers={};
    function pgRender(hostId,key,total,page,onPage){
      const host=byId(hostId);pgHandlers[key]=onPage;
      if(!host)return;
      if(total<=PG_SIZE){host.classList.add("hidden");host.innerHTML="";return;}
      const pages=Math.ceil(total/PG_SIZE),from=page*PG_SIZE+1,to=Math.min(total,(page+1)*PG_SIZE);
      host.classList.remove("hidden");
      host.innerHTML=`<button type="button" class="action-btn secondary" data-pg="${key}" data-dir="-1"${page<=0?" disabled":""}>Previous</button><span class="fine" role="status"><bdi dir="ltr">${from}–${to} of ${total}</bdi></span><button type="button" class="action-btn secondary" data-pg="${key}" data-dir="1"${page>=pages-1?" disabled":""}>Next</button>`;
    }
    document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button[data-pg]");if(!b||b.disabled)return;const h=pgHandlers[b.dataset.pg];if(h)h(Number(b.dataset.dir));});
    const debounce=(fn,ms)=>{let t;return (...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
    // ---- Visit plan: members plan each day by area; supervisors and the admin can view and change it ----
    const planUI={cache:{},docPage:0,docLists:false};
    const planLocale=()=>getLang()==="ar"?"ar-SY-u-nu-latn":"en-GB";
    const planDay=iso=>new Date(iso+"T12:00:00Z").toLocaleDateString(planLocale(),{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"});
    const daysBetween=(a,b)=>Math.round((Date.parse(b+"T12:00:00Z")-Date.parse(a+"T12:00:00Z"))/86400000);
    const weekStartISO=iso=>{const d=new Date(iso+"T12:00:00Z");return shiftISO(iso,-((d.getUTCDay()+1)%7));};
    function recencyChip(last,ref){
      if(!last)return '<span class="rec rec-never">Never visited</span>';
      const n=daysBetween(last,ref||todayISO());
      const cls=n<=14?"rec-fresh":n<=30?"rec-due":"rec-old";
      const txt=n<=0?"Visited today":n===1?"Visited yesterday":`Visited ${n} days ago`;
      return `<span class="rec ${cls}" title="${escapeHtml(last)}">${txt}</span>`;
    }
    async function loadPlanPage(){
      if(!supabaseClient||!currentProfile)return;
      const staff=currentProfile.role!=="member";
      byId("planMineCard").classList.toggle("hidden",staff);
      byId("planTeamCard").classList.toggle("hidden",!staff);
      byId("planDoctorsCard").classList.toggle("hidden",!staff);
      showSub("plan");
    }
    function planRenderSub(key){
      if(key==="mine")loadPlanWeek("planMine",null,planUI.cache.planMine?.week||null).catch(err=>toast(err.message,"error"));
      else if(key==="team")loadPlanTeam().catch(err=>toast(err.message,"error"));
      else if(key==="doctors")loadPlanDoctors().catch(err=>toast(err.message,"error"));
    }
    async function loadPlanWeek(hostId,memberId,week){
      const host=byId(hostId);if(!planUI.cache[hostId]||planUI.cache[hostId].memberId!==memberId)host.innerHTML='<div class="skel" role="status"><span class="sr-only">Loading plan…</span><i></i><i></i><i></i></div>';
      const r=await supabaseClient.rpc("plan_week",{p_member_id:memberId||null,p_week_start:week||null});if(r.error)throw r.error;
      planUI.cache[hostId]={data:r.data,memberId,week:r.data.week_start,memberName:planUI.cache[hostId]?.memberId===memberId?planUI.cache[hostId].memberName:null};
      renderPlanWeek(hostId);
    }
    function renderPlanWeek(hostId){
      const st=planUI.cache[hostId];if(!st)return;const w=st.data,staff=!!st.memberId,cur=w.current_week,today=w.today;
      const items=w.days.flatMap(d=>d.items||[]);
      const planned=items.length,visited=items.filter(i=>i.status==="visited").length,missed=items.filter(i=>i.status==="missed").length,off=w.days.reduce((n,d)=>n+Number(d.off_plan||0),0);
      const weeks=[[shiftISO(cur,-14),"Two weeks ago"],[shiftISO(cur,-7),"Last week"],[cur,"This week"],[shiftISO(cur,7),"Next week"]];
      const canEditWeek=w.can_plan_week&&w.days.some(d=>d.editable);
      const copy=canEditWeek?`<div class="listbar" style="margin-top:12px"><span class="fine">Copy a past plan into this week:</span>${[7,14].map(k=>{const src=shiftISO(w.week_start,-k);return `<button type="button" class="action-btn secondary plan-mini" data-plan-copy="${src}"><span>${k===7?"Week before":"Two weeks before"}</span> <bdi>(${planDay(src)} – ${planDay(shiftISO(src,5))})</bdi></button>`;}).join("")}</div>`:"";
      const head=`<div class="doctor-toolbar"><div><h2>${staff?`<bdi>${escapeHtml(st.memberName||"Member")}</bdi> <span>· visit plan</span>`:"My visit plan"}</h2><p class="hint" style="margin:4px 0 0"><bdi>${planDay(w.week_start)} – ${planDay(w.week_end)}</bdi></p></div>
        <div class="listbar"><label class="sr-only" for="${hostId}Week">Week</label><select id="${hostId}Week" class="inline-select" data-plan-week>${weeks.map(([v,l])=>`<option value="${v}"${v===w.week_start?" selected":""}>${l}</option>`).join("")}</select><button type="button" class="action-btn secondary plan-mini" data-plan-refresh>Refresh</button></div></div>
        <div class="plan-stats"><div class="admin-stat"><small>Planned</small><strong>${planned}</strong></div><div class="admin-stat"><small>Visited from plan</small><strong>${visited}</strong></div><div class="admin-stat"><small>Missed</small><strong>${missed}</strong></div><div class="admin-stat"><small>Visits not on the plan</small><strong>${off}</strong></div></div>${copy}`;
      const moveTargets=[];for(let d=today;d<=shiftISO(cur,12);d=shiftISO(d,1)){if(new Date(d+"T12:00:00Z").getUTCDay()!==5)moveTargets.push(d);}
      const card=d=>{
        const its=d.items||[],areas=[...new Map(its.map(i=>[i.location_id,i.location])).values()];
        const tags=[d.today?'<span class="status-tag active">Today</span>':"",d.meeting?'<span class="status-tag pending">Meeting day</span>':"",d.blocked?`<span class="status-tag inactive">${escapeHtml(d.blocked)}</span>`:""].filter(Boolean).join(" ");
        const list=its.map(i=>{
          const canRemove=d.editable&&i.status!=="visited"&&(staff||!i.staff);
          const canMove=i.status!=="visited"&&(staff||!i.staff||i.status==="missed")&&moveTargets.some(t=>t!==d.date);
          const status=i.status==="visited"?'<span class="status-tag active">✓ Visited</span>':i.status==="missed"?'<span class="status-tag pending">Missed</span>':"";
          return `<div class="plan-item"><div style="flex:1;min-width:0"><div class="nm" dir="auto">${escapeHtml(i.name)}</div><div class="meta"><bdi>${escapeHtml(i.specialty||"No specialty")}</bdi> · <span>${escapeHtml(i.class||"—")}</span>${areas.length>1?` · <bdi>${escapeHtml(i.location)}</bdi>`:""}</div>
            <div class="plan-tags">${status}${i.status==="visited"?"":recencyChip(i.last_visit,d.date)}${i.staff?`<span class="status-tag pending" title="${escapeHtml(i.added_by||"")}">Added by supervisor</span>`:""}</div></div>
            <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;justify-content:flex-end">${!staff&&i.status!=="visited"&&!d.blocked&&(d.date===today||d.date===shiftISO(today,-1))?`<button type="button" class="action-btn plan-mini" data-plan-record="${escapeHtml(i.doctor_id)}" data-loc="${escapeHtml(i.location_id)}" data-date="${d.date}">Record visit</button>`:""}${canMove?`<button type="button" class="action-btn secondary plan-mini" data-plan-move="${escapeHtml(i.id)}" data-from="${d.date}">Move</button>`:""}${canRemove?`<button type="button" class="chip-x" data-plan-remove="${escapeHtml(i.id)}" aria-label="Remove from plan" title="Remove from plan">×</button>`:""}</div></div>`;}).join("");
        const counts=`<span class="fine"><span>${its.length} planned</span>${Number(d.visited_total)?` · <span>${Number(d.visited_total)} visited</span>`:""}</span>`;
        const empty=!its.length?`<div class="fine" style="padding:6px 0">${d.blocked?"No visits planned on this day.":d.editable?"Nothing planned yet.":"No plan for this day."}</div>`:"";
        return `<div class="plan-day${d.today?" today":""}${d.blocked?" off":""}"><h3><bdi>${planDay(d.date)}</bdi><span style="display:flex;gap:4px;flex-wrap:wrap">${tags}</span></h3>
          ${areas.length?`<div class="meta" style="font-size:12px;color:var(--muted)"><bdi>${areas.map(escapeHtml).join(" · ")}</bdi></div>`:""}${counts}${list}${empty}
          ${d.editable?`<button type="button" class="action-btn secondary" style="margin-top:auto" data-plan-add="${d.date}">+ Add doctors</button>`:""}</div>`;
      };
      byId(hostId).innerHTML=head+`<div class="plan-days">${w.days.map(card).join("")}</div>`;
    }
    function planHostOf(el){const h=el.closest("[data-plan-host]");return h?h.id:null;}
    async function openPlanPicker(hostId,date){
      const st=planUI.cache[hostId],w=st.data,day=w.days.find(d=>d.date===date);if(!day)return;
      const dayAreas=[...new Set((day.items||[]).map(i=>i.location_id))];
      const areas=dayAreas.length>=2?w.areas.filter(a=>dayAreas.includes(a.id)):w.areas;
      if(!areas.length){toast(st.memberId?"This member has no areas assigned yet.":"No areas are assigned to you yet. Ask your supervisor to assign your locations.","warning");return false;}
      const weekPlanned=w.days.reduce((n,d)=>n+(d.items||[]).length,0);
      const chosen=new Map();let rows=[],area=dayAreas[0]||areas[0].id;const cache={};
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><span>Add doctors</span> · <bdi>${planDay(date)}</bdi></h2>
        <p class="hint" style="margin:0">${dayAreas.length>=2?"This day already has two areas.":"Up to two areas per day."}</p>
        <div class="listbar"><select data-area class="inline-select" aria-label="Area">${areas.map(a=>`<option value="${escapeHtml(a.id)}"${a.id===area?" selected":""}>${escapeHtml(a.name)}</option>`).join("")}</select>
          <select data-cls class="inline-select" aria-label="Class"><option value="">All classes</option><option value="A+">A+</option><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="Z">Z</option><option value="X">X</option></select>
          <select data-spec class="inline-select" aria-label="Specialty"><option value="">All specialties</option></select>
          <select data-sort class="inline-select" aria-label="Sort"><option value="stale">Longest since visit</option><option value="name">Name</option><option value="class">Class</option></select>
          <input data-q type="search" placeholder="Search name or specialty" aria-label="Search name or specialty"></div>
        <div class="fine">Colours: <span class="rec rec-fresh">up to 14 days</span> <span class="rec rec-due">15–30 days</span> <span class="rec rec-old">over 30 days</span> <span class="rec rec-never">Never visited</span></div>
        <div class="pick-list" data-list></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions" style="justify-content:space-between;align-items:center;flex-wrap:wrap"><span class="fine" data-count></span><span><button type="button" class="action-btn" data-ok disabled>Add to plan</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></span></div></div>`,
        (dlg,fin)=>{
          dlg.style.maxWidth="720px";dlg.style.width="94%";
          const $=q=>dlg.querySelector(q),err=t=>{$("[data-err]").textContent=t;$("[data-err]").classList.toggle("hidden",!t);};
          const count=()=>{$("[data-count]").textContent=`${chosen.size} selected · day total ${(day.items||[]).length+chosen.size} · week ${weekPlanned+chosen.size} of ${w.target||60}`;$("[data-ok]").disabled=!chosen.size;};
          const draw=()=>{
            const q=$("[data-q]").value.trim().toLowerCase(),cls=$("[data-cls]").value,spec=$("[data-spec]").value,sort=$("[data-sort]").value;
            const specOf=r=>(r.specialty||"").trim()||"-";
            const cnt=(arr,f)=>arr.reduce((m,r)=>{const k=f(r);m[k]=(m[k]||0)+1;return m;},{});
            const byCls=cnt(rows.filter(r=>!spec||specOf(r)===spec),r=>r.class||"X"),bySpec=cnt(rows.filter(r=>!cls||r.class===cls),specOf);
            $("[data-cls]").innerHTML=`<option value="">All classes</option>`+DOCTOR_CLASSES.map(c=>`<option value="${escapeHtml(c)}"${cls===c?" selected":""}>${escapeHtml(c)} (${byCls[c]||0})</option>`).join("");
            $("[data-spec]").innerHTML=`<option value="">All specialties</option>`+Object.keys(bySpec).concat(spec&&!bySpec[spec]?[spec]:[]).sort((a,b)=>a.localeCompare(b,"ar")).map(k=>`<option value="${escapeHtml(k)}"${k===spec?" selected":""}>${escapeHtml(k==="-"?"No specialty":k)} (${bySpec[k]||0})</option>`).join("");
            let list=rows.filter(r=>(!cls||r.class===cls)&&(!spec||specOf(r)===spec)&&(!q||`${r.name} ${r.specialty||""}`.toLowerCase().includes(q)));
            list=list.slice().sort(sort==="name"?(a,b)=>a.name.localeCompare(b.name,"ar"):sort==="class"?(a,b)=>(a.class||"Z").localeCompare(b.class||"Z")||a.name.localeCompare(b.name,"ar"):(a,b)=>(a.last_visit||"").localeCompare(b.last_visit||"")||a.name.localeCompare(b.name,"ar"));
            $("[data-list]").innerHTML=list.length?list.map(r=>`<label class="pick-row"><input type="checkbox" value="${escapeHtml(r.id)}"${r.in_day?" checked disabled":chosen.has(r.id)?" checked":""}><span style="flex:1;min-width:0"><span style="font-weight:600" dir="auto">${escapeHtml(r.name)}</span> <span class="status-tag inactive" style="font-size:11px">${escapeHtml(r.class||"—")}</span><br><span class="meta"><bdi>${escapeHtml(r.specialty||"No specialty")}</bdi></span>
              <span class="plan-tags">${r.in_day?'<span class="status-tag active">Already in this day</span>':""}${recencyChip(r.last_visit,date)}${r.last_sample?`<span class="fine"><span>Last sample:</span> <bdi>${escapeHtml(r.last_sample.product)} ×${Number(r.last_sample.qty)}</bdi></span>`:""}${Number(r.visits_90)?`<span class="fine"><span>${Number(r.visits_90)} visits in 90 days</span></span>`:""}${(r.other_days||[]).length?`<span class="fine"><span>Also planned:</span> <bdi>${r.other_days.map(planDay).join(", ")}</bdi></span>`:""}</span></span></label>`).join(""):'<div class="admin-empty">No doctors match. Try another name or clear the filters.</div>';
          };
          const load=async()=>{
            area=$("[data-area]").value;err("");
            if(!cache[area]){$("[data-list]").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading doctors…</span><i></i><i></i><i></i></div>';
              const r=await supabaseClient.rpc("plan_candidates",{p_member_id:st.memberId||null,p_date:date,p_location_id:area});if(r.error){err(r.error.message);return;}cache[area]=Array.isArray(r.data)?r.data:[];}
            rows=cache[area];draw();
          };
          $("[data-area]").addEventListener("change",load);
          ["[data-cls]","[data-spec]","[data-sort]"].forEach(q=>$(q).addEventListener("change",draw));
          $("[data-q]").addEventListener("input",draw);
          $("[data-list]").addEventListener("change",e=>{const cb=e.target.closest("input[type=checkbox]");if(!cb||cb.disabled)return;
            if(cb.checked){const areasNow=new Set([...dayAreas,...chosen.values(),area]);if(areasNow.size>2){cb.checked=false;err("A day can have up to two areas. Remove doctors from another area first.");return;}chosen.set(cb.value,area);}else chosen.delete(cb.value);err("");count();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const ok=$("[data-ok]");setButtonBusy(ok,true,"Saving…");
            try{const groups={};chosen.forEach((a,id)=>{(groups[a]=groups[a]||[]).push(id);});let added=0;
              for(const [a,ids] of Object.entries(groups)){const r=await supabaseClient.rpc("plan_add",{p_member_id:st.memberId||null,p_date:date,p_location_id:a,p_doctor_ids:ids});if(r.error)throw r.error;added+=Number(r.data?.added||0);}
              fin(added);}catch(e2){err(e2.message);setButtonBusy(ok,false);}});
          count();load();
        });
    }
    async function openPlanMove(hostId,itemId,from){
      const st=planUI.cache[hostId],w=st.data,cur=w.current_week;const opts=[];
      for(let d=w.today;d<=shiftISO(cur,12);d=shiftISO(d,1)){if(d!==from&&new Date(d+"T12:00:00Z").getUTCDay()!==5)opts.push(d);}
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Move to another day</h2>
        <label for="planMoveDate">New day</label><select id="planMoveDate" class="inline-select">${opts.map(d=>`<option value="${d}">${planDay(d)}</option>`).join("")}</select>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Move</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
          dlg.querySelector("[data-ok]").addEventListener("click",async()=>{const b=dlg.querySelector("[data-ok]");setButtonBusy(b,true,"Saving…");
            const r=await supabaseClient.rpc("plan_move_item",{p_item_id:itemId,p_new_date:dlg.querySelector("#planMoveDate").value});
            if(r.error){const e=dlg.querySelector("[data-err]");e.textContent=r.error.message;e.classList.remove("hidden");setButtonBusy(b,false);return;}fin(true);});});
    }
    byId("planManagementPage").addEventListener("click",async e=>{
      const t=e.target.closest("[data-plan-add],[data-plan-remove],[data-plan-move],[data-plan-copy],[data-plan-refresh],[data-plan-open]");if(!t)return;
      if(t.dataset.planOpen!==undefined){const row=planUI.team?.find(m=>m.member_id===t.dataset.planOpen);planUI.cache.planTeamEditor={memberId:t.dataset.planOpen,memberName:row?.name||"Member",data:null};
        await loadPlanWeek("planTeamEditor",t.dataset.planOpen,weekStartISO(byId("planTeamDate").value||todayISO())).catch(err=>toast(err.message,"error"));{const ed=byId("planTeamEditor");if(typeof ed.scrollIntoView==="function")ed.scrollIntoView({behavior:"smooth",block:"start"});}return;}
      const hostId=planHostOf(t);if(!hostId)return;const st=planUI.cache[hostId];if(!st)return;
      const reload=()=>loadPlanWeek(hostId,st.memberId,st.week).then(()=>{if(hostId==="planTeamEditor")loadPlanTeam(true);}).catch(err=>toast(err.message,"error"));
      try{
        if(t.dataset.planRefresh!==undefined){setButtonBusy(t,true,"Loading…");await reload();return;}
        if(t.dataset.planAdd){const n=await openPlanPicker(hostId,t.dataset.planAdd);if(n!=null&&n!==false){toast(`${n} doctor(s) added to the plan.`);await reload();}return;}
        if(t.dataset.planRemove){setButtonBusy(t,true,"…");const r=await supabaseClient.rpc("plan_remove_item",{p_item_id:t.dataset.planRemove});if(r.error)throw r.error;toast("Removed from the plan.");await reload();return;}
        if(t.dataset.planMove){if(await openPlanMove(hostId,t.dataset.planMove,t.dataset.from)){toast("Moved.");await reload();}return;}
        if(t.dataset.planCopy){
          if(!await askConfirm("Copy this plan?","Doctors from that week are added to the same weekdays of this week. Days that have passed, days off and doctors no longer in the areas are skipped.","Copy"))return;
          setButtonBusy(t,true,"Copying…");const r=await supabaseClient.rpc("plan_copy_week",{p_member_id:st.memberId||null,p_from_week:t.dataset.planCopy,p_to_week:st.week});if(r.error)throw r.error;
          toast(`${Number(r.data?.copied||0)} doctor(s) copied, ${Number(r.data?.skipped||0)} skipped.`);await reload();return;}
      }catch(err){toast(err.message,"error");setButtonBusy(t,false);}
    });
    byId("planManagementPage").addEventListener("change",e=>{const s2=e.target.closest("[data-plan-week]");if(!s2)return;const hostId=planHostOf(s2);const st=planUI.cache[hostId];if(!st)return;
      loadPlanWeek(hostId,st.memberId,s2.value).catch(err=>toast(err.message,"error"));});
    async function loadPlanTeam(keepEditor){
      const inp=byId("planTeamDate");if(!inp.value)inp.value=todayISO();
      const r=await supabaseClient.rpc("plan_team_overview",{p_date:inp.value});if(r.error)throw r.error;
      let rows=planUI.team=Array.isArray(r.data)?r.data:[];
      const tsel=byId("planTeamTeam"),isAdm=currentProfile?.role==="platform_admin";tsel.classList.toggle("hidden",!isAdm);
      if(isAdm){const sd=await loadScopeLists().catch(()=>null);if(sd){const cur=tsel.value,cnt=new Map();(sd.mta||[]).forEach(a=>cnt.set(a.team_id,(cnt.get(a.team_id)||0)+(rows.some(m=>m.member_id===a.member_id)?1:0)));
        tsel.innerHTML=`<option value="">All teams (${rows.length})</option>`+(sd.teams||[]).map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${cnt.get(t.id)||0})</option>`).join("");tsel.value=cur;
        if(tsel.value){const ids=new Set((sd.mta||[]).filter(a=>a.team_id===tsel.value).map(a=>a.member_id));rows=rows.filter(m=>ids.has(m.member_id));}}}
      byId("planTeamTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Member</th><th>Planned that day</th><th>Visited from plan</th><th>This week</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(m=>{
        const status=m.blocked?`<span class="status-tag inactive">${escapeHtml(m.blocked)}</span>`:Number(m.planned)?'<span class="status-tag active">Planned</span>':`<span class="status-tag pending">No plan</span>${m.reminded?' <span class="fine">Reminded</span>':""}`;
        return `<tr><td><strong>${escapeHtml(m.name)}</strong><div class="metric-note">${escapeHtml(m.code||"")}</div></td><td>${Number(m.planned)}</td><td>${Number(m.visited)}</td><td><span>${Number(m.week_visited)} / ${Number(m.week_planned)}</span></td><td>${status}</td><td><button type="button" class="action-btn secondary plan-mini" data-plan-open="${escapeHtml(m.member_id)}">Open plan</button></td></tr>`;}).join("")}</tbody></table>`:'<div class="admin-empty">No members in your scope.</div>';
      if(!keepEditor&&!planUI.cache.planTeamEditor)byId("planTeamEditor").innerHTML="";
    }
    byId("planTeamDate").addEventListener("change",()=>loadPlanTeam(true).catch(err=>toast(err.message,"error")));
    byId("planTeamTeam").addEventListener("change",()=>loadPlanTeam(true).catch(err=>toast(err.message,"error")));
    byId("planRemindBtn").addEventListener("click",async()=>{const b=byId("planRemindBtn"),d=byId("planTeamDate").value||todayISO();setButtonBusy(b,true,"Sending…");
      try{const r=await supabaseClient.rpc("plan_remind_missing",{p_date:d});if(r.error)throw r.error;toast(Number(r.data)?`${Number(r.data)} member(s) reminded.`:"Everyone who works that day already has a plan or was reminded.");await loadPlanTeam(true);}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    async function loadPlanDoctors(){
      if(!planUI.docLists){planUI.docLists=true;
        const isAdmin=currentProfile.role==="platform_admin";
        const [locs,cls,cnt]=await Promise.all([isAdmin?supabaseClient.from("locations").select("id,name").eq("is_active",true).order("name"):supabaseClient.from("supervisor_locations").select("location_id,locations(name)").eq("supervisor_id",currentProfile.id).is("removed_at",null),supabaseClient.from("doctor_classifications").select("id,name").eq("is_active",true).order("name"),supabaseClient.rpc("doctor_scope_locations",{})]);
        const nBy=new Map(((cnt&&cnt.data)||[]).map(l=>[l.id,l.doctors]));
        const list=(locs.data||[]).map(x=>x.locations?{id:x.location_id,name:x.locations.name}:x).map(l=>({...l,doctors:nBy.has(l.id)?nBy.get(l.id):undefined})).sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"));
        byId("planDocLoc").innerHTML='<option value="">All locations</option>'+list.map(l=>`<option value="${escapeHtml(l.id)}">${locLabel(l)}</option>`).join("");
        byId("planDocClass").innerHTML='<option value="">All classes</option>'+sortClasses(cls.data||[]).map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join("");
      }
      const r=await supabaseClient.rpc("plan_doctor_stats",{p_location_id:byId("planDocLoc").value||null,p_class_id:byId("planDocClass").value||null,p_search:byId("planDocSearch").value.trim(),p_sort:byId("planDocSort").value,p_offset:planUI.docPage*PG_SIZE,p_limit:PG_SIZE,p_specialty:byId("planDocSpec").value||null});if(r.error)throw r.error;
      const rows=r.data?.rows||[],total=Number(r.data?.total||0);
      {const sel=byId("planDocSpec"),sv=sel.value,sp=Array.isArray(r.data?.specialties)?r.data.specialties:[],all=sp.reduce((t,x)=>t+Number(x.n),0);
        sel.innerHTML=`<option value="">All specialties (${all})</option>`+sp.map(x=>({v:x.name||"-",n:Number(x.n)})).concat(sv&&!sp.some(x=>(x.name||"-")===sv)?[{v:sv,n:0}]:[]).sort((a,b)=>a.v.localeCompare(b.v,"ar")).map(x=>`<option value="${escapeHtml(x.v)}"${x.v===sv?" selected":""}>${escapeHtml(x.v==="-"?"No specialty":x.v)} (${x.n})</option>`).join("");}
      if(!rows.length&&planUI.docPage>0){planUI.docPage=Math.max(0,Math.ceil(total/PG_SIZE)-1);return loadPlanDoctors();}
      byId("planDocCount").textContent=total?`${total} ${total===1?"doctor":"doctors"}`:"";
      byId("planDocTable").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Doctor</th><th>Class</th><th>Locations</th><th>Last planned</th><th>Last visited</th><th>Planned (90 days)</th><th>Planned, not visited</th></tr></thead><tbody>${rows.map(d=>`<tr><td><strong dir="auto">${escapeHtml(d.name)}</strong><div class="metric-note"><bdi>${escapeHtml(d.specialty||"No specialty")}</bdi></div></td><td>${escapeHtml(d.class||"—")}</td><td><bdi>${escapeHtml(d.locations||"—")}</bdi></td>
        <td>${d.last_planned?`<bdi>${escapeHtml(planDay(d.last_planned))}</bdi><div class="metric-note">${escapeHtml(d.last_planned_by||"")}</div>`:'<span class="fine">Never</span>'}</td>
        <td>${recencyChip(d.last_visit)}${d.last_visit?`<div class="metric-note"><bdi>${escapeHtml(planDay(d.last_visit))}</bdi> · ${escapeHtml(d.last_visit_by||"")}</div>`:""}</td><td>${Number(d.planned_90)}</td><td>${Number(d.missed_90)?`<span class="status-tag pending">${Number(d.missed_90)}</span>`:"0"}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No doctors match. Try another name or clear the filters.</div>';
      pgRender("planDocPager","plandocs",total,planUI.docPage,dir=>{planUI.docPage=Math.max(0,planUI.docPage+dir);loadPlanDoctors().catch(err=>toast(err.message,"error"));});
    }
    ["planDocLoc","planDocClass","planDocSpec","planDocSort"].forEach(id=>byId(id).addEventListener("change",()=>{planUI.docPage=0;loadPlanDoctors().catch(err=>toast(err.message,"error"));}));
    byId("planDocSearch").addEventListener("input",debounce(()=>{planUI.docPage=0;loadPlanDoctors().catch(err=>toast(err.message,"error"));},350));
