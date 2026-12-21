    // ------------------------------------------------------------------
    // DOCTORS MODULE
    // ------------------------------------------------------------------
    // Doctor classes, in the order they are shown: A+ prescribes most, Z has almost no patients, X is not classified yet.
    const DOCTOR_CLASSES=["A+","A","B","C","Z","X"];
    function classOrder(n){const i=DOCTOR_CLASSES.indexOf(String(n||"").trim().toUpperCase());return i<0?99:i;}
    const CLASS_MEANING={"A+":"Prescribes the most (the top 15–25%)","A":"Prescribes a good amount","B":"Prescribes about half as much as A","C":"Sees about 4–5 patients a day","Z":"Open, but almost no patients","X":"Not classified yet"};
    function sortClasses(list){return (list||[]).slice().sort((a,b)=>classOrder(a.name)-classOrder(b.name)||String(a.name).localeCompare(String(b.name)));}
    let doctorData = {doctors:[],locations:[],classifications:[],doctorLocations:[],assignments:[],members:[],supLocs:[],supervisors:[],mta:[],teams:[]};
    // Number of active doctors in a location: from the location itself when the server gave it, otherwise counted from the doctors page data.
    let locCountCache={key:"",map:new Map()};
    function locDoctorCount(l){if(!l)return null;if(l.doctors!=null)return Number(l.doctors);const dl=doctorData.doctorLocations||[],ds=doctorData.doctors||[];if(!dl.length||!ds.length)return null;
      const key=dl.length+"/"+ds.length;if(locCountCache.key!==key){const act=new Set(ds.filter(d=>d.status==="active").map(d=>d.id)),m=new Map(),seen=new Set();dl.forEach(x=>{const k=x.doctor_id+"|"+x.location_id;if(act.has(x.doctor_id)&&!seen.has(k)){seen.add(k);m.set(x.location_id,(m.get(x.location_id)||0)+1);}});locCountCache={key,map:m};}
      return locCountCache.map.get(l.id)||0;}
    // The fixed list of specialties (table doctor_specialties). Doctors can only have a specialty from it; the database turns old spellings into the list's name.
    let SPECIALTIES=[];
    async function loadSpecialties(force){if(SPECIALTIES.length&&!force)return SPECIALTIES;if(!supabaseClient)return SPECIALTIES;const {data,error}=await supabaseClient.from("doctor_specialties").select("name,sort_order,is_active").order("sort_order").order("name");if(error)throw error;SPECIALTIES=data||[];return SPECIALTIES;}
    function specOptions(cur){const c=(cur||"").trim(),list=SPECIALTIES.filter(s=>s.is_active||s.name===c);return `<option value="">${escapeHtml(T("No specialty"))}</option>`+(c&&!list.some(s=>s.name===c)?`<option value="${escapeHtml(c)}" selected>${escapeHtml(c)}</option>`:"")+list.map(s=>`<option value="${escapeHtml(s.name)}"${s.name===c?" selected":""}>${escapeHtml(s.name)}</option>`).join("");}
    function renderSpecialtyList(){const el=byId("specialtiesList");if(!el)return;const n=new Map();(doctorData.doctors||[]).filter(d=>d.status==="active").forEach(d=>{const k=(d.specialty||"").trim();if(k)n.set(k,(n.get(k)||0)+1);});
      el.innerHTML=SPECIALTIES.length?SPECIALTIES.map(s=>`<span class="spec-item"><bdi>${escapeHtml(s.name)}</bdi> <b class="loc-n">${n.get(s.name)||0}</b></span>`).join(""):escapeHtml(T("No specialties yet."));}
    function locLabel(l){const n=locDoctorCount(l);return escapeHtml(l.name)+(n==null?"":` (${n})`);}
    function showDoctorMessage(message,type="success"){toast(message,type);}
    function doctorLocationNames(doctorId){
      const ids=doctorData.doctorLocations.filter(x=>x.doctor_id===doctorId).map(x=>x.location_id);
      return doctorData.locations.filter(x=>ids.includes(x.id)).map(x=>x.name);
    }
    function doctorClassificationName(id){return doctorData.classifications.find(x=>x.id===id)?.name||"—";}
    function doctorPersonName(id){return doctorData.members.find(x=>x.id===id)?.full_name||orgData.profiles?.find(x=>x.id===id)?.full_name||"Member";}
    function fillDoctorSelect(id,rows,placeholder,label){
      const el=byId(id);const old=el.value;
      el.innerHTML=`<option value="">${escapeHtml(placeholder)}</option>`+rows.map(x=>`<option value="${escapeHtml(x.id)}">${escapeHtml(label(x))}</option>`).join("");
      if(rows.some(x=>x.id===old))el.value=old;
    }
    async function loadDoctorsData(){
      if(!supabaseClient||!currentProfile)return;
      const role=currentProfile.role;
      const dCached=!doctorData||!doctorData.doctors?swrGet("doctors"):null;
      if(!dCached)["doctorDirectoryTable","doctorPendingTable","doctorAssignmentsTable"].forEach(id=>byId(id).innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i><i></i></div>');
      try{
        // All catalogue and membership lists are paged to completion, not just assignment history.
        const safeRows=fn=>fetchAllStage8Rows(fn).catch(()=>[]);
        const doctorJobs=()=>[
          fetchAllStage8Rows(()=>supabaseClient.from("doctors").select("id,full_name,specialty,classification_id,notes,status,created_by,approved_by,created_at").order("full_name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("locations").select("id,name,address,is_active").order("name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("doctor_classifications").select("id,name,is_active").order("name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("doctor_locations").select("doctor_id,location_id").order("doctor_id").order("location_id")),
          fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,full_name,email,member_code,role,status").eq("role","member").eq("status","active").order("full_name").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("member_locations").select("id,location_id,member_id,assigned_at,removed_at").order("assigned_at",{ascending:false}).order("id",{ascending:false})),
          safeRows(()=>supabaseClient.from("supervisor_locations").select("id,supervisor_id,location_id").is("removed_at",null).order("id")),
          safeRows(()=>supabaseClient.from("profiles").select("id,full_name,member_code").eq("role","supervisor").eq("status","active").order("full_name").order("id")),
          safeRows(()=>supabaseClient.from("member_team_assignments").select("member_id,team_id,supervisor_id").eq("is_current",true).order("member_id")),
          safeRows(()=>supabaseClient.from("teams").select("id,name").order("name").order("id")),
          role==="member"?Promise.resolve([]):safeRows(()=>supabaseClient.from("doctor_edit_requests").select("id,doctor_id,requested_by,full_name,specialty,classification_id,notes,location_ids,created_at").eq("status","pending").order("created_at").order("id"))
        ];
        const applyDoctors=([doctors,locations,classifications,doctorLocations,profiles,assignmentRows,supLocRows,supervisorRows,mtaRows,teamRows,editReqRows])=>{
        let members=profiles||[];
        // The profiles SELECT policy already scopes supervisors to their personally assigned members and every team they actively supervise.
        // Keep that complete RLS-approved set so multi-team supervisors can assign doctors across all supervised teams.
        if(role!=="platform_admin"&&role!=="supervisor"){
          members=members.filter(m=>m.id===currentProfile.id);
        }
        const allowedMemberIds=new Set(members.map(m=>m.id));
        const visibleAssignments=assignmentRows.filter(a=>allowedMemberIds.has(a.member_id));
        doctorData={doctors,locations,classifications:sortClasses(classifications),doctorLocations,assignments:visibleAssignments,members,supLocs:supLocRows||[],supervisors:supervisorRows||[],mta:mtaRows||[],teams:teamRows||[],editRequests:editReqRows||[]};
        renderDoctorsData();};
        if(dCached){try{applyDoctors(dCached);}catch(_){}}
        const fresh=await Promise.all(doctorJobs());swrSet("doctors",fresh);applyDoctors(fresh);
        return true;
      }catch(err){
        showDoctorMessage(`Could not load doctor data: ${err.message}`,"error");
        ["doctorDirectoryTable","doctorPendingTable","doctorAssignmentsTable"].forEach(id=>byId(id).innerHTML='<div class="admin-empty">Data could not be loaded. Check the Stage 3 SQL migration and access policies.</div>');
        return false;
      }
    }
    function renderDoctorsData(){
      const role=currentProfile.role;const isAdmin=role==="platform_admin";const canManage= isAdmin||role==="supervisor";
      const active=doctorData.doctors.filter(d=>d.status==="active");
      const pending=doctorData.doctors.filter(d=>d.status==="pending");
      byId("doctorStatActive").textContent=active.length;
      byId("doctorStatPending").textContent=pending.length;
      byId("doctorStatLocations").textContent=isAdmin?doctorData.locations.filter(l=>l.is_active).length:role==="supervisor"?new Set((doctorData.supLocs||[]).filter(x=>x.supervisor_id===currentProfile.id).map(x=>x.location_id)).size:new Set(doctorData.doctorLocations.map(x=>x.location_id)).size;
      byId("doctorStatAssignments").textContent=doctorData.assignments.filter(a=>!a.removed_at).length;
      byId("doctorCreateCard").classList.toggle("hidden",!canManage);
      byId("doctorAssignCard").classList.toggle("hidden",!canManage);
      byId("doctorApprovalCard").classList.toggle("hidden",!isAdmin);
      byId("doctorImportCard").classList.toggle("hidden",!isAdmin);
      byId("doctorLocationCard").classList.toggle("hidden",!isAdmin);
      byId("doctorClassificationCard").classList.toggle("hidden",!isAdmin);
      byId("doctorAssignmentsCard").classList.toggle("hidden",!canManage);
      byId("doctorDirectoryCard").classList.toggle("hidden",!isAdmin);byId("doctorBirthdaysCard").classList.toggle("hidden",!(isAdmin||role==="supervisor"));
      byId("doctorCreateHint").textContent=isAdmin?"Platform Admin additions are approved immediately.":"Supervisor submissions are sent to the Platform Admin for approval.";
      byId("doctorCreateButton").textContent=isAdmin?"Create approved doctor":"Submit for approval";
      byId("doctorApprovalNote").textContent=isAdmin?"Doctors created by the Platform Admin are active immediately. Supervisor submissions appear in the approval queue.":"Your doctor submission remains pending until a Platform Administrator approves it.";
      fillDoctorSelect("doctorClassification",doctorData.classifications.filter(c=>c.is_active),"No classification",c=>c.name+(CLASS_MEANING[c.name]?" · "+T(CLASS_MEANING[c.name]):""));
      loadSpecialties().then(()=>{const ds=byId("doctorSpecialty");if(ds){const cur=ds.value;ds.innerHTML=specOptions(cur);}renderSpecialtyList();}).catch(err=>console.warn(err));
      const activeLocations=doctorData.locations.filter(l=>l.is_active);
      const locEl=byId("doctorLocations");const chosen=[...locEl.selectedOptions].map(o=>o.value);
      locEl.innerHTML=activeLocations.map(l=>`<option value="${escapeHtml(l.id)}">${escapeHtml(l.name)}${l.address?" — "+escapeHtml(l.address):""}</option>`).join("");
      [...locEl.options].forEach(o=>o.selected=chosen.includes(o.value));
      const locLines=doctorData.locations.map(l=>`${escapeHtml(l.name)} <span class="metric-note">· ${locDoctorCount(l)??0} ${T("doctors")}</span>${l.address?" — "+escapeHtml(l.address):""} <span class="status-tag ${l.is_active?"active":"inactive"}">${l.is_active?"Active":"Inactive"}</span>`).join("<br>");
      byId("locationsList").innerHTML=locLines||"No locations have been added yet.";
      const clsLines=doctorData.classifications.map(c=>`<b>${escapeHtml(c.name)}</b>${CLASS_MEANING[c.name]?` <span class="metric-note">· ${escapeHtml(T(CLASS_MEANING[c.name]))}</span>`:""} <span class="status-tag ${c.is_active?"active":"inactive"}">${c.is_active?"Active":"Inactive"}</span>`).join("<br>");
      byId("classificationsList").innerHTML=clsLines||"No classifications have been added yet.";
      showSub("doctors");
    }
    function renderDoctorsSection(key){
      if(!currentProfile||!doctorData.doctors.length&&!doctorData.locations.length)return;
      if(key==="pending"){renderDoctorPending();renderDoctorEditRequests();}else if(key==="directory"){renderDoctorDirectory();loadDoctorGifts();}else if(key==="history")renderDoctorAssignments();
      else if(key==="assign")renderLocationAssign();else if(key==="browse")setupBrowse();else if(key==="birthdays")loadBirthdays();
    }
    function renderDoctorPending(){
      if(currentProfile.role!=="platform_admin")return;
      const rows=doctorData.doctors.filter(d=>d.status==="pending").map(d=>`<tr><td><strong>${escapeHtml(d.full_name)}</strong><div style="color:var(--muted)">${escapeHtml(d.specialty||"No specialty")}</div></td><td>${escapeHtml(doctorClassificationName(d.classification_id))}</td><td>${escapeHtml(doctorLocationNames(d.id).join(", ")||"—")}</td><td>${escapeHtml(orgData.profiles?.find(p=>p.id===d.created_by)?.full_name||"Supervisor")}</td><td><button class="action-btn" data-doctor-approve="${escapeHtml(d.id)}">Approve</button> <button class="action-btn danger" data-doctor-reject="${escapeHtml(d.id)}">Reject</button></td></tr>`).join("");
      byId("doctorPendingTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Doctor</th><th>Classification</th><th>Locations</th><th>Submitted by</th><th>Decision</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No doctors are waiting for approval.</div>';
    }
    function renderDoctorEditRequests(){
      if(currentProfile.role!=="platform_admin")return;
      const locName=id=>doctorData.locations.find(l=>l.id===id)?.name||"—";
      const cell=(oldV,newV)=>oldV===newV?`<td>${escapeHtml(newV||"—")}</td>`:`<td><del style="color:var(--muted)">${escapeHtml(oldV||"—")}</del><br><strong>${escapeHtml(newV||"—")}</strong></td>`;
      const rows=(doctorData.editRequests||[]).map(r=>{const d=doctorData.doctors.find(x=>x.id===r.doctor_id)||{};
        const oldLocs=doctorLocationNames(r.doctor_id).sort().join(", "),newLocs=(r.location_ids||[]).map(locName).sort().join(", ");
        const who=doctorData.supervisors.find(p=>p.id===r.requested_by)?.full_name||"Supervisor";
        return `<tr>${cell(d.full_name,r.full_name)}${cell(d.specialty,r.specialty)}${cell(doctorClassificationName(d.classification_id),doctorClassificationName(r.classification_id))}${cell(oldLocs,newLocs)}${cell(d.notes,r.notes)}<td>${escapeHtml(who)}<div class="metric-note">${escapeHtml(fmtDay(r.created_at))}</div></td><td><button class="action-btn" data-doctor-edit-decision="approve" data-id="${escapeHtml(r.id)}">Approve</button> <button class="action-btn danger" data-doctor-edit-decision="reject" data-id="${escapeHtml(r.id)}">Reject</button>${rqSlot("doctor_edit",r.id)}</td></tr>`;}).join("");
      byId("doctorEditRequestsTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Name</th><th>Specialty</th><th>Class</th><th>Locations</th><th>Notes</th><th>Asked by</th><th>Decision</th></tr></thead><tbody>${rows}</tbody></table>`:'<div class="admin-empty">No doctor changes are waiting.</div>';
    }
    byId("doctorEditRequestsTable").addEventListener("click",async e=>{
      const b=e.target.closest("[data-doctor-edit-decision]");if(!b)return;const approve=b.dataset.doctorEditDecision==="approve";
      let note=null;if(!approve){const r=await askNote("Reject this change?","The supervisor will be told. A short reason helps.",{okLabel:"Reject",danger:true});if(!r)return;note=r.note||null;}
      setButtonBusy(b,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("admin_decide_doctor_edit",{p_request_id:b.dataset.id,p_approve:approve,p_review_note:note});if(error)throw error;
        await refreshDoctorsWithMessage(approve?"Change approved and applied.":"Change rejected. The supervisor was told.");renderDoctorEditRequests();}
      catch(err){showDoctorMessage(err.message,"error");setButtonBusy(b,false);}
    });
    function renderDoctorDirectory(){
      const term=(byId("doctorSearch").value||"").trim().toLowerCase();
      const f=byId("doctorFilter")?.value||"";
      const pass=d=>!f||(f.startsWith("cls:")?doctorClassificationName(d.classification_id)===f.slice(4):f==="nospec"?!(d.specialty||"").trim():f==="inactive"?d.status==="inactive":true);
      const sp=byId("doctorSpecFilter")?.value||"",specOf=d=>(d.specialty||"").trim()||"-";
      const matchT=d=>`${d.full_name} ${d.specialty||""} ${doctorLocationNames(d.id).join(" ")} ${doctorClassificationName(d.classification_id)}`.toLowerCase().includes(term);
      const rows=doctorData.doctors.filter(d=>pass(d)&&(!sp||specOf(d)===sp)&&matchT(d));
      {const sel=byId("doctorSpecFilter");if(sel){const pool=doctorData.doctors.filter(d=>pass(d)&&matchT(d)),m={};pool.forEach(d=>{m[specOf(d)]=(m[specOf(d)]||0)+1;});
        sel.innerHTML=`<option value="">All specialties (${pool.length})</option>`+Object.keys(m).concat(sp&&!m[sp]?[sp]:[]).sort((a,b)=>a.localeCompare(b,"ar")).map(k=>`<option value="${escapeHtml(k)}"${k===sp?" selected":""}>${escapeHtml(k==="-"?"No specialty":k)} (${m[k]||0})</option>`).join("");}
        const fc=byId("doctorDirFacets");if(fc){const c={};rows.forEach(d=>{const k=doctorClassificationName(d.classification_id)||"—";c[k]=(c[k]||0)+1;});
          fc.innerHTML=rows.length?`<div class="facet-row"><span class="fine">${rows.length} ${rows.length===1?"doctor":"doctors"}</span>${DOCTOR_CLASSES.filter(k=>c[k]).map(k=>`<span class="facet static"><bdi>${k}</bdi> <b>${c[k]}</b></span>`).join("")}</div>`:"";}}
      const html=limitRows("doctors",rows,term,renderDoctorDirectory).map(d=>{
        const locIds=new Set(doctorData.doctorLocations.filter(x=>x.doctor_id===d.id).map(x=>x.location_id));
        const count=new Set(doctorData.assignments.filter(a=>!a.removed_at&&locIds.has(a.location_id)).map(a=>a.member_id)).size;
        const status=`<span class="status-tag ${d.status=== "active"?"active":d.status=== "pending"?"pending":"inactive"}">${escapeHtml(d.status)}</span>`;
        const action=currentProfile.role==="platform_admin"&&d.status!=="pending"?`<select class="inline-select" data-doctor-status="${escapeHtml(d.id)}"><option value="active" ${d.status==="active"?"selected":""}>Active</option><option value="inactive" ${d.status==="inactive"?"selected":""}>Inactive</option></select> <button class="action-btn secondary" data-doctor-status-save="${escapeHtml(d.id)}">Save</button> <button class="action-btn secondary" data-doctor-edit="${escapeHtml(d.id)}">Edit</button> <button class="action-btn danger" data-doctor-remove="${escapeHtml(d.id)}">Remove</button>`:"—";
        return `<tr><td><strong>${escapeHtml(d.full_name)}</strong><div style="color:var(--muted)">${escapeHtml(d.specialty||"No specialty")}</div><button type="button" class="link-btn" data-dp-open="${escapeHtml(d.id)}" data-dp-name="${escapeHtml(d.full_name)}">Personal info</button></td><td>${escapeHtml(doctorClassificationName(d.classification_id))}</td><td>${escapeHtml(doctorLocationNames(d.id).join(", ")||"—")}</td><td>${status}</td><td>${count}</td>${giftCell(d.id)}<td>${action}</td></tr>`;
      }).join("");
      byId("doctorDirectoryTable").innerHTML=html?`<table class="admin-table"><thead><tr><th>Doctor</th><th>Classification</th><th>Locations</th><th>Status</th><th>Assigned members</th><th>Gifts</th><th>Admin action</th></tr></thead><tbody>${html}</tbody></table>${moreBar("doctors",rows.length)}`:emptyAction("No doctors match your search.",term?"Clear search":"","clear:doctorSearch");
    }
    function renderDoctorAssignments(){
      const nameOf=id=>doctorData.locations.find(x=>x.id===id)?.name||"Location";
      const rows=limitRows("assignments",doctorData.assignments,"",renderDoctorAssignments).map(a=>{const current=!a.removed_at;
        return `<tr><td>${escapeHtml(nameOf(a.location_id))}</td><td>${escapeHtml(doctorPersonName(a.member_id))}</td><td>${new Date(a.assigned_at).toLocaleDateString()}</td><td><span class="status-tag ${current?"active":"inactive"}">${current?"Current":"Removed"}</span>${a.removed_at?`<div class="metric-note">Removed ${new Date(a.removed_at).toLocaleDateString()}</div>`:""}</td></tr>`;}).join("");
      byId("doctorAssignmentsTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Location</th><th>Member</th><th>Assigned</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>${moreBar("assignments",doctorData.assignments.length)}`:'<div class="admin-empty">No location assignment history is available in your access scope.</div>';
    }
    async function refreshDoctorsWithMessage(message){const ok=await loadDoctorsData();if(ok&&message)showDoctorMessage(message);}
    // ---- Locations model: assignment forms ----
    function locBoxes(el,locs,checked){el.innerHTML=locs.length?locs.map(l=>{const n=locDoctorCount(l);return `<label class="loc-opt"><input type="checkbox" value="${escapeHtml(l.id)}" ${checked.has(l.id)?"checked":""}> <span><bdi>${escapeHtml(l.name)}</bdi></span>${n==null?"":`<b class="loc-n" title="${escapeHtml(T("Doctors"))}">${n}</b>`}</label>`;}).join(""):'<div class="admin-empty">No locations available.</div>';locSum(el);}
    // Running total under a set of location tick boxes: how many locations are ticked and how many different doctors they hold together.
    function locDoctorsTogether(ids){const want=new Set(ids),act=new Set((doctorData.doctors||[]).filter(d=>d.status==="active").map(d=>d.id)),docs=new Set();(doctorData.doctorLocations||[]).forEach(x=>{if(want.has(x.location_id)&&act.has(x.doctor_id))docs.add(x.doctor_id);});return docs.size;}
    function locSum(el){if(!el)return;let s=el.nextElementSibling;if(!s||!s.classList.contains("loc-sum")){s=document.createElement("div");s.className="loc-sum";s.setAttribute("role","status");el.after(s);}
      const ids=[...el.querySelectorAll("input:checked")].map(i=>i.value);
      s.textContent=el.querySelector("input")?(ids.length?T(`${ids.length} location(s) ticked · ${locDoctorsTogether(ids)} doctors together`):T("No location ticked")):"";}
    ["supLocBoxes","memLocBoxes"].forEach(id=>byId(id)?.addEventListener("change",e=>{if(e.target.matches("input[type=checkbox]"))locSum(byId(id));}));
    const checkedIds=el=>[...el.querySelectorAll("input:checked")].map(i=>i.value);
    function supervisorHeldLocations(supId){const held=new Set(doctorData.supLocs.filter(r=>r.supervisor_id===supId).map(r=>r.location_id));return doctorData.locations.filter(l=>l.is_active&&held.has(l.id));}
    function renderLocationAssign(){
      const role=currentProfile.role,isAdmin=role==="platform_admin";
      byId("supLocForm").classList.toggle("hidden",!isAdmin);
      if(isAdmin){fillDoctorSelect("supLocSupervisor",doctorData.supervisors,"Select supervisor",p=>p.full_name);updateSupLocBoxes();}
      fillDoctorSelect("memLocMember",doctorData.members,"Select member",m=>`${m.full_name}${m.member_code?" · "+m.member_code:""}`);
      updateMemLocBoxes();renderLocChips();
    }
    function updateSupLocBoxes(){const id=byId("supLocSupervisor").value;locBoxes(byId("supLocBoxes"),id?doctorData.locations.filter(l=>l.is_active):[],new Set(doctorData.supLocs.filter(r=>r.supervisor_id===id).map(r=>r.location_id)));}
    function memberAllowedLocations(memberId){
      if(!memberId)return [];
      if(currentProfile.role==="supervisor")return supervisorHeldLocations(currentProfile.id);
      const sup=doctorData.mta.find(r=>r.member_id===memberId)?.supervisor_id;
      return sup?supervisorHeldLocations(sup):doctorData.locations.filter(l=>l.is_active);
    }
    function updateMemLocBoxes(){const id=byId("memLocMember").value,box=byId("memLocBoxes");
      locBoxes(box,memberAllowedLocations(id),new Set(doctorData.assignments.filter(a=>a.member_id===id&&!a.removed_at).map(a=>a.location_id)));
      if(id&&!box.querySelector("input"))box.innerHTML='<div class="admin-empty">Ask the Platform Admin to assign locations to this supervisor first.</div>';}
    byId("supLocSupervisor").addEventListener("change",()=>{updateSupLocBoxes();renderLocChips();});
    byId("memLocMember").addEventListener("change",()=>{updateMemLocBoxes();renderLocChips();});
    byId("supLocForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try{const {data,error}=await supabaseClient.rpc("admin_set_supervisor_locations",{p_supervisor_id:byId("supLocSupervisor").value,p_location_ids:checkedIds(byId("supLocBoxes"))});if(error)throw error;
        const n=Number(data?.members_affected||0);await refreshDoctorsWithMessage(n?`Supervisor locations saved. ${n} member(s) were updated.`:"Supervisor locations saved.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("memLocForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("set_member_locations",{p_member_id:byId("memLocMember").value,p_location_ids:checkedIds(byId("memLocBoxes"))});if(error)throw error;await refreshDoctorsWithMessage("Member locations saved.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
