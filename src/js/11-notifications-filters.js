    // ------------------------------------------------------------------
    // STAGE 8: NOTIFICATIONS, LIVE DASHBOARD & ANALYTICS
    // ------------------------------------------------------------------
    let stage8Data={reports:[],visits:[],notifications:[],profiles:[]};
    const stage8Today=()=>todayISO();
    const stage8DateOffset=(days)=>shiftISO(todayISO(),days);
    function showAnalyticsMessage(message,type="success"){toast(message,type);}
    function showNotificationMessage(message,type="success"){toast(message,type);}
    function stage8CountDoctors(visits,reports){const byReport=new Map();(visits||[]).forEach(v=>{if(v.visit_type==="doctor")byReport.set(v.daily_report_id,(byReport.get(v.daily_report_id)||0)+1);});(reports||[]).forEach(r=>{byReport.set(r.id,(byReport.get(r.id)||0)+Number(r.credited_doctor_visits||0));});return byReport;}
    async function fetchAllStage8Rows(buildQuery,pageSize=1000){
      const all=[];
      for(let offset=0;;offset+=pageSize){
        const {data,error}=await buildQuery().range(offset,offset+pageSize-1);
        if(error)throw error;
        const page=data||[];all.push(...page);
        if(page.length<pageSize)break;
      }
      return all;
    }
    async function fetchStage8Data(from,to){
      const [reports,visits,profiles]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("daily_reports").select("id,member_id,visit_date,status,is_late,submitted_at,credited_doctor_visits").gte("visit_date",from).lte("visit_date",to).order("visit_date",{ascending:true}).order("id",{ascending:true})),
        fetchAllStage8Rows(()=>supabaseClient.from("visits").select("id,daily_report_id,member_id,visit_date,visit_type").gte("visit_date",from).lte("visit_date",to).order("visit_date",{ascending:true}).order("id",{ascending:true})),
        peopleIndex().then(r=>r.filter(x=>x.status==="active"))
      ]);
      // Each query is paged to completion; RLS still limits results to the signed-in user's access.
      stage8Data.reports=reports;stage8Data.visits=visits;stage8Data.profiles=profiles;
      return stage8Data;
    }
    const NOTIF_PAGE=15,NOTIF_CATS={
      reports:["daily_report_submitted","daily_report_alert","daily_report_late","daily_report_late_decision","daily_report_review","report_reminder","missing_reports","field_status","double_report_submitted","double_report_reminder"],
      requests:["day_off_request","day_off_decision","day_off_cancelled","day_off_note","late_entry_request","late_entry_decision","day_exception_request","day_exception_decision","pending_reminder","rq_question_day_off","rq_reply_day_off","rq_question_late_entry","rq_reply_late_entry","rq_question_late_report","rq_reply_late_report","rq_question_exception","rq_reply_exception","rq_question_doctor_edit","rq_reply_doctor_edit","rq_question_registration","rq_reply_registration"],
      tasks:["task_assigned","task_done","task_cancelled"],
      gifts:["gift_request","gift_decision","gift_for_admin","gift_cancelled","rq_question_gift","rq_reply_gift"],
      schedule:["meeting_changed","national_holiday","locations_changed","doctor_birthday"],announcements:["announcement"],safety:["security_alert","app_error","backup_missing"]};
    let notifPage=0,notifTotal=0;
    function notifQuery(head){
      let q=supabaseClient.from("notifications").select("id,event_type,title,body,related_record_id,created_at,read_at",{count:"exact",head:!!head}).eq("recipient_id",currentProfile.id);
      const f=byId("notificationFilter")?.value||"unread";
      if(f==="unread")q=q.is("read_at",null);else if(f==="read")q=q.not("read_at","is",null);
      const c=byId("notificationCategory")?.value||"";
      if(c==="other")q=q.not("event_type","in","("+Object.values(NOTIF_CATS).flat().join(",")+")");else if(c&&NOTIF_CATS[c])q=q.in("event_type",NOTIF_CATS[c]);
      const t=(byId("notificationSearch")?.value||"").trim().replace(/[%,()*\\]/g," ").trim();
      if(t)q=q.or(`title.ilike.%${t}%,body.ilike.%${t}%`);
      return q;
    }
    async function fetchNotifications(){
      const from=notifPage*NOTIF_PAGE;
      const r=await notifQuery(false).order("created_at",{ascending:false}).order("id",{ascending:false}).range(from,from+NOTIF_PAGE-1);
      if(r.error)throw r.error;
      notifTotal=r.count||0;
      if(!(r.data||[]).length&&notifPage>0){notifPage=Math.max(0,Math.ceil(notifTotal/NOTIF_PAGE)-1);return fetchNotifications();}
      stage8Data.notifications=r.data||[];return stage8Data.notifications;
    }
    async function refreshUnreadBadge(){
      const u=await supabaseClient.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",currentProfile.id).is("read_at",null);
      if(!u.error)setUnreadBadge(Number(u.count||0));
    }
    function renderNotificationPager(){
      const pages=Math.max(1,Math.ceil(notifTotal/NOTIF_PAGE)),from=notifTotal?notifPage*NOTIF_PAGE+1:0,to=Math.min(notifTotal,(notifPage+1)*NOTIF_PAGE);
      byId("notificationPageInfo").textContent=notifTotal?`${from}–${to} of ${notifTotal}`:"";
      byId("notificationPrev").disabled=notifPage<=0;byId("notificationNext").disabled=notifPage>=pages-1;
      byId("notificationPager").classList.toggle("hidden",notifTotal<=NOTIF_PAGE);
    }
    function renderNotificationItems(targetId,items,compact=false){
      const target=byId(targetId);if(!items.length){target.innerHTML='<div class="stage8-empty">No notifications here. Choose “All” to see older ones.</div>';return;}
      target.innerHTML=items.map(n=>`<article class="stage8-notice ${n.read_at?'':'unread'}"><div style="font-size:18px;line-height:1">${n.read_at?'○':'●'}</div><div style="min-width:0;flex:1"><strong>${escapeHtml(n.title||'Notification')}</strong><p>${escapeHtml(n.body||'')}</p><small><span>${escapeHtml(notifTypeLabel(n.event_type))}</span> · <bdi dir="ltr">${fmtStamp(n.created_at)}</bdi></small>${!compact?`<div class="stage8-actions">${!n.read_at?`<button class="action-btn secondary" data-mark-notification="${escapeHtml(n.id)}">Mark as read</button>`:''}${n.related_record_id?`<button class="action-btn secondary" data-open-notification="${escapeHtml(n.id)}">Open related module</button>`:''}</div>`:''}</div></article>`).join('');
    }
    function setUnreadBadge(unread){const bc=byId("bellCount");if(bc){bc.textContent=unread>99?"99+":String(unread);bc.classList.toggle("hidden",unread===0);byId("bellBtn").setAttribute("aria-label",T("Notifications")+(unread?` (${unread})`:""));}const badge=byId("notificationBadge");badge.textContent=unread>99?"99+":String(unread);badge.classList.toggle("hidden",unread===0);byId("dashUnread").textContent=unread.toLocaleString();}
    function updateNotificationBadges(items){setUnreadBadge((items||[]).filter(n=>!n.read_at).length);}
    async function loadNotifications(){
      byId("notificationSearch")?.classList.toggle("hidden",currentProfile.role==="member");
      const items=await fetchNotifications();
      renderNotificationItems("notificationsList",items,false);renderNotificationPager();
      refreshUnreadBadge();
      try{const rc=await supabaseClient.from("notifications").select("id,event_type,title,body,related_record_id,created_at,read_at").eq("recipient_id",currentProfile.id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(4);if(!rc.error)renderNotificationItems("dashboardRecentNotifications",rc.data||[],true);}catch(_){}
    }
    async function openNotificationItem(item){
      const et=item?.event_type||'';
          const rqm=/^rq_(question|reply)_([a-z_]+)$/.exec(et);
          if(rqm&&item?.related_record_id){const k=rqm[2],toReviewer=rqm[1]==="reply";
            const route={gift:toReviewer?"gift_request":"gift_decision",day_off:"day_off_request",late_entry:"late_entry_request",late_report:"daily_report_late",exception:"day_exception_request",doctor_edit:"doctor_edit_request",registration:"member_registration_request"}[k];
            if(route)await openNotificationItem({...item,event_type:route});await rqOpenThread(k,item.related_record_id);return;}
          if(/^daily_report/.test(et)&&item?.related_record_id){await openReportViewer(item.related_record_id);return;}
          if(et==='double_report_submitted'&&item?.related_record_id){await openAssessmentById(item.related_record_id);return;}
          if(et==='double_report_reminder'&&item?.related_record_id){goPage('visits',['visits','attend']);await openDoubleReport(item.related_record_id);return;}
          if(et==='day_exception_decision')subState.visits='attend';
          if(et==='missing_reports'){subState.coaching='reporting';document.querySelector('[data-page="coaching"]')?.click();return;}if(/^product_/.test(et))subState.inventory='cards';if(et==='product_distributor_list'&&item?.related_record_id){tp.wantDist=item.related_record_id;tp.rows=null;document.querySelector('[data-page="inventory"]').click();return;}if(et==='announcement'){subState.notifications='ann';showSub('notifications');loadAnnouncements().catch(()=>null);return;}if(et==='doctor_birthday'){if(canPersonal()&&item?.related_record_id){const nm=(doctorData.doctors||[]).find(d=>d.id===item.related_record_id)?.full_name||'';subState.doctors='birthdays';document.querySelector('[data-page="doctors"]').click();openDoctorPersonal(item.related_record_id,nm);return;}subState.doctors='browse';}
          const destination=/^(security_alert|app_error)$/.test(et)?'audit':et==='backup_missing'?'overview':/^plan_(reminder|changed)$/.test(et)?'plan':/^(plan_missing|staff_note)$/.test(et)?'overview':/^product_/.test(et)?'inventory':/^task_/.test(et)?'tasks':/^gift_/.test(et)?'gifts':/^(meeting_changed|supervisor_permission)/.test(et)?'schedule':/^(locations_changed|doctor_)/.test(et)?'doctors':/^member_registration/.test(et)?'approvals':et==='account_activated'||et==='national_holiday'?'overview':et==='hr_reminder'?'teams':/day_off|pending_reminder/.test(et)||(currentProfile?.role!=='member'&&/^(late_entry|day_exception)_request$/.test(et))?'dayoff':'visits';
          if(destination==='teams')subState.teams='hr';if(destination==='dayoff')subState.dayoff='requests';
          if(destination==='doctors')subState.doctors=/^doctor_(edit_request|pending_approval)$/.test(et)&&currentProfile?.role==='platform_admin'?'pending':'browse';
          if(destination==='tasks'){subState.tasks=et==='task_done'?'sent':'mine';byId("taskMineFilter").value="all";byId("taskSentFilter").value="all";byId("taskMineSearch").value="";byId("taskSentSearch").value="";taskUI.minePage=0;taskUI.sentPage=0;}
          if(destination==='gifts'){subState.gifts=(et==='gift_request'||et==='gift_for_admin')?'review':(currentProfile.role==='member'?'mine':'all');byId("giftMineFilter").value="all";byId("giftAllFilter").value="all";giftUI.minePage=0;giftUI.allPage=0;giftUI.reviewPage=0;}
          if(destination==='dayoff'){byId("dayOffWhen").value="all";byId("dayOffSearch").value="";dayOffUI.cPage=0;dayOffUI.qPage=0;}
          document.querySelector(`[data-page="${destination}"]`).click();if(item?.related_record_id)focusRecord(item.related_record_id);
    }
    async function markNotificationRead(id){
      const {error}=await supabaseClient.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id).eq("recipient_id",currentProfile.id);
      if(error)throw error;await loadNotifications();
    }
    byId("notificationsList").addEventListener("click",async e=>{
      const mark=e.target.closest("[data-mark-notification]");const open=e.target.closest("[data-open-notification]");
      try{if(mark){setButtonBusy(mark,true,"Saving…");try{await markNotificationRead(mark.dataset.markNotification);showNotificationMessage("Notification marked as read.");}finally{setButtonBusy(mark,false);}}
        else if(open){const item=stage8Data.notifications.find(n=>n.id===open.dataset.openNotification);if(item&&!item.read_at)await markNotificationRead(item.id);await openNotificationItem(item);}
      }catch(err){showNotificationMessage(err.message,"error");}
    });



    // ---- Filters: one tidy row; on phones they fold behind a "Filters" button ----
    function fbCount(bar){return [...bar.querySelectorAll(".fb-hide")].filter(x=>!x.classList.contains("hidden")&&(x.tagName==="SELECT"?(x.options.length&&x.value!==x.options[0].value):!!x.value)).length;}
    function fbUpdate(bar){const b=bar._fbBtn;if(b)b.querySelector("b").textContent=fbCount(bar)||"";}
    function enhanceFilterBars(root){
      (root||document).querySelectorAll(".listbar,.stage8-toolbar").forEach(bar=>{if(bar._fbBtn)return;
        const ctl=[...bar.children].filter(x=>x.tagName==="SELECT"||(x.tagName==="INPUT"&&x.type==="date"));if(ctl.length<2)return;
        ctl.forEach(x=>x.classList.add("fb-hide"));[...bar.children].filter(x=>x.tagName==="LABEL"&&ctl.some(c=>c.id&&x.htmlFor===c.id)).forEach(x=>x.classList.add("fb-hide"));
        bar.classList.add("fb-collapsible");
        const btn=document.createElement("button");btn.type="button";btn.className="action-btn secondary filter-toggle";btn.setAttribute("aria-expanded","false");btn.innerHTML='<span>Filters</span> <b></b>';
        btn.addEventListener("click",()=>{const o=!bar.classList.contains("fb-open");bar.classList.toggle("fb-open",o);btn.setAttribute("aria-expanded",String(o));});
        bar.insertBefore(btn,bar.firstChild);bar._fbBtn=btn;bar.addEventListener("change",()=>fbUpdate(bar));fbUpdate(bar);});
    }
    function refreshFilterCounts(){document.querySelectorAll(".fb-collapsible").forEach(fbUpdate);}
    // ---- Filter bars: one line of main filters, the rest under "More filters", active ones shown as chips ----
    const FBARS=[];
    function fbFieldOf(el){if(!el)return null;if(el.id&&/Period$/.test(el.id)){el.classList.add("fb-period");return el;}
      if(el.tagName==="SELECT"||el.tagName==="INPUT"){const p=el.parentElement;if(p&&p.children.length<=2&&p.querySelector("label")&&!p.classList.contains("listbar")&&!p.classList.contains("doctor-form")){p.classList.add("fb-field");return p;}
        const w=document.createElement("div");w.className="fb-field";const lb=document.createElement("label");lb.htmlFor=el.id;lb.textContent=el.getAttribute("aria-label")||"";el.parentElement.insertBefore(w,el);w.appendChild(lb);w.appendChild(el);return w;}
      el.classList.add("fb-field");return el;}
    function fbLabel(field,ctl){const l=field.querySelector("label");return (l&&l.textContent.trim())||ctl.getAttribute("aria-label")||"";}
    function buildFilterBar(cfg){
      const b0=byId(cfg.before),anchor=b0?(b0.closest(".doctor-form,.listbar")||b0):null,parent=anchor?anchor.parentElement:null;if(!parent)return;
      const bar=document.createElement("div");bar.className="fbar";bar.id=cfg.id;
      const row=document.createElement("div");row.className="fbar-row";bar.appendChild(row);
      (cfg.primary||[]).map(id=>fbFieldOf(byId(id))).filter(Boolean).forEach(f=>{if(f.querySelector('input[type="search"]'))f.classList.add("fb-search");row.appendChild(f);f.classList.remove("fb-hide");f.querySelectorAll(".fb-hide").forEach(x=>x.classList.remove("fb-hide"));});
      const more=(cfg.more||[]).map(id=>({id,field:fbFieldOf(byId(id))})).filter(x=>x.field);
      let panel=null,btn=null,chips=null;
      if(more.length){
        btn=document.createElement("button");btn.type="button";btn.className="fb-more";btn.setAttribute("aria-expanded","false");btn.innerHTML='<span class="fb-ico" aria-hidden="true">⚙</span><span>More filters</span><b class="fb-n"></b>';row.appendChild(btn);
        panel=document.createElement("div");panel.className="fb-panel hidden";panel.id=cfg.id+"Panel";btn.setAttribute("aria-controls",panel.id);more.forEach(x=>panel.appendChild(x.field));bar.appendChild(panel);
        chips=document.createElement("div");chips.className="fb-chips";bar.appendChild(chips);
        btn.addEventListener("click",()=>{const o=panel.classList.contains("hidden");panel.classList.toggle("hidden",!o);btn.setAttribute("aria-expanded",String(o));});
        chips.addEventListener("click",ev=>{const c=ev.target.closest("[data-fb-clear]");if(!c)return;const ids=c.dataset.fbClear==="*"?more.map(x=>x.id):[c.dataset.fbClear];
          ids.forEach(id=>{const el=byId(id),ctl=el&&(el.matches("select,input")?el:el.querySelector("select,input"));if(!ctl)return;const def=ctl.tagName==="SELECT"?(ctl.options[0]?ctl.options[0].value:""):"";if(ctl.value!==def){ctl.value=def;ctl.dispatchEvent(new Event("change",{bubbles:true}));}});fbRefresh(entry);});
      }
      (cfg.extra||[]).forEach(id=>{const el=byId(id);if(el)row.appendChild(el);});
      if(anchor)parent.insertBefore(bar,anchor);else parent.appendChild(bar);
      if(anchor&&anchor!==b0&&!anchor.children.length)anchor.remove();
      (cfg.remove||[]).forEach(id=>{const el=byId(id);if(el&&!el.querySelector("select,input"))el.remove();});
      const entry={bar,more,btn,chips};FBARS.push(entry);
      bar.addEventListener("change",()=>setTimeout(()=>fbRefresh(entry),0));
      setTimeout(()=>fbRefresh(entry),0); // after the whole script: a reopened page can hold old filter values already
      return entry;
    }
    function fbRefresh(entry){if(!entry||!entry.chips)return;const e=escapeHtml,on=[];
      entry.more.forEach(x=>{const f=x.field;if(f.classList.contains("hidden"))return;const ctl=f.matches("select,input")?f:f.querySelector("select,input");if(!ctl)return;
        if(ctl.tagName==="SELECT"){if(ctl.options.length&&ctl.value!==ctl.options[0].value)on.push({id:x.id,text:`${fbLabel(f,ctl)}: ${(ctl.selectedOptions[0]||{}).textContent||ctl.value}`});}
        else if(ctl.value)on.push({id:x.id,text:`${fbLabel(f,ctl)}: ${ctl.value}`});});
      entry.btn.querySelector(".fb-n").textContent=on.length?String(on.length):"";
      entry.chips.innerHTML=on.length?on.map(c=>`<button type="button" class="fb-chip" data-fb-clear="${e(c.id)}" aria-label="${e(T("Remove filter"))}: ${e(c.text)}"><span>${e(c.text)}</span> <span aria-hidden="true">×</span></button>`).join("")+(on.length>1?`<button type="button" class="fb-chip fb-clear" data-fb-clear="*">${e(T("Clear all"))}</button>`:""):"";
    }
    function refreshFilterBars(){FBARS.forEach(fbRefresh);}
    function buildAllFilterBars(){
      buildFilterBar({id:"cvBar",before:"cvTeamField",primary:["cvSearch","coveragePeriod","cvTeamField","cvShow"],more:["cvMemberField","cvClass","cvSpec","cvArea","cvBy","cvSort"]});
      buildFilterBar({id:"svBar",before:"svTeamField",primary:["svSearch","visitsPeriod","svTeamField","svFilter"],more:["svMember"]});
      buildFilterBar({id:"scBar",before:"scPeriod",primary:["scPeriod","scTeam"]});
      buildFilterBar({id:"rpBar",before:"rpPeriod",primary:["rpPeriod","rpTeam"]});
      buildFilterBar({id:"tpBar",before:"tpFilter",primary:["tpSearch","tpFilter"],more:["tpCat","tpForm"]});
    }
    buildAllFilterBars();
    enhanceFilterBars();
    document.addEventListener("click",ev=>{if(ev.target.closest(".navitem,.subnav button,[data-attn],[data-bell]"))setTimeout(refreshFilterCounts,400);});
    // ---- Account menu (avatar) ----
    function syncAcctMenu(){byId("acctName").textContent=byId("userName").textContent;byId("acctRole").textContent=byId("userRole").textContent;
      byId("acctLang").textContent=byId("langToggle").textContent;byId("acctTheme").textContent=T(byId("themeToggle").getAttribute("title")||"").replace(/^[^:：]*[:：]\s*/,"");}
    function setAcct(open){byId("acctMenu").classList.toggle("hidden",!open);byId("acctBtn").setAttribute("aria-expanded",String(open));if(open){syncAcctMenu();if(typeof setBell==="function"&&bell.open)setBell(false);}}
    byId("acctBtn").addEventListener("click",ev=>{ev.stopPropagation();setAcct(byId("acctMenu").classList.contains("hidden"));});
    document.addEventListener("click",ev=>{if(!ev.target.closest(".acctwrap"))setAcct(false);});
    document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&!byId("acctMenu").classList.contains("hidden")){setAcct(false);byId("acctBtn").focus();}});
    byId("acctMenu").addEventListener("click",ev=>{const b=ev.target.closest("[data-acct]");if(!b)return;const k=b.dataset.acct;
      if(k==="profile"){setAcct(false);document.querySelector('[data-page="profile"]')?.click();}
      else if(k==="lang"){byId("langToggle").click();setTimeout(syncAcctMenu,50);}
      else if(k==="theme"){byId("themeToggle").click();setTimeout(syncAcctMenu,50);}
      else if(k==="out"){setAcct(false);byId("logoutButton").click();}});
    // ---- Bell in the top bar ----
    const bell={items:[],open:false};
    function bellAgo(ts){const d=(Date.now()-new Date(ts).getTime())/1000,lang=document.documentElement.lang==="ar"?"ar":"en";
      try{const rt=new Intl.RelativeTimeFormat(lang,{numeric:"auto",style:"short"});if(d<60)return rt.format(0,"minute");if(d<3600)return rt.format(-Math.floor(d/60),"minute");if(d<86400)return rt.format(-Math.floor(d/3600),"hour");if(d<604800)return rt.format(-Math.floor(d/86400),"day");}catch(_){}
      return fmtStamp(ts);}
    function renderBell(){const e=escapeHtml;byId("bellList").innerHTML=bell.items.length?bell.items.map(n=>`<button type="button" class="bell-item${n.read_at?"":" unread"}" data-bell="${e(n.id)}"><span class="bell-dot" aria-hidden="true"></span><span style="min-width:0;flex:1"><strong dir="auto">${e(n.title||"Notification")}</strong>${n.body?`<p dir="auto">${e(n.body)}</p>`:""}<small><span>${e(notifTypeLabel(n.event_type))}</span> · <bdi>${e(bellAgo(n.created_at))}</bdi></small></span></button>`).join(""):`<div class="bell-empty">${e(T("You're all caught up."))}</div>`;
      byId("bellMarkAll").classList.toggle("hidden",!bell.items.some(n=>!n.read_at));}
    async function loadBell(){if(!currentProfile)return;byId("bellList").innerHTML='<div class="skel" role="status" style="padding:12px"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      const r=await supabaseClient.from("notifications").select("id,event_type,title,body,related_record_id,created_at,read_at").eq("recipient_id",currentProfile.id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(8);
      if(r.error){byId("bellList").innerHTML=`<div class="bell-empty">${escapeHtml(r.error.message)}</div>`;return;}bell.items=r.data||[];renderBell();refreshUnreadBadge();}
    function setBell(open){bell.open=open;byId("bellPanel").classList.toggle("hidden",!open);byId("bellBtn").setAttribute("aria-expanded",String(open));if(open)loadBell().catch(err=>console.warn(err));}
    byId("bellBtn").addEventListener("click",ev=>{ev.stopPropagation();setBell(!bell.open);});
    document.addEventListener("click",ev=>{if(bell.open&&!ev.target.closest(".bellwrap"))setBell(false);});
    document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&bell.open){setBell(false);byId("bellBtn").focus();}});
    byId("bellList").addEventListener("click",async ev=>{const b=ev.target.closest("[data-bell]");if(!b)return;const item=bell.items.find(n=>n.id===b.dataset.bell);if(!item)return;setBell(false);
      try{if(!item.read_at){await supabaseClient.from("notifications").update({read_at:new Date().toISOString()}).eq("id",item.id).eq("recipient_id",currentProfile.id);item.read_at=new Date().toISOString();refreshUnreadBadge();}
        if(item.related_record_id||/^(missing_reports|announcement|report_reminder|plan_reminder|staff_note)$/.test(item.event_type))await openNotificationItem(item);else document.querySelector('[data-page="notifications"]')?.click();
      }catch(err){toast(err.message,"error");}});
    byId("bellMarkAll").addEventListener("click",async ev=>{ev.stopPropagation();const {error}=await supabaseClient.from("notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",currentProfile.id).is("read_at",null);if(error){toast(error.message,"error");return;}bell.items.forEach(n=>{n.read_at=n.read_at||new Date().toISOString();});renderBell();refreshUnreadBadge();});
    byId("bellSeeAll").addEventListener("click",()=>{setBell(false);document.querySelector('[data-page="notifications"]')?.click();});
    setInterval(()=>{if(currentProfile&&document.visibilityState==="visible"&&navigator.onLine)refreshUnreadBadge().catch(()=>{});},60000);
    document.addEventListener("visibilitychange",()=>{if(currentProfile&&document.visibilityState==="visible")refreshUnreadBadge().catch(()=>{});});
    byId("refreshNotificationsButton").addEventListener("click",()=>loadNotifications().then(()=>showNotificationMessage("Notifications refreshed.")).catch(e=>showNotificationMessage(e.message,"error")));
    const reloadNotifs=()=>{notifPage=0;loadNotifications().catch(e=>showNotificationMessage(e.message,"error"));};
    byId("notificationFilter").addEventListener("change",reloadNotifs);byId("notificationCategory").addEventListener("change",reloadNotifs);
    {let nt=null;byId("notificationSearch").addEventListener("input",()=>{clearTimeout(nt);nt=setTimeout(reloadNotifs,400);});}
    byId("notificationPrev").addEventListener("click",()=>{if(notifPage>0){notifPage--;loadNotifications().catch(e=>showNotificationMessage(e.message,"error"));}});
    byId("notificationNext").addEventListener("click",()=>{if((notifPage+1)*NOTIF_PAGE<notifTotal){notifPage++;loadNotifications().catch(e=>showNotificationMessage(e.message,"error"));}});
    byId("markAllNotificationsButton").addEventListener("click",async()=>{
      const btn=byId("markAllNotificationsButton");setButtonBusy(btn,true,"Updating…");try{const {error}=await supabaseClient.from("notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",currentProfile.id).is("read_at",null);if(error)throw error;await loadNotifications();showNotificationMessage("All notifications marked as read.");}catch(err){showNotificationMessage(err.message,"error");}finally{setButtonBusy(btn,false);}
    });
    // ---- Period picker (today / two dates / month, plus work cycle where offered) ----
    function mountPeriod(id,withCycle,defMode,onChange){
      const host=byId(id+"Period");host.className="period-ctl";
      host.innerHTML=`<div><label for="${id}PMode">Show</label><select id="${id}PMode">${withCycle?'<option value="cycle">This week</option><option value="last_cycle">Last week</option>':""}<option value="today">Today</option><option value="this_month">This month</option><option value="last_month">Last month</option><option value="month">Choose a month</option><option value="range">Between two dates</option></select></div><div data-r class="hidden"><label for="${id}PFrom">From</label><input type="date" id="${id}PFrom" value="${todayISO()}"></div><div data-r class="hidden"><label for="${id}PTo">To</label><input type="date" id="${id}PTo" value="${todayISO()}"></div><div data-m class="hidden"><label for="${id}PMonth">Month</label><input type="month" id="${id}PMonth" value="${todayISO().slice(0,7)}"></div>`;
      host.insertAdjacentHTML("beforeend",'<div class="period-wd" data-wd aria-live="polite"></div>');
      const mode=byId(id+"PMode");mode.value=defMode;
      const sync=()=>{host.querySelectorAll("[data-r]").forEach(e=>e.classList.toggle("hidden",mode.value!=="range"));host.querySelectorAll("[data-m]").forEach(e=>e.classList.toggle("hidden",mode.value!=="month"));};
      sync();host.addEventListener("change",()=>{sync();if(onChange)onChange();});
    }
    function readPeriod(id){
      const mode=byId(id+"PMode").value,t=todayISO();
      if(mode==="range"){const f=byId(id+"PFrom").value,to=byId(id+"PTo").value;if(!f||!to||f>to)throw new Error("Choose a valid date range.");if((Date.parse(to)-Date.parse(f))/864e5>400)throw new Error("Choose a period of up to 13 months.");return {mode,from:f,to};}
      if(mode==="this_month"||mode==="last_month"){const m=mode==="this_month"?t.slice(0,7):prevMonth(t.slice(0,7)),[f,to]=monthRange(m);return {mode,from:f,to};}
      if(mode==="month"){const v=byId(id+"PMonth").value;if(!/^\d{4}-\d{2}$/.test(v))throw new Error("Choose a month.");const [y,m]=v.split("-").map(Number);return {mode,from:v+"-01",to:v+"-"+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,"0")};}
      return {mode,from:t,to:t};
    }
    mountPeriod("dash",false,"today",()=>loadDashboardData().catch(err=>toast(err.message,"error")));
    mountPeriod("visits",true,"cycle",()=>{svUI.page=0;loadSupervisorReports(false);});
    mountPeriod("history",false,"today",()=>loadAccountHistory().catch(showHistoryError));
    mountPeriod("sc",true,"cycle",()=>loadScorecard());mountPeriod("rp",true,"cycle",()=>loadPunctuality());
    // ---- Speed: remember recent data on this device and show it at once, then refresh quietly ----
    const SWR_V="1";
    function swrKey(k){return `zy.swr.${SWR_V}.${(currentProfile&&currentProfile.id)||"x"}.${k}`;}
    function swrGet(k,maxAgeMs){try{const v=JSON.parse(localStorage.getItem(swrKey(k))||"null");if(v&&Date.now()-v.t<(maxAgeMs||7*864e5))return v.d;}catch(_){}return null;}
    function swrSet(k,d){const val=JSON.stringify({t:Date.now(),d});try{localStorage.setItem(swrKey(k),val);}catch(_){try{swrClear();localStorage.setItem(swrKey(k),val);}catch(__){}}}
    function swrClear(){try{Object.keys(localStorage).filter(x=>x.startsWith("zy.swr.")||x.startsWith("zy.cyc.")).forEach(x=>localStorage.removeItem(x));}catch(_){}try{Object.keys(sessionStorage).filter(x=>x.startsWith("zy.cyc.")).forEach(x=>sessionStorage.removeItem(x));}catch(_){}}
    const cycleMem=new Map();
    async function teamCycleCached(teamId){
      const key=`zy.cyc.${teamId}.${todayISO()}`;if(cycleMem.has(key))return cycleMem.get(key);
      try{const v=JSON.parse(sessionStorage.getItem(key)||"null");if(v&&v.start){cycleMem.set(key,v);return v;}}catch(_){}
      const c=await supabaseClient.rpc("team_cycle",{p_team_id:teamId});if(c.error)throw c.error;
      if(c.data&&c.data.start){cycleMem.set(key,c.data);try{sessionStorage.setItem(key,JSON.stringify(c.data));}catch(_){}}
      return c.data;
    }
    const periodMem=new Map();
    // Resolve any period (weeks follow the team's meeting-to-meeting week) and show its working days.
    const periodInfo={};
    function calendarWeek(t){const d=new Date(t+"T00:00:00Z"),back=(d.getUTCDay()+1)%7;const f=shiftISO(t,-back);return {from:f,to:shiftISO(f,6)};}
    async function resolvePeriod(id,teamId){
      const mode=byId(id+"PMode").value;
      if(mode==="cycle"||mode==="last_cycle"){let r=null;
        if(teamId){try{const c=await teamCycleCached(teamId);if(c&&c.start)r={from:c.start,to:c.end};}catch(_){}}
        if(!r)r=calendarWeek(todayISO());
        if(mode==="last_cycle")r={from:shiftISO(r.from,-7),to:shiftISO(r.to,-7)};
        return {mode,...r};}
      return readPeriod(id);
    }
    function previousPeriod(p){
      if(p.mode==="cycle"||p.mode==="last_cycle")return {from:shiftISO(p.from,-7),to:shiftISO(p.to,-7),label:"last week"};
      if(/month/.test(p.mode)){const m=prevMonth(p.from.slice(0,7)),[f,t]=monthRange(m);return {from:f,to:t,label:"last month"};}
      const len=Math.round((Date.parse(p.to)-Date.parse(p.from))/864e5)+1;return {from:shiftISO(p.from,-len),to:shiftISO(p.from,-1),label:"the previous period"};
    }
    async function showPeriodInfo(id,from,to){
      const box=byId(id+"Period")?.querySelector("[data-wd]");periodInfo[id]={from,to};
      try{const pk=from+"|"+to+"|"+todayISO();let d=periodMem.get(pk);if(!d){const r=await supabaseClient.rpc("period_info",{p_from:from,p_to:to});if(r.error||!r.data)throw r.error||new Error("no data");d=r.data;periodMem.set(pk,d);}periodInfo[id]=d;
        if(box){const sofar=d.today>=from&&d.today<=to&&Number(d.so_far)<Number(d.working_days);
          box.innerHTML=`<bdi dir="ltr">${escapeHtml(fmtShortDate(from))} – ${escapeHtml(fmtShortDate(to))}</bdi> · ${sofar?`<b>${Number(d.so_far)}</b> <span>of</span> <b>${Number(d.working_days)}</b> <span>working days so far</span>`:`<b>${Number(d.working_days)}</b> <span>working days</span>`}`;}
        return d;}catch(_){if(box)box.innerHTML=`<bdi dir="ltr">${escapeHtml(from)} → ${escapeHtml(to)}</bdi>`;return null;}
    }
    function fmtShortDate(iso){try{return new Date(iso+"T00:00:00").toLocaleDateString(document.documentElement.lang==="ar"?"ar-SY-u-nu-latn":"en-GB",{day:"numeric",month:"short"});}catch(_){return iso;}}
    function periodLine(id){const d=periodInfo[id];if(!d)return "";return `${T("Period")}: ${d.from} → ${d.to}`+(d.working_days!=null?` · ${T("Working days")}: ${d.working_days}`:"");}
    // ---- Team filters: open on one team, offer "All teams", remember the last choice per page ----
    function applyTeamDefault(sel,teams){
      if(!sel||!teams||!teams.length)return;const key="zy.team."+sel.id;let st=null;try{st=localStorage.getItem(key);}catch(_){}
      if(!sel.dataset.tdInit){sel.dataset.tdInit="1";
        if(st==="all")sel.value="";else if(st&&teams.some(t=>t.id===st))sel.value=st;else if(teams.length>1||isAdminRole())sel.value=teams[0].id;
        sel.addEventListener("change",()=>{try{localStorage.setItem(key,sel.value||"all");}catch(_){}});}
    }
    // ---- Teams and members visible to a supervisor or admin (loaded once per signed-in user) ----
    const scopeData={uid:null,teams:[],members:[],mta:[],supervisors:[]};
    async function loadScopeLists(){
      if(scopeData.uid===currentProfile.id)return scopeData;
      const sh=(await homeGet("scope",async()=>({data:null}))).data;if(sh)return applyScope(sh);
      const rows=fn=>fetchAllStage8Rows(fn).catch(()=>[]),isAdmin=currentProfile.role==="platform_admin";
      const [members,mta,teams,sta,sups]=await Promise.all([
        rows(()=>supabaseClient.from("profiles").select("id,full_name,member_code").eq("role","member").order("full_name").order("id")),
        rows(()=>supabaseClient.from("member_team_assignments").select("member_id,team_id").eq("is_current",true).order("member_id")),
        rows(()=>supabaseClient.from("teams").select("id,name").order("name").order("id")),
        isAdmin?Promise.resolve([]):rows(()=>supabaseClient.from("supervisor_team_assignments").select("team_id").eq("supervisor_id",currentProfile.id).eq("is_active",true).order("team_id")),
        isAdmin?rows(()=>supabaseClient.from("profiles").select("id,full_name").eq("role","supervisor").eq("status","active").order("full_name").order("id")):Promise.resolve([])]);
      return applyScope({members,mta,teams,sta,sups});
    }
    function applyScope({members,mta,teams,sta,sups}){
      const mine=new Set(sta.map(x=>x.team_id)),isAdmin=currentProfile.role==="platform_admin";
      return Object.assign(scopeData,{uid:currentProfile.id,members,mta,supervisors:isAdmin?sups:[],teams:isAdmin?teams:teams.filter(t=>mine.has(t.id))});
    }
    async function fillScope(teamId,memberId,teamFieldId){
      const sd=await loadScopeLists(),isAdmin=currentProfile.role==="platform_admin",showTeam=isAdmin||sd.teams.length>1;
      byId(teamFieldId).classList.toggle("hidden",!showTeam);
      const ts=byId(teamId),ms=byId(memberId);
      if(showTeam){const old=ts.value;ts.innerHTML=`<option value="">${isAdmin?"All teams":"All my teams"}</option>`+sd.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if(sd.teams.some(t=>t.id===old))ts.value=old;applyTeamDefault(ts,sd.teams);}
      const ids=showTeam&&ts.value?new Set(sd.mta.filter(r=>r.team_id===ts.value).map(r=>r.member_id)):null,old=ms.value;
      const list=sd.members.filter(m=>!ids||ids.has(m.id));
      ms.innerHTML=`<option value="">${isAdmin?"All members":"Whole team"}</option>`+list.map(m=>`<option value="${escapeHtml(m.id)}">${escapeHtml(m.full_name)}${m.member_code?" · "+escapeHtml(m.member_code):""}</option>`).join("");
      if(list.some(m=>m.id===old))ms.value=old;
    }
