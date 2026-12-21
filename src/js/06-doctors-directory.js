    // ---- Doctor personal info (admin + supervisors of the doctor's areas) ----
    const canPersonal=()=>!!currentProfile&&(currentProfile.role==="platform_admin"||currentProfile.role==="supervisor");
    const dpMonthName=m=>{try{return new Date(2000,m-1,1).toLocaleString(document.documentElement.lang==="ar"?"ar":"en",{month:"long"});}catch(_){return String(m);}};
    const dpDaysAway=(day,month,today)=>{const t=today||new Date();const t0=new Date(t.getFullYear(),t.getMonth(),t.getDate());
      for(const y of [t0.getFullYear(),t0.getFullYear()+1]){let d=new Date(y,month-1,day);if(d.getMonth()!==month-1)d=new Date(y,month-1,day-1);if(d>=t0)return Math.round((d-t0)/864e5);}return 999;};
    function dpDateFields(prefix,label,d,m,y){
      const days='<option value="">Day</option>'+Array.from({length:31},(_,i)=>`<option value="${i+1}"${d===i+1?" selected":""}>${i+1}</option>`).join("");
      const months='<option value="">Month</option>'+Array.from({length:12},(_,i)=>`<option value="${i+1}"${m===i+1?" selected":""}>${escapeHtml(dpMonthName(i+1))}</option>`).join("");
      return `<div class="wide"><label>${label}</label><div class="dp-date"><select data-f="${prefix}_day" aria-label="Day">${days}</select><select data-f="${prefix}_month" aria-label="Month">${months}</select><input data-f="${prefix}_year" type="number" min="1900" max="2100" inputmode="numeric" placeholder="Year (optional)" value="${y??""}" aria-label="Year"></div></div>`;
    }
    function dpKidRow(k,i){const e=escapeHtml;k=k||{};
      return `<div class="dp-kid" data-kid="${i}"><input data-k="name" maxlength="80" dir="auto" placeholder="Child's name" value="${e(k.name||"")}" aria-label="Child's name"><select data-k="gender" aria-label="Boy or girl"><option value="">—</option><option value="boy"${k.gender==="boy"?" selected":""}>Boy</option><option value="girl"${k.gender==="girl"?" selected":""}>Girl</option></select>
        <select data-k="day" aria-label="Day"><option value="">Day</option>${Array.from({length:31},(_,j)=>`<option value="${j+1}"${k.day===j+1?" selected":""}>${j+1}</option>`).join("")}</select>
        <select data-k="month" aria-label="Month"><option value="">Month</option>${Array.from({length:12},(_,j)=>`<option value="${j+1}"${k.month===j+1?" selected":""}>${e(dpMonthName(j+1))}</option>`).join("")}</select>
        <input data-k="year" type="number" min="1900" max="2100" inputmode="numeric" placeholder="Year" value="${k.year??""}" aria-label="Year"><button type="button" class="chip-x" data-kid-del aria-label="Remove child">×</button></div>`;}
    const dpSafeUrl=u=>/^https?:\/\//i.test(String(u||""))?String(u):"";
    async function openDoctorPersonal(doctorId,doctorName){
      if(!canPersonal())return;
      let row=null;
      try{const r=await supabaseClient.from("doctor_personal").select("*").eq("doctor_id",doctorId).maybeSingle();if(r.error)throw r.error;row=r.data||{};}
      catch(err){toast(err.message,"error");return;}
      const e=escapeHtml,v=k=>row[k]??"";
      const fld=(k,label,extra)=>`<div><label for="dp_${k}">${label}</label><input id="dp_${k}" data-f="${k}" value="${e(v(k))}" dir="auto" ${extra||""}></div>`;
      const area=(k,label,max,ph)=>`<div class="wide"><label for="dp_${k}">${label}</label><textarea id="dp_${k}" data-f="${k}" maxlength="${max}" rows="3" dir="auto" placeholder="${e(ph||"")}">${e(v(k))}</textarea></div>`;
      const link=(k,label,ph)=>`<div><label for="dp_${k}">${label}</label><div class="dp-link"><input id="dp_${k}" data-f="${k}" value="${e(v(k))}" dir="ltr" maxlength="400" inputmode="url" placeholder="${ph}">${dpSafeUrl(row[k])?`<a class="action-btn secondary" href="${e(dpSafeUrl(row[k]))}" target="_blank" rel="noopener noreferrer">Open</a>`:""}</div></div>`;
      const phone=(k,label,wa)=>{const n=String(row[k]||"").replace(/[^\d+]/g,"");return `<div><label for="dp_${k}">${label}</label><div class="dp-link"><input id="dp_${k}" data-f="${k}" value="${e(v(k))}" dir="ltr" maxlength="40" inputmode="tel">${n?`<a class="action-btn secondary" href="${wa?"https://wa.me/"+e(n.replace(/^\+/,"")):"tel:"+e(n)}" target="_blank" rel="noopener noreferrer">${wa?"Chat":"Call"}</a>`:""}</div></div>`;};
      const ms=row.marital_status||"";
      const kids=Array.isArray(row.kids)?row.kids.slice():[];
      const who=row.updated_by?(orgData.profiles||[]).find(p=>p.id===row.updated_by)?.full_name||"":"";
      return openDialog(`<div class="doctor-form dp-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px"><bdi>${e(doctorName||"Doctor")}</bdi> · <span>Personal info</span></h2>
        <p class="hint wide" style="margin:0">Only admins and the doctor's supervisors can see this. Members only get a birthday reminder 7 days before.</p>
        ${dpDateFields("birth","Birthday",row.birth_day,row.birth_month,row.birth_year)}
        <div><label for="dp_marital_status">Marital status</label><select id="dp_marital_status" data-f="marital_status"><option value="">—</option>${[["single","Single"],["engaged","Engaged"],["married","Married"],["divorced","Divorced"],["widowed","Widowed"]].map(([k,l])=>`<option value="${k}"${ms===k?" selected":""}>${l}</option>`).join("")}</select></div>
        ${fld("spouse_name","Spouse name",'maxlength="120"')}
        ${dpDateFields("anniversary","Wedding anniversary",row.anniversary_day,row.anniversary_month,row.anniversary_year)}
        <div class="wide"><label>Children</label><div data-kids>${kids.map(dpKidRow).join("")}</div><button type="button" class="action-btn secondary" data-kid-add style="margin-top:6px">Add a child</button></div>
        ${phone("phone","Personal phone",false)}${phone("whatsapp","WhatsApp",true)}
        ${area("interests","Interests",1000)}${area("hobbies","Hobbies",1000)}${area("gift_preferences","Gift preferences",1000,"What they like or would appreciate")}
        ${fld("best_visit_time","Best time to visit",'maxlength="200" placeholder="e.g. Sunday evenings after 6"')}
        ${link("facebook_url","Facebook page","https://facebook.com/…")}${link("instagram_url","Instagram","https://instagram.com/…")}
        ${area("other_info","Other info",3000)}
        ${row.updated_at?`<p class="fine wide" style="margin:0"><span>Last updated</span> <bdi dir="ltr">${e(String(row.updated_at).slice(0,10))}</bdi>${who?` · <bdi>${e(who)}</bdi>`:""}</p>`:""}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="720px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);
          $("[data-kid-add]").addEventListener("click",()=>{const box=$("[data-kids]");if(box.children.length>=15)return;box.insertAdjacentHTML("beforeend",dpKidRow({},box.children.length));box.lastElementChild.querySelector("input").focus();});
          $("[data-kids]").addEventListener("click",ev=>{const b=ev.target.closest("[data-kid-del]");if(b)b.closest(".dp-kid").remove();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]"),er=$("[data-err]");
            const info={};dlg.querySelectorAll("[data-f]").forEach(el=>{info[el.dataset.f]=el.value.trim();});
            info.kids=[...dlg.querySelectorAll(".dp-kid")].map(r=>{const o={};r.querySelectorAll("[data-k]").forEach(el=>{o[el.dataset.k]=el.value.trim();});return o;}).filter(k=>k.name||k.month);
            const half=(d,m)=>(!!d)!==(!!m);
            if(half(info.birth_day,info.birth_month)||half(info.anniversary_day,info.anniversary_month)||info.kids.some(k=>half(k.day,k.month))){er.textContent="Pick both the day and the month, or leave both empty.";er.classList.remove("hidden");return;}
            setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("save_doctor_personal",{p_doctor:doctorId,p_info:info});
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");setButtonBusy(b,false);return;}fin(true);});})
        .then(ok=>{if(ok){toast("Personal info saved.");if(activeSub("doctors")==="birthdays")loadBirthdays();}});
    }
    document.addEventListener("click",e=>{const b=e.target.closest("[data-dp-open]");if(!b)return;e.preventDefault();openDoctorPersonal(b.dataset.dpOpen,b.dataset.dpName||"");});
    const bd={month:0,rows:[],seq:0};
    async function loadBirthdays(){
      if(!canPersonal())return;
      const sel=byId("bdMonth");if(!bd.month)bd.month=new Date().getMonth()+1;
      sel.innerHTML=Array.from({length:12},(_,i)=>`<option value="${i+1}"${bd.month===i+1?" selected":""}>${escapeHtml(dpMonthName(i+1))}</option>`).join("");
      const seq=++bd.seq;byId("bdList").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{const r=await supabaseClient.rpc("doctor_birthdays",{p_month:bd.month});if(r.error)throw r.error;if(seq!==bd.seq)return;bd.rows=Array.isArray(r.data)?r.data:[];renderBirthdays();}
      catch(err){if(seq===bd.seq)byId("bdList").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;}
    }
    function renderBirthdays(today){
      const e=escapeHtml,t=today||new Date(),rows=bd.rows;
      if(!rows.length){byId("bdList").innerHTML=`<div class="admin-empty">No birthdays or anniversaries in ${e(dpMonthName(bd.month))}. Open a doctor's personal info from the doctors list to add them.</div>`;return;}
      const yr=t.getFullYear()+((bd.month<t.getMonth()+1)?1:0);
      byId("bdList").innerHTML=`<table class="admin-table"><thead><tr><th>Date</th><th>Who</th><th>Doctor</th><th>When</th><th></th></tr></thead><tbody>${rows.map(x=>{
        const away=dpDaysAway(x.day,x.month,t),age=x.year?yr-x.year:null;
        const whoTxt=x.kind==="birthday"?`<span class="status-tag active">Birthday</span>${age!=null?` <span class="fine">turns ${age}</span>`:""}`
          :x.kind==="kid"?`<bdi>${e(x.person||"Child")}</bdi> <span class="status-tag pending">${x.gender==="boy"?"Son":x.gender==="girl"?"Daughter":"Child"}</span>${age!=null?` <span class="fine">turns ${age}</span>`:""}`
          :`<span class="status-tag inactive">Anniversary</span>${age!=null?` <span class="fine">${age} years</span>`:""}`;
        const when=away===0?'<span class="status-tag pending">Today</span>':away<=7?`<span class="status-tag pending">In ${away} days</span>`:away<=31?`<span class="fine">In ${away} days</span>`:'<span class="fine">Passed</span>';
        return `<tr${away<=7?' class="bd-soon"':""}><td><strong><bdi dir="ltr">${Number(x.day)}</bdi> <bdi>${e(dpMonthName(x.month))}</bdi></strong></td><td>${whoTxt}</td><td><strong><bdi>${e(x.doctor_name||"")}</bdi></strong><div style="color:var(--muted)">${e(x.specialty||"")}</div></td><td>${when}</td><td><button type="button" class="action-btn secondary" data-dp-open="${e(x.doctor_id)}" data-dp-name="${e(x.doctor_name||"")}">Personal info</button></td></tr>`;}).join("")}</tbody></table>`;
    }
    byId("bdMonth").addEventListener("change",()=>{bd.month=Number(byId("bdMonth").value)||1;loadBirthdays();});
    byId("doctorBirthdaysCard").addEventListener("click",e=>{const b=e.target.closest("[data-bd-step]");if(!b)return;bd.month=((bd.month-1+Number(b.dataset.bdStep)+12)%12)+1;loadBirthdays();});
    // ---- Doctors directory: server-side search and paging, scoped by role ----
    const browse={page:0,size:25,seq:0,timer:0,locations:[],total:0,locSel:[]};
    function browseScope(){const role=currentProfile.role;return {p_member_id:role==="member"?null:(byId("browseMember").value||null),p_team_id:role==="platform_admin"?(byId("browseTeam").value||null):null};}
    function fillBrowseMembers(){
      const role=currentProfile.role;if(role==="member")return;
      const team=role==="platform_admin"?byId("browseTeam").value:"",old=byId("browseMember").value;
      const ids=team?new Set(doctorData.mta.filter(r=>r.team_id===team).map(r=>r.member_id)):null;
      const list=doctorData.members.filter(m=>!ids||ids.has(m.id));
      byId("browseMember").innerHTML=`<option value="">${role==="supervisor"?"Whole team":"All members"}</option>`+list.map(m=>`<option value="${escapeHtml(m.id)}">${escapeHtml(m.full_name)}${m.member_code?" · "+escapeHtml(m.member_code):""}</option>`).join("");
      if(list.some(m=>m.id===old))byId("browseMember").value=old;
    }
    function setupBrowse(){
      const role=currentProfile.role,isAdmin=role==="platform_admin";
      byId("browseTeamField").classList.toggle("hidden",!isAdmin);byId("browseMemberField").classList.toggle("hidden",role==="member");
      if(isAdmin){const old=byId("browseTeam").value;byId("browseTeam").innerHTML='<option value="">All teams</option>'+doctorData.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if(doctorData.teams.some(t=>t.id===old))byId("browseTeam").value=old;}
      fillBrowseMembers();refreshBrowse(false);
    }
    async function refreshBrowse(resetLocation){
      const seq=++browse.seq;
      try{
        const {data,error}=await supabaseClient.rpc("doctor_scope_locations",browseScope());if(error)throw error;if(seq!==browse.seq)return;
        browse.locations=data||[];
        browse.locSel=resetLocation?[]:browse.locSel.filter(id=>browse.locations.some(l=>l.id===id));
        renderBrowseLocs();
      }catch(err){byId("browseTable").innerHTML='<div class="admin-empty">Doctors could not be loaded.</div>';console.warn(err);return;}
      browse.page=0;await runBrowse();
    }
    function specLabel(n){return n?n:"No specialty";}
    function renderBrowseFacets(data){
      const cls=Array.isArray(data?.classes)?data.classes:[],specs=Array.isArray(data?.specialties)?data.specialties:[];
      const cv=byId("browseClass").value,sv=byId("browseSpec").value,e=escapeHtml;
      const cn=Object.fromEntries(cls.map(c=>[c.name,Number(c.n)])),allC=cls.reduce((t,c)=>t+Number(c.n),0);
      byId("browseClass").innerHTML=`<option value="">All classes (${allC})</option>`+DOCTOR_CLASSES.map(c=>`<option value="${escapeHtml(c)}"${cv===c?" selected":""}>${escapeHtml(c)} (${cn[c]||0})</option>`).join("");
      const allS=specs.reduce((t,c)=>t+Number(c.n),0),sorted=specs.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"));
      const hasCur=!sv||specs.some(x=>(x.name||"-")===sv);
      byId("browseSpec").innerHTML=`<option value="">All specialties (${allS})</option>`+(hasCur?"":`<option value="${e(sv)}" selected>${e(sv==="-"?"No specialty":sv)} (0)</option>`)+sorted.map(x=>{const v=x.name||"-";return `<option value="${e(v)}"${v===sv?" selected":""}>${e(specLabel(x.name))} (${Number(x.n)})</option>`;}).join("");
      const chip=(attr,val,label,n,on)=>`<button type="button" class="facet${on?" on":""}" ${attr}="${e(val)}"><bdi>${e(label)}</bdi> <b>${n}</b></button>`;
      byId("browseFacets").innerHTML=(allC?`<div class="facet-row"><span class="fine">Class</span>${DOCTOR_CLASSES.filter(c=>cn[c]).map(c=>chip("data-facet-cls",c,c,cn[c],cv===c)).join("")}</div>`:"")+
        (specs.length?`<div class="facet-row"><span class="fine">Specialty</span>${specs.slice(0,8).map(x=>chip("data-facet-spec",x.name||"-",specLabel(x.name),Number(x.n),(x.name||"-")===sv)).join("")}${specs.length>8?`<span class="fine">+${specs.length-8} more in the list above</span>`:""}</div>`:"");
    }
    async function runBrowse(){
      const seq=++browse.seq,box=byId("browseTable");
      try{
        const {data,error}=await supabaseClient.rpc("doctor_directory",{p_location_id:null,p_location_ids:browse.locSel.length?browse.locSel:null,p_search:byId("browseSearch").value.trim()||null,...browseScope(),p_limit:browse.size,p_offset:browse.page*browse.size,p_class:byId("browseClass").value||null,p_specialty:byId("browseSpec").value||null});
        if(error)throw error;if(seq!==browse.seq)return;
        renderBrowseFacets(data);
        const rows=Array.isArray(data?.rows)?data.rows:[];browse.total=Number(data?.total||0);
        const showLast=currentProfile.role==="member"||!!byId("browseMember").value;
        const canReq=currentProfile.role==="supervisor",pendingReq=new Set((doctorData.editRequests||[]).filter(r=>r.requested_by===currentProfile.id).map(r=>r.doctor_id));
        box.innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Doctor</th><th>Classification</th><th>Locations</th>${showLast?"<th>Last visited</th>":""}${canReq?"<th>Change</th>":""}${canPersonal()?"<th>Personal</th>":""}</tr></thead><tbody>${rows.map(d=>`<tr><td><strong>${escapeHtml(d.full_name)}</strong><div style="color:var(--muted)">${escapeHtml(d.specialty||"No specialty")}</div></td><td>${escapeHtml(d.classification||"—")}</td><td>${escapeHtml((d.locations||[]).map(l=>l.name).join(", ")||"—")}</td>${showLast?`<td><bdi dir="ltr">${escapeHtml(d.last_visit||"—")}</bdi></td>`:""}${canReq?`<td>${pendingReq.has(d.id)?'<span class="status-tag pending">Change requested</span> ':""}<button type="button" class="action-btn secondary" data-doctor-request-edit="${escapeHtml(d.id)}">Edit</button></td>`:""}${canPersonal()?`<td><button type="button" class="action-btn secondary" data-dp-open="${escapeHtml(d.id)}" data-dp-name="${escapeHtml(d.full_name)}">Personal info</button></td>`:""}</tr>`).join("")}</tbody></table>`:`<div class="admin-empty">${browse.locations.length?"No doctors match your search.":"No locations are assigned yet."}</div>`;
        const from=rows.length?browse.page*browse.size+1:0,to=browse.page*browse.size+rows.length;
        byId("browseRange").textContent=browse.total?`Showing ${from}–${to} of ${browse.total}`:"";
        const ls=byId("browseLocSum");if(ls)ls.textContent=browse.locSel.length>1?T(`${browse.total} doctors in these locations`):"";
        byId("browsePrev").disabled=browse.page===0;byId("browseNext").disabled=to>=browse.total;
        byId("browsePager").classList.toggle("hidden",!browse.total);
      }catch(err){box.innerHTML='<div class="admin-empty">Doctors could not be loaded.</div>';console.warn(err);}
    }
    byId("browseTeam").addEventListener("change",()=>{fillBrowseMembers();refreshBrowse(true);});
    byId("browseMember").addEventListener("change",()=>refreshBrowse(true));
    // Locations: pick one, then add more; each picked location shows as a chip with its doctors, and can be removed.
    function renderBrowseLocs(){
      const e=escapeHtml,sel=byId("browseLocation"),picked=browse.locSel.map(id=>browse.locations.find(l=>l.id===id)).filter(Boolean);
      sel.innerHTML=`<option value="">${e(T(picked.length?"Add another location":"All locations"))}</option>`+browse.locations.filter(l=>!browse.locSel.includes(l.id)).map(l=>`<option value="${e(l.id)}">${e(l.name)} (${Number(l.doctors)})</option>`).join("");
      sel.value="";
      byId("browseLocChips").innerHTML=picked.length?picked.map(l=>`<button type="button" class="fb-chip" data-loc-rm="${e(l.id)}" aria-label="${e(T("Remove"))} ${e(l.name)}"><bdi>${e(l.name)}</bdi> <b>${Number(l.doctors)}</b> <span aria-hidden="true">×</span></button>`).join("")+(picked.length>1?`<button type="button" class="fb-chip fb-clear" data-loc-rm="*">${e(T("Clear locations"))}</button><span class="fine" id="browseLocSum"></span>`:""):"";
    }
    byId("browseLocation").addEventListener("change",e=>{const v=e.target.value;if(!v)return;if(!browse.locSel.includes(v))browse.locSel.push(v);renderBrowseLocs();browse.page=0;runBrowse();});
    byId("browseLocChips").addEventListener("click",e=>{const b=e.target.closest("[data-loc-rm]");if(!b)return;const id=b.dataset.locRm;browse.locSel=id==="*"?[]:browse.locSel.filter(x=>x!==id);renderBrowseLocs();browse.page=0;runBrowse();});
    ["browseClass","browseSpec"].forEach(id=>byId(id).addEventListener("change",()=>{browse.page=0;runBrowse();}));
    byId("browseFacets").addEventListener("click",e=>{const b=e.target.closest("[data-facet-cls],[data-facet-spec]");if(!b)return;
      const [sel,val]=b.dataset.facetCls!==undefined?["browseClass",b.dataset.facetCls]:["browseSpec",b.dataset.facetSpec];
      byId(sel).value=byId(sel).value===val?"":val;browse.page=0;runBrowse();});
    byId("browseSearch").addEventListener("input",()=>{clearTimeout(browse.timer);browse.timer=setTimeout(()=>{browse.page=0;runBrowse();},300);});
    byId("browseTable").addEventListener("click",async e=>{
      const b=e.target.closest("[data-doctor-request-edit]");if(!b)return;
      const d=doctorData.doctors.find(x=>x.id===b.dataset.doctorRequestEdit);if(!d){showDoctorMessage("Doctor details are still loading. Try again in a moment.","warning");return;}
      if(await editDoctorDialog(d,true)){await loadDoctorsData();await runBrowse();showDoctorMessage("Change sent to the administrator for approval.");}
    });
    byId("browsePrev").addEventListener("click",()=>{if(browse.page>0){browse.page--;runBrowse();}});
    byId("browseNext").addEventListener("click",()=>{browse.page++;runBrowse();});
    byId("doctorCreateForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try{
        const locationIds=[...byId("doctorLocations").selectedOptions].map(o=>o.value);
        if(!locationIds.length)throw new Error("Select at least one active location.");
        const args={p_full_name:byId("doctorName").value.trim(),p_specialty:byId("doctorSpecialty").value.trim()||null,p_classification_id:byId("doctorClassification").value||null,p_notes:byId("doctorNotes").value.trim()||null,p_location_ids:locationIds};
        const fn=currentProfile.role==="platform_admin"?"admin_create_doctor":"supervisor_create_doctor";
        const {error}=await supabaseClient.rpc(fn,args);if(error)throw error;
        byId("doctorCreateForm").reset();await refreshDoctorsWithMessage(currentProfile.role==="platform_admin"?"Doctor created and approved successfully.":"Doctor submitted successfully. It will become assignable after Platform Admin approval.");
      }catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("locationCreateForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("admin_create_location",{p_name:byId("newLocationName").value.trim(),p_address:byId("newLocationAddress").value.trim()||null});if(error)throw error;byId("locationCreateForm").reset();await refreshDoctorsWithMessage("Location added successfully.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    let pendingLocationImport=[];
    byId("locationImportForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="platform_admin"){showDoctorMessage("Only the Platform Administrator can import locations.","error");return;}
      const file=byId("locationImportFile").files[0];if(!file)return;
      const button=byId("locationImportButton"),out=byId("locationImportResult");setButtonBusy(button,true,"Reading file…");out.classList.add("hidden");pendingLocationImport=[];
      try{
        await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet reader did not load. Check your internet connection and try again.");
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});const sheet=wb.Sheets[wb.SheetNames[0]];
        const raw=XLSX.utils.sheet_to_json(sheet,{header:1,defval:"",raw:false});if(!raw.length)throw new Error("The selected file contains no data rows.");
        const norm=v=>String(v??"").trim().toLowerCase().replace(/[ _-]+/g,"");
        const header=raw[0].map(norm);let nameCol=header.findIndex(x=>["locationname","name","location"].includes(x));
        let addressCol=header.findIndex(x=>["address","locationaddress"].includes(x));const hasHeader=nameCol>=0;
        if(!hasHeader){nameCol=0;addressCol=1;}
        const existing=new Set(doctorData.locations.map(x=>String(x.name||"").trim().toLowerCase()));const seen=new Set();let skipped=0,blank=0;
        for(let i=hasHeader?1:0;i<raw.length;i++){
          const name=String(raw[i][nameCol]??"").trim();const address=addressCol>=0?String(raw[i][addressCol]??"").trim():"";
          if(!name){blank++;continue;}const key=name.toLowerCase();if(existing.has(key)||seen.has(key)){skipped++;continue;}seen.add(key);pendingLocationImport.push({name,address});
        }
        out.classList.remove("hidden");
        if(!pendingLocationImport.length){out.textContent=`Preview complete. No new locations found. ${skipped} existing/duplicate rows skipped; ${blank} blank rows ignored.`;showDoctorMessage("The location file contains no new locations.","warning");return;}
        const preview=pendingLocationImport.slice(0,30).map(x=>`<li>${escapeHtml(x.name)}${x.address?` — ${escapeHtml(x.address)}`:""}</li>`).join("");
        out.innerHTML=`<strong>Location import preview</strong><p>${pendingLocationImport.length} new location(s) found. ${skipped} existing/duplicate rows and ${blank} blank rows will be skipped.</p><ul style="margin:8px 0 12px;padding-left:20px">${preview}</ul>${pendingLocationImport.length>30?`<p>And ${pendingLocationImport.length-30} more…</p>`:""}<div class="admin-actions"><button type="button" class="action-btn" id="confirmLocationImportButton">Add these locations</button><button type="button" class="action-btn secondary" id="cancelLocationImportButton">Cancel</button></div><p class="metric-note">Only new locations are added. No doctors or inventory records are changed.</p>`;
        showDoctorMessage("Review the location list, then confirm to add it.");
      }catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("locationImportResult").addEventListener("click",async e=>{
      const confirmButton=e.target.closest("#confirmLocationImportButton"),cancelButton=e.target.closest("#cancelLocationImportButton");
      if(cancelButton){pendingLocationImport=[];byId("locationImportResult").classList.add("hidden");showDoctorMessage("Location import cancelled.","warning");return;}
      if(!confirmButton||currentProfile.role!=="platform_admin"||!pendingLocationImport.length)return;
      setButtonBusy(confirmButton,true,"Adding locations…");let added=0;const failed=[];
      try{{const {data:res,error:impErr}=await supabaseClient.rpc("admin_import_locations",{p_rows:pendingLocationImport});if(impErr)throw impErr;added=res.added;(res.errors||[]).forEach(x=>failed.push(`${x.name}: ${x.error}`));}
        pendingLocationImport=[];await loadDoctorsData();const out=byId("locationImportResult");out.classList.remove("hidden");out.textContent=`Location import finished: ${added} added, ${failed.length} failed.`+(failed.length?` Details: ${failed.slice(0,10).join(" | ")}${failed.length>10?" | …":""}`:"");showDoctorMessage(`Location import completed: ${added} added, ${failed.length} failed.`,failed.length?"error":"success");
      }catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(confirmButton,false);}
    });
    byId("specialtyCreateForm")?.addEventListener("submit",async e=>{
      e.preventDefault();const b=e.submitter||e.target.querySelector("button");setButtonBusy(b,true,"Saving…");
      try{const {error}=await supabaseClient.rpc("admin_add_specialty",{p_name:byId("newSpecialtyName").value});if(error)throw error;byId("newSpecialtyName").value="";await loadSpecialties(true);renderSpecialtyList();const ds=byId("doctorSpecialty");if(ds)ds.innerHTML=specOptions(ds.value);toast(T("Specialty added."),"success");}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    });
    byId("classificationCreateForm").addEventListener("submit",async e=>{
      e.preventDefault();const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("admin_create_doctor_classification",{p_name:byId("newClassificationName").value.trim()});if(error)throw error;byId("classificationCreateForm").reset();await refreshDoctorsWithMessage("Classification added successfully.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("doctorImportForm").addEventListener("submit",async e=>{
      e.preventDefault();
      if(currentProfile.role!=="platform_admin"){showDoctorMessage("Only the Platform Administrator can import the master doctor list.","error");return;}
      const file=byId("doctorImportFile").files[0];if(!file)return;
      const button=byId("doctorImportButton");setButtonBusy(button,true,"Reading and importing…");
      const resultBox=byId("doctorImportResult");resultBox.classList.add("hidden");resultBox.textContent="";
      try{
        await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet reader did not load. Check your internet connection and try again.");
        const buffer=await file.arrayBuffer();
        const workbook=XLSX.read(buffer,{type:"array"});
        const sheet=workbook.Sheets[workbook.SheetNames[0]];
        const rows=XLSX.utils.sheet_to_json(sheet,{defval:"",raw:false});
        if(!rows.length)throw new Error("The selected file contains no data rows.");
        const norm=s=>String(s??"").trim().toLowerCase().replace(/[ _-]+/g,"");
        const get=(row,names)=>{const keys=Object.keys(row);const key=keys.find(k=>names.includes(norm(k)));return key?String(row[key]??"").trim():"";};
        const locationMap=new Map(doctorData.locations.filter(l=>l.is_active).map(l=>[l.name.trim().toLowerCase(),l.id]));
        const classMap=new Map(doctorData.classifications.filter(c=>c.is_active).map(c=>[c.name.trim().toLowerCase(),c.id]));
        const payload=[];const failures=[];
        rows.forEach((row,i)=>{const name=get(row,["doctorname","fullname","name"]);if(!name){failures.push(`Row ${i+2}: missing doctor name`);return;}payload.push({row:i+2,name,specialty:get(row,["specialty","speciality"]),classification:get(row,["classification","class"]),locations:get(row,["location","locations"]).split(/[;|]/).map(x=>x.trim()).filter(Boolean),notes:get(row,["notes","note"])});});
        const {data:res,error:impErr}=await supabaseClient.rpc("admin_import_doctors",{p_rows:payload});if(impErr)throw impErr;
        const imported=res.added;(res.errors||[]).forEach(x=>failures.push(`Row ${x.row} (${x.name}): ${x.error}`));
        await loadDoctorsData();
        resultBox.classList.remove("hidden");
        resultBox.textContent=`Import finished: ${imported} doctor(s) imported and approved; ${res.skipped} already existed. ${failures.length} row(s) need attention.`+(failures.length?" Details: "+failures.slice(0,12).join(" | ")+(failures.length>12?" | …":""):"");
        showDoctorMessage(`Doctor import completed: ${imported} imported, ${failures.length} with issues.`,failures.length?"error":"success");
      }catch(err){showDoctorMessage(err.message,"error");}
      finally{setButtonBusy(button,false);}
    });
    byId("doctorSearch").addEventListener("input",renderDoctorDirectory);
    byId("doctorFilter").addEventListener("change",renderDoctorDirectory);
    byId("doctorSpecFilter").addEventListener("change",renderDoctorDirectory);
    async function editDoctorDialog(d,asRequest){
      try{await loadSpecialties();}catch(err){console.warn(err);}
      const locIds=new Set(doctorData.doctorLocations.filter(x=>x.doctor_id===d.id).map(x=>x.location_id));
      const mine=new Set((doctorData.supLocs||[]).filter(x=>x.supervisor_id===currentProfile.id).map(x=>x.location_id));
      const cls=doctorData.classifications.filter(c=>c.is_active||c.id===d.classification_id).map(c=>`<option value="${escapeHtml(c.id)}"${c.id===d.classification_id?" selected":""}>${escapeHtml(c.name+(CLASS_MEANING[c.name]?" · "+T(CLASS_MEANING[c.name]):""))}</option>`).join("");
      const locs=doctorData.locations.filter(l=>locIds.has(l.id)||(l.is_active&&(!asRequest||mine.has(l.id)))).map(l=>`<option value="${escapeHtml(l.id)}"${locIds.has(l.id)?" selected":""}>${locLabel(l)}</option>`).join("");
      return openDialog(`<form class="doctor-form" data-form><h2 class="wide" style="margin:0;font-size:17px">${asRequest?"Request a change":"Edit doctor"}</h2>${asRequest?'<p class="wide hint" style="margin:0">The administrator must approve this before it takes effect.</p>':""}
        <div class="wide"><label for="edDocName">Full name *</label><input id="edDocName" required maxlength="180" value="${escapeHtml(d.full_name)}"></div>
        <div><label for="edDocSpec">Specialty</label><select id="edDocSpec">${specOptions(d.specialty)}</select></div>
        <div><label for="edDocClass">Class</label><select id="edDocClass"><option value="">No class</option>${cls}</select></div>
        <div class="wide"><label for="edDocLocs">Locations * (select one or more)</label><select id="edDocLocs" multiple size="6">${locs}</select></div>
        <div class="wide"><label for="edDocNotes">Notes</label><textarea id="edDocNotes" maxlength="2000">${escapeHtml(d.notes||"")}</textarea></div>
        <p class="wide hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="wide admin-actions"><button type="submit" class="action-btn" data-ok>${asRequest?"Send for approval":"Save changes"}</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></form>`,
        (dlg,fin)=>{
          dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
          dlg.querySelector("[data-form]").addEventListener("submit",async ev=>{ev.preventDefault();const err=dlg.querySelector("[data-err]"),ok=dlg.querySelector("[data-ok]");
            const ids=[...dlg.querySelector("#edDocLocs").selectedOptions].map(o=>o.value);
            if(!ids.length){err.textContent="Choose at least one location.";err.classList.remove("hidden");return;}
            setButtonBusy(ok,true,"Saving…");
            try{const {error}=await supabaseClient.rpc(asRequest?"supervisor_request_doctor_edit":"admin_update_doctor",{p_doctor_id:d.id,p_full_name:dlg.querySelector("#edDocName").value,p_specialty:dlg.querySelector("#edDocSpec").value,p_classification_id:dlg.querySelector("#edDocClass").value||null,p_notes:dlg.querySelector("#edDocNotes").value,p_location_ids:ids});if(error)throw error;fin(true);}
            catch(e2){err.textContent=e2.message;err.classList.remove("hidden");setButtonBusy(ok,false);}
          });
        });
    }
    byId("doctorDirectoryTable").addEventListener("click",async e=>{
      const ed=e.target.closest("[data-doctor-edit]"),rm=e.target.closest("[data-doctor-remove]");if(!ed&&!rm)return;
      const d=doctorData.doctors.find(x=>x.id===(ed||rm).dataset[ed?"doctorEdit":"doctorRemove"]);if(!d)return;
      if(ed){if(await editDoctorDialog(d))await refreshDoctorsWithMessage("Doctor updated.");return;}
      if(!await askConfirm("Remove this doctor?",`${d.full_name}: a doctor with no visits, gifts or assignments is deleted. One with history is set to inactive so its records stay.`,"Remove",true))return;
      setButtonBusy(rm,true,"Removing…");
      try{const {data,error}=await supabaseClient.rpc("admin_remove_doctor",{p_doctor_id:d.id});if(error)throw error;
        await refreshDoctorsWithMessage(data?.result==="deactivated"?"This doctor has visit history, so it was set to inactive instead of deleted.":"Doctor removed.");}
      catch(err){showDoctorMessage(err.message,"error");setButtonBusy(rm,false);}
    });
    byId("doctorPendingTable").addEventListener("click",async e=>{
      const approve=e.target.closest("[data-doctor-approve]");const reject=e.target.closest("[data-doctor-reject]");if(!approve&&!reject)return;
      const id=(approve||reject).dataset.doctorApprove||(approve||reject).dataset.doctorReject;
      const status=approve?"active":"inactive";if(!await askConfirm(approve?"Approve this doctor?":"Reject this doctor submission?",approve?"The doctor becomes available for assignment.":"The submission will be marked inactive.",approve?"Approve":"Reject",!approve))return;
      setButtonBusy(approve||reject,true);
      try{const {error}=await supabaseClient.rpc("admin_set_doctor_status",{p_doctor_id:id,p_status:status});if(error)throw error;await refreshDoctorsWithMessage(approve?"Doctor approved.":"Doctor submission rejected.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(approve||reject,false);}
    });
    byId("doctorDirectoryTable").addEventListener("click",async e=>{
      const button=e.target.closest("[data-doctor-status-save]");if(!button)return;
      const id=button.dataset.doctorStatusSave;const select=byId("doctorDirectoryTable").querySelector(`[data-doctor-status="${id}"]`);if(!select)return;
      setButtonBusy(button,true);try{const {error}=await supabaseClient.rpc("admin_set_doctor_status",{p_doctor_id:id,p_status:select.value});if(error)throw error;await refreshDoctorsWithMessage("Doctor status updated.");}
      catch(err){showDoctorMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });


