    // ------------------------------------------------------------------
    // PROFILE PHOTO, EXPORTS (Excel / print-PDF) AND AUDIT LOG VIEWER
    // ------------------------------------------------------------------
    const PHOTO_BUCKET="medfield-profile-photos";
    const photoUrl=path=>supabaseClient.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    function renderAvatar(profile){
      const el=byId("avatar");const name=profile.full_name||profile.email||"M";
      el.textContent=name.trim().charAt(0).toUpperCase();
      if(profile.photo_path&&supabaseClient){const img=new Image();img.alt="";img.onload=()=>{el.textContent="";el.appendChild(img);};img.src=photoUrl(profile.photo_path);}
    }
    function miniAvatar(p){
      return p.photo_path&&supabaseClient?`<img class="mini-avatar" src="${escapeHtml(photoUrl(p.photo_path))}" alt="" loading="lazy">`:`<span class="mini-avatar">${escapeHtml((p.full_name||"?").trim().charAt(0).toUpperCase())}</span>`;
    }
    let pendingPhotoBlob=null,previewObjectUrl=null;
    function showPhotoPreview(url,pending){
      byId("myProfilePhotoPreview").innerHTML=url?`<img src="${escapeHtml(url)}" alt="Profile photo">${pending?'<div class="metric-note">New photo — not saved yet</div>':''}`:'<div class="metric-note">No photo yet</div>';
      byId("removeMyPhotoButton").classList.toggle("hidden",!currentProfile?.photo_path||pending);
    }
    async function prepareProfilePhoto(file){
      if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPG, PNG or WEBP image.");
      if(file.size>20*1024*1024)throw new Error(`This photo is ${(file.size/1048576).toFixed(1)} MB. Please choose one under 20 MB.`);
      let bmp;try{bmp=await createImageBitmap(file,{imageOrientation:"from-image"});}catch(_){throw new Error("This image could not be read. Try another photo.");}
      const size=512,side=Math.min(bmp.width,bmp.height),sx=(bmp.width-side)/2,sy=(bmp.height-side)/2;
      const c=document.createElement("canvas");c.width=c.height=size;c.getContext("2d").drawImage(bmp,sx,sy,side,side,0,0,size,size);if(bmp.close)bmp.close();
      const toBlob=(type,q)=>new Promise(res=>c.toBlob(b=>res(b),type,q));
      let blob=await toBlob("image/webp",0.85);if(!blob||blob.type!=="image/webp")blob=await toBlob("image/jpeg",0.88);
      if(!blob)throw new Error("This image could not be processed. Try another photo.");
      return blob;
    }
    byId("myProfilePhoto").addEventListener("change",async()=>{
      const file=byId("myProfilePhoto").files[0];pendingPhotoBlob=null;const current=currentProfile.photo_path?photoUrl(currentProfile.photo_path):null;
      if(!file){showPhotoPreview(current,false);return;}
      try{const blob=await prepareProfilePhoto(file);pendingPhotoBlob=blob;if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=URL.createObjectURL(blob);showPhotoPreview(previewObjectUrl,true);}
      catch(err){byId("myProfilePhoto").value="";showProfileMessage(err.message,"error");showPhotoPreview(current,false);}
    });
    byId("removeMyPhotoButton").addEventListener("click",async e=>{
      const b=e.currentTarget;if(!currentProfile.photo_path||!await askConfirm("Remove your profile photo?","","Remove",true))return;setButtonBusy(b,true,"Removing…");
      try{const old=currentProfile.photo_path;const {error}=await supabaseClient.from("profiles").update({photo_path:null}).eq("id",currentProfile.id);if(error)throw error;
        Promise.resolve(supabaseClient.storage.from(PHOTO_BUCKET).remove([old])).catch(()=>{});currentProfile={...currentProfile,photo_path:null};pendingPhotoBlob=null;byId("myProfilePhoto").value="";await loadMyProfile();showProfileMessage("Profile photo removed.");}
      catch(err){showProfileMessage(err.message,"error");}finally{setButtonBusy(b,false);}
    });

    async function collectExportData(){
      const f=byId("analyticsFrom").value,t=byId("analyticsTo").value;if(!f||!t||f>t)throw new Error("Choose a valid date range.");
      const [reports,visits,people,locations,sum]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("daily_reports").select("id,member_id,visit_date,status").gte("visit_date",f).lte("visit_date",t).order("visit_date").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("visits").select("id,daily_report_id,member_id,visit_date,visit_type,doctor_name_snapshot,specialty_snapshot,pharmacy_name,location_id,notes").gte("visit_date",f).lte("visit_date",t).order("visit_date").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,full_name,member_code").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("locations").select("id,name").order("id")),
        supabaseClient.rpc("analytics_summary",{p_from:f,p_to:t})
      ]);
      if(sum.error)throw sum.error;
      return {f,t,reports,visits,people:new Map(people.map(p=>[p.id,p])),locs:new Map(locations.map(l=>[l.id,l.name])),sum:sum.data};
    }
    async function exportAnalyticsExcel(){
      const btn=byId("exportExcelButton");setButtonBusy(btn,true,"Preparing…");
      try{
        await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        const d=await collectExportData(),a=d.sum;const wb=XLSX.utils.book_new();if(getLang()==="ar")wb.Workbook={Views:[{RTL:true}]};
        const add=(name,rows,widths)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=widths.map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,ws,name);};
        add("Summary",[["Period",`${d.f} to ${d.t}`],["Doctor visits (incl. credits)",Number(a.doctor_visits)],["Pharmacy visits",Number(a.pharmacy_visits)],["Reports total",Number(a.reports_total)],["Reports submitted",Number(a.reports_submitted)],["Reports that met the target",Number(a.reports_target)]],[34,26]);
        add("Members",[["Member","Code","Reports","Doctor visits","Pharmacy visits","Submitted"],...(a.members||[]).map(m=>[m.name||"Member",m.code||"",Number(m.reports),Number(m.doctors),Number(m.pharmacies),Number(m.submitted)])],[28,14,10,14,16,12]);
        add("Daily",[["Date","Doctor visits"],...(a.daily||[]).map(x=>[x.date,Number(x.doctors)])],[14,14]);
        add("Visits",[["Date","Member","Code","Type","Name","Specialty","Location","Notes"],...d.visits.map(v=>{const p=d.people.get(v.member_id);return [v.visit_date,p?.full_name||"Member",p?.member_code||"",v.visit_type,v.doctor_name_snapshot||v.pharmacy_name||"",v.specialty_snapshot||"",d.locs.get(v.location_id)||"",v.notes||""];})],[12,26,12,10,28,20,22,40]);
        XLSX.writeFile(wb,`medfield-analytics-${d.f}-to-${d.t}.xlsx`);
        showAnalyticsMessage(`Excel file prepared: ${d.visits.length} visit row(s).`);
      }catch(err){showAnalyticsMessage(err.message,"error");}finally{setButtonBusy(btn,false);}
    }
    const REPORT_LABELS={en:{title:"Zyara — Field activity report",period:"Period",generated:"Generated",doctors:"Doctor visits",pharm:"Pharmacy visits",rep:"Reports submitted",rate:"Reports that met the target",daily:"Daily doctor visits",members:"Member performance",member:"Member",code:"Code",reports:"Reports",submitted:"Submitted",date:"Date"},ar:{title:"زيارة — تقرير النشاط الميداني",period:"الفترة",generated:"تاريخ الإنشاء",doctors:"زيارات الأطباء",pharm:"زيارات الصيدليات",rep:"التقارير المرسلة",rate:"التقارير التي حققت الهدف",daily:"زيارات الأطباء اليومية",members:"أداء الأعضاء",member:"العضو",code:"الرمز",reports:"التقارير",submitted:"المرسلة",date:"التاريخ"}};
    async function printAnalyticsReport(){
      const btn=byId("printAnalyticsButton");setButtonBusy(btn,true,"Preparing…");
      try{
        const f=byId("analyticsFrom").value,t=byId("analyticsTo").value;if(!f||!t||f>t)throw new Error("Choose a valid date range.");
        const {data:a,error}=await supabaseClient.rpc("analytics_summary",{p_from:f,p_to:t});if(error)throw error;
        const ar=getLang()==="ar",L=REPORT_LABELS[ar?"ar":"en"],done=Number(a.reports_submitted),rate=done?Math.round(Number(a.reports_target)/done*100)+"%":"—";
        const css=`body{font:13px/1.5 ${ar?"Tahoma,":""}Arial,sans-serif;color:#172b40;margin:24px}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px}.meta{color:#607286;margin-bottom:14px}.kpis{display:flex;gap:10px;flex-wrap:wrap}.kpi{border:1px solid #d9e2ea;border-radius:8px;padding:10px 14px;min-width:130px}.kpi b{display:block;font-size:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9e2ea;padding:6px 8px;text-align:${ar?"right":"left"}}th{background:#f2f6f9}@media print{body{margin:0}}`;
        const kpi=(n,l)=>`<div class="kpi"><b>${escapeHtml(n)}</b>${escapeHtml(l)}</div>`;
        const html=`<!doctype html><html lang="${ar?"ar":"en"}" dir="${ar?"rtl":"ltr"}"><head><meta charset="utf-8"><title>${escapeHtml(L.title)}</title><style>${css}</style></head><body><h1>${escapeHtml(L.title)}</h1><div class="meta">${escapeHtml(L.period)}: ${escapeHtml(f)} → ${escapeHtml(t)} · ${escapeHtml(L.generated)}: ${escapeHtml(todayISO())}</div><div class="kpis">${kpi(Number(a.doctor_visits),L.doctors)}${kpi(Number(a.pharmacy_visits),L.pharm)}${kpi(done,L.rep)}${kpi(rate,L.rate)}</div><h2>${escapeHtml(L.daily)}</h2><table><thead><tr><th>${escapeHtml(L.date)}</th><th>${escapeHtml(L.doctors)}</th></tr></thead><tbody>${(a.daily||[]).map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${Number(x.doctors)}</td></tr>`).join("")}</tbody></table><h2>${escapeHtml(L.members)}</h2><table><thead><tr><th>${escapeHtml(L.member)}</th><th>${escapeHtml(L.code)}</th><th>${escapeHtml(L.reports)}</th><th>${escapeHtml(L.doctors)}</th><th>${escapeHtml(L.pharm)}</th><th>${escapeHtml(L.submitted)}</th></tr></thead><tbody>${(a.members||[]).map(m=>`<tr><td>${escapeHtml(m.name||"—")}</td><td>${escapeHtml(m.code||"—")}</td><td>${Number(m.reports)}</td><td>${Number(m.doctors)}</td><td>${Number(m.pharmacies)}</td><td>${Number(m.submitted)}</td></tr>`).join("")}</tbody></table></body></html>`;
        const frame=document.createElement("iframe");frame.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";document.body.appendChild(frame);
        frame.onload=()=>{try{frame.contentWindow.focus();frame.contentWindow.print();}catch(e){showAnalyticsMessage(e.message,"error");}setTimeout(()=>frame.remove(),60000);};
        frame.srcdoc=html;window.__lastReportHtml=html;
      }catch(err){showAnalyticsMessage(err.message,"error");}finally{setButtonBusy(btn,false);}
    }
    byId("exportExcelButton").addEventListener("click",exportAnalyticsExcel);
    byId("printAnalyticsButton").addEventListener("click",printAnalyticsReport);

    let auditPage=0,auditTotal=0;const AUDIT_SIZE=50,auditTables=new Set();
    function showAuditMessage(message,type="success"){toast(message,type);}
    let auditWhoIds=null;const UUID_RX=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,NO_MATCH_ID="00000000-0000-0000-0000-000000000000";
    async function resolveAuditWho(){
      const v=(byId("auditWho")?.value||"").trim();if(!v){auditWhoIds=null;return;}
      if(UUID_RX.test(v)){auditWhoIds=[v.toLowerCase()];return;}
      const safe=v.replace(/[%_,()*\\]/g,"").slice(0,60);if(!safe){auditWhoIds=[NO_MATCH_ID];return;}
      const {data,error}=await supabaseClient.from("profiles").select("id").or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%`).limit(25);
      if(error)throw error;auditWhoIds=(data||[]).map(p=>p.id);if(!auditWhoIds.length)auditWhoIds=[NO_MATCH_ID];
    }
    function auditFilters(q){
      const f=byId("auditFrom").value,t=byId("auditTo").value,act=byId("auditAction").value.trim(),tbl=byId("auditTable").value.trim();
      if(f)q=q.gte("created_at",`${f}T00:00:00+03:00`);if(t)q=q.lte("created_at",`${t}T23:59:59.999+03:00`);
      if(act)q=q.ilike("action",`%${act.replace(/[%_]/g,"")}%`);if(tbl)q=q.eq("table_name",tbl);if(auditWhoIds){const l=auditWhoIds.join(",");q=q.or(`actor_id.in.(${l}),record_id.in.(${l})`);}return q;
    }
    const auditCols="id,actor_id,action,table_name,record_id,reason,old_values,new_values,created_at";
    const AUDIT_UUID_RX=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;let auditNames=new Map();
    const fmtAuditVal=v=>{if(v===null||v===undefined)return "—";let s=typeof v==="object"?JSON.stringify(v):String(v);s=s.replace(AUDIT_UUID_RX,id=>auditNames.get(id.toLowerCase())||id.slice(0,8)+"…");return s.length>90?s.slice(0,90)+"…":s;};
    async function loadAuditNames(rows){
      const ids=new Set();rows.forEach(r=>{(JSON.stringify(r.old_values||{})+JSON.stringify(r.new_values||{})).replace(AUDIT_UUID_RX,m=>{ids.add(m.toLowerCase());return m;});});
      auditNames=new Map();if(!ids.size)return;
      const list=[...ids].slice(0,150);
      await Promise.all([["profiles","full_name"],["doctors","full_name"],["teams","name"],["locations","name"],["doctor_classifications","name"],["sample_products","name"]].map(async([t,c])=>{
        try{const {data,error}=await supabaseClient.from(t).select(`id,${c}`).in("id",list);if(!error)(data||[]).forEach(x=>{if(x[c])auditNames.set(String(x.id).toLowerCase(),x[c]);});}catch(_){}
      }));
    }
    function isLowStock(qty,min){return Number(min)>0&&Number(qty)<=Number(min);}
    function auditChanges(o,n){
      const oo=o||{},nn=n||{};const keys=[...new Set([...Object.keys(oo),...Object.keys(nn)])].filter(k=>k!=="updated_at"&&JSON.stringify(oo[k])!==JSON.stringify(nn[k]));
      if(!keys.length)return "—";
      return keys.slice(0,6).map(k=>`<div><strong>${escapeHtml(k)}</strong>: ${escapeHtml(fmtAuditVal(oo[k]))} → ${escapeHtml(fmtAuditVal(nn[k]))}</div>`).join("")+(keys.length>6?`<div class="metric-note">+${keys.length-6} more</div>`:"");
    }
    const auditTime=iso=>new Date(iso).toLocaleString([],{timeZone:DAMASCUS_TZ});
    async function auditActorNames(rows){
      const ids=[...new Set(rows.map(r=>r.actor_id).filter(Boolean))];if(!ids.length)return new Map();
      const {data}=await supabaseClient.from("profiles").select("id,full_name").in("id",ids);return new Map((data||[]).map(p=>[p.id,p.full_name]));
    }
    async function loadAppErrors(){
      const host=byId("appErrors");if(!host||currentProfile?.role!=="platform_admin")return;
      const r=await supabaseClient.rpc("admin_client_errors");
      if(r.error){host.innerHTML=`<div class="admin-empty">${escapeHtml(r.error.message)}</div>`;return;}
      const rows=Array.isArray(r.data)?r.data:[],e=escapeHtml,bits=x=>[x.page&&T(({overview:"Overview",visits:"Visits",plan:"Visit plan",doctors:"Doctors",inventory:"Inventory",tasks:"Tasks",gifts:"Gifts",finance:"Finance",schedule:"Team schedule",dayoff:"Days off & requests",teams:"Teams & people",profile:"My profile",notifications:"Notifications"})[x.page]||x.page),x.device].filter(Boolean).map(e).join(ttSep());
      host.innerHTML=!rows.length?'<div class="admin-empty">Nothing has broken on anyone\'s phone.</div>':`<ul class="setup-list">${rows.map(x=>`<li data-record="${e(x.id)}"><div class="setup-t"><strong dir="ltr" style="overflow-wrap:anywhere;display:block;text-align:start">${e(x.message)}</strong><div class="fine">${bits(x)}</div><div class="fine"><bdi>${Number(x.hits)}</bdi> <span>times</span>${ttSep()}<bdi dir="ltr">${e(fmtStamp(x.last_at))}</bdi>${ttSep()}${(x.people||[]).slice(0,4).map(n=>`<bdi>${e(n)}</bdi>`).join(ttSep())}${(x.people||[]).length>4?` <span dir="ltr">+${x.people.length-4}</span>`:""}</div>${x.place?`<div class="fine" dir="ltr" style="text-align:start"><code>${e(x.place)} · ${e(x.version||"")}</code></div>`:""}</div><div class="setup-a"><button type="button" class="action-btn secondary" data-err-fixed="${e(x.id)}">Mark as solved</button></div></li>`).join("")}</ul>`;
    }
    byId("appErrors").addEventListener("click",async ev=>{const b=ev.target.closest("[data-err-fixed]");if(!b)return;setButtonBusy(b,true,"Saving…");
      const r=await supabaseClient.rpc("admin_client_error_fixed",{p_id:b.dataset.errFixed});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Marked as solved. You are told if it happens again in a newer version.");loadAppErrors().catch(()=>null);});
    async function loadAuditLog(page=0){
      if(currentProfile?.role!=="platform_admin")return;auditPage=Math.max(0,page);if(!page)loadAppErrors().catch(()=>null);
      byId("auditTableWrap").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading audit log…</span><i></i><i></i><i></i></div>';
      await resolveAuditWho();
      const {data,error,count}=await auditFilters(supabaseClient.from("audit_logs").select(auditCols,{count:"exact"}).order("created_at",{ascending:false}).order("id",{ascending:false})).range(auditPage*AUDIT_SIZE,auditPage*AUDIT_SIZE+AUDIT_SIZE-1);
      if(error)throw error;const rows=data||[];auditTotal=count??rows.length;const names=await auditActorNames(rows);await loadAuditNames(rows);
      rows.forEach(r=>auditTables.add(r.table_name));byId("auditTableList").innerHTML=[...auditTables].sort().map(t=>`<option value="${escapeHtml(t)}">`).join("");
      byId("auditTableWrap").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Table</th><th>Changes</th><th>Reason</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(auditTime(r.created_at))}</td><td>${escapeHtml(names.get(r.actor_id)||(r.actor_id?"Unknown user":"System"))}</td><td>${escapeHtml(String(r.action||"").replaceAll("_"," "))}</td><td>${escapeHtml(r.table_name||"—")}</td><td>${auditChanges(r.old_values,r.new_values)}</td><td>${escapeHtml(r.reason||"—")}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No audit entries match these filters.</div>';
      const from=rows.length?auditPage*AUDIT_SIZE+1:0,to=auditPage*AUDIT_SIZE+rows.length;
      byId("auditPageInfo").textContent=`Showing ${from}–${to} of ${auditTotal}`;
      byId("auditNewerButton").disabled=auditPage===0;byId("auditOlderButton").disabled=to>=auditTotal;
    }
    async function exportAuditExcel(){
      const btn=byId("auditExportButton");setButtonBusy(btn,true,"Preparing…");
      try{
        await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        await resolveAuditWho();
        const rows=(await fetchAllStage8Rows(()=>auditFilters(supabaseClient.from("audit_logs").select(auditCols).order("created_at",{ascending:false}).order("id",{ascending:false})))).slice(0,20000);
        const names=await auditActorNames(rows);
        const ws=XLSX.utils.aoa_to_sheet([["Time","Who","Action","Table","Record","Reason","Old values","New values"],...rows.map(r=>[auditTime(r.created_at),names.get(r.actor_id)||(r.actor_id?"Unknown user":"System"),r.action||"",r.table_name||"",r.record_id||"",r.reason||"",r.old_values?JSON.stringify(r.old_values):"",r.new_values?JSON.stringify(r.new_values):""])]);
        ws["!cols"]=[22,26,28,22,38,30,50,50].map(w=>({wch:w}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Audit log");XLSX.writeFile(wb,`medfield-audit-log-${todayISO()}.xlsx`);
        showAuditMessage(`Exported ${rows.length} audit entr${rows.length===1?"y":"ies"}.`);
      }catch(err){showAuditMessage(err.message,"error");}finally{setButtonBusy(btn,false);}
    }
    byId("auditApplyButton").addEventListener("click",()=>loadAuditLog(0).catch(e=>showAuditMessage(e.message,"error")));
    byId("auditNewerButton").addEventListener("click",()=>loadAuditLog(auditPage-1).catch(e=>showAuditMessage(e.message,"error")));
    byId("auditOlderButton").addEventListener("click",()=>loadAuditLog(auditPage+1).catch(e=>showAuditMessage(e.message,"error")));
    byId("auditExportButton").addEventListener("click",exportAuditExcel);


    // ---- Phase H: paging, empty states, remembered filters, table export ----
    const NOTIF_LABELS={security_alert:"Security alert",app_error:"App error",backup_missing:"Backup problem",day_off_cancelled:"Leave cancelled",day_off_note:"Doctor's note",hr_reminder:"Employee file reminder",missing_reports:"Reports not submitted",double_report_submitted:"Double visit report",double_report_reminder:"Double visit report",product_distributor_list:"Distributor list",field_status:"Field status",national_holiday:"National holiday",daily_report_submitted:"Daily report submitted",day_off_decision:"Leave decision",day_off_request:"Leave request",gift_decision:"Gift decision",gift_for_admin:"Gift awaiting approval",gift_request:"Gift request",locations_changed:"Locations changed",meeting_changed:"Meeting changed",report_reminder:"Report reminder",task_assigned:"Task assigned",task_done:"Task done",task_cancelled:"Task cancelled",doctor_rejected:"Doctor not approved",gift_cancelled:"Gift request cancelled",doctor_edit_request:"Doctor change request",doctor_edit_decision:"Doctor change decision",daily_report_alert:"Daily report alert",daily_report_late:"Late report",daily_report_late_decision:"Late report decision",daily_report_review:"Daily report reviewed",late_entry_request:"Late entry request",late_entry_decision:"Late entry decision",day_exception_request:"Day exception request",day_exception_decision:"Day exception decision",member_registration_pending:"Registration pending",member_registration_approved:"Registration approved",member_registration_rejected:"Registration rejected",doctor_pending_approval:"Doctor awaiting approval",doctor_approved:"Doctor approved",account_activated:"Account activated",supervisor_permission_granted:"Permission granted",supervisor_permission_revoked:"Permission revoked",pending_reminder:"Pending reminder"};
    function notifTypeLabel(t){t=t||"update";if(NOTIF_LABELS[t])return NOTIF_LABELS[t];const x=t.replaceAll("_"," ");return x.charAt(0).toUpperCase()+x.slice(1);}
    function fmtStamp(iso){const d=new Date(iso);if(isNaN(d))return "";const p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
    const PAGE_STEP=50,listLimits={},listSig={},listRender={};
    function limitRows(key,rows,sig,render){if(listSig[key]!==sig){listSig[key]=sig;listLimits[key]=PAGE_STEP;}listRender[key]=render;return rows.slice(0,listLimits[key]||PAGE_STEP);}
    function moreBar(key,total){const n=Math.min(listLimits[key]||PAGE_STEP,total);return total>n?`<div class="loadmore"><span>Showing ${n} of ${total}</span><button type="button" class="action-btn secondary" data-more="${escapeHtml(key)}">Show more</button></div>`:"";}
    function emptyAction(msg,label,go){return `<div class="admin-empty">${escapeHtml(msg)}${label?`<div class="empty-next"><button type="button" class="action-btn secondary" data-go="${escapeHtml(go)}">${escapeHtml(label)}</button></div>`:""}</div>`;}
    document.addEventListener("click",e=>{
      const more=e.target.closest("[data-more]");
      if(more){const k=more.dataset.more;listLimits[k]=(listLimits[k]||PAGE_STEP)+PAGE_STEP;if(listRender[k])listRender[k]();return;}
      const go=e.target.closest("[data-go]");if(!go)return;
      const [kind,arg]=go.dataset.go.split(":");
      if(kind==="clear"){const el=byId(arg);if(el){el.value="";el.dispatchEvent(new Event("input",{bubbles:true}));el.focus();}}
      else if(kind==="focus"){const el=byId(arg);if(el){el.scrollIntoView({block:"center"});el.focus();}}
      else if(kind==="sub"){const [pg,key,field]=arg.split("/");subState[pg]=key;showSub(pg,key);const el=field&&byId(field);if(el){el.scrollIntoView({block:"center"});el.focus();}}
      else if(kind==="page"){document.querySelector(`#navigation [data-page="${arg}"]`)?.click();}
    });
    const FILTER_IDS=["notificationFilter","taskMineFilter","giftAllFilter","giftMineFilter","auditAction","auditTable"];
    const filterStoreKey=id=>`medfield_filter_${id}_${currentProfile?.id}`;
    function restoreFilters(){
      if(!currentProfile)return;
      FILTER_IDS.forEach(id=>{const el=byId(id);if(!el)return;let v=null;try{v=localStorage.getItem(filterStoreKey(id));}catch(_){}
        if(v===null)return;if(el.tagName==="SELECT"&&![...el.options].some(o=>o.value===v))return;el.value=v;});
    }
    FILTER_IDS.forEach(id=>{const el=byId(id);if(!el)return;el.addEventListener(el.tagName==="SELECT"?"change":"input",()=>{if(!currentProfile)return;try{localStorage.setItem(filterStoreKey(id),el.value);}catch(_){}});});
    function tableMatrix(host){
      const t=host.querySelector("table");if(!t)return null;
      const rows=[...t.querySelectorAll("tr")].map(tr=>[...tr.children].map(c=>{const k=c.cloneNode(true);k.querySelectorAll("button,select,input,.metric-note,.mini-avatar").forEach(x=>x.remove());k.querySelectorAll("div,br,span.status-tag").forEach(x=>x.prepend(" "));return k.textContent.replace(/\s+/g," ").trim();}));
      if(rows.length<2)return null;
      const keep=rows[0].map((_,i)=>i===0||rows.slice(1).some(r=>(r[i]||"")!==""));
      return rows.map(r=>r.filter((_,i)=>keep[i]));
    }
    // Day-off records are paged on the server, so an export asks for every page.
    async function fetchAllDayOff(){
      const loc=x=>getLang()==="ar"?trAr(x):x,when=byId("dayOffWhen").value||"upcoming",q=byId("dayOffSearch").value.trim();
      const mine=currentProfile.role==="member"||(currentProfile.role==="supervisor"&&byId("leaveMine").checked),out=[["Person","Leave","First day","Last day","Days","Status","Reason","Review note"].map(loc)];
      for(let off=0;;off+=50){
        const r=await supabaseClient.rpc("leave_page",{p_kind:mine?"mine":"all",p_when:when,p_search:q,p_offset:off,p_limit:50});if(r.error)throw r.error;
        const rows=r.data?.rows||[];rows.forEach(x=>out.push([x.person,lvName(x),x.from,x.to,x.days,loc((LV_STATUS[x.status]||["",x.status])[1]),x.reason||"",x.review_note||""]));
        if(!rows.length||off+50>=Number(r.data?.total||0))break;
      }
      return out.length>1?out:null;
    }
    async function exportTable(cfg,fmt){
      const host=byId(cfg.host);if(!host)return;
      const prevLimit=cfg.key?listLimits[cfg.key]:null;
      if(cfg.key&&listRender[cfg.key]){listLimits[cfg.key]=1e9;listRender[cfg.key]();}
      let m;
      if(cfg.fetchAll){try{m=await cfg.fetchAll();}catch(err){toast(err.message,"error");return;}
        if(fmt==="print"&&m){host.innerHTML=`<table class="admin-table"><thead><tr>${m[0].map(h=>`<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${m.slice(1).map(r=>`<tr>${r.map(v=>`<td>${escapeHtml(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;}}
      else m=tableMatrix(host);
      if(cfg.key&&listRender[cfg.key]){listLimits[cfg.key]=prevLimit||PAGE_STEP;listRender[cfg.key]();}
      if(!m){toast("There is nothing to export.","error");return;}
      const base=`medfield-${cfg.name}-${todayISO()}`;
      if(fmt==="csv"){
        const csv="﻿"+m.map(r=>r.map(v=>'"'+csvSafe(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
        const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"})),a=document.createElement("a");a.href=url;a.download=base+".csv";a.click();URL.revokeObjectURL(url);
      }else if(fmt==="xlsx"){
        await ensureXLSX();if(!window.XLSX){toast("The spreadsheet library did not load. Check your connection and try again.","error");return;}
        const ws=XLSX.utils.aoa_to_sheet(m.map((r,i)=>i?r.map(csvSafe):r));const wb=XLSX.utils.book_new();if(getLang()==="ar")wb.Workbook={Views:[{RTL:true}]};
        XLSX.utils.book_append_sheet(wb,ws,cfg.name.slice(0,31));XLSX.writeFile(wb,base+".xlsx");
      }else{
        if(cfg.key&&listRender[cfg.key]){listLimits[cfg.key]=1e9;listRender[cfg.key]();}
        document.body.classList.add("print-one");host.classList.add("print-target");
        const done=()=>{document.body.classList.remove("print-one");host.classList.remove("print-target");if(cfg.fetchAll)loadDayOffCalendar(currentProfile?.role==="member").catch(()=>{});window.removeEventListener("afterprint",done);if(cfg.key&&listRender[cfg.key]){listLimits[cfg.key]=prevLimit||PAGE_STEP;listRender[cfg.key]();}};
        window.addEventListener("afterprint",done);try{window.print();}catch(_){done();}
      }
    }
    const EXPORT_TABLES=[{host:"wkTable",name:"weekly-summary"},{host:"peopleTable",key:"people",name:"people"},{host:"doctorDirectoryTable",key:"doctors",name:"doctors"},{host:"sampleCatalogueTable",key:"catalogue",name:"sample-stock"},{host:"doctorAssignmentsTable",key:"assignments",name:"location-assignments"},{host:"inventoryHistoryTable",name:"inventory-history"},{host:"teamsTable",name:"teams"},{host:"permissionGrantTable",name:"authority-grants"},{host:"memberInventoryTable",name:"my-inventory"},{host:"scheduleHistoryTable",name:"schedule-changes"},{host:"dayOffCalendarTable",name:"days-off",fetchAll:fetchAllDayOff}];
    function setupExportBars(){
      EXPORT_TABLES.forEach(cfg=>{const host=byId(cfg.host);if(!host||host.previousElementSibling?.classList.contains("exportbar"))return;
        host.insertAdjacentHTML("beforebegin",`<div class="exportbar" data-export-for="${cfg.host}"><button type="button" class="action-btn secondary" data-export="csv">Export CSV</button><button type="button" class="action-btn secondary" data-export="xlsx">Export Excel</button><button type="button" class="action-btn secondary" data-export="print">Print / PDF</button></div>`);
        host.previousElementSibling.addEventListener("click",e=>{const b=e.target.closest("[data-export]");if(b)exportTable(cfg,b.dataset.export);});});
    }
    setupExportBars();
