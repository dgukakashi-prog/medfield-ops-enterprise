    // ------------------------------------------------------------------
    // OFFLINE SUPPORT: cached reference data, offline visit queue, background sync
    // ------------------------------------------------------------------
    function isNetworkError(err){const m=String(err?.message||err||"");return !navigator.onLine||err instanceof TypeError||/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(m);}
    const lsGet=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
    const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(_){return false;}};
    const queueKey=()=>`medfield_offline_queue_${currentProfile?.id}`;
    const refKey=()=>`medfield_ref_${currentProfile?.id}`;
    function loadQueue(){try{return JSON.parse(lsGet(queueKey())||"[]");}catch(_){return [];}}
    function saveQueue(q){if(!lsSet(queueKey(),JSON.stringify(q)))throw new Error("This device could not store the offline entry (storage is full or blocked).");}
    function saveRefCache(){lsSet(refKey(),JSON.stringify({doctors:visitData.doctors,locations:visitData.locations,products:visitData.products,savedAt:Date.now()}));}
    function cacheProfile(p){lsSet(`medfield_profile_${p.id}`,JSON.stringify(p));}
    function readCachedProfile(id){try{return JSON.parse(lsGet(`medfield_profile_${id}`)||"null");}catch(_){return null;}}
    function updateOfflineBanner(){
      const el=byId("offlineBanner");const n=currentProfile?.role==="member"?loadQueue().length:0;
      if(!navigator.onLine){el.textContent="You are offline. Visits are saved on this device and will sync automatically.";el.classList.remove("hidden");}
      else if(n>0){el.textContent=`${n} visit(s) waiting to sync`;el.classList.remove("hidden");}
      else el.classList.add("hidden");
      setNavBadge("visits",n);
    }
    function loadVisitsOffline(){
      let c=null;try{c=JSON.parse(lsGet(refKey())||"null");}catch(_){}
      if(!c){showVisitsMessage("You are offline and no saved doctor list is available on this device yet. Open this page once while online first.","warning");return false;}
      visitData.doctors=c.doctors||[];visitData.locations=c.locations||[];visitData.products=c.products||[];visitData.report=null;visitData.visits=[];visitData.visitSamples=[];
      fillVisitPickers();fillSampleOptions();
      if(!byId("visitReportDate").value)byId("visitReportDate").value=todayISO();
      byId("visitDateLabel").textContent=byId("visitReportDate").value;
      byId("visitEntryForm").classList.remove("hidden");byId("submitVisitReportButton").disabled=true;
      byId("visitReportStatus").textContent="Offline mode: new visits are saved on this device and sync automatically when you are back online. Submit the daily report after syncing.";
      byId("dailyVisitRows").innerHTML='<div class="admin-empty">Saved visits appear below under Waiting to sync.</div>';
      renderOfflineQueue();return true;
    }
    function renderOfflineQueue(){
      const box=byId("offlineQueueBox");updateOfflineBanner();if(currentProfile?.role==="member")fillSampleOptions();
      if(currentProfile?.role!=="member"){box.classList.add("hidden");return;}
      const q=loadQueue();if(!q.length){box.classList.add("hidden");box.innerHTML="";return;}
      box.classList.remove("hidden");
      box.innerHTML=`<div class="sectionhead"><h2>Waiting to sync</h2><button class="action-btn secondary" type="button" id="syncNowButton">Sync now</button></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Date</th><th>Type</th><th>Name</th><th>Status</th><th>Action</th></tr></thead><tbody>${q.map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.type)}</td><td>${escapeHtml(x.label||"—")}</td><td>${x.fatal?`<span class="status-tag suspended">Failed</span><div class="metric-note">${escapeHtml(x.error||"")}</div>`:'<span class="status-tag pending">Waiting</span>'}</td><td>${x.fatal?`<button class="action-btn secondary" data-q-retry="${escapeHtml(x.cid)}">Retry</button> `:""}<button class="action-btn danger" data-q-discard="${escapeHtml(x.cid)}">Discard</button></td></tr>`).join("")}</tbody></table></div>`;
    }
    function queueVisitFromForm(cid){
      if(currentProfile?.role!=="member")return;
      const type=byId("visitType").value,date=byId("visitReportDate").value||todayISO();
      const doctorId=type==="doctor"?byId("visitDoctor").value:null,pharm=type==="pharmacy"?byId("visitPharmacy").value.trim():null;
      const bad=m=>showVisitsMessage(m,"error");
      if(date>todayISO()||date<shiftISO(todayISO(),-1))return bad("You can enter visits for today or yesterday only");
      if(new Date(date+"T12:00:00").getDay()===5)return bad("Friday is the weekly holiday");
      if(type==="doctor"&&!doctorId)return bad("Select a doctor from your assigned list");
      if(type==="pharmacy"&&!pharm)return bad("Enter a pharmacy name");
      const product=byId("visitSampleProduct").value,qty=Number(byId("visitSampleQuantity").value);
      if(product&&(!Number.isInteger(qty)||qty<=0))return bad("Enter a valid positive sample quantity.");
      {const av=product?sampleAvailable(product):null;if(av!==null&&qty>av)return bad(`Only ${av} available in your inventory for this sample.`);}
      const q=loadQueue();
      if(type==="doctor"&&q.some(x=>x.date===date&&x.doctorId===doctorId))return bad("This doctor is already recorded in this report");
      if(q.filter(x=>x.date===date).length>=20)return bad("Daily limit of 20 visits reached");
      const doc=visitData.doctors.find(d=>d.id===doctorId);
      q.push({cid:cid||crypto.randomUUID(),date,type,doctorId,label:type==="doctor"?(doc?.full_name||"Doctor"):pharm,specialty:type==="doctor"?(byId("visitSpecialty").value.trim()||doc?.specialty||null):null,pharmacy:pharm,locationId:type==="doctor"?(byId("visitLocation").value||null):null,notes:byId("visitNotes").value.trim()||null,sample:product?{product_id:product,quantity:qty}:null,missing:type==="pharmacy"?mp.picked.slice():[],savedAt:Date.now(),fatal:false,error:null});
      try{saveQueue(q);}catch(err){return bad(err.message);}
      resetVisitFormKeepLocation();renderOfflineQueue();
      showVisitsMessage(navigator.onLine?"Weak connection: visit saved on this device and will sync automatically.":"Offline: visit saved on this device and will sync automatically when you are back online.","warning");
    }
    let syncing=false;
    async function syncOfflineQueue(manual=false){
      if(syncing||!supabaseClient||currentProfile?.role!=="member"||currentProfile.status!=="active")return;
      if(!navigator.onLine){if(manual)showVisitsMessage("Still offline. Your visits will sync when the connection returns.","warning");return;}
      const q=loadQueue().sort((a,b)=>a.date.localeCompare(b.date)||a.savedAt-b.savedAt);
      if(!q.some(x=>!x.fatal))return;
      syncing=true;const reports=new Map();let synced=0,stopped=false;
      try{
        for(const item of q){
          if(item.fatal)continue;
          try{
            let rid=reports.get(item.date);
            if(!rid){const older=item.date<shiftISO(todayISO(),-1);const {data,error}=await supabaseClient.rpc(older?"member_open_approved_late_report":"member_open_daily_report",{p_visit_date:item.date});if(error)throw error;rid=data;reports.set(item.date,rid);}
            const {data:qVid,error}=await supabaseClient.rpc("member_add_visit",{p_daily_report_id:rid,p_visit_type:item.type,p_doctor_id:item.doctorId,p_doctor_name:null,p_specialty:item.specialty,p_pharmacy_name:item.pharmacy,p_location_id:item.locationId,p_notes:item.notes,p_samples:item.sample?[item.sample]:[],p_client_id:item.cid});
            if(error)throw error;
            if(item.missing&&item.missing.length)await saveMissingFor(qVid,item.missing);
            item.done=true;synced++;
          }catch(err){
            if(isNetworkError(err)){stopped=true;break;}
            item.fatal=true;item.error=err.message||String(err);
          }
        }
        saveQueue(q.filter(x=>!x.done));
      }finally{syncing=false;}
      renderOfflineQueue();
      const refused=q.filter(x=>x.fatal&&!x.notified);
      if(refused.length){
        refused.forEach(x=>x.notified=true);saveQueue(q.filter(x=>!x.done));
        const late=refused.find(x=>/supervisor approval|older than yesterday/i.test(String(x.error)));
        if(late&&currentProfile?.role==="member")lateEntryPrompt(late.date);
        else toast(`${refused.length} offline visit(s) could not be saved: ${refused[0].error}`,"error");
      }
      if(synced){showVisitsMessage(`${synced} offline visit(s) synced to the server.`,"success");if(!byId("visitsManagementPage").classList.contains("hidden"))await openOrLoadVisitReport(false);}
      if(stopped&&manual)showVisitsMessage("Connection lost during sync. Remaining visits will retry automatically.","warning");
    }
    byId("offlineQueueBox").addEventListener("click",async e=>{
      const retry=e.target.closest("[data-q-retry]"),del=e.target.closest("[data-q-discard]"),now=e.target.closest("#syncNowButton");
      if(now){syncOfflineQueue(true);return;}
      const q=loadQueue();
      if(retry){saveQueue(q.map(x=>x.cid===retry.dataset.qRetry?{...x,fatal:false,error:null}:x));renderOfflineQueue();syncOfflineQueue(true);}
      else if(del){if(!await askConfirm("Discard this saved visit?","It has not been sent to the server.","Discard",true))return;saveQueue(q.filter(x=>x.cid!==del.dataset.qDiscard));renderOfflineQueue();}
    });
    window.addEventListener("online",()=>{updateOfflineBanner();syncOfflineQueue();});
    window.addEventListener("offline",updateOfflineBanner);
    setInterval(()=>{if(currentProfile?.role==="member"&&navigator.onLine&&loadQueue().length)syncOfflineQueue();},60000);
    if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));}
    updateOfflineBanner();

