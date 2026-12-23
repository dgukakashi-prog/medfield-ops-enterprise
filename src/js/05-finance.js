    // ==== Finance (admin only): payroll and allocations ====
    const fin={titles:[],heads:[],comps:[],people:[],profiles:[],period:null,lines:[],prev:null,prevLines:[],unpaid:[],reports:[],advances:[],pay:[],late:[],setup:false,seq:0};
    const finMoney=n=>Number(n||0).toLocaleString("en-US",{maximumFractionDigits:0});
    const FIN_STEPS=[["draft","Draft"],["reviewed","Reviewed"],["approved","Approved and locked"],["sent","Sent to the company"],["received","Money received"],["paid","Paid"]];
    const finMonthLabel=m=>{try{const [y,mo]=String(m).slice(0,7).split("-").map(Number);return new Date(y,mo-1,1).toLocaleString(document.documentElement.lang==="ar"?"ar":"en",{month:"long",year:"numeric"});}catch(_){return String(m).slice(0,7);}};
    const finComp=id=>fin.comps.find(c=>c.id===id),finHead=id=>fin.heads.find(h=>h.id===id),finTitle=id=>fin.titles.find(t=>t.id===id),finPerson=id=>fin.people.find(p=>p.id===id);
    const finUnpaidComp=()=>fin.comps.find(c=>c.is_unpaid_leave&&c.is_active);
    const finRepComp=()=>fin.comps.find(c=>c.is_report_penalty&&c.is_active);
    function finRepAmount(r){const c=finRepComp();if(!c)return null;const a=Number(c.default_amount||0)*Number(r.missed||0)+Number(c.late3_amount||0)*Math.floor(Number(r.late||0)/3);return a>0?a:null;}
    function finCalc(l){const h=finHead(l.heading_id);if(h&&h.kind==="items"){const a=Number(l.amount||0);return {earn:a,ded:0,net:a};}
      let earn=0,ded=0;Object.entries(l.values||{}).forEach(([k,v])=>{const c=finComp(k);if(!c||v===""||v==null)return;const n=Number(v)||0;if(c.kind==="deduction")ded+=n;else earn+=n;});return {earn,ded,net:earn-ded};}
    function finTotals(lines){const by=new Map();lines.forEach(l=>{const t=by.get(l.heading_id)||{earn:0,ded:0,net:0,n:0};const c=finCalc(l);t.earn+=c.earn;t.ded+=c.ded;t.net+=c.net;t.n++;by.set(l.heading_id,t);});
      const all={earn:0,ded:0,net:0,n:0};by.forEach(t=>{all.earn+=t.earn;all.ded+=t.ded;all.net+=t.net;all.n+=t.n;});return {by,all};}
    function finUnpaidRate(l){const u=finUnpaidComp();if(!u)return null;const p=finPerson(l.person_id),t=p&&finTitle(p.title_id);const td=t&&t.defaults&&t.defaults[u.id];return td!=null&&td!==""?Number(td):(u.default_amount!=null?Number(u.default_amount):null);}
    function finDefaultFor(l,c){if(c.is_report_penalty)return null;if(c.is_recurring){const v=finFixed(l.person_id,finMonthISO())[c.id];return v==null?null:v;}const p=finPerson(l.person_id),t=p&&finTitle(p.title_id);const td=t&&t.defaults&&t.defaults[c.id];return td!=null&&td!==""?Number(td):(c.default_amount!=null?Number(c.default_amount):null);}
    const finPrevLine=l=>fin.prevLines.find(x=>l.person_id?x.person_id===l.person_id:(x.heading_id===l.heading_id&&x.label===l.label));
    const finLocked=()=>!fin.period||fin.period.status!=="draft";
    async function finLoadSetup(force){
      if(fin.setup&&!force)return;
      const [t,h,c,p,pr,py]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("fin_titles").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_headings").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_components").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_people").select("*").order("full_name").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,full_name,member_code,role,status").order("full_name").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_pay").select("*").order("from_month").order("id"))]);
      Object.assign(fin,{titles:t,heads:h,comps:c,people:p,profiles:pr,pay:py,setup:true});
    }
    // ---- Finance lock: opens with the password and closes after 30 minutes without use ----
    const FIN_IDLE_MS=30*60*1000;let finOpen=false,finUsed=0,finPinged=0;
    const finShown=()=>!byId("financeManagementPage").classList.contains("hidden");
    function finLockNow(){
      finOpen=false;Object.assign(fin,{period:null,lines:[],prev:null,prevLines:[],people:[],pay:[],advances:[],unpaid:[],reports:[],late:[],titles:[],comps:[],setup:false});
      ["finBody","finPayBody","finExpBody","finPeopleList","finCompList","finTitleList","finHeadList"].forEach(b=>{byId(b).innerHTML="";});byId("finPrint")?.remove();
      byId("financeManagementPage").classList.add("fin-locked");
    }
    function finIdleCheck(){
      if(!finOpen||Date.now()-finUsed<=FIN_IDLE_MS)return false;
      if(finShown())document.querySelectorAll("dialog").forEach(d=>d.dispatchEvent(new Event("cancel",{cancelable:true})));
      finLockNow();return true;
    }
    function finActivity(){
      if(!finOpen||finIdleCheck()||!finShown())return;finUsed=Date.now();
      if(finUsed-finPinged>5*60*1000){finPinged=finUsed;identityOpen().then(ok=>{if(!ok)finLockNow();}).catch(()=>{});}
    }
    async function finEnsure(){
      let ok=false;try{ok=await identityOpen();}catch(err){finLockNow();toast(err.message,"error");return false;}
      if(!ok){finLockNow();ok=await confirmPassword("Finance holds salaries. Enter your password to open it.");}
      if(ok){finOpen=true;finUsed=finPinged=Date.now();byId("financeManagementPage").classList.remove("fin-locked");}
      return ok;
    }
    byId("finUnlock").addEventListener("click",()=>SUBRENDER.finance(activeSub("finance")||"month"));
    async function loadFinance(){
      if(currentProfile?.role!=="platform_admin"||!await finEnsure())return;
      const mi=byId("finMonth");if(!mi.value)mi.value=todayISO().slice(0,7);
      const seq=++fin.seq,month=mi.value+"-01",boxes=["finBody","finPayBody","finExpBody"];
      boxes.forEach(b=>{byId(b).innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';});
      try{
        await finLoadSetup();
        const pr=await supabaseClient.from("fin_periods").select("*").eq("month",month).maybeSingle();if(pr.error)throw pr.error;
        const pv=await supabaseClient.from("fin_periods").select("*").lt("month",month).order("month",{ascending:false}).limit(1).maybeSingle();if(pv.error)throw pv.error;
        const [lines,prevLines,un,rd,ad]=await Promise.all([pr.data?fetchAllStage8Rows(()=>supabaseClient.from("fin_lines").select("*").eq("period_id",pr.data.id).order("sort").order("label").order("id")):Promise.resolve([]),
          pv.data?fetchAllStage8Rows(()=>supabaseClient.from("fin_lines").select("*").eq("period_id",pv.data.id).order("id")):Promise.resolve([]),
          supabaseClient.rpc("fin_unpaid_days",{p_month:month}),supabaseClient.rpc("fin_report_days",{p_month:month}),supabaseClient.rpc("fin_advance_balances",{p_month:month})]);
        if(seq!==fin.seq)return;
        let late=[],lb=null;if(pr.data&&pr.data.status==="draft"&&pv.data&&pv.data.seen){const [u2,r2]=await Promise.all([supabaseClient.rpc("fin_unpaid_days",{p_month:pv.data.month}),supabaseClient.rpc("fin_report_days",{p_month:pv.data.month})]);if(seq!==fin.seq)return;lb=u2.error||r2.error;if(!lb)late=finLateFacts(pv.data.seen,u2.data||[],r2.data||[]);}
        const bad=un.error||rd.error||ad.error||lb;
        Object.assign(fin,{period:pr.data||null,prev:pv.data||null,lines,prevLines,unpaid:un.error?[]:(un.data||[]),reports:rd.error?[]:(rd.data||[]),advances:ad.error?[]:(ad.data||[]),advOk:!ad.error,late});
        renderFinance();
        if(bad)toast("Some payroll suggestions could not be loaded. Open the month again before you approve it.","error");
      }catch(err){if(seq===fin.seq)boxes.forEach(b=>{byId(b).innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;});}
    }
    // Fixed pay of a person in a month: the pay file first, then the job title's default. Same rule as _fin_fixed in the database.
    function finFixed(personId,month){
      const p=finPerson(personId),out={};if(!p)return out;const t=finTitle(p.title_id);
      fin.comps.filter(c=>c.is_active&&c.is_recurring).forEach(c=>{
        const r=(fin.pay||[]).filter(x=>x.person_id===personId&&x.component_id===c.id&&String(x.from_month)<=month).sort((a,b)=>String(a.from_month)<String(b.from_month)?1:-1)[0];
        const v=r?r.amount:t&&t.defaults?t.defaults[c.id]:null;if(Number(v)>0)out[c.id]=Number(v);});
      return out;
    }
    const finMonthISO=()=>byId("finMonth").value+"-01";
    const finSigned=n=>(n>0?"+":n<0?"−":"")+finMoney(Math.abs(n));
    const FIN_MODES=[["handout","The company sends the total and I hand it out","Request the total, record what arrived, then mark each person as paid."],["direct","The company pays each person directly","Send the request with each person's net pay, then close the month once they are paid."],["self","We pay from our own funds","No request is sent. After approval, mark each person as paid."]];
    const finMode=P=>P.pay_mode||"handout";
    function finStepsFor(P){const m=finMode(P),skip=m==="direct"?["received"]:m==="self"?["sent","received"]:[];return FIN_STEPS.filter(s=>!skip.includes(s[0]));}
    const finCanPay=()=>!!fin.period&&((finMode(fin.period)==="handout"&&fin.period.status==="received")||(finMode(fin.period)==="self"&&fin.period.status==="approved"));
    // Days a person belongs to the month, from the start and end dates in the pay file (null = the whole month).
    function finPartMonth(personId,month){
      const p=finPerson(personId);if(!p)return null;const [y,m]=month.split("-").map(Number),days=new Date(y,m,0).getDate(),last=month.slice(0,8)+String(days).padStart(2,"0");
      const a=p.start_date&&p.start_date>month?p.start_date:month,b=p.end_date&&p.end_date<last?p.end_date:last;if(a===month&&b===last)return null;
      const n=Math.max(0,Number(b.slice(8))-Number(a.slice(8))+1);return a>last||b<month?null:{n,days,start:a!==month?a:null,end:b!==last?b:null};
    }
    // Facts about last month that only became known after it was reviewed.
    function finLateFacts(seen,unpaid,reports){
      const by=(a,id)=>(a||[]).find(x=>x.person_id===id)||{},out=[];
      new Set([...unpaid,...reports].map(x=>x.person_id)).forEach(id=>{const u=by(unpaid,id),r=by(reports,id),u0=by(seen.unpaid,id),r0=by(seen.reports,id),minus=(a,...b)=>(a||[]).filter(d=>!b.some(x=>(x||[]).includes(d)));
        const days=minus(u.dates,u0.dates),missed=minus(r.missed_dates,r0.missed_dates),after=minus(r.after_dates,r0.after_dates,r0.missed_dates),late3=Math.max(0,Math.floor(Number(r.late||0)/3)-Math.floor(Number(r0.late||0)/3));
        if(days.length||missed.length||after.length||late3)out.push({person_id:id,days,missed,after,late3});});
      return out;
    }
    // "Ignore" is remembered on the line together with the fact it was about, so it only comes back if the fact changes.
    const finSkipped=(l,k,v)=>String((l.decided||{})[k]??"")===String(v);
    async function finDecide(l,set,extra){const r=await supabaseClient.from("fin_lines").update(Object.assign({decided:Object.assign({},l.decided||{},set)},extra||{})).eq("id",l.id);if(r.error)toast(r.error.message,"error");return !r.error;}
    const finSkipBtn=(l,k,v)=>`<button type="button" class="action-btn secondary" data-fin-skip="${escapeHtml(l.id)}" data-k="${k}" data-v="${escapeHtml(String(v))}">Ignore</button>`;
    const finAdv=personId=>(fin.advances||[]).find(a=>a.person_id===personId);
    const finAdvComp=()=>fin.comps.find(c=>c.is_advance&&c.is_active);
    const finNoPay=()=>fin.lines.filter(l=>l.person_id&&finCalc(l).net===0&&finCalc(l).ded===0);
    // Suggestions from the app. Nothing is applied until the administrator presses a button.
    function finNotices(){
      const e=escapeHtml,m=finMonthISO(),locked=finLocked(),out=[];if(!fin.period||locked)return out;
      const ucomp=finUnpaidComp(),rcomp=finRepComp(),acomp=finAdvComp(),ds=a=>(a||[]).map(d=>e(String(d).slice(5))).join(", ");
      fin.lines.filter(l=>l.person_id).forEach(l=>{
        const pm=finPartMonth(l.person_id,m),want=pm?pm.n:null,has=l.prorated_days==null?null:Number(l.prorated_days);
        if(want===has||finSkipped(l,"p",want??"full"))return;
        const full=finFixed(l.person_id,m),sum=Object.values(full).reduce((a,b)=>a+b,0);if(!sum)return;
        const part=pm?Object.values(full).reduce((a,b)=>a+Math.round(b*pm.n/pm.days),0):sum;
        out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> ${pm?`${pm.start?`<span>starts on</span> <bdi dir="ltr">${e(pm.start)}</bdi>. `:""}${pm.end?`<span>leaves on</span> <bdi dir="ltr">${e(pm.end)}</bdi>. `:""}<span>Days in this month:</span> <b dir="ltr">${pm.n} / ${pm.days}</b>. <span>Fixed pay for those days:</span> <bdi dir="ltr">${finMoney(part)}</bdi> <span class="fine"><span>instead of</span> <bdi dir="ltr">${finMoney(sum)}</bdi></span>`:'<span>was reduced for a part month, but the dates now cover the whole month.</span>'}</div>
          <div class="admin-actions"><button type="button" class="action-btn" data-fin-pro="${e(l.id)}">${pm?"Use part-month pay":"Use full pay"}</button>${finSkipBtn(l,"p",want??"full")}</div></div>`);});
      fin.unpaid.forEach(u=>{const l=fin.lines.find(x=>x.person_id===u.person_id);if(!l||finSkipped(l,"u",u.days)||Number(l.unpaid_days)===Number(u.days))return;
        const rate=finUnpaidRate(l),amt=rate!=null?rate*Number(u.days):null;
        out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>has</span> <b>${Number(u.days)}</b> <span>unpaid day(s) off in</span> ${e(finMonthLabel(m))} <span class="fine" dir="ltr">(${ds(u.dates)})</span>.${rate!=null?` <span>Default rate:</span> <bdi dir="ltr">${finMoney(rate)}</bdi> <span>per day</span>.`:""}</div>
          ${!ucomp?"":`<div class="admin-actions">${amt!=null?`<button type="button" class="action-btn" data-fin-unpaid="${e(l.id)}" data-days="${Number(u.days)}" data-amt="${amt}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}<button type="button" class="action-btn secondary" data-fin-unpaid-set="${e(l.id)}" data-days="${Number(u.days)}">Set an amount</button>${finSkipBtn(l,"u",u.days)}</div>`}</div>`);});
      (fin.reports||[]).forEach(r=>{const l=fin.lines.find(x=>x.person_id===r.person_id);const rk=[r.missed,r.after||0,r.late].join("/");if(!l||finSkipped(l,"r",rk)||(Number(l.report_missed)===Number(r.missed)&&Number(l.report_late)===Number(r.late)&&Number(l.report_after||0)===Number(r.after||0)))return;
        const amt=finRepAmount(r);
        out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>reporting in</span> ${e(finMonthLabel(m))}: ${[[r.missed,"report(s) not submitted",r.missed_dates],[r.after,"report(s) submitted after deadline",r.after_dates],[r.late,"late report(s)",r.late_dates]].filter(x=>Number(x[0])).map(x=>`<b>${Number(x[0])}</b> <span>${x[1]}</span> <span class="fine" dir="ltr">(${ds(x[2])})</span>`).join(" · ")}.${Number(r.waiting)?` <span class="fine"><span>Waiting for the supervisor to decide on the reason:</span> <b>${Number(r.waiting)}</b>.</span>`:""} <span>Decide whether to deduct.</span>${Number(r.after)&&amt!=null?' <span class="fine">The suggested amount does not include reports submitted after the deadline.</span>':""}${rcomp?"":' <span class="fine">Add a “Report penalty” column in Setup to deduct.</span>'}</div>
          ${!rcomp?"":`<div class="admin-actions">${amt!=null?`<button type="button" class="action-btn" data-fin-rep="${e(l.id)}" data-missed="${Number(r.missed)}" data-after="${Number(r.after||0)}" data-late="${Number(r.late)}" data-amt="${amt}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}<button type="button" class="action-btn secondary" data-fin-rep-set="${e(l.id)}" data-missed="${Number(r.missed)}" data-after="${Number(r.after||0)}" data-late="${Number(r.late)}">Set an amount</button>${finSkipBtn(l,"r",rk)}</div>`}</div>`);});
      if(acomp)(fin.advances||[]).forEach(a=>{const l=fin.lines.find(x=>x.person_id===a.person_id),left=Number(a.left);if(!l||!(left>0)||finSkipped(l,"a",left)||Number(l.values?.[acomp.id])>0)return;
        const leaving=finPerson(l.person_id)?.end_date&&finPerson(l.person_id).end_date<=m.slice(0,8)+"31"&&(finPerson(l.person_id).end_date>=m),can=Math.max(0,finCalc(l).net),amt=leaving?Math.min(left,can):Math.min(Number(a.instalment),left);
        out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>still owes</span> <b dir="ltr">${finMoney(left)}</b> <span>from advances.</span>${leaving?` <span>This is their last month, so the whole amount is suggested.</span>${amt<left?` <span>Their net pay does not cover it all. Left after this:</span> <b dir="ltr">${finMoney(left-amt)}</b>.`:""}`:""}</div><div class="admin-actions">${amt>0?`<button type="button" class="action-btn" data-fin-adv="${e(l.id)}" data-amt="${amt}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}<button type="button" class="action-btn secondary" data-fin-edit="${e(l.id)}">Set an amount</button>${finSkipBtn(l,"a",left)}</div></div>`);});
      (fin.late||[]).forEach(x=>{const l=fin.lines.find(y=>y.person_id===x.person_id);if(!l)return;const pmn=e(finMonthLabel(fin.prev.month)),rate=finUnpaidRate(l);
        const uk=x.days.join(),rk=[x.missed.join(),x.after.join(),x.late3].join("/");
        if(x.days.length&&ucomp&&!finSkipped(l,"cuk",uk)){const amt=rate!=null?rate*x.days.length:null;
          out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong>: <b>${x.days.length}</b> <span>unpaid day(s) off became known after the payroll was reviewed for</span> ${pmn} <span class="fine" dir="ltr">(${ds(x.days)})</span>.</div><div class="admin-actions">${amt?`<button type="button" class="action-btn" data-fin-carry="${e(l.id)}" data-c="u" data-k="${e(uk)}" data-amt="${amt}" data-ds="${e(x.days.join(", "))}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}${finSkipBtn(l,"cuk",uk)}</div></div>`);}
        if((x.missed.length||x.after.length||x.late3)&&!finSkipped(l,"crk",rk)){const amt=finRepAmount({missed:x.missed.length,late:x.late3*3});
          out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>reporting that became known after the payroll was reviewed for</span> ${pmn}: ${[[x.missed.length,"report(s) not submitted",x.missed],[x.after.length,"report(s) submitted after deadline",x.after],[x.late3*3,"late report(s)",null]].filter(y=>y[0]).map(y=>`<b>${y[0]}</b> <span>${y[1]}</span>${y[2]?` <span class="fine" dir="ltr">(${ds(y[2])})</span>`:""}`).join(" · ")}. <span>Decide whether to deduct.</span></div><div class="admin-actions">${amt&&rcomp?`<button type="button" class="action-btn" data-fin-carry="${e(l.id)}" data-c="r" data-k="${e(rk)}" data-amt="${amt}" data-ds="${e(x.missed.join(", "))}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}${finSkipBtn(l,"crk",rk)}</div></div>`);}});
      finNoPay().filter(l=>!finSkipped(l,"z",1)).forEach(l=>out.push(`<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>has no pay this month. Check that the salary was not forgotten.</span></div><div class="admin-actions"><button type="button" class="action-btn" data-fin-edit="${e(l.id)}">Edit</button>${finSkipBtn(l,"z",1)}</div></div>`));
      return out;
    }
    const finKind=k=>fin.heads.filter(h=>h.kind===k&&(h.is_active||fin.lines.some(l=>l.heading_id===h.id)));
    const finKindNet=(lines,k)=>lines.filter(l=>finHead(l.heading_id)?.kind===k).reduce((s,l)=>s+finCalc(l).net,0);
    function finDiff(now,was){if(!fin.prev)return "";const d=now-was;return d?`<span class="fin-diff ${d>0?"up":"down"}" dir="ltr">${finSigned(d)}</span>`:'<span class="fine">No change</span>';}
    function renderFinance(){
      const e=escapeHtml,m=finMonthISO(),P=fin.period;
      byId("finExcelBtn").classList.toggle("hidden",!P);
      if(!P){const empty=`<div class="admin-empty"><p style="margin:0 0 10px"><span>No payroll for</span> <strong>${e(finMonthLabel(m))}</strong> <span>yet.</span></p><p class="fine" style="margin:0 0 12px">It starts with everyone on the people list and their fixed pay. Bonuses, deductions and one-time expenses start empty each month.</p><button type="button" class="action-btn" data-fin-create>Prepare this month</button></div>`;
        ["finBody","finPayBody","finExpBody"].forEach(b=>{byId(b).innerHTML=empty;});return;}
      const notes=finNotices();renderFinMonth(notes.length);renderFinPayroll(notes);renderFinExpenses();
    }
    function renderFinMonth(pending){
      const e=escapeHtml,P=fin.period,steps0=finStepsFor(P),idx=steps0.findIndex(s=>s[0]===P.status),locked=finLocked(),mode=finMode(P);
      const pay=finKindNet(fin.lines,"people"),exp=finKindNet(fin.lines,"items"),pay0=finKindNet(fin.prevLines,"people"),exp0=finKindNet(fin.prevLines,"items"),tot=pay+exp;
      const payee=fin.lines.filter(l=>l.person_id&&finCalc(l).net>0),paid=payee.filter(l=>l.paid_at),paidSum=paid.reduce((s,l)=>s+finCalc(l).net,0);
      const nx=steps0[idx+1],lbl={reviewed:"Mark as reviewed",approved:"Approve and lock",sent:"Mark as sent to the company",received:"Record the money received",paid:mode==="direct"?"Mark as paid by the company":"Close the month"};
      const when={reviewed:P.reviewed_at,approved:P.approved_at,sent:P.sent_at,received:P.received_at,paid:P.paid_at};
      const steps=`<div class="fin-steps">${steps0.map(([k,l],i)=>`<span class="fin-step${i<idx||P.status==="paid"?" done":i===idx?" on":""}"><b>${i+1}</b> <span>${l}</span>${when[k]&&i<=idx?`<small dir="ltr">${e(String(when[k]).slice(0,10))}</small>`:""}</span>`).join('<i aria-hidden="true">›</i>')}</div>
        <div class="admin-actions" style="margin:10px 0 14px">${nx?`<button type="button" class="action-btn" data-fin-status="${nx[0]}">${lbl[nx[0]]}</button>`:""}${P.status==="paid"?'<button type="button" class="action-btn secondary" data-fin-payback>Reopen payments</button>':P.status!=="draft"?'<button type="button" class="action-btn secondary" data-fin-reopen>Reopen for changes</button>':'<button type="button" class="action-btn danger" data-fin-delperiod style="margin-inline-start:auto">Delete this month</button>'}</div>
        ${locked?'<p class="fine" style="margin:-6px 0 12px">This month is locked. Reopen it to make changes; the reason is recorded.</p>':""}`;
      const tile=(l,v,v0,cls)=>`<div class="stage8-stat${cls||""}"><small>${l}</small><strong dir="ltr">${finMoney(v)}</strong>${finDiff(v,v0)}</div>`;
      const tiles=`<div class="stage8-grid stat-chips">${tile("Payroll",pay,pay0)}${tile("Expenses",exp,exp0)}${tile(mode==="self"?"Total to pay":"Total requested",tot,pay0+exp0," fin-total")}</div>`;
      const todo=pending?`<div class="fin-note"><div><b>${pending}</b> <span>suggestion(s) are waiting for your decision in Payroll.</span></div><div class="admin-actions"><button type="button" class="action-btn secondary" data-fin-go="payroll">Open Payroll</button></div></div>`:"";
      const T0=finTotals(fin.lines).by,T1=finTotals(fin.prevLines).by;
      const cmp=`<section class="fin-sec"><div class="fin-sec-h"><h3>Compared with last month</h3></div>${fin.prev?`<div class="admin-table-wrap"><table class="admin-table fin-cmp"><thead><tr><th>Heading</th><th class="num">This month</th><th class="num">Last month</th><th class="num">Difference</th></tr></thead><tbody>${fin.heads.filter(h=>T0.get(h.id)||T1.get(h.id)).map(h=>{const a=T0.get(h.id)?.net||0,b=T1.get(h.id)?.net||0;return `<tr><td><strong>${e(h.name)}</strong></td><td class="num" dir="ltr">${finMoney(a)}</td><td class="num" dir="ltr">${finMoney(b)}</td><td class="num">${finDiff(a,b)}</td></tr>`;}).join("")}<tr class="fin-sumrow"><td><strong>Total</strong></td><td class="num" dir="ltr"><strong>${finMoney(tot)}</strong></td><td class="num" dir="ltr">${finMoney(pay0+exp0)}</td><td class="num">${finDiff(tot,pay0+exp0)}</td></tr></tbody></table></div>`:'<div class="fine" style="padding:6px 0">No previous month to compare.</div>'}</section>`;
      const M=FIN_MODES.find(x=>x[0]===mode),got=P.received_amount,short=got==null?0:Number(got)-tot;
      const how=`<section class="fin-sec"><div class="fin-sec-h"><h3>How people are paid</h3></div>${locked?`<p style="margin:0"><strong>${M[1]}</strong></p>`:`<label class="sr-only" for="finPayMode">How people are paid</label><select id="finPayMode" class="inline-select fin-mode">${FIN_MODES.map(x=>`<option value="${x[0]}"${x[0]===mode?" selected":""}>${x[1]}</option>`).join("")}</select>`}<p class="fine" style="margin:6px 0 0">${M[2]}</p>
        ${got!=null?`<p style="margin:10px 0 0"><span>Received:</span> <b dir="ltr">${finMoney(got)}</b>${short?` · <span>${short<0?"Less than requested by":"More than requested by"}</span> <b dir="ltr" class="${short<0?"fin-ded":""}">${finMoney(Math.abs(short))}</b>`:""}</p>`:""}
        ${finCanPay()||P.status==="paid"?`<p style="margin:10px 0 0"><span>Paid:</span> <b dir="ltr">${paid.length} / ${payee.length}</b> · <span>Paid out:</span> <b dir="ltr">${finMoney(paidSum)}</b> · <span>Left to pay:</span> <b dir="ltr">${finMoney(payee.reduce((s,l)=>s+finCalc(l).net,0)-paidSum)}</b></p>`:""}</section>`;
      byId("finBody").innerHTML=steps+tiles+(todo?`<div class="fin-notes">${todo}</div>`:"")+how+cmp;
    }
    function finParts(l,pl,comps){
      const e=escapeHtml;let sum=0;const parts=comps.map(c=>{const v=l.values?.[c.id],pv=pl?.values?.[c.id];if(v==null||v==="")return "";const n=Number(v)||0;sum+=n;const ch=!!pl&&n!==Number(pv||0);
        return `<div class="fin-part${ch?" fin-ch":""}"${ch?` title="${e(T("Last month"))}: ${pv==null?"—":finMoney(pv)}"`:""}><span>${e(c.name)}</span> <bdi dir="ltr">${c.kind==="deduction"?"−":""}${finMoney(n)}</bdi>${c.is_unpaid_leave&&Number(l.unpaid_days)?` <span class="fine">${Number(l.unpaid_days)} <span>day(s)</span></span>`:""}</div>`;}).join("");
      return {sum,parts};
    }
    function renderFinPayroll(notes){
      const e=escapeHtml,locked=finLocked(),m=finMonthISO(),canPay=finCanPay(),showPaid=canPay||fin.lines.some(l=>l.paid_at),byS=(a,b)=>a.sort-b.sort;
      const fixed=fin.comps.filter(c=>c.kind==="earning"&&c.is_recurring).sort(byS),extra=fin.comps.filter(c=>c.kind==="earning"&&!c.is_recurring).sort(byS),ded=fin.comps.filter(c=>c.kind==="deduction").sort(byS);
      const lastDay=(()=>{const [y,mo]=m.split("-").map(Number);return m.slice(0,8)+new Date(y,mo,0).getDate();})();
      const people=fin.lines.filter(l=>l.person_id||finHead(l.heading_id)?.kind==="people");
      const bar=people.length?`<div class="admin-actions" style="margin:0 0 4px">${canPay&&people.some(l=>!l.paid_at&&finCalc(l).net>0)?'<button type="button" class="action-btn" data-fin-payall>Mark everyone as paid</button>':""}<button type="button" class="action-btn secondary" data-fin-slips>Print payslips</button></div>`:"";
      const sec=finKind("people").map(h=>{const ls=fin.lines.filter(l=>l.heading_id===h.id),net=ls.reduce((s,l)=>s+finCalc(l).net,0);
        const avail=fin.people.filter(p=>p.is_active&&p.heading_id===h.id&&(!p.start_date||p.start_date<=lastDay)&&(!p.end_date||p.end_date>=m)&&!fin.lines.some(l=>l.person_id===p.id));
        return `<section class="fin-sec"><div class="fin-sec-h"><h3>${e(h.name)}</h3><b dir="ltr">${finMoney(net)}</b></div>${ls.length?`<div class="admin-table-wrap"><table class="admin-table fin-table sticky-first"><thead><tr><th>Name</th><th class="num">Net pay</th>${showPaid?"<th>Paid</th>":""}<th>Fixed pay</th><th>Extras</th><th>Deductions</th>${fin.prev?'<th class="num">Difference</th>':""}<th></th></tr></thead><tbody>${ls.map(l=>{const pl=finPrevLine(l),c0=finCalc(l),cell=cs=>{const x=finParts(l,pl,cs);return x.parts?`<div class="fin-parts">${x.parts}</div>`:'<span class="fine">—</span>';};
          return `<tr><td><strong>${e(l.label)}</strong>${fin.prev&&!pl?' <span class="status-tag pending">New</span>':""}<div class="metric-note"><span>${e(l.title_name||"")}</span>${l.prorated_days!=null?` · <span>Part month:</span> <span dir="ltr">${Number(l.prorated_days)}</span> <span>day(s)</span>`:""}</div>${l.note?`<div class="metric-note" dir="auto">${e(l.note)}</div>`:""}</td><td class="num fin-net" dir="ltr"><strong class="${c0.net<0?"fin-ded":""}">${finMoney(c0.net)}</strong></td>
            ${showPaid?`<td>${l.paid_at?`<span class="status-tag active">Paid</span><div class="fine" dir="ltr">${e(String(l.paid_at).slice(0,10))}</div>${canPay?`<button type="button" class="link-btn" data-fin-unpay="${e(l.id)}">Undo</button>`:""}`:canPay&&c0.net>0?`<button type="button" class="action-btn" data-fin-pay="${e(l.id)}">Mark as paid</button>`:'<span class="fine">—</span>'}</td>`:""}
            <td>${cell(fixed)}</td><td>${cell(extra)}</td><td class="fin-ded">${cell(ded)}</td>${fin.prev?`<td class="num">${pl?finDiff(c0.net,finCalc(pl).net):"—"}</td>`:""}<td><div class="fin-acts">${locked?"":`<button type="button" class="action-btn secondary" data-fin-edit="${e(l.id)}">Edit</button>`}${l.person_id?`<button type="button" class="action-btn secondary" data-fin-file="${e(l.person_id)}">Pay file</button>`:""}</div></td></tr>`;}).join("")}</tbody></table></div>`:'<div class="fine" style="padding:6px 0">Nobody here this month.</div>'}
          ${locked?"":`<div class="admin-actions" style="margin-top:8px">${avail.length?`<select class="inline-select" data-fin-addsel="${e(h.id)}" aria-label="Add a person"><option value="">Add a person from the list…</option>${avail.map(p=>`<option value="${e(p.id)}">${e(p.full_name)}</option>`).join("")}</select>`:""}<button type="button" class="action-btn secondary" data-fin-newperson="${e(h.id)}">New person</button></div>`}</section>`;}).join("");
      byId("finPayBody").innerHTML=(locked?'<p class="fine" style="margin:0 0 12px">This month is locked. Reopen it to make changes; the reason is recorded.</p>':"")+(notes.length?`<div class="fin-notes">${notes.join("")}</div>`:"")+bar+sec;
    }
    function renderFinExpenses(){
      const e=escapeHtml,locked=finLocked();
      const sec=finKind("items").map(h=>{const ls=fin.lines.filter(l=>l.heading_id===h.id),net=ls.reduce((s,l)=>s+finCalc(l).net,0);
        return `<section class="fin-sec"><div class="fin-sec-h"><h3>${e(h.name)}</h3><b dir="ltr">${finMoney(net)}</b></div>${ls.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Description</th><th class="num">Amount</th><th>Notes</th><th></th></tr></thead><tbody>${ls.map(l=>{const pl=finPrevLine(l),ch=pl&&Number(pl.amount||0)!==Number(l.amount||0);return `<tr><td dir="auto"><strong>${e(l.label)}</strong>${fin.prev&&!pl?' <span class="status-tag pending">New</span>':""}${l.repeats?'<div class="metric-note">Every month</div>':""}</td><td class="num${ch?" fin-ch":""}"${ch?` title="${e(T("Last month"))}: ${finMoney(pl.amount)}"`:""} dir="ltr">${finMoney(l.amount)}</td><td dir="auto">${e(l.note||"")}</td><td>${locked?"":`<button type="button" class="action-btn secondary" data-fin-edit="${e(l.id)}">Edit</button>`}</td></tr>`;}).join("")}</tbody></table></div>`:'<div class="fine" style="padding:6px 0">Nothing added.</div>'}${locked?"":`<button type="button" class="action-btn secondary" data-fin-additem="${e(h.id)}" style="margin-top:8px">Add an item</button>`}</section>`;}).join("");
      byId("finExpBody").innerHTML=(locked?'<p class="fine" style="margin:0 0 12px">This month is locked. Reopen it to make changes; the reason is recorded.</p>':"")+sec+(locked?"":'<div class="admin-actions" style="margin-top:14px"><button type="button" class="action-btn secondary" data-fin-newhead>Add a heading</button></div>');
    }
    // ---- Payslips ----
    function finSlipHtml(l,P){
      const e=escapeHtml,c=finCalc(l),row=(n,v)=>`<tr><td>${e(T(n))}</td><td dir="ltr">${finMoney(v)}</td></tr>`,list=k=>fin.comps.filter(x=>x.kind===k&&Number(l.values?.[x.id])>0).sort((a,b)=>a.sort-b.sort);
      return `<section class="fin-slip"><header><strong>Medfield · Zyara</strong><h2>${e(T("Payslip"))} · ${e(finMonthLabel(P.month))}</h2></header>
        <p><b><bdi>${e(l.label)}</bdi></b>${l.title_name?` · ${e(T(l.title_name))}`:""}</p>
        <table><tbody>${list("earning").map(x=>row(x.name,l.values[x.id])).join("")}<tr class="s"><td>${e(T("Gross pay"))}</td><td dir="ltr">${finMoney(c.earn)}</td></tr>${list("deduction").map(x=>`<tr><td>${e(T(x.name))}${x.is_unpaid_leave&&Number(l.unpaid_days)?` (${Number(l.unpaid_days)})`:""}</td><td dir="ltr">−${finMoney(l.values[x.id])}</td></tr>`).join("")}<tr class="n"><td>${e(T("Net pay"))} (SYP)</td><td dir="ltr">${finMoney(c.net)}</td></tr></tbody></table>
        <footer><span>${e(T("Received by"))}: ____________________</span><span>${e(T("Date"))}: ${l.paid_at?`<bdi dir="ltr">${e(String(l.paid_at).slice(0,10))}</bdi>`:"____________"}</span></footer></section>`;
    }
    function finPrintSlips(lines,P){
      if(!lines.length){toast("Nothing to print.","error");return;}
      byId("finPrint")?.remove();const d=document.createElement("div");d.id="finPrint";d.innerHTML=lines.map(l=>finSlipHtml(l,P)).join("");document.body.append(d);document.body.classList.add("fin-printing");
      const done=()=>{document.body.classList.remove("fin-printing");d.remove();window.removeEventListener("afterprint",done);};window.addEventListener("afterprint",done);setTimeout(()=>window.print(),60);
    }
    function finAmountInput(id,v,ph){return `<input id="${id}" type="text" inputmode="numeric" dir="ltr" data-money value="${v==null||v===""?"":finMoney(v)}" placeholder="${ph==null?"":finMoney(ph)}">`;}
    const finParse=s=>{const t=String(s||"").replace(/[^\d]/g,"");return t===""?null:Number(t);};
    async function finEditLine(l){
      const e=escapeHtml,h=finHead(l.heading_id);
      if(h&&h.kind==="items")return finItemDialog(h,l);
      const u=finUnpaidComp(),rate=finUnpaidRate(l),fixed=finFixed(l.person_id,finMonthISO()),adv=finAdv(l.person_id);
      const rows=fin.comps.filter(c=>c.is_active||(l.values&&l.values[c.id]!=null)).sort((a,b)=>(a.kind===b.kind?a.sort-b.sort:a.kind==="earning"?-1:1)).map(c=>{const def=finDefaultFor(l,c);
        if(c.is_unpaid_leave)return `<div class="fin-row fin-unpaid"><label for="fl_${c.id}">${e(c.name)} <span class="fine">Deducted</span></label><div class="fin-unpaid-in"><input id="flDays" type="number" min="0" step="0.5" dir="ltr" value="${Number(l.unpaid_days)||""}" placeholder="0" aria-label="Days"><span class="fine">× <bdi dir="ltr">${rate!=null?finMoney(rate):"—"}</bdi> =</span>${finAmountInput("fl_"+c.id,l.values?.[c.id],null)}</div></div>`;
        return `<div class="fin-row"><label for="fl_${c.id}">${e(c.name)} <span class="fine">${c.kind==="deduction"?"Deducted":"Added"}</span>${c.is_advance&&adv&&Number(adv.left)>0?`<span class="fine" style="display:block"><span>Still owes</span> <bdi dir="ltr">${finMoney(adv.left)}</bdi></span>`:""}</label>${finAmountInput("fl_"+c.id,l.values?.[c.id],def)}</div>`;}).join("");
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><bdi>${e(l.label)}</bdi>${l.title_name?` · <span>${e(l.title_name)}</span>`:""}</h2>
        <p class="hint" style="margin:0">Leave a box empty if it does not apply to this person. The grey number is the default; press “Fill defaults” to use it.</p>
        <div class="fin-rows">${rows}</div><div class="fin-sum" data-sum></div>
        <label class="pick pick-plain hidden" data-keepbox><input type="checkbox" id="flKeep"><span>Also use the changed fixed amounts from this month on</span><small></small></label>
        <div><label for="flNote">Note</label><input id="flNote" maxlength="300" dir="auto" value="${e(l.note||"")}"></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-fill>Fill defaults</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button><button type="button" class="action-btn danger" data-del style="margin-inline-start:auto">Remove from this month</button></div></div>`,
        (dlg,fin2)=>{dlg.style.maxWidth="560px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);
          const vals=()=>{const v={};fin.comps.forEach(c=>{const i=dlg.querySelector("#fl_"+c.id);if(i){const n=finParse(i.value);if(n!=null)v[c.id]=n;}});return v;};
          const fixDiff=()=>{const v=vals();return fin.comps.filter(c=>c.is_active&&c.is_recurring&&Number(v[c.id]||0)!==Number(fixed[c.id]||0)).map(c=>({person_id:l.person_id,component_id:c.id,amount:v[c.id]==null?null:v[c.id],from_month:finMonthISO()}));};
          const sum=()=>{const c=finCalc({heading_id:l.heading_id,values:vals()});$("[data-sum]").innerHTML=`<span>Added</span> <bdi dir="ltr">${finMoney(c.earn)}</bdi> · <span>Deducted</span> <bdi dir="ltr">${finMoney(c.ded)}</bdi> · <strong><span>Net</span> <bdi dir="ltr">${finMoney(c.net)}</bdi></strong>`;$("[data-keepbox]").classList.toggle("hidden",!l.person_id||!fixDiff().length);};
          dlg.addEventListener("input",ev=>{const i=ev.target;if(i.matches("[data-money]")){const n=finParse(i.value);const pos=i.value.length;i.value=n==null?"":finMoney(n);}
            if(i.id==="flDays"&&u&&rate!=null){const d=Number(i.value)||0;const x=d*rate+Number(l.decided?.cu||0);$("#fl_"+u.id).value=x?finMoney(x):"";}sum();});
          sum();if(l.person_id&&!Object.keys(fixed).length)$("#flKeep").checked=true;
          $("[data-fill]").addEventListener("click",()=>{fin.comps.forEach(c=>{const i=dlg.querySelector("#fl_"+c.id);if(i&&!c.is_unpaid_leave&&i.value===""&&i.placeholder)i.value=i.placeholder;});sum();});
          $("[data-cancel]").addEventListener("click",()=>fin2(null));
          $("[data-del]").addEventListener("click",async()=>{if(!await askConfirm("Remove from this month?","The person stays on the people list; only this month's line is removed.","Remove",true))return;const r=await supabaseClient.from("fin_lines").delete().eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}fin2("deleted");});
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            const ac=finAdvComp(),av=ac?Number(vals()[ac.id]||0):0,owe=Number(adv?.left||0);
            if(ac&&fin.advOk!==false&&l.person_id&&av>owe&&av!==Number(l.values?.[ac.id]||0)&&!await askConfirm("Deduct more than is owed?",adv?`${l.label}: ${T("Still owes")} ${finMoney(owe)}. ${T("Advance")}: ${finMoney(av)}.`:"No advance is recorded in this person's pay file.","Deduct anyway",true)){setButtonBusy(b,false);return;}
            const keep=l.person_id&&$("#flKeep").checked?fixDiff():[];if(keep.length){const k=await supabaseClient.from("fin_pay").upsert(keep,{onConflict:"person_id,component_id,from_month"});if(k.error){const er=$("[data-err]");er.textContent=k.error.message;er.classList.remove("hidden");setButtonBusy(b,false);return;}fin.setup=false;}
            const r=await supabaseClient.from("fin_lines").update({values:vals(),unpaid_days:u&&dlg.querySelector("#flDays")?Number(dlg.querySelector("#flDays").value)||0:Number(l.unpaid_days)||0,note:$("#flNote").value.trim()||null,updated_at:new Date().toISOString()}).eq("id",l.id);
            if(r.error){const er=$("[data-err]");er.textContent=r.error.message;er.classList.remove("hidden");setButtonBusy(b,false);return;}fin2("saved");});});
      if(out){toast(out==="deleted"?"Removed from this month.":"Saved.");await loadFinance();}
    }
    async function finItemDialog(h,l){
      const e=escapeHtml;
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">${e(h.name)}</h2>
        <div><label for="fiDesc">Description *</label><input id="fiDesc" maxlength="160" dir="auto" value="${e(l?.label||"")}"></div>
        <div><label for="fiAmt">Amount (SYP) *</label>${finAmountInput("fiAmt",l?.amount,null)}</div>
        <div><label for="fiNote">Note</label><input id="fiNote" maxlength="300" dir="auto" value="${e(l?.note||"")}"></div>
        <label class="pick pick-plain"><input type="checkbox" id="fiRep"${l?.repeats?" checked":""}><span>Repeat this every month</span><small></small></label>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button>${l?'<button type="button" class="action-btn danger" data-del style="margin-inline-start:auto">Delete</button>':""}</div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});
          $("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-del]")?.addEventListener("click",async()=>{const r=await supabaseClient.from("fin_lines").delete().eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}f2("deleted");});
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),desc=$("#fiDesc").value.trim(),amt=finParse($("#fiAmt").value);
            if(!desc||amt==null){er.textContent=T("Write a description and an amount.");er.classList.remove("hidden");return;}
            const row={label:desc,amount:amt,note:$("#fiNote").value.trim()||null,repeats:$("#fiRep").checked,updated_at:new Date().toISOString()};
            const r=l?await supabaseClient.from("fin_lines").update(row).eq("id",l.id):await supabaseClient.from("fin_lines").insert(Object.assign(row,{period_id:fin.period.id,heading_id:h.id,sort:fin.lines.length+1}));
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");return;}f2("saved");});});
      if(out){toast(out==="deleted"?"Deleted.":"Saved.");await loadFinance();}
    }
    async function finAddPersonLine(personId){
      if(!fin.period)return;const r=await supabaseClient.rpc("fin_add_person",{p_period:fin.period.id,p_person:personId});
      if(r.error){toast(r.error.message,"error");return;}toast("Added to this month.");await loadFinance();
    }
    // ---- People ----
    function finFixedRows(title,vals){
      return fin.comps.filter(c=>c.is_active&&c.is_recurring).sort((a,b)=>a.sort-b.sort).map(c=>`<div class="fin-row"><label for="fx_${c.id}">${escapeHtml(c.name)} <span class="fine">${c.kind==="deduction"?"Deducted":"Added"}</span></label>${finAmountInput("fx_"+c.id,vals[c.id],title?.defaults?.[c.id])}</div>`).join("");
    }
    const finMoneyTyping=dlg=>dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});
    async function finPersonDialog(p,presetHead){
      await finLoadSetup();const e=escapeHtml,pHeads=fin.heads.filter(h=>h.kind==="people"&&(h.is_active||h.id===p?.heading_id));
      const out=await openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${p?"Edit person":"New person"}</h2>
        <div class="wide"><label for="fpName">Full name *</label><input id="fpName" maxlength="120" dir="auto" value="${e(p?.full_name||"")}"></div>
        <div><label for="fpTitle">Job title</label><select id="fpTitle"><option value="">—</option>${fin.titles.filter(t=>t.is_active||t.id===p?.title_id).map(t=>`<option value="${e(t.id)}"${t.id===p?.title_id?" selected":""}>${e(t.name)}</option>`).join("")}</select></div>
        <div><label for="fpHead">Heading *</label><select id="fpHead">${pHeads.map(h=>`<option value="${e(h.id)}"${h.id===(p?.heading_id||presetHead)?" selected":""}>${e(h.name)}</option>`).join("")}</select></div>
        <div><label for="fpStart">First working day</label><input id="fpStart" type="date" value="${e(p?.start_date||"")}"></div>
        <div><label for="fpEnd">Last working day</label><input id="fpEnd" type="date" value="${e(p?.end_date||"")}"></div>
        <p class="fine wide" style="margin:0">Leave the dates empty if they do not affect pay. A month that is only partly worked is suggested as part-month pay.</p>
        <div class="wide"><label for="fpProf">App account (optional)</label><select id="fpProf"><option value="">Not linked</option>${fin.profiles.filter(x=>x.status!=="inactive"||x.id===p?.profile_id).map(x=>`<option value="${e(x.id)}"${x.id===p?.profile_id?" selected":""}>${e(x.full_name)}${x.member_code?" · "+e(x.member_code):""}</option>`).join("")}</select><p class="fine" style="margin:4px 0 0">Linking a member brings their unpaid days off and reports into the payroll.</p></div>
        ${p?"":`<div class="wide"><label>Fixed monthly pay</label><div class="fin-rows" data-fixed>${finFixedRows(null,{})}</div><p class="fine" style="margin:4px 0 0">The grey number is the job title's default. Leave a box empty to use it.</p></div>`}
        <div class="wide"><label for="fpNotes">Notes</label><input id="fpNotes" maxlength="300" dir="auto" value="${e(p?.notes||"")}"></div>
        ${p?`<label class="wide pick pick-plain"><input type="checkbox" id="fpActive"${p.is_active?" checked":""}><span>Active</span><small></small></label>`:""}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);finMoneyTyping(dlg);let made=null;$("[data-cancel]").addEventListener("click",()=>f2(made));
          if(!p)$("#fpTitle").addEventListener("change",()=>{const t=finTitle($("#fpTitle").value);fin.comps.forEach(c=>{const i=$("#fx_"+c.id);if(i){const v=t?.defaults?.[c.id];i.placeholder=v==null||v===""?"":finMoney(v);}});});
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),name=$("#fpName").value.trim(),fail=m=>{er.textContent=T(m);er.classList.remove("hidden");setButtonBusy($("[data-ok]"),false);};if(!name)return fail("Write the full name.");
            const s=$("#fpStart").value||null,en=$("#fpEnd").value||null;if(s&&en&&en<s)return fail("The last working day is before the first one.");
            const pf=$("#fpProf").value,dup=pf&&(!p||$("#fpActive").checked)&&fin.people.find(x=>x.profile_id===pf&&x.is_active&&x.id!==(p?.id||made?.id));if(dup)return fail(`${T("This app account is already linked to")} ${dup.full_name}.`);
            const row={full_name:name,title_id:$("#fpTitle").value||null,heading_id:$("#fpHead").value,profile_id:$("#fpProf").value||null,start_date:s,end_date:en,notes:$("#fpNotes").value.trim()||null};if(p)row.is_active=$("#fpActive").checked;
            setButtonBusy($("[data-ok]"),true,"Saving…");const id=p?.id||made?.id;
            const r=id?await supabaseClient.from("fin_people").update(row).eq("id",id).select("*").single():await supabaseClient.from("fin_people").insert(row).select("*").single();
            if(r.error)return fail(r.error.message);
            if(!p){made=r.data;const from=(s||finMonthISO()).slice(0,7)+"-01",pay=[];fin.comps.forEach(c=>{const i=$("#fx_"+c.id),n=i?finParse(i.value):null;if(n!=null)pay.push({person_id:r.data.id,component_id:c.id,amount:n,from_month:from});});
              if(pay.length){const x=await supabaseClient.from("fin_pay").upsert(pay,{onConflict:"person_id,component_id,from_month"});if(x.error)return fail(x.error.message);}}
            f2(r.data);});});
      if(out){toast("Saved.");await finLoadSetup(true);return out;}return null;
    }
    // ---- Pay file: fixed pay and its history, advances, past months ----
    async function finChangeFixed(p){
      const e=escapeHtml,m0=finMonthISO().slice(0,7);
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><span>Change fixed pay</span> · <bdi>${e(p.full_name)}</bdi></h2>
        <div><label for="fcFrom">Starting from month *</label><input id="fcFrom" type="month" value="${e(m0)}"></div><div class="fin-rows" data-fixed></div>
        <p class="fine" style="margin:0">Earlier months keep their old amounts. Empty a box to stop that payment.</p>
        <div><label for="fcNote">Reason</label><input id="fcNote" maxlength="300" dir="auto" placeholder="For example: yearly raise"></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p><div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);let was={};finMoneyTyping(dlg);const fill=()=>{was=$("#fcFrom").value?finFixed(p.id,$("#fcFrom").value+"-01"):{};$("[data-fixed]").innerHTML=finFixedRows(null,was);};fill();$("#fcFrom").addEventListener("change",fill);
          $("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),from=$("#fcFrom").value,fail=m=>{er.textContent=T(m);er.classList.remove("hidden");setButtonBusy($("[data-ok]"),false);};if(!from)return fail("Choose the starting month.");
            const rows=[];fin.comps.forEach(c=>{const i=$("#fx_"+c.id);if(!i)return;const n=finParse(i.value);if(Number(n||0)!==Number(was[c.id]||0))rows.push({person_id:p.id,component_id:c.id,amount:n,from_month:from+"-01",note:$("#fcNote").value.trim()||null});});
            if(!rows.length)return fail("Nothing was changed.");
            setButtonBusy($("[data-ok]"),true,"Saving…");const r=await supabaseClient.from("fin_pay").upsert(rows,{onConflict:"person_id,component_id,from_month"});if(r.error)return fail(r.error.message);f2(true);});});
    }
    async function finAdvanceDialog(p){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><span>New advance</span> · <bdi>${escapeHtml(p.full_name)}</bdi></h2>
        <div><label for="faAmt">Amount (SYP) *</label>${finAmountInput("faAmt",null,null)}</div><div><label for="faDate">Given on *</label><input id="faDate" type="date" value="${todayISO()}"></div>
        <div><label for="faMon">Deduct each month (SYP)</label>${finAmountInput("faMon",null,null)}<p class="fine" style="margin:4px 0 0">Leave empty to deduct it all in the next payroll.</p></div>
        <div><label for="faNote">Note</label><input id="faNote" maxlength="300" dir="auto"></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p><div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);finMoneyTyping(dlg);$("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),a=finParse($("#faAmt").value),d=$("#faDate").value,fail=m=>{er.textContent=T(m);er.classList.remove("hidden");setButtonBusy($("[data-ok]"),false);};if(!a||!d)return fail("Write the amount and the date.");
            setButtonBusy($("[data-ok]"),true,"Saving…");const r=await supabaseClient.from("fin_advances").insert({person_id:p.id,amount:a,given_on:d,monthly:finParse($("#faMon").value)||null,note:$("#faNote").value.trim()||null});if(r.error)return fail(r.error.message);f2(true);});});
    }
    async function finPayFile(id){
      const e=escapeHtml;let changed=false;await finLoadSetup();
      for(;;){
        const p=finPerson(id);if(!p)break;
        const [hr,ar]=await Promise.all([supabaseClient.from("fin_lines").select("*,fin_periods(id,month,status)").eq("person_id",id),supabaseClient.rpc("fin_advance_balances",{p_month:null})]);
        if(hr.error||ar.error){toast((hr.error||ar.error).message,"error");break;}
        const hist=(hr.data||[]).filter(l=>l.fin_periods).sort((a,b)=>a.fin_periods.month<b.fin_periods.month?1:-1),bal=(ar.data||[]).find(a=>a.person_id===id),m=finMonthISO(),now=finFixed(id,m);
        // The employee file holds the real dates; the pay file can take them over.
        let hrD=null;if(p.profile_id){const [a,b]=await Promise.all([supabaseClient.from("profiles").select("joining_date").eq("id",p.profile_id).maybeSingle(),supabaseClient.from("employee_files").select("end_date").eq("profile_id",p.profile_id).maybeSingle()]);
          if(!a.error&&!b.error){const s=a.data?.joining_date||null,en=b.data?.end_date||null;if((s&&s!==p.start_date)||(en&&en!==p.end_date))hrD={start_date:s||p.start_date||null,end_date:en||p.end_date||null};}}
        const recs=(fin.pay||[]).filter(x=>x.person_id===id).sort((a,b)=>a.from_month<b.from_month?1:a.from_month>b.from_month?-1:0);
        const rec=c=>recs.find(x=>x.component_id===c&&x.from_month<=m),total=Object.entries(now).reduce((s,[k,v])=>s+(finComp(k)?.kind==="deduction"?-v:v),0);
        const act=await openDialog(`<div class="fin-file"><div class="fin-file-h"><div><h2><bdi>${e(p.full_name)}</bdi></h2><p class="fine"><span>${e(finTitle(p.title_id)?.name||"—")}</span> · <span>${e(finHead(p.heading_id)?.name||"—")}</span>${p.start_date?` · <span>First working day</span> <bdi dir="ltr">${e(p.start_date)}</bdi>`:""}${p.end_date?` · <span>Last working day</span> <bdi dir="ltr">${e(p.end_date)}</bdi>`:""}</p></div><button type="button" class="action-btn secondary" data-a="edit">Edit details</button></div>
          ${hrD?`<div class="fin-note" style="margin-top:12px"><div><span>The employee file has other dates:</span> <span>First working day</span> <bdi dir="ltr">${e(hrD.start_date||"—")}</bdi>${hrD.end_date?` · <span>Last working day</span> <bdi dir="ltr">${e(hrD.end_date)}</bdi>`:""}</div><div class="admin-actions"><button type="button" class="action-btn secondary" data-a="hrdates">Use these dates</button></div></div>`:""}
          <section class="fin-sec"><div class="fin-sec-h"><h3>Fixed monthly pay</h3><b dir="ltr">${finMoney(total)}</b></div>${Object.keys(now).length?`<table class="admin-table"><tbody>${fin.comps.filter(c=>now[c.id]!=null).map(c=>`<tr><td>${e(c.name)}</td><td class="num" dir="ltr">${finMoney(now[c.id])}</td><td class="fine">${rec(c.id)?`<span>since</span> <bdi dir="ltr">${e(String(rec(c.id).from_month).slice(0,7))}</bdi>`:"Job title default"}</td></tr>`).join("")}</tbody></table>`:'<p class="fine">No fixed pay yet.</p>'}<button type="button" class="action-btn" data-a="fixed" style="margin-top:8px">Change fixed pay</button>
            ${recs.length?`<details style="margin-top:8px"><summary>Pay history</summary><table class="admin-table"><tbody>${recs.map(x=>`<tr><td dir="ltr">${e(String(x.from_month).slice(0,7))}</td><td>${e(finComp(x.component_id)?.name||"")}</td><td class="num" dir="ltr">${x.amount==null?"—":finMoney(x.amount)}</td><td class="fine" dir="auto">${e(x.note||"")}</td></tr>`).join("")}</tbody></table></details>`:""}</section>
          <section class="fin-sec"><div class="fin-sec-h"><h3>Advances</h3><span><span class="fine">Still owes</span> <b dir="ltr">${finMoney(bal?.left||0)}</b></span></div>${bal?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Given on</th><th class="num">Amount</th><th class="num">Left</th><th class="num">Monthly</th><th></th></tr></thead><tbody>${bal.items.map(x=>`<tr><td><bdi dir="ltr">${e(x.given_on)}</bdi>${x.note?`<div class="metric-note" dir="auto">${e(x.note)}</div>`:""}</td><td class="num" dir="ltr">${finMoney(x.amount)}</td><td class="num" dir="ltr">${finMoney(x.left)}</td><td class="num" dir="ltr">${x.monthly?finMoney(x.monthly):"—"}</td><td>${Number(x.left)===Number(x.amount)?`<button type="button" class="link-btn" data-a="advdel" data-id="${e(x.id)}">Delete</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:'<p class="fine">No advances.</p>'}<button type="button" class="action-btn secondary" data-a="adv" style="margin-top:8px">New advance</button></section>
          <section class="fin-sec"><div class="fin-sec-h"><h3>Past months</h3></div>${hist.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Month</th><th class="num">Gross pay</th><th class="num">Deductions</th><th class="num">Net pay</th><th></th></tr></thead><tbody>${hist.map(l=>{const c=finCalc(l);return `<tr><td>${e(finMonthLabel(l.fin_periods.month))}${l.paid_at?' <span class="status-tag active">Paid</span>':""}</td><td class="num" dir="ltr">${finMoney(c.earn)}</td><td class="num" dir="ltr">${finMoney(c.ded)}</td><td class="num" dir="ltr"><strong>${finMoney(c.net)}</strong></td><td><button type="button" class="link-btn" data-a="slip" data-id="${e(l.id)}">Payslip</button></td></tr>`;}).join("")}</tbody></table></div>`:'<p class="fine">No payroll months yet.</p>'}</section>
          <div class="admin-actions" style="margin-top:16px"><button type="button" class="action-btn secondary" data-a="close">Close</button></div></div>`,
          (dlg,f2)=>{dlg.style.maxWidth="680px";dlg.style.width="94%";dlg.addEventListener("click",ev=>{const b=ev.target.closest("[data-a]");if(b)f2(b.dataset.a==="close"?null:{a:b.dataset.a,id:b.dataset.id});});});
        if(!act)break;
        if(act.a==="hrdates"){const r=await supabaseClient.from("fin_people").update(hrD).eq("id",id);if(r.error)toast(r.error.message,"error");else{changed=true;toast("Saved.");await finLoadSetup(true);}}
        else if(act.a==="edit"){if(await finPersonDialog(p))changed=true;}
        else if(act.a==="fixed"){if(await finChangeFixed(p)){changed=true;toast("Saved.");await finLoadSetup(true);}}
        else if(act.a==="adv"){if(await finAdvanceDialog(p)){changed=true;toast("Saved.");}}
        else if(act.a==="advdel"){if(await askConfirm("Delete this advance?","Use this only if it was added by mistake.","Delete",true)){const r=await supabaseClient.from("fin_advances").delete().eq("id",act.id);if(r.error)toast(r.error.message,"error");else changed=true;}}
        else if(act.a==="slip"){const l=hist.find(x=>x.id===act.id);finPrintSlips([l],l.fin_periods);break;}
      }
      if(changed){renderFinPeople();await loadFinance();if(fin.period&&!finLocked())toast("The open month keeps its amounts. Edit the person there if it should change too.");}
    }
    function renderFinPeople(){
      const e=escapeHtml,q=arNorm(byId("finPeopleQ").value.trim()),m=finMonthISO(),rows=fin.people.filter(p=>!q||arNorm(p.full_name).includes(q));
      byId("finPeopleList").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Name</th><th class="num">Fixed monthly pay</th><th>Heading</th><th>App account</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(p=>{const pr=fin.profiles.find(x=>x.id===p.profile_id),fx=Object.entries(finFixed(p.id,m)).reduce((s,[k,v])=>s+(finComp(k)?.kind==="deduction"?-v:v),0);
        return `<tr><td><strong>${e(p.full_name)}</strong><div class="metric-note"><span>${e(finTitle(p.title_id)?.name||"—")}</span></div>${p.notes?`<div class="metric-note" dir="auto">${e(p.notes)}</div>`:""}</td><td class="num" dir="ltr">${fx?finMoney(fx):'<span class="fine">—</span>'}</td><td>${e(finHead(p.heading_id)?.name||"—")}</td><td>${pr?e(pr.full_name):'<span class="fine">Not linked</span>'}</td><td><span class="status-tag ${p.is_active?"active":"inactive"}">${p.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-file="${e(p.id)}">Pay file</button></td></tr>`;}).join("")}</tbody></table>`
        :'<div class="admin-empty">No people yet. Add the people you pay each month.</div>';
    }
    // ---- Setup: columns, titles, headings ----
    function renderFinSetup(){
      const e=escapeHtml,u=finUnpaidComp();
      byId("finCompList").innerHTML=`<table class="admin-table"><thead><tr><th>Column</th><th>Type</th><th>Repeats</th><th>Default amount</th><th>Status</th><th></th></tr></thead><tbody>${fin.comps.map(c=>`<tr><td><strong>${e(c.name)}</strong>${c.is_unpaid_leave?'<div class="metric-note">Unpaid leave · amount per day</div>':""}</td><td><span class="status-tag ${c.kind==="deduction"?"suspended":"active"}">${c.kind==="deduction"?"Deducted":"Added"}</span></td><td>${c.is_recurring?"Every month":"One time"}</td><td dir="ltr">${c.default_amount==null?'<span class="fine">—</span>':finMoney(c.default_amount)}</td><td><span class="status-tag ${c.is_active?"active":"inactive"}">${c.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-comp="${e(c.id)}">Edit</button></td></tr>`).join("")}</tbody></table>`;
      byId("finTitleList").innerHTML=`<table class="admin-table"><thead><tr><th>Job title</th><th>Default amounts</th><th>Status</th><th></th></tr></thead><tbody>${fin.titles.map(t=>{const d=Object.entries(t.defaults||{}).filter(([k,v])=>finComp(k)&&v!==""&&v!=null);
        return `<tr><td><strong>${e(t.name)}</strong></td><td>${d.length?d.map(([k,v])=>`<span class="fin-chip"><span>${e(finComp(k).name)}</span> <bdi dir="ltr">${finMoney(v)}</bdi></span>`).join(" "):'<span class="fine">None</span>'}</td><td><span class="status-tag ${t.is_active?"active":"inactive"}">${t.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-title="${e(t.id)}">Edit</button></td></tr>`;}).join("")}</tbody></table>`;
      byId("finHeadList").innerHTML=`<table class="admin-table"><thead><tr><th>Heading</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${fin.heads.map(h=>`<tr><td><strong>${e(h.name)}</strong></td><td>${h.kind==="items"?"Items with an amount":"People with pay columns"}</td><td><span class="status-tag ${h.is_active?"active":"inactive"}">${h.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-head="${e(h.id)}">Edit</button></td></tr>`).join("")}</tbody></table>`;
    }
    async function finSimpleDialog(kind,row){
      const e=escapeHtml,isC=kind==="comp",isT=kind==="title",isH=kind==="head";
      const titleTxt=isC?(row?"Edit pay column":"New pay column"):isT?(row?"Edit title":"New title"):(row?"Edit heading":"New heading");
      const u=finUnpaidComp();
      const extra=isC?`<div><label for="fsKind">Type</label><select id="fsKind"><option value="earning"${row?.kind!=="deduction"?" selected":""}>Added to pay</option><option value="deduction"${row?.kind==="deduction"?" selected":""}>Deducted from pay</option></select></div>
          <div><label for="fsDef">Default amount (SYP)</label>${finAmountInput("fsDef",row?.default_amount,null)}</div>
          ${row?.is_report_penalty?`<div><label for="fsLate3">Per 3 late reports (SYP)</label>${finAmountInput("fsLate3",row?.late3_amount,null)}</div><p class="fine wide" style="margin:0">Report penalty: the default amount is per report not submitted. Suggested in the payroll when someone has a report not submitted or 3 late reports. Reports submitted after the deadline are shown without a suggested amount. You decide whether to deduct.</p>`:`<label class="wide pick pick-plain"><input type="checkbox" id="fsUnpaid"${row?.is_unpaid_leave?" checked":""}${u&&u.id!==row?.id?" disabled":""}><span>This is the unpaid leave column (default = amount per day)</span><small></small></label>${row?.is_advance?"":`<label class="wide pick pick-plain"><input type="checkbox" id="fsRec"${row?.is_recurring?" checked":""}><span>Repeats every month (fixed pay)</span><small>One-time columns start empty each month.</small></label>`}`}`
        :isT?`<div class="wide"><label>Default amounts for this title</label><div class="fin-rows">${fin.comps.filter(c=>c.is_active&&!c.is_report_penalty).map(c=>`<div class="fin-row"><label for="ft_${c.id}">${e(c.name)} <span class="fine">${c.is_unpaid_leave?"Per day":c.kind==="deduction"?"Deducted":"Added"}</span></label>${finAmountInput("ft_"+c.id,row?.defaults?.[c.id],c.default_amount)}</div>`).join("")}</div><p class="fine" style="margin:4px 0 0">New people with this title start with these amounts. Empty means the column does not apply.</p></div>`
        :`<div><label for="fsKind">Type</label><select id="fsKind"><option value="people"${row?.kind!=="items"?" selected":""}>People with pay columns</option><option value="items"${row?.kind==="items"?" selected":""}>Items with an amount</option></select></div>`;
      const out=await openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${titleTxt}</h2>
        <div${isT?' class="wide"':""}><label for="fsName">Name *</label><input id="fsName" maxlength="80" dir="auto" value="${e(row?.name||"")}"></div>${extra}
        ${row?`<label class="wide pick pick-plain"><input type="checkbox" id="fsActive"${row.is_active?" checked":""}><span>Active</span><small></small></label>`:""}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);dlg.style.maxWidth="560px";dlg.style.width="94%";
          dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});
          $("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),name=$("#fsName").value.trim();if(!name){er.textContent=T("Write a name.");er.classList.remove("hidden");return;}
            const tbl=isC?"fin_components":isT?"fin_titles":"fin_headings",list=isC?fin.comps:isT?fin.titles:fin.heads;
            const r0={name};if(row)r0.is_active=$("#fsActive").checked;else r0.sort=list.length+1;
            if(isC){r0.kind=$("#fsKind").value;r0.default_amount=finParse($("#fsDef").value);r0.is_unpaid_leave=!!$("#fsUnpaid")?.checked;if(r0.is_unpaid_leave)r0.kind="deduction";if($("#fsRec"))r0.is_recurring=$("#fsRec").checked&&!r0.is_unpaid_leave;if(row?.is_advance)r0.kind="deduction";if(row?.is_report_penalty){r0.kind="deduction";r0.late3_amount=finParse($("#fsLate3").value);}}
            if(isH)r0.kind=$("#fsKind").value;
            if(isT){const d={};fin.comps.forEach(c=>{const i=dlg.querySelector("#ft_"+c.id);if(i){const n=finParse(i.value);if(n!=null)d[c.id]=n;}});r0.defaults=d;}
            const r=row?await supabaseClient.from(tbl).update(r0).eq("id",row.id):await supabaseClient.from(tbl).insert(r0);
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");return;}f2(true);});});
      if(out){toast("Saved.");await finLoadSetup(true);renderFinSetup();if(fin.period)renderFinance();}
    }
    async function finSetupLoad(){if(!await finEnsure())return;await finLoadSetup();renderFinSetup();}
    async function finPeopleLoad(){if(!await finEnsure())return;await finLoadSetup();renderFinPeople();}
    // ---- Finance Excel (ExcelJS, styled) ----
    function finExcelModel(scope){
      const P=fin.period,ar=document.documentElement.lang==="ar",want=h=>!scope||scope==="all"||h?.kind===(scope==="payroll"?"people":"items"),T0=finTotals(fin.lines.filter(l=>want(finHead(l.heading_id))));
      const heads=fin.heads.filter(h=>want(h)&&fin.lines.some(l=>l.heading_id===h.id));
      const pHeads=heads.filter(h=>h.kind==="people"),iHeads=heads.filter(h=>h.kind==="items");
      const pl=fin.lines.filter(l=>finHead(l.heading_id)?.kind==="people");
      const usedC=fin.comps.filter(c=>pl.some(l=>l.values&&l.values[c.id]!=null&&l.values[c.id]!==""));
      const earn=usedC.filter(c=>c.kind==="earning").sort((a,b)=>a.sort-b.sort),ded=usedC.filter(c=>c.kind==="deduction").sort((a,b)=>a.sort-b.sort);
      const changes=[];
      if(fin.prev){fin.lines.filter(l=>want(finHead(l.heading_id))).forEach(l=>{const p=finPrevLine(l),h=finHead(l.heading_id);
        if(!p){changes.push({name:l.label,head:h?.name||"",col:T("New this month"),was:null,now:finCalc(l).net});return;}
        if(h?.kind==="items"){if(Number(p.amount||0)!==Number(l.amount||0))changes.push({name:l.label,head:h.name,col:T("Amount"),was:Number(p.amount||0),now:Number(l.amount||0)});return;}
        const keys=new Set([...Object.keys(l.values||{}),...Object.keys(p.values||{})]);
        keys.forEach(k=>{const c=finComp(k);if(!c)return;const a=Number(p.values?.[k]||0),b=Number(l.values?.[k]||0);if(a!==b)changes.push({name:l.label,head:h?.name||"",col:c.name,was:a,now:b,ded:c.kind==="deduction"});});});
        fin.prevLines.filter(p=>want(finHead(p.heading_id))).forEach(p=>{if(!fin.lines.some(l=>p.person_id?l.person_id===p.person_id:(l.heading_id===p.heading_id&&l.label===p.label)))changes.push({name:p.label,head:finHead(p.heading_id)?.name||"",col:T("Not in this month"),was:finCalc(p).net,now:null});});}
      return {ar,scope:scope||"all",handout:finMode(P)!=="direct",month:finMonthLabel(P.month),monthIso:String(P.month).slice(0,7),status:T((FIN_STEPS.find(s=>s[0]===P.status)||[0,P.status])[1]),
        created:String(P.created_at||"").slice(0,10),approved:String(P.approved_at||"").slice(0,10),sent:String(P.sent_at||"").slice(0,10),
        prevMonth:fin.prev?finMonthLabel(fin.prev.month):null,earn:earn.map(c=>Object.assign({},c,{name:T(c.name)})),ded:ded.map(c=>Object.assign({},c,{name:T(c.name)})),
        people:pHeads.map(h=>({id:h.id,name:T(h.name),lines:fin.lines.filter(l=>l.heading_id===h.id).map(l=>({name:l.label,title:T(l.title_name||""),values:l.values||{},days:Number(l.unpaid_days)||0,note:l.note||"",net:finCalc(l).net,paid:String(l.paid_at||"").slice(0,10)}))})),
        items:iHeads.map(h=>({id:h.id,name:T(h.name),lines:fin.lines.filter(l=>l.heading_id===h.id).map(l=>({desc:l.label,amount:Number(l.amount||0),note:l.note||""}))})),
        totals:heads.map(h=>{const t=T0.by.get(h.id);return {id:h.id,name:T(h.name),kind:h.kind,n:t.n,earn:t.earn,ded:t.ded,net:t.net};}),grand:T0.all,changes};
    }
    async function ensureExcelJS(){await loadScriptOnce("https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js",()=>!!window.ExcelJS,45000);return window.ExcelJS;}
    function finBuildWorkbook(ExcelJS,M){
      const wb=new ExcelJS.Workbook();wb.creator="Zyara";wb.created=new Date();
      const NAVY="FF10243A",TEAL="FF0F8B83",TEAL_L="FFE6F4F2",GRAY_L="FFF5F7F9",LINE="FFD5DCE3",WHITE="FFFFFFFF",MUTED="FF5B6B7A";
      const font=(o)=>Object.assign({name:"Arial",size:10,color:{argb:"FF1F2A37"}},o||{});
      const thin={style:"thin",color:{argb:LINE}},box={top:thin,left:thin,bottom:thin,right:thin};
      const fill=c=>({type:"pattern",pattern:"solid",fgColor:{argb:c}});
      const NUM="#,##0;[Red]-#,##0;\"–\"";
      const view=r=>[{state:"frozen",ySplit:r,rightToLeft:M.ar,showGridLines:false}];
      const titleBlock=(ws,cols,title)=>{ws.mergeCells(1,1,1,cols);const a=ws.getCell(1,1);a.value=title;a.font=font({size:16,bold:true,color:{argb:NAVY}});a.alignment={vertical:"middle",horizontal:M.ar?"right":"left"};ws.getRow(1).height=28;
        ws.mergeCells(2,1,2,cols);const b=ws.getCell(2,1);b.value=`Medfield · Zyara — ${T("Medical Promotion Field Management")}`;b.font=font({size:9,color:{argb:MUTED}});
        ws.mergeCells(3,1,3,cols);const c=ws.getCell(3,1);c.value=`${T("Month")}: ${M.month}   ·   ${T("Status")}: ${M.status}   ·   ${T("Currency")}: SYP`;c.font=font({size:10,bold:true,color:{argb:TEAL}});ws.getRow(3).height=18;};
      const headRow=(ws,r,vals)=>{const row=ws.getRow(r);vals.forEach((v,i)=>{const c=row.getCell(i+1);c.value=v;c.font=font({bold:true,color:{argb:WHITE}});c.fill=fill(NAVY);c.border=box;c.alignment={vertical:"middle",horizontal:i>=1?"center":"center",wrapText:true};});row.height=30;};
      const secRow=(ws,r,cols,text)=>{ws.mergeCells(r,1,r,cols);const c=ws.getCell(r,1);c.value=text;c.font=font({bold:true,size:11,color:{argb:WHITE}});c.fill=fill(TEAL);c.alignment={vertical:"middle",horizontal:M.ar?"right":"left",indent:1};ws.getRow(r).height=22;};
      const L=n=>{let s="";n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;};
      const setup=(ws,land)=>{ws.pageSetup={paperSize:9,orientation:land?"landscape":"portrait",fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:0.4,right:0.4,top:0.5,bottom:0.5,header:0.2,footer:0.2}};
        ws.headerFooter={oddFooter:`&L&8Medfield · Zyara&C&8${M.month}&R&8${T("Page")} &P / &N`};};
      // Payroll sheet
      const ws=wb.addWorksheet(T("Payroll").slice(0,31),{views:view(3)});setup(ws,true);
      const E=M.earn.length,D=M.ded.length,hasDays=M.ded.some(c=>c.is_unpaid_leave);
      const cols=[T("No."),T("Name"),T("Job title"),...M.earn.map(c=>c.name),T("Gross pay"),...M.ded.map(c=>c.name),T("Total deductions"),T("Net pay"),T("Notes")];
      const nC=cols.length,cGross=4+E,cDed0=cGross+1,cTD=cGross+D+1,cNet=cTD+1,cNote=cNet+1;
      titleBlock(ws,nC,T("Payroll"));
      ws.columns=cols.map((h,i)=>({width:i===0?6:i===1?28:i===2?16:i===nC-1?30:15}));
      let r=5;const subRefs=[];
      M.people.forEach(h=>{secRow(ws,r,nC,`${h.name}  (${h.lines.length})`);r++;headRow(ws,r,cols);r++;const first=r;
        h.lines.forEach((l,i)=>{const row=ws.getRow(r);row.getCell(1).value=i+1;row.getCell(2).value=l.name;row.getCell(3).value=l.title;
          M.earn.forEach((c,j)=>{const v=l.values[c.id];row.getCell(4+j).value=v==null||v===""?null:Number(v);});
          let g=0;M.earn.forEach(c=>{g+=Number(l.values[c.id]||0);});
          row.getCell(cGross).value={formula:E?`SUM(${L(3)}${r}:${L(2+E)}${r})`:"0",result:g};
          let dd=0;M.ded.forEach((c,j)=>{const v=l.values[c.id];row.getCell(cDed0+j).value=v==null||v===""?null:Number(v);dd+=Number(v||0);
            if(c.is_unpaid_leave&&l.days){row.getCell(cDed0+j).note=`${l.days} ${T("unpaid day(s)")}`;}});
          row.getCell(cTD).value={formula:D?`SUM(${L(cDed0-1)}${r}:${L(cDed0+D-2)}${r})`:"0",result:dd};
          row.getCell(cNet).value={formula:`${L(cGross-1)}${r}-${L(cTD-1)}${r}`,result:g-dd};
          row.getCell(cNote).value=[l.days?`${l.days} ${T("unpaid day(s)")}`:"",l.note].filter(Boolean).join(" · ")||null;
          for(let k=1;k<=nC;k++){const c=row.getCell(k);c.border=box;c.font=font(k===cNet?{bold:true}:{});if(k>=4&&k<cNote){c.numFmt=NUM;c.alignment={horizontal:"right"};}if(k===cNote)c.alignment={wrapText:true,vertical:"top"};if(i%2)c.fill=fill(GRAY_L);if(k===cGross||k===cTD)c.fill=fill("FFEEF2F6");if(k===cNet)c.fill=fill(TEAL_L);}
          r++;});
        const last=r-1,tr=ws.getRow(r);ws.mergeCells(r,1,r,3);tr.getCell(1).value=`${T("Total")} — ${h.name}`;
        for(let k=4;k<cNote;k++){const col=L(k-1);const sum=h.lines.reduce((s,l,i)=>{const cell=ws.getRow(first+i).getCell(k).value;return s+(typeof cell==="number"?cell:(cell&&cell.result)||0);},0);tr.getCell(k).value=h.lines.length?{formula:`SUM(${col}${first}:${col}${last})`,result:sum}:0;}
        for(let k=1;k<=nC;k++){const c=tr.getCell(k);c.font=font({bold:true});c.fill=fill(TEAL_L);c.border={top:{style:"thin",color:{argb:TEAL}},bottom:{style:"double",color:{argb:TEAL}},left:thin,right:thin};if(k>=4&&k<cNote){c.numFmt=NUM;c.alignment={horizontal:"right"};}}
        tr.height=20;subRefs.push({id:h.id,row:r});r+=2;});
      if(M.people.length){const gr=ws.getRow(r);ws.mergeCells(r,1,r,3);gr.getCell(1).value=T("Grand total — people");
        [cGross,cTD,cNet].forEach(k=>{const col=L(k-1);const res=subRefs.reduce((s,x)=>{const v=ws.getRow(x.row).getCell(k).value;return s+((v&&v.result)||0);},0);gr.getCell(k).value={formula:subRefs.map(x=>`${col}${x.row}`).join("+"),result:res};});
        for(let k=1;k<=nC;k++){const c=gr.getCell(k);c.font=font({bold:true,color:{argb:WHITE}});c.fill=fill(NAVY);c.border=box;if(k>=4&&k<cNote){c.numFmt=NUM;c.alignment={horizontal:"right"};}}gr.height=22;}
      // Items sheet
      const itemRefs=[];
      if(M.items.length){const wi=wb.addWorksheet(T("Expenses").slice(0,31),{views:view(3)});setup(wi,false);
        wi.columns=[{width:6},{width:44},{width:18},{width:40}];titleBlock(wi,4,T("Expenses"));let q=5;
        M.items.forEach(h=>{secRow(wi,q,4,`${h.name}  (${h.lines.length})`);q++;headRow(wi,q,[T("No."),T("Description"),T("Amount"),T("Notes")]);q++;const f0=q;
          h.lines.forEach((l,i)=>{const row=wi.getRow(q);row.getCell(1).value=i+1;row.getCell(2).value=l.desc;row.getCell(3).value=l.amount;row.getCell(4).value=l.note||null;
            for(let k=1;k<=4;k++){const c=row.getCell(k);c.border=box;c.font=font();if(i%2)c.fill=fill(GRAY_L);}row.getCell(3).numFmt=NUM;row.getCell(4).alignment={wrapText:true};q++;});
          const tr=wi.getRow(q);wi.mergeCells(q,1,q,2);tr.getCell(1).value=`${T("Total")} — ${h.name}`;const tot=h.lines.reduce((s,l)=>s+l.amount,0);
          tr.getCell(3).value=h.lines.length?{formula:`SUM(C${f0}:C${q-1})`,result:tot}:0;
          for(let k=1;k<=4;k++){const c=tr.getCell(k);c.font=font({bold:true});c.fill=fill(TEAL_L);c.border={top:{style:"thin",color:{argb:TEAL}},bottom:{style:"double",color:{argb:TEAL}},left:thin,right:thin};}tr.getCell(3).numFmt=NUM;
          itemRefs.push({id:h.id,row:q,sheet:wi.name});q+=2;});}
      // Summary sheet (first)
      const sm=wb.addWorksheet(T("Summary").slice(0,31),{views:view(3)});setup(sm,false);
      sm.columns=[{width:30},{width:12},{width:20},{width:20},{width:22}];titleBlock(sm,5,T(M.scope==="payroll"?"Monthly payroll":M.scope==="expenses"?"Monthly expenses":"Monthly payroll and expenses request"));
      const info=[[T("Prepared on"),M.created],[T("Approved on"),M.approved||"—"],[T("Sent to the company"),M.sent||"—"]];
      info.forEach((x,i)=>{const row=sm.getRow(5+i);row.getCell(1).value=x[0];row.getCell(1).font=font({color:{argb:MUTED}});row.getCell(2).value=x[1];row.getCell(2).font=font({bold:true});});
      let s=9;headRow(sm,s,[T("Heading"),T("Lines"),T("Added"),T("Deducted"),T("Net amount")]);s++;const s0=s;
      const qs=n=>`'${String(n).replace(/'/g,"''")}'`;
      M.totals.forEach((t,i)=>{const row=sm.getRow(s);row.getCell(1).value=t.name;row.getCell(2).value=t.n;
        const ref=t.kind==="people"?subRefs.find(x=>x.id===t.id):itemRefs.find(x=>x.id===t.id);
        if(t.kind==="people"&&ref){row.getCell(3).value={formula:`${qs(ws.name)}!${L(cGross-1)}${ref.row}`,result:t.earn};row.getCell(4).value={formula:`${qs(ws.name)}!${L(cTD-1)}${ref.row}`,result:t.ded};row.getCell(5).value={formula:`${qs(ws.name)}!${L(cNet-1)}${ref.row}`,result:t.net};}
        else if(ref){row.getCell(3).value={formula:`${qs(ref.sheet)}!C${ref.row}`,result:t.earn};row.getCell(4).value=0;row.getCell(5).value={formula:`${qs(ref.sheet)}!C${ref.row}`,result:t.net};}
        for(let k=1;k<=5;k++){const c=row.getCell(k);c.border=box;c.font=font(k===5?{bold:true}:{});if(k>=3)c.numFmt=NUM;if(i%2)c.fill=fill(GRAY_L);}row.getCell(2).alignment={horizontal:"center"};s++;});
      const g=sm.getRow(s);g.getCell(1).value=T("Total requested");g.getCell(2).value={formula:`SUM(B${s0}:B${s-1})`,result:M.grand.n};
      ["C","D","E"].forEach((col,j)=>{g.getCell(3+j).value={formula:`SUM(${col}${s0}:${col}${s-1})`,result:[M.grand.earn,M.grand.ded,M.grand.net][j]};});
      for(let k=1;k<=5;k++){const c=g.getCell(k);c.font=font({bold:true,size:11,color:{argb:WHITE}});c.fill=fill(NAVY);c.border=box;if(k>=3)c.numFmt=NUM;}g.getCell(2).alignment={horizontal:"center"};g.height=24;
      s+=3;
      [[T("Prepared by"),1],[T("Approved by"),3],[T("Received by"),5]].forEach(([lbl,col])=>{const c=sm.getCell(s,col);c.value=lbl;c.font=font({bold:true,color:{argb:NAVY}});
        [[T("Name"),1],[T("Signature"),3],[T("Date"),5]].forEach(([l2,dy])=>{const x=sm.getCell(s+dy,col);x.value=`${l2}:`;x.font=font({color:{argb:MUTED}});x.border={bottom:{style:"thin",color:{argb:"FF9AA8B6"}}};});});
      // Changes sheet
      const wc=wb.addWorksheet(T("Changes").slice(0,31),{views:view(3)});setup(wc,false);wc.columns=[{width:28},{width:18},{width:24},{width:16},{width:16},{width:16}];
      titleBlock(wc,6,M.prevMonth?`${T("Changes compared with")} ${M.prevMonth}`:T("Changes"));
      if(!M.prevMonth||!M.changes.length){wc.getCell(5,1).value=M.prevMonth?T("No changes from last month."):T("No previous month to compare.");wc.getCell(5,1).font=font({italic:true,color:{argb:MUTED}});}
      else{headRow(wc,5,[T("Name"),T("Heading"),T("Column"),T("Last month"),T("This month"),T("Difference")]);
        M.changes.forEach((x,i)=>{const rr=6+i,row=wc.getRow(rr);row.values=[x.name,x.head,x.col,x.was,x.now];row.getCell(6).value={formula:`N(E${rr})-N(D${rr})`,result:Number(x.now||0)-Number(x.was||0)};
          for(let k=1;k<=6;k++){const c=row.getCell(k);c.border=box;c.font=font();if(k>=4)c.numFmt=NUM;if(i%2)c.fill=fill(GRAY_L);}});}
      // Hand-out list: one signature per person
      let wh=null;
      if(M.handout&&M.people.length){wh=wb.addWorksheet(T("Hand-out list").slice(0,31),{views:view(5)});setup(wh,false);wh.columns=[{width:6},{width:32},{width:18},{width:18},{width:16},{width:28}];
        titleBlock(wh,6,T("Hand-out list"));headRow(wh,5,[T("No."),T("Name"),T("Job title"),T("Net pay"),T("Paid on"),T("Signature")]);let q=6;
        M.people.forEach(h=>h.lines.forEach(l=>{if(!(l.net>0))return;const row=wh.getRow(q);row.values=[q-5,l.name,l.title,l.net,l.paid||null,null];row.height=26;for(let k=1;k<=6;k++){const c=row.getCell(k);c.border=box;c.font=font(k===4?{bold:true}:{});c.alignment={vertical:"middle"};}row.getCell(4).numFmt=NUM;q++;}));
        const tr=wh.getRow(q);wh.mergeCells(q,1,q,3);tr.getCell(1).value=T("Total");tr.getCell(4).value=q>6?{formula:`SUM(D6:D${q-1})`,result:M.people.reduce((a,h)=>a+h.lines.reduce((b,l)=>b+Math.max(0,l.net),0),0)}:0;for(let k=1;k<=6;k++){const c=tr.getCell(k);c.font=font({bold:true});c.fill=fill(TEAL_L);c.border=box;}tr.getCell(4).numFmt=NUM;}
      if(!M.people.length)wb.removeWorksheet(ws.id);
      // order: Summary, Payroll, Expenses, Hand-out list, Changes
      const order=[sm,...wb.worksheets.filter(w=>w===ws),...wb.worksheets.filter(w=>w!==sm&&w!==ws&&w!==wc&&w!==wh),...(wh?[wh]:[]),wc];order.forEach((w,i)=>{w.orderNo=i;});
      wb.views=[{activeTab:0}];
      return wb;
    }
    async function finExcel(){
      if(!fin.period){toast("Nothing to export.","error");return;}
      const scope=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">What should the Excel file include?</h2><p class="hint" style="margin:0">Salaries are confidential. Choose expenses only when someone should not see them.</p><button type="button" class="action-btn" data-x="all">Payroll and expenses</button><button type="button" class="action-btn secondary" data-x="payroll">Payroll only</button><button type="button" class="action-btn secondary" data-x="expenses">Expenses only</button><button type="button" class="action-btn secondary" data-x="">Cancel</button></div>`,(dlg,f2)=>{dlg.addEventListener("click",ev=>{const x=ev.target.closest("[data-x]");if(x)f2(x.dataset.x||null);});});
      if(!scope)return;const b=byId("finExcelBtn");setButtonBusy(b,true,"Preparing…");
      try{const X=await ensureExcelJS(),M=finExcelModel(scope),wb=finBuildWorkbook(X,M);
        const buf=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
        const a=document.createElement("a");a.href=url;a.download=`${{all:"Payroll and expenses",payroll:"Payroll",expenses:"Expenses"}[scope]} ${M.monthIso}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    byId("finMonth").addEventListener("change",()=>{if(!byId("finMonth").value)byId("finMonth").value=todayISO().slice(0,7);loadFinance();});
    byId("finExcelBtn").addEventListener("click",()=>finExcel());
    let finPQ;byId("finPeopleQ").addEventListener("input",()=>{(finPQ=finPQ||debounce(renderFinPeople,200))();});
    byId("financeManagementPage").addEventListener("change",e=>{const s=e.target.closest("[data-fin-addsel]");if(s&&s.value)finAddPersonLine(s.value);
      if(e.target.id==="finPayMode"){const v=e.target.value;supabaseClient.rpc("fin_set_pay_mode",{p_period:fin.period.id,p_mode:v}).then(r=>{if(r.error)toast(r.error.message,"error");else{fin.period.pay_mode=v;toast("Saved.");}renderFinance();});}});
    byId("financeManagementPage").addEventListener("click",async e=>{
      const q=s=>e.target.closest(s);let b;
      if(q("[data-fin-create]")){b=q("[data-fin-create]");setButtonBusy(b,true,"Preparing…");const r=await supabaseClient.rpc("fin_create_period",{p_month:byId("finMonth").value+"-01"});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Month prepared.");await loadFinance();return;}
      if((b=q("[data-fin-status]"))){const st=b.dataset.finStatus;const msg={reviewed:["Mark this month as reviewed?","You can still reopen it if something needs fixing."],approved:["Approve and lock this month?","After approval nothing can be changed unless you reopen it with a reason."],sent:["Mark as sent to the company?","Use this once you have sent the payroll file."],paid:finMode(fin.period)==="direct"?["Mark everyone as paid by the company?","This closes the month."]:["Close the month?","Everyone is marked as paid."]}[st];let got=null;
        if(st==="reviewed"){const n=finNotices().length,z=finNoPay().map(l=>l.label);msg[1]=[n?`${n} ${T("suggestion(s) in Payroll have no decision yet.")}`:"",z.length?`${T("No pay this month:")} ${z.join(", ")}.`:"",T(msg[1])].filter(Boolean).join(" ");}
        if(st==="received"){const tot=finTotals(fin.lines).all.net;const x=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Record the money received</h2><div><label for="frGot">Amount received (SYP) *</label>${finAmountInput("frGot",tot,null)}<p class="fine" style="margin:4px 0 0"><span>Requested:</span> <bdi dir="ltr">${finMoney(tot)}</bdi></p></div><div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,(dlg,f2)=>{finMoneyTyping(dlg);dlg.querySelector("[data-cancel]").addEventListener("click",()=>f2(null));dlg.querySelector("[data-ok]").addEventListener("click",()=>{const v=finParse(dlg.querySelector("#frGot").value);if(v!=null)f2({v});});});if(!x)return;got=x.v;}
        else         if(!await askConfirm(msg[0],msg[1],b.textContent.trim()))return;setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("fin_set_status",{p_period:fin.period.id,p_status:st,p_reason:null,p_amount:got});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Saved.");await loadFinance();return;}
      if(q("[data-fin-reopen]")){const x=await askNote("Reopen this month?","Write why it needs changes. The reason is recorded.",{required:true,okLabel:"Reopen"});if(!x)return;const r=await supabaseClient.rpc("fin_set_status",{p_period:fin.period.id,p_status:"draft",p_reason:x.note});if(r.error){toast(r.error.message,"error");return;}toast("Month reopened.");await loadFinance();return;}
      if(q("[data-fin-delperiod]")){if(!await askConfirm("Delete this month?","All lines of this draft month are removed. This cannot be undone.","Delete",true))return;const r=await supabaseClient.rpc("fin_delete_period",{p_period:fin.period.id});if(r.error){toast(r.error.message,"error");return;}toast("Month deleted.");await loadFinance();return;}
      if(q("[data-fin-payback]")){const x=await askNote("Reopen payments?","Write why it needs changes. The reason is recorded.",{required:true,okLabel:"Reopen"});if(!x)return;const r=await supabaseClient.rpc("fin_set_status",{p_period:fin.period.id,p_status:finStepsFor(fin.period).slice(-2)[0][0],p_reason:x.note,p_amount:null});if(r.error){toast(r.error.message,"error");return;}toast("Month reopened.");await loadFinance();return;}
      if((b=q("[data-fin-go]"))){subState.finance=b.dataset.finGo;applySub("finance");return;}
      if((b=q("[data-fin-file]"))){await finPayFile(b.dataset.finFile);return;}
      if(q("[data-fin-slips]")){finPrintSlips(fin.lines.filter(l=>finHead(l.heading_id)?.kind==="people"),fin.period);return;}
      if((b=q("[data-fin-pay]"))||(b=q("[data-fin-payall]"))||(b=q("[data-fin-unpay]"))){const all=b.hasAttribute("data-fin-payall"),undo=!!b.dataset.finUnpay,id=b.dataset.finPay||b.dataset.finUnpay;
        if(all&&!await askConfirm("Mark everyone as paid?","Use this after you have handed out the money.","Mark as paid"))return;setButtonBusy(b,true,"Saving…");
        const r=await supabaseClient.rpc("fin_mark_paid",{p_period:fin.period.id,p_lines:all?null:[id],p_paid:!undo,p_method:"cash"});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Saved.");await loadFinance();return;}
      if((b=q("[data-fin-pro]"))){const l=fin.lines.find(x=>x.id===b.dataset.finPro);if(!l)return;const m=finMonthISO(),pm=finPartMonth(l.person_id,m),full=finFixed(l.person_id,m),vals=Object.assign({},l.values||{});
        Object.entries(full).forEach(([k,v])=>{vals[k]=pm?Math.round(v*pm.n/pm.days):v;});setButtonBusy(b,true,"Saving…");
        const r=await supabaseClient.from("fin_lines").update({values:vals,prorated_days:pm?pm.n:null}).eq("id",l.id);if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Saved.");await loadFinance();return;}
      if((b=q("[data-fin-adv]"))){const l=fin.lines.find(x=>x.id===b.dataset.finAdv),c=finAdvComp();if(!l||!c)return;const vals=Object.assign({},l.values||{});vals[c.id]=Number(b.dataset.amt);setButtonBusy(b,true,"Saving…");
        const r=await supabaseClient.from("fin_lines").update({values:vals}).eq("id",l.id);if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Deduction applied.");await loadFinance();return;}
      if((b=q("[data-fin-skip]"))){const l=fin.lines.find(x=>x.id===b.dataset.finSkip);if(!l)return;setButtonBusy(b,true,"Saving…");if(await finDecide(l,{[b.dataset.k]:b.dataset.v}))await loadFinance();else setButtonBusy(b,false);return;}
      if((b=q("[data-fin-carry]"))){const l=fin.lines.find(x=>x.id===b.dataset.finCarry),un=b.dataset.c==="u",c=un?finUnpaidComp():finRepComp();if(!l||!c)return;const amt=Number(b.dataset.amt),vals=Object.assign({},l.values||{}),k=un?"cu":"cr";
        vals[c.id]=Number(vals[c.id]||0)+amt;setButtonBusy(b,true,"Saving…");const note=[l.note,`${T(c.name)}: ${finMoney(amt)} (${b.dataset.ds||finMonthLabel(fin.prev.month)})`].filter(Boolean).join(" · ").slice(0,300);
        if(await finDecide(l,{[k+"k"]:b.dataset.k,[k]:Number((l.decided||{})[k]||0)+amt},{values:vals,note})){toast("Deduction applied.");await loadFinance();}else setButtonBusy(b,false);return;}
      if((b=q("[data-fin-edit]"))){const l=fin.lines.find(x=>x.id===b.dataset.finEdit);if(l)finEditLine(l);return;}
      if((b=q("[data-fin-additem]"))){const h=finHead(b.dataset.finAdditem);if(h)finItemDialog(h,null);return;}
      if((b=q("[data-fin-newperson]"))){const p=await finPersonDialog(null,b.dataset.finNewperson);if(p&&fin.period&&!finLocked())await finAddPersonLine(p.id);else if(p)await loadFinance();return;}
      if(q("[data-fin-newhead]")||q("[data-fin-addhead]")){await finSimpleDialog("head",null);await loadFinance();return;}
      if((b=q("[data-fin-unpaid]"))){const l=fin.lines.find(x=>x.id===b.dataset.finUnpaid),u=finUnpaidComp();if(!l||!u)return;const vals=Object.assign({},l.values||{});vals[u.id]=Number(b.dataset.amt)+Number(l.decided?.cu||0);
        const r=await supabaseClient.from("fin_lines").update({values:vals,unpaid_days:Number(b.dataset.days)}).eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}toast("Deduction applied.");await loadFinance();return;}
      if((b=q("[data-fin-unpaid-set]"))){const l=fin.lines.find(x=>x.id===b.dataset.finUnpaidSet);if(!l)return;l.unpaid_days=Number(b.dataset.days);finEditLine(l);return;}
      if((b=q("[data-fin-rep]"))||(b=q("[data-fin-rep-set]"))){const id=b.dataset.finRep||b.dataset.finRepSet,l=fin.lines.find(x=>x.id===id),c=finRepComp();if(!l||!c)return;
        let amt=b.dataset.amt!=null?Number(b.dataset.amt)+Number(l.decided?.cr||0):null;
        if(amt==null){const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><bdi>${escapeHtml(l.label)}</bdi></h2><div><label for="frAmt">${escapeHtml(c.name)} (SYP)</label>${finAmountInput("frAmt",l.values?.[c.id],null)}</div><div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
          (dlg,f2)=>{dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});dlg.querySelector("[data-cancel]").addEventListener("click",()=>f2(null));dlg.querySelector("[data-ok]").addEventListener("click",()=>f2({v:finParse(dlg.querySelector("#frAmt").value)}));});
          if(!out)return;amt=out.v;}
        const vals=Object.assign({},l.values||{});if(amt==null||amt===0)delete vals[c.id];else vals[c.id]=amt;
        const r=await supabaseClient.from("fin_lines").update({values:vals,report_missed:Number(b.dataset.missed),report_late:Number(b.dataset.late),report_after:Number(b.dataset.after||0)}).eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}toast("Deduction applied.");await loadFinance();return;}
      if(q("[data-fin-addperson]")){if(await finPersonDialog(null))renderFinPeople();return;}
      if((b=q("[data-fin-comp]"))){finSimpleDialog("comp",finComp(b.dataset.finComp));return;}
      if((b=q("[data-fin-title]"))){finSimpleDialog("title",finTitle(b.dataset.finTitle));return;}
      if((b=q("[data-fin-head]"))){finSimpleDialog("head",finHead(b.dataset.finHead));return;}
      if(q("[data-fin-newcomp]")){finSimpleDialog("comp",null);return;}
      if(q("[data-fin-newtitle]")){finSimpleDialog("title",null);return;}
      if(q("[data-fin-newhead2]")){finSimpleDialog("head",null);return;}
    });
