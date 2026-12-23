    // ---- Employee files (Teams & people → Employee files): administrator only ----
    const hr={rows:[],seq:0},HR_BUCKET="employee-files";
    const hrDays=d=>d?Math.round((new Date(d+"T12:00:00")-new Date(todayISO()+"T12:00:00"))/864e5):null;
    const hrDate=d=>`<bdi dir="ltr">${escapeHtml(d)}</bdi>`;
    // A date that is close or already past gets a tag, so it is seen in the list.
    function hrDue(d,soon){const n=hrDays(d);if(n==null)return '<span class="fine">—</span>';return `${hrDate(d)}${n<0?' <span class="status-tag suspended">Ended</span>':n<=soon?' <span class="status-tag pending">Soon</span>':""}`;}
    async function loadEmployees(){
      const host=byId("hrList");if(!host||currentProfile?.role!=="platform_admin")return;
      const seq=++hr.seq,r=await supabaseClient.rpc("admin_employees");if(seq!==hr.seq)return;if(r.error)throw r.error;
      hr.rows=Array.isArray(r.data)?r.data:[];renderEmployees();
    }
    function renderEmployees(){
      const e=escapeHtml,q=arNorm(byId("hrQ").value.trim()),f=byId("hrShow").value,near=(d,n)=>d&&hrDays(d)<=n;
      const rows=hr.rows.filter(p=>(!q||arNorm([p.full_name,p.member_code,p.job_title,p.teams].join(" ")).includes(q))&&
        (f==="all"||(f==="active"&&p.status==="active")||(f==="nostart"&&p.status==="active"&&!p.start_date)||(f==="soon"&&p.status==="active"&&(near(p.contract_end,30)||near(p.probation_end,14)||near(p.doc_expiry,30)))||(f==="left"&&(p.status!=="active"||(p.end_date&&hrDays(p.end_date)<0)))));
      byId("hrList").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Name</th><th>Work type</th><th>Start date</th><th>Contract ends</th><th>Probation ends</th><th>Documents</th><th></th></tr></thead><tbody>${rows.map(p=>`<tr><td><div class="person-cell">${miniAvatar(p)}<div><strong>${e(p.full_name)}</strong><div class="metric-note">${e(p.job_title||"")||`<span>${p.role==="member"?"Member":p.role==="supervisor"?"Supervisor":"Platform Admin"}</span>`}${p.teams?` · ${e(p.teams)}`:""}</div>${p.end_date?`<div class="metric-note"><span>Last working day</span> ${hrDate(p.end_date)}</div>`:""}</div></div></td>
        <td><span>${p.part_time?"Part-time":"Full-time"}</span></td><td>${p.start_date?hrDate(p.start_date):'<span class="status-tag pending">Not set</span>'}</td><td>${hrDue(p.contract_end,30)}</td><td>${p.probation_end&&hrDays(p.probation_end)>=0?hrDue(p.probation_end,14):'<span class="fine">—</span>'}</td><td>${Number(p.documents)||'<span class="fine">—</span>'}${p.doc_expiry&&hrDays(p.doc_expiry)<=30?` ${hrDue(p.doc_expiry,30)}`:""}</td>
        <td><button type="button" class="action-btn secondary" data-hr-open="${e(p.id)}">Open file</button></td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No one matches.</div>';
    }
    const HR_KIND={start_date:"Start date",end_date:"Last working day",contract_end:"Contract ends",probation_end:"Probation ends",job_title:"Job title",work_type:"Work type",target:"Visit target",status:"Account status",role:"Role",team:"Joined team",supervises:"Supervises team",note:"Note"};
    const hrVal=(k,v)=>v==null||v===""?"—":k==="work_type"?`<span>${v==="part"?"Part-time":"Full-time"}</span>`:k==="status"||k==="role"?`<span>${escapeHtml(String(v).replaceAll("_"," "))}</span>`:`<bdi>${escapeHtml(v)}</bdi>`;
    function hrHistoryRow(h){return `<li><span class="hr-when" dir="ltr">${escapeHtml(h.date)}</span><div>${h.kind==="note"?`<span dir="auto">${escapeHtml(h.note||"")}</span> <button type="button" class="link-btn" data-a="notedel" data-id="${escapeHtml(h.id)}">Delete</button>`:`<strong>${HR_KIND[h.kind]||escapeHtml(h.kind)}</strong>: ${h.old?`${hrVal(h.kind,h.old)} ${getLang()==="ar"?"←":"→"} `:""}${hrVal(h.kind,h.new)}${h.supervisor?` <span class="fine">· <bdi>${escapeHtml(h.supervisor)}</bdi></span>`:""}`}</div></li>`;}
    // Leaving checklist: the first lines count from the data, the last three are ticked by hand.
    function hrLeavingHTML(v){
      const e=escapeHtml,row=(ok,t,x)=>`<li><span class="hr-ok ${ok?"yes":"no"}" aria-hidden="true">${ok?"✓":"!"}</span><div>${t}${x||""}</div></li>`,n=(k,zero,some)=>row(!Number(v[k]),Number(v[k])?`<span>${some}: ${Number(v[k])}</span>`:zero),tick=(k,l)=>`<li><label class="leave-mine"><input type="checkbox" data-tick="${k}"${v.done?.[k]?" checked":""}> <span>${l}</span></label></li>`;
      return `<section class="fin-sec"><div class="fin-sec-h"><h3>Leaving checklist</h3></div><ul class="hr-hist">${n("samples","No samples left with this person","Samples still with this person")}${n("reports","No open reports","Reports not submitted")}${n("tasks","No open tasks","Open tasks")}${n("requests","No leave requests waiting","Leave requests waiting")}${n("later_leave","No leave after the last day","Leave booked after the last day")}
        ${row(v.status!=="active",v.status==="active"?"The account is still active.":"The account is closed.",v.status==="active"?' <button type="button" class="link-btn" data-a="account">Open account</button>':"")}
        ${(v.left||[]).map(b=>`<li><span class="hr-ok" aria-hidden="true">•</span><div><span>Leave left on the last day</span> · ${e(lvName(b))}: <strong>${Number(b.days)}</strong></div></li>`).join("")}${tick("handover","Doctors and plans handed over")}${tick("company_items","Company items returned")}${tick("last_pay","Last pay settled")}</ul></section>`;
    }
    async function openEmployeeFile(id){
      const e=escapeHtml;let changed=false;
      for(;;){
        const r=await supabaseClient.rpc("admin_employee",{p_id:id});if(r.error){toast(r.error.message,"error");break;}const p=r.data,has=p.start_date;let lvg=null;if(p.end_date){const x=await supabaseClient.rpc("admin_leaving",{p_id:id});if(!x.error)lvg=x.data;}
        const line=(l,v)=>`<div class="stage8-stat"><small>${l}</small><strong>${v}</strong></div>`,none='<span class="fine">—</span>';
        const act=await openDialog(`<div class="fin-file"><div class="fin-file-h"><div><h2><bdi>${e(p.full_name)}</bdi></h2><p class="fine"><span>${p.role==="member"?"Member":p.role==="supervisor"?"Supervisor":"Platform Admin"}</span>${p.teams?` · ${e(p.teams)}`:""}${p.status!=="active"?` · <span class="status-tag suspended">${e(p.status)}</span>`:""}</p></div><button type="button" class="action-btn" data-a="edit">Edit file</button></div>
          ${has?"":'<div class="admin-note" style="margin-top:12px">No start date yet. Add the real first day, even if it was years ago.</div>'}
          <div class="stage8-grid person-grid" style="margin-top:12px">${line("Job title",p.job_title?`<bdi>${e(p.job_title)}</bdi>`:none)}${line("Work type",p.part_time?"Part-time":"Full-time")}${p.weekly?line("Doctor visits a week",Number(p.weekly)):""}${line("Start date",has?hrDate(p.start_date):none)}${line("Contract ends",hrDue(p.contract_end,30))}${line("Probation ends",p.probation_end?hrDate(p.probation_end):none)}${p.end_date?line("Last working day",hrDate(p.end_date)):""}${line("Emergency contact",p.emergency_name||p.emergency_phone?`<bdi>${e(p.emergency_name||"")}</bdi>${p.emergency_phone?` <a href="tel:${e(String(p.emergency_phone).replace(/[^+\d]/g,""))}" dir="ltr">${e(p.emergency_phone)}</a>`:""}`:none)}</div>
          ${p.notes?`<p style="white-space:pre-line" dir="auto">${e(p.notes)}</p>`:""}
          ${lvg?hrLeavingHTML(lvg):""}
          <section class="fin-sec"><div class="fin-sec-h"><h3>Documents</h3></div>${p.docs.length?`<table class="admin-table"><tbody>${p.docs.map(d=>`<tr><td><strong dir="auto">${e(d.title)}</strong><div class="metric-note"><span>Added on</span> ${hrDate(d.added)}</div></td><td>${d.expires_on?`<span class="fine">Expires</span> ${hrDue(d.expires_on,30)}`:""}</td><td><button type="button" class="link-btn" data-a="doc" data-id="${e(d.id)}">Open</button> <button type="button" class="link-btn" data-a="docdel" data-id="${e(d.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`:'<p class="fine">No documents yet. Keep the signed contract here.</p>'}<button type="button" class="action-btn secondary" data-a="docadd" style="margin-top:8px">Add a document</button></section>
          <section class="fin-sec"><div class="fin-sec-h"><h3>History</h3></div>${p.history.length?`<ul class="hr-hist">${p.history.slice(0,60).map(hrHistoryRow).join("")}</ul>`:'<p class="fine">Nothing recorded yet.</p>'}<button type="button" class="action-btn secondary" data-a="note" style="margin-top:8px">Add a note</button></section>
          <div class="admin-actions" style="margin-top:16px"><button type="button" class="action-btn secondary" data-a="pay">Open pay file</button><button type="button" class="action-btn secondary" data-a="close">Close</button></div></div>`,
          (dlg,fin)=>{dlg.style.maxWidth="720px";dlg.style.width="94%";dlg.addEventListener("click",ev=>{const b=ev.target.closest("[data-a]");if(!b)return;
            if(b.dataset.a==="tick")return;if(b.dataset.a==="doc"){hrOpenDoc(p.docs.find(d=>d.id===b.dataset.id),b);return;}
            fin(b.dataset.a==="close"?null:{a:b.dataset.a,id:b.dataset.id});});
            dlg.addEventListener("change",async ev=>{const c=ev.target.closest("[data-tick]");if(!c)return;c.disabled=true;const x=await supabaseClient.rpc("admin_leaving_tick",{p_id:id,p_item:c.dataset.tick,p_done:c.checked});c.disabled=false;if(x.error){c.checked=!c.checked;toast(x.error.message,"error");}});});
        if(!act)break;
        if(act.a==="edit"){if(await hrEditDialog(p))changed=true;}
        else if(act.a==="docadd"){if(await hrDocDialog(p))changed=true;}
        else if(act.a==="docdel"){if(await askConfirm("Delete this document?","The file is removed for good.","Delete",true)){const x=await supabaseClient.rpc("admin_employee_document_delete",{p_doc:act.id});if(x.error)toast(x.error.message,"error");else{changed=true;Promise.resolve(supabaseClient.storage.from(HR_BUCKET).remove([x.data])).catch(()=>{});toast("Document deleted.");}}}
        else if(act.a==="note"){if(await hrNoteDialog(p))changed=true;}
        else if(act.a==="notedel"){if(await askConfirm("Delete this note?","","Delete",true)){const x=await supabaseClient.rpc("admin_employee_note_delete",{p_event:act.id});if(x.error)toast(x.error.message,"error");}}
        else if(act.a==="account"){byId("peopleSearch").value=p.full_name;goPage("teams",["teams","people"]);break;}
        else if(act.a==="pay"){goPage("finance",["finance","people"]);break;}
      }
      if(changed){loadEmployees().catch(()=>null);if(orgData?.profiles?.length)loadOrganizationData();}
    }
    // The tab opens during the click, because phones block one opened after waiting.
    async function hrOpenDoc(d,btn){if(!d)return;const w=window.open("","_blank");setButtonBusy(btn,true,"Opening…");
      const r=await supabaseClient.storage.from(HR_BUCKET).createSignedUrl(d.path,300);setButtonBusy(btn,false);
      if(r.error||!r.data?.signedUrl){w?.close();toast(r.error?.message||"The file could not be opened.","error");return;}if(w){w.opener=null;w.location=r.data.signedUrl;}else location.href=r.data.signedUrl;}
    function hrFail(dlg,m){const x=dlg.querySelector("[data-err]");x.textContent=T(m);x.classList.remove("hidden");setButtonBusy(dlg.querySelector("[data-ok]"),false);}
    const hrFoot=ok=>`<p class="hidden wide" data-err role="alert" style="margin:0;color:var(--badfg)"></p><div class="admin-actions wide"><button type="button" class="action-btn" data-ok>${ok}</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div>`;
    function hrEditDialog(p){
      const e=escapeHtml,d=(id,l,v,h)=>`<div><label for="${id}">${l}</label><input id="${id}" type="date" value="${e(v||"")}">${h?`<p class="fine" style="margin:4px 0 0">${h}</p>`:""}</div>`;
      return openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px"><span>Employee file</span> · <bdi>${e(p.full_name)}</bdi></h2>
        ${d("heStart","Start date",p.start_date,"The real first day, even if it was years ago.")}<div><label for="heJob">Job title</label><input id="heJob" maxlength="120" dir="auto" value="${e(p.job_title||"")}"></div>
        <div><label for="heType">Work type</label><select id="heType"><option value="full"${p.part_time?"":" selected"}>Full-time</option><option value="part"${p.part_time?" selected":""}>Part-time</option></select></div>
        ${p.role==="member"?`<div><label for="heWeekly">Doctor visits a week</label><input id="heWeekly" type="number" min="5" max="200" step="1" value="${Number(p.weekly||60)}"></div>`:""}
        ${d("heContract","Contract ends",p.contract_end,"You get a reminder 30 days before.")}${d("heProb","Probation ends",p.probation_end,"You get a reminder 14 days before.")}
        ${d("heEnd","Last working day",p.end_date,"Only when the person leaves.")}
        <div><label for="heEName">Emergency contact name</label><input id="heEName" maxlength="120" dir="auto" value="${e(p.emergency_name||"")}"></div><div><label for="heEPhone">Emergency contact phone</label><input id="heEPhone" type="tel" maxlength="40" dir="ltr" value="${e(p.emergency_phone||"")}"></div>
        <div class="wide"><label for="heNotes">Notes (only you see them)</label><textarea id="heNotes" maxlength="2000" dir="auto">${e(p.notes||"")}</textarea></div>${hrFoot("Save file")}</div>`,(dlg,fin)=>{
        const v=id=>dlg.querySelector("#"+id)?.value?.trim()||"",w=dlg.querySelector("#heWeekly");
        dlg.querySelector("#heType").addEventListener("change",ev=>{if(!w)return;if(ev.target.value==="part"&&Number(w.value)===60)w.value=30;else if(ev.target.value==="full"&&Number(w.value)===30)w.value=60;});
        dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
        dlg.querySelector("[data-ok]").addEventListener("click",async()=>{const s=v("heStart"),en=v("heEnd");
          if(s&&en&&en<s)return hrFail(dlg,"The last working day is before the start date.");
          if(w&&!(Number.isInteger(Number(w.value))&&Number(w.value)>=5&&Number(w.value)<=200))return hrFail(dlg,"Enter a weekly target between 5 and 200");
          setButtonBusy(dlg.querySelector("[data-ok]"),true,"Saving…");
          const r=await supabaseClient.rpc("admin_save_employee",{p_id:p.id,p_data:{start_date:s,end_date:en,contract_end:v("heContract"),probation_end:v("heProb"),job_title:v("heJob"),part_time:v("heType")==="part",weekly:w?w.value:null,emergency_name:v("heEName"),emergency_phone:v("heEPhone"),notes:v("heNotes")}});
          if(r.error)return hrFail(dlg,r.error.message);toast("Employee file saved.");fin(true);});});
    }
    function hrNoteDialog(p){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Add a note</h2><div><label for="hnDate">Date</label><input id="hnDate" type="date" value="${todayISO()}"></div><div><label for="hnText">Note *</label><textarea id="hnText" maxlength="1000" dir="auto" placeholder="For example: promoted, warning, raise"></textarea></div>${hrFoot("Save note")}</div>`,(dlg,fin)=>{
        dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
        dlg.querySelector("[data-ok]").addEventListener("click",async()=>{const t=dlg.querySelector("#hnText").value.trim();if(!t)return hrFail(dlg,"Write a note (up to 1000 characters).");setButtonBusy(dlg.querySelector("[data-ok]"),true,"Saving…");
          const r=await supabaseClient.rpc("admin_employee_note",{p_id:p.id,p_note:t,p_on:dlg.querySelector("#hnDate").value||null});if(r.error)return hrFail(dlg,r.error.message);fin(true);});});
    }
    // Photos of papers are made smaller before they are sent; PDFs go as they are.
    async function prepareDocFile(file){
      if(!file)throw new Error("Choose a file.");
      if(file.type==="application/pdf"){if(file.size>10*1024*1024)throw new Error("The PDF must be under 10 MB.");return {blob:file,ext:"pdf",type:"application/pdf"};}
      if(!/^image\//.test(file.type))throw new Error("Choose a photo or a PDF.");
      let bmp;try{bmp=await createImageBitmap(file,{imageOrientation:"from-image"});}catch(_){throw new Error("This image could not be read. Try another photo.");}
      const k=Math.min(1,2000/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(bmp,0,0,c.width,c.height);if(bmp.close)bmp.close();
      const blob=await new Promise(res=>c.toBlob(res,"image/jpeg",0.85));if(!blob)throw new Error("This image could not be processed. Try another photo.");return {blob,ext:"jpg",type:"image/jpeg"};
    }
    function hrDocDialog(p){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Add a document</h2><div><label for="hdTitle">Document name *</label><input id="hdTitle" maxlength="120" dir="auto" placeholder="For example: signed contract"></div><div><label for="hdFile">Photo or PDF *</label><input id="hdFile" type="file" accept="image/*,application/pdf"></div><div><label for="hdExp">Expires on</label><input id="hdExp" type="date"><p class="fine" style="margin:4px 0 0">You get a reminder 30 days before.</p></div>${hrFoot("Save document")}</div>`,(dlg,fin)=>{
        dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
        dlg.querySelector("[data-ok]").addEventListener("click",async()=>{const t=dlg.querySelector("#hdTitle").value.trim();if(!t)return hrFail(dlg,"Write a name for the document.");setButtonBusy(dlg.querySelector("[data-ok]"),true,"Uploading…");let path=null;
          try{const f=await prepareDocFile(dlg.querySelector("#hdFile").files[0]);path=`${p.id}/${crypto.randomUUID()}.${f.ext}`;
            const up=await supabaseClient.storage.from(HR_BUCKET).upload(path,f.blob,{upsert:false,contentType:f.type});if(up.error){path=null;throw up.error;}
            const r=await supabaseClient.rpc("admin_employee_document",{p_id:p.id,p_title:t,p_path:path,p_expires:dlg.querySelector("#hdExp").value||null});if(r.error)throw r.error;toast("Document saved.");fin(true);
          }catch(err){if(path)Promise.resolve(supabaseClient.storage.from(HR_BUCKET).remove([path])).catch(()=>{});hrFail(dlg,err.message);}});});
    }
    byId("hrQ").addEventListener("input",debounce(renderEmployees,150));
    byId("hrShow").addEventListener("change",renderEmployees);
    byId("hrRefresh").addEventListener("click",()=>loadEmployees().catch(err=>toast(err.message,"error")));
    byId("hrList").addEventListener("click",ev=>{const b=ev.target.closest("[data-hr-open]");if(b)openEmployeeFile(b.dataset.hrOpen).catch(err=>toast(err.message,"error"));});
