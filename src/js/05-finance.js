    // ==== Finance (admin only): payroll and allocations ====
    const fin={titles:[],heads:[],comps:[],people:[],profiles:[],period:null,lines:[],prev:null,prevLines:[],unpaid:[],reports:[],ignored:new Set(),setup:false,seq:0};
    const finMoney=n=>Number(n||0).toLocaleString("en-US",{maximumFractionDigits:0});
    const FIN_STEPS=[["draft","Draft"],["reviewed","Reviewed"],["approved","Approved and locked"],["sent","Sent to the company"],["received","Money received"]];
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
    function finDefaultFor(l,c){if(c.is_report_penalty)return null;const p=finPerson(l.person_id),t=p&&finTitle(p.title_id);const td=t&&t.defaults&&t.defaults[c.id];return td!=null&&td!==""?Number(td):(c.default_amount!=null?Number(c.default_amount):null);}
    const finPrevLine=l=>fin.prevLines.find(x=>l.person_id?x.person_id===l.person_id:(x.heading_id===l.heading_id&&x.label===l.label));
    const finLocked=()=>!fin.period||fin.period.status!=="draft";
    async function finLoadSetup(force){
      if(fin.setup&&!force)return;
      const [t,h,c,p,pr]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("fin_titles").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_headings").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_components").select("*").order("sort").order("name")),
        fetchAllStage8Rows(()=>supabaseClient.from("fin_people").select("*").order("full_name").order("id")),
        fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,full_name,member_code,role,status").order("full_name").order("id"))]);
      Object.assign(fin,{titles:t,heads:h,comps:c,people:p,profiles:pr,setup:true});
    }
    async function loadFinance(){
      if(currentProfile?.role!=="platform_admin")return;
      const mi=byId("finMonth");if(!mi.value)mi.value=todayISO().slice(0,7);
      const seq=++fin.seq,month=mi.value+"-01";
      byId("finBody").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{
        await finLoadSetup();
        const pr=await supabaseClient.from("fin_periods").select("*").eq("month",month).maybeSingle();if(pr.error)throw pr.error;
        const pv=await supabaseClient.from("fin_periods").select("*").lt("month",month).order("month",{ascending:false}).limit(1).maybeSingle();if(pv.error)throw pv.error;
        const [lines,prevLines,un,rd]=await Promise.all([pr.data?fetchAllStage8Rows(()=>supabaseClient.from("fin_lines").select("*").eq("period_id",pr.data.id).order("sort").order("label").order("id")):Promise.resolve([]),
          pv.data?fetchAllStage8Rows(()=>supabaseClient.from("fin_lines").select("*").eq("period_id",pv.data.id).order("id")):Promise.resolve([]),
          supabaseClient.rpc("fin_unpaid_days",{p_month:month}),supabaseClient.rpc("fin_report_days",{p_month:month})]);
        if(seq!==fin.seq)return;
        Object.assign(fin,{period:pr.data||null,prev:pv.data||null,lines,prevLines,unpaid:un.error?[]:(un.data||[]),reports:rd.error?[]:(rd.data||[])});
        renderFinance();
      }catch(err){if(seq===fin.seq)byId("finBody").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;}
    }
    function renderFinance(){
      const e=escapeHtml,m=byId("finMonth").value+"-01",P=fin.period;
      byId("finExcelBtn").classList.toggle("hidden",!P);
      if(!P){byId("finBody").innerHTML=`<div class="admin-empty"><p style="margin:0 0 10px"><span>No payroll for</span> <strong>${e(finMonthLabel(m))}</strong> <span>yet.</span></p><p class="fine" style="margin:0 0 12px">${fin.prev?`<span>It starts as a copy of</span> <strong>${e(finMonthLabel(fin.prev.month))}</strong><span>, plus anyone new on the people list.</span>`:"It starts from the people list and each title's default amounts."}</p><button type="button" class="action-btn" data-fin-create>Prepare this month</button></div>`;return;}
      const T0=finTotals(fin.lines),idx=FIN_STEPS.findIndex(s=>s[0]===P.status),locked=finLocked();
      const next={draft:["reviewed","Mark as reviewed"],reviewed:["approved","Approve and lock"],approved:["sent","Mark as sent to the company"],sent:["received","Mark money received"]}[P.status];
      const when={reviewed:P.reviewed_at,approved:P.approved_at,sent:P.sent_at,received:P.received_at};
      const steps=`<div class="fin-steps">${FIN_STEPS.map(([k,l],i)=>`<span class="fin-step${i<idx?" done":i===idx?" on":""}"><b>${i+1}</b> <span>${l}</span>${when[k]&&i<=idx?`<small dir="ltr">${e(String(when[k]).slice(0,10))}</small>`:""}</span>`).join('<i aria-hidden="true">›</i>')}</div>
        <div class="admin-actions" style="margin:10px 0 14px">${next?`<button type="button" class="action-btn" data-fin-status="${next[0]}">${next[1]}</button>`:""}${P.status!=="draft"?'<button type="button" class="action-btn secondary" data-fin-reopen>Reopen for changes</button>':'<button type="button" class="action-btn danger" data-fin-delperiod style="margin-inline-start:auto">Delete this month</button>'}</div>
        ${locked?'<p class="fine" style="margin:-6px 0 12px">This month is locked. Reopen it to make changes; the reason is recorded.</p>':""}`;
      const heads=fin.heads.filter(h=>h.is_active||fin.lines.some(l=>l.heading_id===h.id));
      const tiles=`<div class="stage8-grid stat-chips">${heads.map(h=>{const t=T0.by.get(h.id);return `<div class="stage8-stat"><small>${e(h.name)}</small><strong dir="ltr">${finMoney(t?t.net:0)}</strong><span>${t?t.n:0} line(s)</span></div>`;}).join("")}<div class="stage8-stat fin-total"><small>Total requested</small><strong dir="ltr">${finMoney(T0.all.net)}</strong><span>SYP</span></div></div>`;
      const ucomp=finUnpaidComp(),notes=fin.unpaid.map(u=>{const l=fin.lines.find(x=>x.person_id===u.person_id);if(!l||fin.ignored.has(l.id)||Number(l.unpaid_days)===Number(u.days))return "";
        const rate=finUnpaidRate(l),amt=rate!=null?rate*Number(u.days):null;
        return `<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>has</span> <b>${Number(u.days)}</b> <span>unpaid day(s) off in</span> ${e(finMonthLabel(m))} <span class="fine" dir="ltr">(${(u.dates||[]).map(d=>e(String(d).slice(5))).join(", ")})</span>.${rate!=null?` <span>Default rate:</span> <bdi dir="ltr">${finMoney(rate)}</bdi> <span>per day</span>.`:""}</div>
          ${locked||!ucomp?"":`<div class="admin-actions">${amt!=null?`<button type="button" class="action-btn" data-fin-unpaid="${e(l.id)}" data-days="${Number(u.days)}" data-amt="${amt}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}<button type="button" class="action-btn secondary" data-fin-unpaid-set="${e(l.id)}" data-days="${Number(u.days)}">Set an amount</button><button type="button" class="action-btn secondary" data-fin-ignore="${e(l.id)}">Ignore</button></div>`}</div>`;}).join("");
      const rcomp=finRepComp(),rnotes=(fin.reports||[]).map(r=>{const l=fin.lines.find(x=>x.person_id===r.person_id);if(!l||fin.ignored.has("r"+l.id)||(Number(l.report_missed)===Number(r.missed)&&Number(l.report_late)===Number(r.late)&&Number(l.report_after||0)===Number(r.after||0)))return "";
        const amt=finRepAmount(r),ds=a=>(a||[]).map(d=>e(String(d).slice(5))).join(", ");
        return `<div class="fin-note"><div><strong>${e(l.label)}</strong> <span>reporting in</span> ${e(finMonthLabel(m))}: ${[[r.missed,"report(s) not submitted",r.missed_dates],[r.after,"report(s) submitted after deadline",r.after_dates],[r.late,"late report(s)",r.late_dates]].filter(x=>Number(x[0])).map(x=>`<b>${Number(x[0])}</b> <span>${x[1]}</span> <span class="fine" dir="ltr">(${ds(x[2])})</span>`).join(" · ")}. <span>Decide whether to deduct.</span>${Number(r.after)&&amt!=null?' <span class="fine">The suggested amount does not include reports submitted after the deadline.</span>':""}${rcomp?"":' <span class="fine">Add a “Report penalty” column in Setup to deduct.</span>'}</div>
          ${locked||!rcomp?"":`<div class="admin-actions">${amt!=null?`<button type="button" class="action-btn" data-fin-rep="${e(l.id)}" data-missed="${Number(r.missed)}" data-after="${Number(r.after||0)}" data-late="${Number(r.late)}" data-amt="${amt}"><span>Deduct</span> <bdi dir="ltr">${finMoney(amt)}</bdi></button>`:""}<button type="button" class="action-btn secondary" data-fin-rep-set="${e(l.id)}" data-missed="${Number(r.missed)}" data-after="${Number(r.after||0)}" data-late="${Number(r.late)}">Set an amount</button><button type="button" class="action-btn secondary" data-fin-rep-ignore="${e(l.id)}">Ignore</button></div>`}</div>`;}).join("");
      const sec=heads.map(h=>{const ls=fin.lines.filter(l=>l.heading_id===h.id),t=T0.by.get(h.id)||{net:0};
        if(h.kind==="items")return `<section class="fin-sec"><div class="fin-sec-h"><h3>${e(h.name)}</h3><b dir="ltr">${finMoney(t.net)}</b></div>${ls.length?`<table class="admin-table"><thead><tr><th>Description</th><th>Amount</th><th>Notes</th><th></th></tr></thead><tbody>${ls.map(l=>{const pl=finPrevLine(l),ch=pl&&Number(pl.amount||0)!==Number(l.amount||0);return `<tr><td dir="auto"><strong>${e(l.label)}</strong></td><td class="num${ch?" fin-ch":""}"${ch?` title="${e(T("Last month"))}: ${finMoney(pl.amount)}"`:""} dir="ltr">${finMoney(l.amount)}</td><td dir="auto">${e(l.note||"")}</td><td>${locked?"":`<button type="button" class="action-btn secondary" data-fin-edit="${e(l.id)}">Edit</button>`}</td></tr>`;}).join("")}</tbody></table>`:'<div class="fine" style="padding:6px 0">Nothing added.</div>'}${locked?"":`<button type="button" class="action-btn secondary" data-fin-additem="${e(h.id)}" style="margin-top:8px">Add an item</button>`}</section>`;
        const used=fin.comps.filter(c=>ls.some(l=>l.values&&l.values[c.id]!=null&&l.values[c.id]!=="")).sort((a,b)=>(a.kind===b.kind?a.sort-b.sort:a.kind==="earning"?-1:1));
        const avail=fin.people.filter(p=>p.is_active&&p.heading_id===h.id&&!fin.lines.some(l=>l.person_id===p.id));
        return `<section class="fin-sec"><div class="fin-sec-h"><h3>${e(h.name)}</h3><b dir="ltr">${finMoney(t.net)}</b></div>${ls.length?`<div class="admin-table-wrap"><table class="admin-table fin-table sticky-first"><thead><tr><th>Name</th><th>Job title</th>${used.map(c=>`<th class="num${c.kind==="deduction"?" fin-ded":""}">${e(c.name)}</th>`).join("")}<th class="num">Net</th><th></th></tr></thead><tbody>${ls.map(l=>{const pl=finPrevLine(l),c0=finCalc(l);
          return `<tr><td><strong>${e(l.label)}</strong>${l.note?`<div class="metric-note" dir="auto">${e(l.note)}</div>`:""}</td><td>${e(l.title_name||"")}</td>${used.map(c=>{const v=l.values?.[c.id],pv=pl?.values?.[c.id],ch=!!pl&&Number(v||0)!==Number(pv||0);
            return `<td class="num${ch?" fin-ch":""}${c.kind==="deduction"?" fin-ded":""}"${ch?` title="${e(T("Last month"))}: ${pv==null?"—":finMoney(pv)}"`:""} dir="ltr">${v==null||v===""?'<span class="fine">—</span>':(c.kind==="deduction"?"−":"")+finMoney(v)}${c.is_unpaid_leave&&Number(l.unpaid_days)?`<div class="fine">${Number(l.unpaid_days)} <span>day(s)</span></div>`:""}</td>`;}).join("")}<td class="num" dir="ltr"><strong>${finMoney(c0.net)}</strong></td><td>${locked?"":`<button type="button" class="action-btn secondary" data-fin-edit="${e(l.id)}">Edit</button>`}</td></tr>`;}).join("")}</tbody></table></div>`:'<div class="fine" style="padding:6px 0">Nobody here this month.</div>'}
          ${locked?"":`<div class="admin-actions" style="margin-top:8px">${avail.length?`<select class="inline-select" data-fin-addsel="${e(h.id)}" aria-label="Add a person"><option value="">Add a person from the list…</option>${avail.map(p=>`<option value="${e(p.id)}">${e(p.full_name)}</option>`).join("")}</select>`:""}<button type="button" class="action-btn secondary" data-fin-newperson="${e(h.id)}">New person</button></div>`}</section>`;}).join("");
      byId("finBody").innerHTML=steps+tiles+(notes||rnotes?`<div class="fin-notes">${notes}${rnotes}</div>`:"")+sec+(locked?"":'<div class="admin-actions" style="margin-top:14px"><button type="button" class="action-btn secondary" data-fin-newhead>Add a heading</button></div>');
    }
    function finAmountInput(id,v,ph){return `<input id="${id}" type="text" inputmode="numeric" dir="ltr" data-money value="${v==null||v===""?"":finMoney(v)}" placeholder="${ph==null?"":finMoney(ph)}">`;}
    const finParse=s=>{const t=String(s||"").replace(/[^\d]/g,"");return t===""?null:Number(t);};
    async function finEditLine(l){
      const e=escapeHtml,h=finHead(l.heading_id);
      if(h&&h.kind==="items")return finItemDialog(h,l);
      const u=finUnpaidComp(),rate=finUnpaidRate(l);
      const rows=fin.comps.filter(c=>c.is_active||(l.values&&l.values[c.id]!=null)).sort((a,b)=>(a.kind===b.kind?a.sort-b.sort:a.kind==="earning"?-1:1)).map(c=>{const def=finDefaultFor(l,c);
        if(c.is_unpaid_leave)return `<div class="fin-row fin-unpaid"><label for="fl_${c.id}">${e(c.name)} <span class="fine">Deducted</span></label><div class="fin-unpaid-in"><input id="flDays" type="number" min="0" step="0.5" dir="ltr" value="${Number(l.unpaid_days)||""}" placeholder="0" aria-label="Days"><span class="fine">× <bdi dir="ltr">${rate!=null?finMoney(rate):"—"}</bdi> =</span>${finAmountInput("fl_"+c.id,l.values?.[c.id],null)}</div></div>`;
        return `<div class="fin-row"><label for="fl_${c.id}">${e(c.name)} <span class="fine">${c.kind==="deduction"?"Deducted":"Added"}</span></label>${finAmountInput("fl_"+c.id,l.values?.[c.id],def)}</div>`;}).join("");
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><bdi>${e(l.label)}</bdi>${l.title_name?` · <span>${e(l.title_name)}</span>`:""}</h2>
        <p class="hint" style="margin:0">Leave a box empty if it does not apply to this person. The grey number is the default; press “Fill defaults” to use it.</p>
        <div class="fin-rows">${rows}</div><div class="fin-sum" data-sum></div>
        <div><label for="flNote">Note</label><input id="flNote" maxlength="300" dir="auto" value="${e(l.note||"")}"></div>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-fill>Fill defaults</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button><button type="button" class="action-btn danger" data-del style="margin-inline-start:auto">Remove from this month</button></div></div>`,
        (dlg,fin2)=>{dlg.style.maxWidth="560px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);
          const vals=()=>{const v={};fin.comps.forEach(c=>{const i=dlg.querySelector("#fl_"+c.id);if(i){const n=finParse(i.value);if(n!=null)v[c.id]=n;}});return v;};
          const sum=()=>{const c=finCalc({heading_id:l.heading_id,values:vals()});$("[data-sum]").innerHTML=`<span>Added</span> <bdi dir="ltr">${finMoney(c.earn)}</bdi> · <span>Deducted</span> <bdi dir="ltr">${finMoney(c.ded)}</bdi> · <strong><span>Net</span> <bdi dir="ltr">${finMoney(c.net)}</bdi></strong>`;};
          dlg.addEventListener("input",ev=>{const i=ev.target;if(i.matches("[data-money]")){const n=finParse(i.value);const pos=i.value.length;i.value=n==null?"":finMoney(n);}
            if(i.id==="flDays"&&u&&rate!=null){const d=Number(i.value)||0;$("#fl_"+u.id).value=d?finMoney(d*rate):"";}sum();});
          sum();
          $("[data-fill]").addEventListener("click",()=>{fin.comps.forEach(c=>{const i=dlg.querySelector("#fl_"+c.id);if(i&&!c.is_unpaid_leave&&i.value===""&&i.placeholder)i.value=i.placeholder;});sum();});
          $("[data-cancel]").addEventListener("click",()=>fin2(null));
          $("[data-del]").addEventListener("click",async()=>{if(!await askConfirm("Remove from this month?","The person stays on the people list; only this month's line is removed.","Remove",true))return;const r=await supabaseClient.from("fin_lines").delete().eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}fin2("deleted");});
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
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
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button>${l?'<button type="button" class="action-btn danger" data-del style="margin-inline-start:auto">Delete</button>':""}</div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});
          $("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-del]")?.addEventListener("click",async()=>{const r=await supabaseClient.from("fin_lines").delete().eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}f2("deleted");});
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),desc=$("#fiDesc").value.trim(),amt=finParse($("#fiAmt").value);
            if(!desc||amt==null){er.textContent=T("Write a description and an amount.");er.classList.remove("hidden");return;}
            const row={label:desc,amount:amt,note:$("#fiNote").value.trim()||null,updated_at:new Date().toISOString()};
            const r=l?await supabaseClient.from("fin_lines").update(row).eq("id",l.id):await supabaseClient.from("fin_lines").insert(Object.assign(row,{period_id:fin.period.id,heading_id:h.id,sort:fin.lines.length+1}));
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");return;}f2("saved");});});
      if(out){toast(out==="deleted"?"Deleted.":"Saved.");await loadFinance();}
    }
    async function finAddPersonLine(personId){
      const p=finPerson(personId);if(!p||!fin.period)return;const t=finTitle(p.title_id),u=finUnpaidComp();
      const vals=Object.assign({},t?.defaults||{});if(u)delete vals[u.id];
      const r=await supabaseClient.from("fin_lines").insert({period_id:fin.period.id,heading_id:p.heading_id,person_id:p.id,label:p.full_name,title_name:t?.name||null,values:vals,sort:fin.lines.length+1});
      if(r.error){toast(r.error.message,"error");return;}toast("Added to this month.");await loadFinance();
    }
    // ---- People ----
    async function finPersonDialog(p,presetHead){
      await finLoadSetup();const e=escapeHtml,pHeads=fin.heads.filter(h=>h.kind==="people"&&(h.is_active||h.id===p?.heading_id));
      const out=await openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${p?"Edit person":"New person"}</h2>
        <div class="wide"><label for="fpName">Full name *</label><input id="fpName" maxlength="120" dir="auto" value="${e(p?.full_name||"")}"></div>
        <div><label for="fpTitle">Job title</label><select id="fpTitle"><option value="">—</option>${fin.titles.filter(t=>t.is_active||t.id===p?.title_id).map(t=>`<option value="${e(t.id)}"${t.id===p?.title_id?" selected":""}>${e(t.name)}</option>`).join("")}</select></div>
        <div><label for="fpHead">Heading *</label><select id="fpHead">${pHeads.map(h=>`<option value="${e(h.id)}"${h.id===(p?.heading_id||presetHead)?" selected":""}>${e(h.name)}</option>`).join("")}</select></div>
        <div class="wide"><label for="fpProf">App account (optional)</label><select id="fpProf"><option value="">Not linked</option>${fin.profiles.filter(x=>x.status!=="inactive").map(x=>`<option value="${e(x.id)}"${x.id===p?.profile_id?" selected":""}>${e(x.full_name)}${x.member_code?" · "+e(x.member_code):""}</option>`).join("")}</select><p class="fine" style="margin:4px 0 0">Linking a member lets the payroll warn you about their unpaid days off.</p></div>
        <div class="wide"><label for="fpNotes">Notes</label><input id="fpNotes" maxlength="300" dir="auto" value="${e(p?.notes||"")}"></div>
        ${p?`<label class="wide pick pick-plain"><input type="checkbox" id="fpActive"${p.is_active?" checked":""}><span>Active</span><small></small></label>`:""}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,f2)=>{const $=q=>dlg.querySelector(q);$("[data-cancel]").addEventListener("click",()=>f2(null));
          $("[data-ok]").addEventListener("click",async()=>{const er=$("[data-err]"),name=$("#fpName").value.trim();if(!name){er.textContent=T("Write the full name.");er.classList.remove("hidden");return;}
            const row={full_name:name,title_id:$("#fpTitle").value||null,heading_id:$("#fpHead").value,profile_id:$("#fpProf").value||null,notes:$("#fpNotes").value.trim()||null};if(p)row.is_active=$("#fpActive").checked;
            const r=p?await supabaseClient.from("fin_people").update(row).eq("id",p.id).select("*").single():await supabaseClient.from("fin_people").insert(row).select("*").single();
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");return;}f2(r.data);});});
      if(out){toast("Saved.");await finLoadSetup(true);return out;}return null;
    }
    function renderFinPeople(){
      const e=escapeHtml,q=arNorm(byId("finPeopleQ").value.trim()),rows=fin.people.filter(p=>!q||arNorm(p.full_name).includes(q));
      byId("finPeopleList").innerHTML=rows.length?`<table class="admin-table"><thead><tr><th>Name</th><th>Job title</th><th>Heading</th><th>App account</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(p=>{const pr=fin.profiles.find(x=>x.id===p.profile_id);
        return `<tr><td><strong>${e(p.full_name)}</strong>${p.notes?`<div class="metric-note" dir="auto">${e(p.notes)}</div>`:""}</td><td>${e(finTitle(p.title_id)?.name||"—")}</td><td>${e(finHead(p.heading_id)?.name||"—")}</td><td>${pr?e(pr.full_name):'<span class="fine">Not linked</span>'}</td><td><span class="status-tag ${p.is_active?"active":"inactive"}">${p.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-person="${e(p.id)}">Edit</button></td></tr>`;}).join("")}</tbody></table>`
        :'<div class="admin-empty">No people yet. Add the people you pay each month.</div>';
    }
    // ---- Setup: columns, titles, headings ----
    function renderFinSetup(){
      const e=escapeHtml,u=finUnpaidComp();
      byId("finCompList").innerHTML=`<table class="admin-table"><thead><tr><th>Column</th><th>Type</th><th>Default amount</th><th>Status</th><th></th></tr></thead><tbody>${fin.comps.map(c=>`<tr><td><strong>${e(c.name)}</strong>${c.is_unpaid_leave?'<div class="metric-note">Unpaid leave · amount per day</div>':""}</td><td><span class="status-tag ${c.kind==="deduction"?"suspended":"active"}">${c.kind==="deduction"?"Deducted":"Added"}</span></td><td dir="ltr">${c.default_amount==null?'<span class="fine">—</span>':finMoney(c.default_amount)}</td><td><span class="status-tag ${c.is_active?"active":"inactive"}">${c.is_active?"Active":"Inactive"}</span></td><td><button type="button" class="action-btn secondary" data-fin-comp="${e(c.id)}">Edit</button></td></tr>`).join("")}</tbody></table>`;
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
          ${row?.is_report_penalty?`<div><label for="fsLate3">Per 3 late reports (SYP)</label>${finAmountInput("fsLate3",row?.late3_amount,null)}</div><p class="fine wide" style="margin:0">Report penalty: the default amount is per report not submitted. Suggested in the payroll when someone has a report not submitted or 3 late reports. Reports submitted after the deadline are shown without a suggested amount. You decide whether to deduct.</p>`:`<label class="wide pick pick-plain"><input type="checkbox" id="fsUnpaid"${row?.is_unpaid_leave?" checked":""}${u&&u.id!==row?.id?" disabled":""}><span>This is the unpaid leave column (default = amount per day)</span><small></small></label>`}`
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
            if(isC){r0.kind=$("#fsKind").value;r0.default_amount=finParse($("#fsDef").value);r0.is_unpaid_leave=!!$("#fsUnpaid")?.checked;if(r0.is_unpaid_leave)r0.kind="deduction";if(row?.is_report_penalty){r0.kind="deduction";r0.late3_amount=finParse($("#fsLate3").value);}}
            if(isH)r0.kind=$("#fsKind").value;
            if(isT){const d={};fin.comps.forEach(c=>{const i=dlg.querySelector("#ft_"+c.id);if(i){const n=finParse(i.value);if(n!=null)d[c.id]=n;}});r0.defaults=d;}
            const r=row?await supabaseClient.from(tbl).update(r0).eq("id",row.id):await supabaseClient.from(tbl).insert(r0);
            if(r.error){er.textContent=r.error.message;er.classList.remove("hidden");return;}f2(true);});});
      if(out){toast("Saved.");await finLoadSetup(true);renderFinSetup();if(fin.period)renderFinance();}
    }
    async function finSetupLoad(){await finLoadSetup();renderFinSetup();}
    async function finPeopleLoad(){await finLoadSetup();renderFinPeople();}
    // ---- Finance Excel (ExcelJS, styled) ----
    function finExcelModel(){
      const P=fin.period,ar=document.documentElement.lang==="ar",T0=finTotals(fin.lines);
      const heads=fin.heads.filter(h=>fin.lines.some(l=>l.heading_id===h.id));
      const pHeads=heads.filter(h=>h.kind==="people"),iHeads=heads.filter(h=>h.kind==="items");
      const pl=fin.lines.filter(l=>finHead(l.heading_id)?.kind==="people");
      const usedC=fin.comps.filter(c=>pl.some(l=>l.values&&l.values[c.id]!=null&&l.values[c.id]!==""));
      const earn=usedC.filter(c=>c.kind==="earning").sort((a,b)=>a.sort-b.sort),ded=usedC.filter(c=>c.kind==="deduction").sort((a,b)=>a.sort-b.sort);
      const changes=[];
      if(fin.prev){fin.lines.forEach(l=>{const p=finPrevLine(l),h=finHead(l.heading_id);
        if(!p){changes.push({name:l.label,head:h?.name||"",col:T("New this month"),was:null,now:finCalc(l).net});return;}
        if(h?.kind==="items"){if(Number(p.amount||0)!==Number(l.amount||0))changes.push({name:l.label,head:h.name,col:T("Amount"),was:Number(p.amount||0),now:Number(l.amount||0)});return;}
        const keys=new Set([...Object.keys(l.values||{}),...Object.keys(p.values||{})]);
        keys.forEach(k=>{const c=finComp(k);if(!c)return;const a=Number(p.values?.[k]||0),b=Number(l.values?.[k]||0);if(a!==b)changes.push({name:l.label,head:h?.name||"",col:c.name,was:a,now:b,ded:c.kind==="deduction"});});});
        fin.prevLines.forEach(p=>{if(!fin.lines.some(l=>p.person_id?l.person_id===p.person_id:(l.heading_id===p.heading_id&&l.label===p.label)))changes.push({name:p.label,head:finHead(p.heading_id)?.name||"",col:T("Not in this month"),was:finCalc(p).net,now:null});});}
      return {ar,month:finMonthLabel(P.month),monthIso:String(P.month).slice(0,7),status:T((FIN_STEPS.find(s=>s[0]===P.status)||[0,P.status])[1]),
        created:String(P.created_at||"").slice(0,10),approved:String(P.approved_at||"").slice(0,10),sent:String(P.sent_at||"").slice(0,10),
        prevMonth:fin.prev?finMonthLabel(fin.prev.month):null,earn:earn.map(c=>Object.assign({},c,{name:T(c.name)})),ded:ded.map(c=>Object.assign({},c,{name:T(c.name)})),
        people:pHeads.map(h=>({id:h.id,name:T(h.name),lines:fin.lines.filter(l=>l.heading_id===h.id).map(l=>({name:l.label,title:T(l.title_name||""),values:l.values||{},days:Number(l.unpaid_days)||0,note:l.note||""}))})),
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
        ws.mergeCells(2,1,2,cols);const b=ws.getCell(2,1);b.value=`Medfield · Zyara — ${T("Medical promotion field management")}`;b.font=font({size:9,color:{argb:MUTED}});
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
      titleBlock(ws,nC,T("Payroll and allocations request"));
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
      if(M.items.length){const wi=wb.addWorksheet(T("Other allocations").slice(0,31),{views:view(3)});setup(wi,false);
        wi.columns=[{width:6},{width:44},{width:18},{width:40}];titleBlock(wi,4,T("Other allocations"));let q=5;
        M.items.forEach(h=>{secRow(wi,q,4,`${h.name}  (${h.lines.length})`);q++;headRow(wi,q,[T("No."),T("Description"),T("Amount"),T("Notes")]);q++;const f0=q;
          h.lines.forEach((l,i)=>{const row=wi.getRow(q);row.getCell(1).value=i+1;row.getCell(2).value=l.desc;row.getCell(3).value=l.amount;row.getCell(4).value=l.note||null;
            for(let k=1;k<=4;k++){const c=row.getCell(k);c.border=box;c.font=font();if(i%2)c.fill=fill(GRAY_L);}row.getCell(3).numFmt=NUM;row.getCell(4).alignment={wrapText:true};q++;});
          const tr=wi.getRow(q);wi.mergeCells(q,1,q,2);tr.getCell(1).value=`${T("Total")} — ${h.name}`;const tot=h.lines.reduce((s,l)=>s+l.amount,0);
          tr.getCell(3).value=h.lines.length?{formula:`SUM(C${f0}:C${q-1})`,result:tot}:0;
          for(let k=1;k<=4;k++){const c=tr.getCell(k);c.font=font({bold:true});c.fill=fill(TEAL_L);c.border={top:{style:"thin",color:{argb:TEAL}},bottom:{style:"double",color:{argb:TEAL}},left:thin,right:thin};}tr.getCell(3).numFmt=NUM;
          itemRefs.push({id:h.id,row:q,sheet:wi.name});q+=2;});}
      // Summary sheet (first)
      const sm=wb.addWorksheet(T("Summary").slice(0,31),{views:view(3)});setup(sm,false);
      sm.columns=[{width:30},{width:12},{width:20},{width:20},{width:22}];titleBlock(sm,5,T("Payroll and allocations request"));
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
      // order: Summary, Payroll, Other allocations, Changes
      const order=[sm,ws,...wb.worksheets.filter(w=>w!==sm&&w!==ws&&w!==wc),wc];order.forEach((w,i)=>{w.orderNo=i;});
      wb.views=[{activeTab:0}];
      return wb;
    }
    async function finExcel(){
      if(!fin.period){toast("Nothing to export.","error");return;}
      const b=byId("finExcelBtn");setButtonBusy(b,true,"Preparing…");
      try{const X=await ensureExcelJS(),M=finExcelModel(),wb=finBuildWorkbook(X,M);
        const buf=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
        const a=document.createElement("a");a.href=url;a.download=`Payroll ${M.monthIso}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    byId("finMonth").addEventListener("change",()=>{fin.ignored.clear();loadFinance();});
    byId("finExcelBtn").addEventListener("click",()=>finExcel());
    let finPQ;byId("finPeopleQ").addEventListener("input",()=>{(finPQ=finPQ||debounce(renderFinPeople,200))();});
    byId("financeManagementPage").addEventListener("change",e=>{const s=e.target.closest("[data-fin-addsel]");if(s&&s.value)finAddPersonLine(s.value);});
    byId("financeManagementPage").addEventListener("click",async e=>{
      const q=s=>e.target.closest(s);let b;
      if(q("[data-fin-create]")){b=q("[data-fin-create]");setButtonBusy(b,true,"Preparing…");const r=await supabaseClient.rpc("fin_create_period",{p_month:byId("finMonth").value+"-01"});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Month prepared.");await loadFinance();return;}
      if((b=q("[data-fin-status]"))){const st=b.dataset.finStatus;const msg={reviewed:["Mark this month as reviewed?","You can still reopen it if something needs fixing."],approved:["Approve and lock this month?","After approval nothing can be changed unless you reopen it with a reason."],sent:["Mark as sent to the company?","Use this once you have sent the payroll file."],received:["Mark the money as received?","This closes the month."]}[st];
        if(!await askConfirm(msg[0],msg[1],b.textContent.trim()))return;setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("fin_set_status",{p_period:fin.period.id,p_status:st,p_reason:null});if(r.error){toast(r.error.message,"error");setButtonBusy(b,false);return;}toast("Saved.");await loadFinance();return;}
      if(q("[data-fin-reopen]")){const x=await askNote("Reopen this month?","Write why it needs changes. The reason is recorded.",{required:true,okLabel:"Reopen"});if(!x)return;const r=await supabaseClient.rpc("fin_set_status",{p_period:fin.period.id,p_status:"draft",p_reason:x.note});if(r.error){toast(r.error.message,"error");return;}toast("Month reopened.");await loadFinance();return;}
      if(q("[data-fin-delperiod]")){if(!await askConfirm("Delete this month?","All lines of this draft month are removed. This cannot be undone.","Delete",true))return;const r=await supabaseClient.rpc("fin_delete_period",{p_period:fin.period.id});if(r.error){toast(r.error.message,"error");return;}toast("Month deleted.");await loadFinance();return;}
      if((b=q("[data-fin-edit]"))){const l=fin.lines.find(x=>x.id===b.dataset.finEdit);if(l)finEditLine(l);return;}
      if((b=q("[data-fin-additem]"))){const h=finHead(b.dataset.finAdditem);if(h)finItemDialog(h,null);return;}
      if((b=q("[data-fin-newperson]"))){const p=await finPersonDialog(null,b.dataset.finNewperson);if(p&&fin.period&&!finLocked())await finAddPersonLine(p.id);else if(p)await loadFinance();return;}
      if(q("[data-fin-newhead]")||q("[data-fin-addhead]")){await finSimpleDialog("head",null);await loadFinance();return;}
      if((b=q("[data-fin-unpaid]"))){const l=fin.lines.find(x=>x.id===b.dataset.finUnpaid),u=finUnpaidComp();if(!l||!u)return;const vals=Object.assign({},l.values||{});vals[u.id]=Number(b.dataset.amt);
        const r=await supabaseClient.from("fin_lines").update({values:vals,unpaid_days:Number(b.dataset.days)}).eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}toast("Deduction applied.");await loadFinance();return;}
      if((b=q("[data-fin-unpaid-set]"))){const l=fin.lines.find(x=>x.id===b.dataset.finUnpaidSet);if(!l)return;l.unpaid_days=Number(b.dataset.days);finEditLine(l);return;}
      if((b=q("[data-fin-rep]"))||(b=q("[data-fin-rep-set]"))){const id=b.dataset.finRep||b.dataset.finRepSet,l=fin.lines.find(x=>x.id===id),c=finRepComp();if(!l||!c)return;
        let amt=b.dataset.amt!=null?Number(b.dataset.amt):null;
        if(amt==null){const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><bdi>${escapeHtml(l.label)}</bdi></h2><div><label for="frAmt">${escapeHtml(c.name)} (SYP)</label>${finAmountInput("frAmt",l.values?.[c.id],null)}</div><div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
          (dlg,f2)=>{dlg.addEventListener("input",ev=>{if(ev.target.matches("[data-money]")){const n=finParse(ev.target.value);ev.target.value=n==null?"":finMoney(n);}});dlg.querySelector("[data-cancel]").addEventListener("click",()=>f2(null));dlg.querySelector("[data-ok]").addEventListener("click",()=>f2({v:finParse(dlg.querySelector("#frAmt").value)}));});
          if(!out)return;amt=out.v;}
        const vals=Object.assign({},l.values||{});if(amt==null||amt===0)delete vals[c.id];else vals[c.id]=amt;
        const r=await supabaseClient.from("fin_lines").update({values:vals,report_missed:Number(b.dataset.missed),report_late:Number(b.dataset.late),report_after:Number(b.dataset.after||0)}).eq("id",l.id);if(r.error){toast(r.error.message,"error");return;}toast("Deduction applied.");await loadFinance();return;}
      if((b=q("[data-fin-rep-ignore]"))){fin.ignored.add("r"+b.dataset.finRepIgnore);renderFinance();return;}
      if((b=q("[data-fin-ignore]"))){fin.ignored.add(b.dataset.finIgnore);renderFinance();return;}
      if((b=q("[data-fin-person]"))){const p=finPerson(b.dataset.finPerson);if(await finPersonDialog(p))renderFinPeople();return;}
      if(q("[data-fin-addperson]")){if(await finPersonDialog(null))renderFinPeople();return;}
      if((b=q("[data-fin-comp]"))){finSimpleDialog("comp",finComp(b.dataset.finComp));return;}
      if((b=q("[data-fin-title]"))){finSimpleDialog("title",finTitle(b.dataset.finTitle));return;}
      if((b=q("[data-fin-head]"))){finSimpleDialog("head",finHead(b.dataset.finHead));return;}
      if(q("[data-fin-newcomp]")){finSimpleDialog("comp",null);return;}
      if(q("[data-fin-newtitle]")){finSimpleDialog("title",null);return;}
      if(q("[data-fin-newhead2]")){finSimpleDialog("head",null);return;}
    });
