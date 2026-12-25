    // ==== Phase AB: assessments, scorecard, missing products, announcements ====
    const AS_KINDS=[["double_visit","Coaching double visit"],["quiz","Quiz"],["report_review","Report review"]];
    const asKindLbl=k=>(AS_KINDS.find(x=>x[0]===k)||[k,k])[1];
    const scoreCls=v=>v==null?"inactive":v>=8?"active":v>=6?"pending":"suspended";
    const as={rows:[],crit:[],names:{},page:0,loaded:false};
    const isAdminRole=()=>currentProfile?.role==="platform_admin";
    function scopeTeamsSelect(sel,sd,allLabel){const old=sel.value,show=isAdminRole()||(sd.teams||[]).length>1;sel.classList.toggle("hidden",!show);
      if(show){sel.innerHTML=`<option value="">${escapeHtml(allLabel||(isAdminRole()?"All teams":"All my teams"))}</option>`+(sd.teams||[]).map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join("");if((sd.teams||[]).some(t=>t.id===old))sel.value=old;applyTeamDefault(sel,sd.teams);}}
    function scopeMembersOf(sd,teamId){const ids=teamId?new Set((sd.mta||[]).filter(r=>r.team_id===teamId).map(r=>r.member_id)):null;return (sd.members||[]).filter(m=>!ids||ids.has(m.id));}
    const teamNameOf=id=>{const a=(scopeData.mta||[]).find(r=>r.member_id===id);return a?((scopeData.teams||[]).find(x=>x.id===a.team_id)||{}).name||"":"";};
    const memberNameOf=id=>((scopeData.members||[]).find(m=>m.id===id)||{}).full_name||"Member";
    async function loadAssess(force){
      if(!currentProfile||currentProfile.role==="member")return;
      const sd=await loadScopeLists();scopeTeamsSelect(byId("asTeam"),sd);fillAsMembers();
      byId("asCritBtn").classList.toggle("hidden",!isAdminRole());
      if(!as.loaded||force){
        byId("asList").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
        const [crit,rows]=await Promise.all([fetchAllStage8Rows(()=>supabaseClient.from("assessment_criteria").select("id,kind,label,sort,is_active,max_points,section,scale").eq("is_active",true).order("kind").order("sort").order("id")),
          fetchAllStage8Rows(()=>supabaseClient.from("member_assessments").select("*").order("assessed_on",{ascending:false}).order("created_at",{ascending:false}))]);
        as.crit=crit;as.rows=rows;as.loaded=true;
        const need=[...new Set(rows.map(r=>r.assessor_id).filter(id=>!as.names[id]))];
        if(need.length){const r=await supabaseClient.from("profiles").select("id,full_name").in("id",need);(r.data||[]).forEach(p=>{as.names[p.id]=p.full_name;});}
        if(currentProfile)as.names[currentProfile.id]=currentProfile.full_name||as.names[currentProfile.id];
      }
      renderAssess();
    }
    function fillAsMembers(){const sel=byId("asMember"),old=sel.value,list=scopeMembersOf(scopeData,byId("asTeam").value);
      sel.innerHTML='<option value="">All members</option>'+list.map(m=>`<option value="${escapeHtml(m.id)}">${escapeHtml(m.full_name)}${m.member_code?" · "+escapeHtml(m.member_code):""}</option>`).join("");if(list.some(m=>m.id===old))sel.value=old;}
    function asFiltered(){
      const team=byId("asTeam").value,mem=byId("asMember").value,kind=byId("asKind").value,per=byId("asPeriod").value,t=todayISO();
      const from=per==="3m"?shiftISO(t,-92):per==="6m"?shiftISO(t,-183):per==="12m"?shiftISO(t,-365):"";
      const ids=team?new Set((scopeData.mta||[]).filter(r=>r.team_id===team).map(r=>r.member_id)):null;
      return as.rows.filter(r=>(!ids||ids.has(r.member_id))&&(!mem||r.member_id===mem)&&(!kind||r.kind===kind)&&(!from||r.assessed_on>=from));
    }
    const fmtScore=v=>v==null||v===""?"—":(Math.round(Number(v)*10)/10).toString();const fmtPct=v=>v==null||v===""?"—":Math.round(Number(v)*10)+"%";
    function renderAssess(){
      const e=escapeHtml,rows=asFiltered(),mem=byId("asMember").value;
      byId("asPortfolio").innerHTML=mem?asPortfolioHtml(mem,rows):"";byId("asPortfolio").classList.toggle("hidden",!mem);
      const total=rows.length,pages=Math.max(1,Math.ceil(total/PG_SIZE));if(as.page>=pages)as.page=pages-1;const slice=rows.slice(as.page*PG_SIZE,(as.page+1)*PG_SIZE);
      byId("asCount").textContent=total?`${total} assessment(s)`:"";
      byId("asList").innerHTML=total?`<table class="admin-table"><thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Score</th><th>By</th><th></th></tr></thead><tbody>${slice.map(r=>`<tr><td><bdi dir="ltr">${e(r.assessed_on)}</bdi></td><td><strong>${e(memberNameOf(r.member_id))}</strong><div class="metric-note">${e(teamNameOf(r.member_id))}</div></td><td>${e(asKindLbl(r.kind))}</td><td><span class="status-tag ${scoreCls(Number(r.avg_score))}"><bdi dir="ltr">${fmtPct(r.avg_score)}</bdi></span> <span class="fine">${r.max_points?`<bdi dir="ltr">${Number(r.total_points)} / ${Number(r.max_points)}</bdi>`:`<span>${Number(r.items_scored)}</span> <span>items</span>`}</span>${r.doctor_name?`<div class="metric-note" dir="auto">${e(r.doctor_name)}</div>`:""}</td><td>${e(asWho(r))}</td><td><button type="button" class="action-btn secondary" data-as-open="${e(r.id)}">Open</button></td></tr>`).join("")}</tbody></table>`
        :`<div class="admin-empty">No assessments yet.${currentProfile?.role!=="member"?' <button type="button" class="action-btn secondary" data-as-new>New assessment</button>':""}</div>`;
      pgRender("asPager","as",total,as.page,d=>{as.page+=d;renderAssess();});
    }
    function asPortfolioHtml(mem,rows){
      const e=escapeHtml;const tile=(l,v,sub)=>`<div class="stage8-stat"><small>${e(l)}</small><strong><bdi dir="ltr">${e(String(v))}</bdi></strong>${sub?`<span>${e(sub)}</span>`:""}</div>`;
      if(!rows.length)return `<div class="admin-note"><strong>${e(memberNameOf(mem))}</strong> · <span>No assessments in this period.</span></div>`;
      const avg=a=>a.length?a.reduce((s,x)=>s+Number(x),0)/a.length:null;
      const overall=avg(rows.map(r=>r.avg_score));
      const byKind=AS_KINDS.map(([k,l])=>{const a=rows.filter(r=>r.kind===k);return a.length?tile(l,fmtPct(avg(a.map(r=>r.avg_score))),`${a.length} done`):"";}).join("");
      const items={};rows.forEach(r=>(r.scores||[]).forEach(s=>{const k=s.label;(items[k]=items[k]||[]).push(Number(s.score)*10/(Number(s.max)||10));}));
      const list=Object.entries(items).map(([l,a])=>[l,avg(a),a.length]).sort((a,b)=>a[1]-b[1]);
      const trend=rows.slice(0,10).reverse();
      const latest=rows.find(r=>r.improvements||r.strengths);
      return `<h3 style="margin:0 0 8px;font-size:16px"><bdi>${e(memberNameOf(mem))}</bdi> · <span>Assessment portfolio</span></h3>
        <div class="stage8-grid stat-chips">${tile("Overall average",fmtPct(overall),`${rows.length} assessment(s)`)}${byKind}${tile("Last assessment",rows[0].assessed_on,asKindLbl(rows[0].kind))}</div>
        <div class="as-cols"><div><h4>Scores over time</h4><div class="as-trend">${trend.map(r=>`<div title="${e(r.assessed_on)} · ${e(asKindLbl(r.kind))}"><i class="as-${scoreCls(Number(r.avg_score))}" style="height:${Math.max(6,Number(r.avg_score)*10)}%"></i><small dir="ltr">${e(r.assessed_on.slice(5))}</small></div>`).join("")}</div></div>
        <div><h4>Average per item</h4><p class="fine" style="margin:0 0 6px">Lowest first: these are the areas to work on.</p>${list.map(([l,v,n],i)=>`<div class="as-item"><span dir="auto">${e(l)}</span><div class="stage8-track"><div class="stage8-fill as-${scoreCls(v)}" style="width:${v*10}%"></div></div><b dir="ltr">${fmtPct(v)}</b>${i<3&&v<8?'<span class="status-tag pending">Focus</span>':""}</div>`).join("")}</div></div>
        ${latest?`<div class="admin-note" style="margin-top:10px">${latest.strengths?`<div><strong>Strengths</strong> <span dir="auto">${e(latest.strengths)}</span></div>`:""}${latest.improvements?`<div><strong>To improve</strong> <span dir="auto">${e(latest.improvements)}</span></div>`:""}<div class="fine"><bdi dir="ltr">${e(latest.assessed_on)}</bdi> · ${e(asKindLbl(latest.kind))}</div></div>`:""}`;
    }
    function asScoreRows(kind,existing){
      const crit=as.crit.filter(c=>c.kind===kind),prev=existing?.kind===kind?(existing.scores||[]):[];
      const used=new Set();const rows=crit.map(c=>{const p=prev.find(s=>s.c===c.id)||prev.find(s=>s.label===c.label);if(p)used.add(p);return {c:c.id,label:c.label,score:p?p.score:"",max:Number(c.max_points)||10,section:c.section,scale:c.scale};});
      prev.forEach(p=>{if(!used.has(p))rows.push({c:p.c||"",label:p.label,score:p.score,max:Number(p.max)||10});});return rows;
    }
    async function openAssessment(existing,presetMember){
      const sd=await loadScopeLists();if(!as.loaded)await loadAssess();
      const e=escapeHtml,me=currentProfile.id,ro=!!existing&&!(isAdminRole()||existing.assessor_id===me);
      const members=scopeMembersOf(sd,"");const mid=existing?.member_id||presetMember||byId("asMember").value||"";
      let kind=existing?.kind||byId("asKind").value||"double_visit";
      const scoreSel=(v,mx)=>`<select data-score data-max="${mx}" aria-label="Score"${ro?" disabled":""}><option value="">—</option>${Array.from({length:mx+1},(_,i)=>`<option value="${i}"${String(v)===String(i)?" selected":""}>${i}</option>`).join("")}</select>`;
      const rowsHtml=k=>{const all=asScoreRows(k,existing),lv=all.filter(r=>r.scale).map(r=>({...r,answered:!!existing}));return (lv.length?levelRowsHtml(lv,ro):"")+all.filter(r=>!r.scale).map(r=>`<div class="as-row" data-c="${e(r.c)}" data-label="${e(r.label)}" data-max="${r.max}"><span dir="auto">${e(r.label)}</span><span class="as-max" dir="ltr">/ ${r.max}</span>${scoreSel(r.score,r.max)}</div>`).join("")+(lv.length?objectionBoxes(existing?.objections,ro):"")||'<div class="fine">No items for this type yet. The administrator can add them with “Edit assessment items”.</div>';};
      const out=await openDialog(`<div class="doctor-form as-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${existing?(ro?"Assessment":"Edit assessment"):"New assessment"}</h2>
        <p class="hint wide" style="margin:0">Score each item. Leave an item empty to skip it. Members never see assessments.</p>
        <div><label for="asfMember">Member *</label><select id="asfMember"${ro?" disabled":""}><option value="">Choose a member</option>${members.map(m=>`<option value="${e(m.id)}"${m.id===mid?" selected":""}>${e(m.full_name)}</option>`).join("")}</select></div>
        <div><label for="asfKind">Type *</label><select id="asfKind"${ro?" disabled":""}>${AS_KINDS.map(([k,l])=>`<option value="${k}"${k===kind?" selected":""}>${l}</option>`).join("")}</select></div>
        <div><label for="asfDate">Date of the review *</label><input id="asfDate" type="date" max="${todayISO()}" value="${e(existing?.assessed_on||todayISO())}"${ro?" disabled":""}></div>
        <div><label>Total</label><div class="as-avg" data-avg>—</div></div>
        <div data-dv><label for="asfDoctor">Doctor visited</label><input id="asfDoctor" maxlength="160" dir="auto" value="${e(existing?.doctor_name||"")}"${ro?" disabled":""}></div>
        <div data-dv><label for="asfArea">Area</label><input id="asfArea" maxlength="160" dir="auto" value="${e(existing?.area||"")}"${ro?" disabled":""}></div>
        <div class="wide as-rows" data-rows>${rowsHtml(kind)}</div>
        <div class="wide"><label for="asfStr">Strengths</label><textarea id="asfStr" rows="2" maxlength="2000" dir="auto"${ro?" disabled":""}>${e(existing?.strengths||"")}</textarea></div>
        <div class="wide"><label for="asfImp">To improve</label><textarea id="asfImp" rows="2" maxlength="2000" dir="auto"${ro?" disabled":""}>${e(existing?.improvements||"")}</textarea></div>
        <div class="wide"><label for="asfCom">Comments</label><textarea id="asfCom" rows="2" maxlength="3000" dir="auto"${ro?" disabled":""}>${e(existing?.comments||"")}</textarea></div>
        ${existing?`<p class="fine wide" style="margin:0"><span>By</span> <bdi>${e(as.names[existing.assessor_id]||"Supervisor")}</bdi></p>`:""}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide">${ro?"":`<button type="button" class="action-btn" data-ok>Save</button> `}<button type="button" class="action-btn secondary" data-cancel>${ro?"Close":"Cancel"}</button>${existing&&!ro?' <button type="button" class="action-btn danger" data-del style="margin-inline-start:auto">Delete</button>':""}</div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="680px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);
          const calc=()=>{let t=0,m=0,n=0;dlg.querySelectorAll("[data-score]").forEach(s=>{if(s.value!==""){t+=Number(s.value);m+=Number(s.dataset.max)||10;n++;}});$("[data-avg]").textContent=n?`${t} / ${m} · ${Math.round(t*100/m)}%`:"—";};
          const dv=()=>dlg.querySelectorAll("[data-dv]").forEach(x=>x.classList.toggle("hidden",$("#asfKind").value!=="double_visit"));dv();
          calc();dlg.addEventListener("click",ev=>{pressLevel(ev)||pressObjection(ev);});dlg.addEventListener("change",ev=>{if(ev.target.matches("[data-score]"))calc();});
          $("#asfKind").addEventListener("change",()=>{kind=$("#asfKind").value;$("[data-rows]").innerHTML=rowsHtml(kind);calc();dv();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-del]")?.addEventListener("click",async()=>{if(!await askConfirm("Delete this assessment?","It is removed from the member's portfolio. This cannot be undone.","Delete"))return;
            const r=await supabaseClient.rpc("delete_assessment",{p_id:existing.id});if(r.error){toast(r.error.message,"error");return;}fin("deleted");});
          $("[data-ok]")?.addEventListener("click",async()=>{const b=$("[data-ok]"),er=$("[data-err]"),bad=m=>{er.textContent=m;er.classList.remove("hidden");};
            const member=$("#asfMember").value,date=$("#asfDate").value;if(!member)return bad("Choose a member.");if(!date)return bad("Choose the date of the review.");
            const scores=[...dlg.querySelectorAll(".as-row")].map(r=>({c:r.dataset.c||null,label:r.dataset.label,max:Number(r.dataset.max)||10,score:r.querySelector("[data-score]").value})).filter(s=>s.score!=="");
            if(!scores.length)return bad("Give a score to at least one item.");
            setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("save_assessment",{p_id:existing?.id||null,p_member:member,p_kind:$("#asfKind").value,p_date:date,p_scores:scores,p_strengths:$("#asfStr").value,p_improvements:$("#asfImp").value,p_comments:$("#asfCom").value,p_doctor:$("#asfKind").value==="double_visit"?$("#asfDoctor").value:null,p_area:$("#asfKind").value==="double_visit"?$("#asfArea").value:null,p_objections:$("#asfKind").value==="double_visit"?pickedObjections(dlg):null});
            if(r.error){bad(r.error.message);setButtonBusy(b,false);return;}fin("saved");});});
      if(out){toast(out==="deleted"?"Assessment deleted.":"Assessment saved.");await loadAssess(true);}
    }
    async function editCriteria(){
      if(!isAdminRole())return;if(!as.loaded)await loadAssess();const e=escapeHtml;let kind=byId("asKind").value||"double_visit";
      const mx=v=>`<input type="number" data-max min="1" max="100" value="${Number(v)||10}" aria-label="Maximum points" class="as-crit-max">`;const lvIn=(sc,sec)=>`<div class="as-crit-lv"><input data-sec value="${e(sec||"")}" maxlength="60" dir="auto" placeholder="Section" aria-label="Section">${[0,1,2,3].map(i=>`<input data-w value="${e((sc||["Excellent","Good","Needs work","Weak"])[i]||"")}" maxlength="40" dir="auto" placeholder="${["Best level","Second level","Third level","Lowest level"][i]}" aria-label="${["Best level","Second level","Third level","Lowest level"][i]}">`).join("")}</div>`;
      const list=k=>as.crit.filter(c=>c.kind===k).map(c=>k==="double_visit"?`<div class="as-crit as-crit-dv"><input data-id="${e(c.id)}" value="${e(c.label)}" maxlength="120" dir="auto" aria-label="Item"><button type="button" class="chip-x" data-x aria-label="Remove item">×</button>${lvIn(c.scale,c.section)}</div>`:`<div class="as-crit"><input data-id="${e(c.id)}" value="${e(c.label)}" maxlength="120" dir="auto" aria-label="Item">${mx(c.max_points)}<button type="button" class="chip-x" data-x aria-label="Remove item">×</button></div>`).join("");
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Edit assessment items</h2>
        <p class="hint" style="margin:0">Write each item and its maximum points (for example 5 or 10). For a double visit, write the levels from best to lowest; leave a level empty if you do not need it. Changes apply to new assessments; old ones keep their items.</p><div class="fine" data-sum></div>
        <div><label for="crKind">Type</label><select id="crKind">${AS_KINDS.map(([k,l])=>`<option value="${k}"${k===kind?" selected":""}>${l}</option>`).join("")}</select></div>
        <div data-list>${list(kind)}</div><button type="button" class="action-btn secondary" data-add>Add an item</button>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save</button> <button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,
        (dlg,fin)=>{const $=q=>dlg.querySelector(q);
          $("#crKind").addEventListener("change",()=>{kind=$("#crKind").value;$("[data-list]").innerHTML=list(kind);setTimeout(()=>dlg.dispatchEvent(new Event("input")));});
          const sum=()=>{const t=[...dlg.querySelectorAll(".as-crit input[data-max]")].reduce((a,i)=>a+(Number(i.value)||0),0);$("[data-sum]").textContent=kind==="double_visit"?"":`Total: ${t} points`;};sum();dlg.addEventListener("input",sum);dlg.addEventListener("click",()=>setTimeout(sum));
          $("[data-add]").addEventListener("click",()=>{$("[data-list]").insertAdjacentHTML("beforeend",kind==="double_visit"?`<div class="as-crit as-crit-dv"><input data-id="" maxlength="120" dir="auto" aria-label="Item"><button type="button" class="chip-x" data-x aria-label="Remove item">×</button>${lvIn(null,"")}</div>`:`<div class="as-crit"><input data-id="" maxlength="120" dir="auto" aria-label="Item">${mx(10)}<button type="button" class="chip-x" data-x aria-label="Remove item">×</button></div>`);$("[data-list]").lastElementChild.querySelector("input").focus();});
          $("[data-list]").addEventListener("click",ev=>{const x=ev.target.closest("[data-x]");if(x)x.closest(".as-crit").remove();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]");const items=[...dlg.querySelectorAll(".as-crit")].map(r=>{const i=r.querySelector("input[data-id]");return {id:i.dataset.id||null,label:i.value.trim(),max:Number(r.querySelector("[data-max]")?.value)||10,...(kind==="double_visit"?{section:r.querySelector("[data-sec]").value.trim(),scale:[...r.querySelectorAll("[data-w]")].map(w=>w.value.trim())}:{})};}).filter(i=>i.label);
            if(!items.length){const er=$("[data-err]");er.textContent="Keep at least one item.";er.classList.remove("hidden");return;}
            setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("admin_save_criteria",{p_kind:kind,p_items:items});setButtonBusy(b,false);
            if(r.error){const er=$("[data-err]");er.textContent=r.error.message;er.classList.remove("hidden");return;}
            toast("Assessment items saved.");await loadAssess(true);$("[data-list]").innerHTML=list(kind);dlg.dispatchEvent(new Event("input"));});});
      return out;
    }
    async function asExcel(){
      const rows=asFiltered();if(!rows.length){toast("Nothing to export.","error");return;}const X=await needXLSX();const wb=X.utils.book_new();
      const a=[["Date","Member","Team","Type","Doctor visited","Pharmacies","Area","By","Points","Out of","Score %","Items scored","Strengths","To improve","Comments"].map(T),...rows.map(r=>[r.assessed_on,memberNameOf(r.member_id),teamNameOf(r.member_id),T(asKindLbl(r.kind)),(r.visited?.doctors||[]).map(d=>d.name).join(", ")||r.doctor_name||"",(r.visited?.pharmacies||[]).join(", "),r.area||"",asWho(r),r.total_points??"",r.max_points??"",Math.round(Number(r.avg_score)*10),Number(r.items_scored),r.strengths||"",r.improvements||"",r.comments||""])];
      const s=[["Date","Member","Type","Item","Level","Points","Out of"].map(T)];rows.forEach(r=>(r.scores||[]).forEach(x=>s.push([r.assessed_on,memberNameOf(r.member_id),T(asKindLbl(r.kind)),T(x.label),x.word?T(x.word):"",Number(x.score),Number(x.max)||10])));
      X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(a),T("Assessments").slice(0,31));X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(s),T("Scores").slice(0,31));
      X.writeFile(wb,`Assessments ${todayISO()}.xlsx`);
    }
    // ---- Monthly scorecard ----
    const sc={data:null,prev:null,seq:0};
    const monthRange=m=>{const [y,mo]=m.split("-").map(Number);const last=new Date(Date.UTC(y,mo,0)).getUTCDate();return [`${m}-01`,`${m}-${String(last).padStart(2,"0")}`];};
    const prevMonth=m=>{const [y,mo]=m.split("-").map(Number);const d=new Date(Date.UTC(y,mo-2,1));return d.toISOString().slice(0,7);};
    async function loadScorecard(){
      if(!currentProfile||currentProfile.role==="member")return;
      const sd=await loadScopeLists();scopeTeamsSelect(byId("scTeam"),sd);
      const seq=++sc.seq,team=byId("scTeam").value||null;let P0;try{P0=await resolvePeriod("sc",team||(sd.teams[0]||{}).id);}catch(err){byId("scTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return false;}
      const f=P0.from,t=P0.to,PP=previousPeriod(P0),pf=PP.from,pt=PP.to;sc.prevLabel=PP.label;showPeriodInfo("sc",f,t);
      byId("scTable").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{const [a,b]=await Promise.all([supabaseClient.rpc("team_scorecard",{p_from:f,p_to:t,p_member_id:null,p_team_id:team}),supabaseClient.rpc("team_scorecard",{p_from:pf,p_to:pt,p_member_id:null,p_team_id:team})]);
        if(a.error)throw a.error;if(seq!==sc.seq)return;sc.data=a.data||{members:[]};sc.prev=b.error?null:b.data;renderScorecard();}
      catch(err){if(seq===sc.seq)byId("scTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return false;}
    }
    function scTotals(d){const m=(d&&d.members)||[],sum=k=>m.reduce((s,x)=>s+Number(x[k]||0),0);const av=m.filter(x=>x.assessment_avg!=null);
      return {members:m.length,dv:sum("doctor_visits"),pv:sum("pharmacy_visits"),doctors:sum("doctors"),covered:sum("covered"),a:sum("a_doctors"),ac:sum("a_covered"),planned:sum("planned"),done:sum("plan_done"),
        wd:sum("working_days"),off:sum("days_off"),reps:sum("reports"),late:sum("reports_late"),su:sum("sample_units"),sv:sum("sample_value"),gifts:sum("gifts"),gv:sum("gift_value"),acount:sum("assessments"),
        aavg:av.length?av.reduce((s,x)=>s+Number(x.assessment_avg),0)/av.length:null,missing:sum("missing_reported")};}
    const pct=(a,b)=>b?Math.round(a*100/b):null;
    function renderScorecard(){
      const e=escapeHtml,d=sc.data,m=d.members||[],T0=scTotals(d),P=sc.prev?scTotals(sc.prev):null;
      const delta=(cur,prev,unit)=>{if(prev==null||cur==null)return "";const df=cur-prev;const pl=sc.prevLabel||"last month";if(!df)return `<span class="fine">${escapeHtml(T("same as "+pl))}</span>`;return `<span class="sc-delta ${df>0?"up":"down"}" dir="ltr">${df>0?"▲":"▼"} ${Math.abs(Math.round(df*10)/10)}${unit||""}</span> <span class="fine">${escapeHtml(T("vs "+pl))}</span>`;};
      const tile=(l,v,sub)=>`<div class="stage8-stat"><small>${e(l)}</small><strong><bdi dir="ltr">${v}</bdi></strong>${sub?`<span>${sub}</span>`:""}</div>`;
      const perDay=x=>{const w=Number(x.wd??x.working_days)-Number(x.off??x.days_off);return w>0?Math.round(Number(x.dv??x.doctor_visits)*10/w)/10:null;};
      if(d.team){T0.doctors=Number(d.team.doctors);T0.covered=Number(d.team.covered);T0.a=Number(d.team.a_doctors);T0.ac=Number(d.team.a_covered);}
      if(P&&sc.prev&&sc.prev.team){P.doctors=Number(sc.prev.team.doctors);P.covered=Number(sc.prev.team.covered);P.a=Number(sc.prev.team.a_doctors);P.ac=Number(sc.prev.team.a_covered);}
      const dayTarget=x=>Number(x.target_per_day||d.visit_target_per_day||12),target=m.reduce((s,x)=>s+dayTarget(x)*Math.max(0,Number(x.working_days)-Number(x.days_off)),0),oneTarget=m.length&&m.every(x=>dayTarget(x)===dayTarget(m[0]))?dayTarget(m[0]):null;
      const covT=pct(T0.covered,T0.doctors),covP=P?pct(P.covered,P.doctors):null,aT=pct(T0.ac,T0.a),aP=P?pct(P.ac,P.a):null;
      byId("scTiles").innerHTML=tile("Doctor visits",T0.dv.toLocaleString(),delta(T0.dv,P?.dv))+tile("Visit target",target?pct(T0.dv,target)+"%":"—",target?`<bdi dir="ltr">${T0.dv} / ${target}</bdi>${oneTarget?` <span>(${oneTarget} <span>a day</span>)</span>`:""}`:"")+tile("Visits per working day",perDay(T0)??"—",P?delta(perDay(T0),perDay(P)):"")
        +tile("Coverage",covT==null?"—":covT+"%",`<bdi dir="ltr">${T0.covered} / ${T0.doctors}</bdi> ${delta(covT,covP,"%")}`)+tile("A-class coverage",aT==null?"—":aT+"%",`<bdi dir="ltr">${T0.ac} / ${T0.a}</bdi> ${delta(aT,aP,"%")}`)
        +tile("Plan followed",pct(T0.done,T0.planned)==null?"—":pct(T0.done,T0.planned)+"%",`<bdi dir="ltr">${T0.done} / ${T0.planned}</bdi>`)+tile("Reports submitted",T0.reps,T0.late?`${T0.late} late`:"")
        +tile("Sample value",`<bdi dir="ltr">${e(fmtMoney(T0.sv))}</bdi>`,`${T0.su} units`)+tile("Gifts approved",T0.gifts,`<bdi dir="ltr">${e(fmtMoney(T0.gv))}</bdi>`)
        +tile("Assessment average",fmtPct(T0.aavg),`${T0.acount} done`)+tile("Missing products reported",T0.missing,"");
      byId("scMeta").textContent=`${d.from} → ${d.through||d.to} · ${T0.members} member(s)`;
      const cell=(v,b)=>{const p=pct(v,b);return p==null?"—":`<span class="status-tag ${p>=80?"active":p>=50?"pending":"suspended"}">${p}%</span> <span class="fine" dir="ltr">${v}/${b}</span>`;};
      byId("scTable").innerHTML=m.length?`<table class="admin-table sticky-first"><thead><tr><th>Member</th><th>Working days</th><th>Doctor visits</th><th>Visit target</th><th>Per day</th><th>Coverage</th><th>A-class</th><th>Plan followed</th><th>Reports</th><th>Pharmacy visits</th><th>Samples</th><th>Gifts</th><th>Assessment</th><th>Missing reported</th></tr></thead><tbody>${m.map(x=>`<tr><td><strong>${e(x.name)}</strong><div class="metric-note">${e([x.code,x.team].filter(Boolean).join(" · "))}</div></td>
        <td><span>${Number(x.working_days)}</span>${Number(x.days_off)?` <span class="fine">−${Number(x.days_off)} <span>off</span></span>`:""}</td><td>${Number(x.doctor_visits)}</td><td>${(()=>{const tg=dayTarget(x)*Math.max(0,Number(x.working_days)-Number(x.days_off));return tg?cell(Number(x.doctor_visits),tg):"—";})()}</td><td>${perDay(x)??"—"}</td><td>${cell(Number(x.covered),Number(x.doctors))}</td><td>${cell(Number(x.a_covered),Number(x.a_doctors))}</td><td>${cell(Number(x.plan_done),Number(x.planned))}</td>
        <td><span>${Number(x.reports)}</span>${Number(x.reports_late)?` <span class="fine">${Number(x.reports_late)} late</span>`:""}</td><td>${Number(x.pharmacy_visits)}</td><td><span>${Number(x.sample_units)}</span> <span class="fine" dir="ltr">${e(fmtMoney(x.sample_value))}</span></td><td>${Number(x.gifts)}</td>
        <td>${x.assessment_avg==null?"—":`<span class="status-tag ${scoreCls(Number(x.assessment_avg))}" dir="ltr">${fmtPct(x.assessment_avg)}</span> <span class="fine">${Number(x.assessments)}×</span>`}</td><td>${Number(x.missing_reported)}</td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No members in your scope.</div>';
    }
    // ---- Report punctuality: on time / late / submitted after deadline / not submitted ----
    let svPreset=null;
    const rp={data:null,seq:0,open:new Set()};
    async function loadPunctuality(){
      if(!currentProfile||currentProfile.role==="member")return;
      const sd=await loadScopeLists();scopeTeamsSelect(byId("rpTeam"),sd);
      const seq=++rp.seq,team=byId("rpTeam").value||null;let P0;try{P0=await resolvePeriod("rp",team||(sd.teams[0]||{}).id);}catch(err){byId("rpTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return false;}
      const f=P0.from,t=P0.to;showPeriodInfo("rp",f,t);
      byId("rpTable").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{const r=await supabaseClient.rpc("report_punctuality",{p_from:f,p_to:t,p_member_id:null,p_team_id:team});if(r.error)throw r.error;if(seq!==rp.seq)return;const rd=r.data||{};rp.data={from:f,to:t,counted_from:rd.counted_from,members:Array.isArray(rd)?rd:(rd.members||[])};renderPunctuality();}
      catch(err){if(seq===rp.seq)byId("rpTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return false;}
    }
    function renderPunctuality(){
      const e=escapeHtml,m=(rp.data&&rp.data.members)||[],sum=k=>m.reduce((s,x)=>s+Number(x[k]||0),0),dl=a=>(a||[]).map(d=>String(d).slice(5)).join(", ");
      byId("rpTiles").innerHTML=[["Expected reports",sum("expected"),""],["On time",sum("on_time"),"ok"],["Late",sum("late"),"warn"],["Submitted after deadline",sum("after"),"warn"],["Accepted after deadline",sum("after_ok"),"ok"],["Not submitted",sum("missed"),"bad"],["Still open",sum("pending"),""]].map(([l,v,c])=>`<span class="rp-chip ${c}"><span>${e(T(l))}</span> <b dir="ltr">${v}</b></span>`).join("");
      const oth=m.some(x=>Number(x.other_exceptions)>0),nC=oth?16:15,num=v=>Number(v||0);
      byId("rpTable").innerHTML=m.length?`<table class="admin-table rp-table sticky-first"><thead><tr><th>Member</th><th class="num">Working days</th><th class="num">Days off</th><th class="num">Admin days</th>${oth?'<th class="num">Double visits</th>':""}<th class="num">Meeting days</th><th class="num">Expected</th><th class="num">Submitted</th><th class="num">On time</th><th class="num">Late</th><th class="num">Submitted after deadline</th><th class="num">Accepted after deadline</th><th class="num">Not submitted</th><th class="num">Still open</th><th></th></tr></thead><tbody>${m.map(x=>{const o=rp.open.has(x.id),flag=Number(x.missed)>0||Number(x.after)>0||Number(x.late)>=3;
        return `<tr><td><strong>${e(x.name)}</strong><div class="metric-note">${e([x.code,x.team].filter(Boolean).join(" · "))}</div></td><td class="num">${num(x.working)}</td><td class="num">${num(x.days_off)}</td><td class="num">${num(x.admin_days)}</td>${oth?`<td class="num">${num(x.other_exceptions)}</td>`:""}<td class="num">${num(x.meeting_days)}</td><td class="num"><strong>${num(x.expected)}</strong></td><td class="num">${num(x.submitted)}</td><td class="num">${num(x.on_time)}</td><td class="num">${Number(x.late)?`<button type="button" class="status-tag pending rp-go" data-rp-go="${e(x.id)}" data-kind="late" title="Open these reports">${Number(x.late)}</button>`:"0"}</td><td class="num">${Number(x.after)?`<button type="button" class="status-tag pending rp-go" data-rp-go="${e(x.id)}" data-kind="after" title="Open these reports">${Number(x.after)}</button>`:"0"}${Number(x.waiting)?` <span class="status-tag pending" title="Waiting for a decision on the reason">${Number(x.waiting)} ⏳</span>`:""}</td><td class="num">${num(x.after_ok)}</td><td class="num">${Number(x.missed)?`<button type="button" class="status-tag suspended rp-go" data-rp-go="${e(x.id)}" data-kind="missed" title="Open these reports">${Number(x.missed)}</button>`:"0"}</td><td class="num">${num(x.pending)}</td><td>${Number(x.late)||Number(x.after)||Number(x.after_ok)||Number(x.missed)?`<button type="button" class="link-btn" data-rp-open="${e(x.id)}">${o?"Hide dates":"Dates"}</button>`:""}${flag?' <span class="status-tag suspended">Review</span>':""}</td></tr>${o?`<tr><td colspan="${nC}" class="fine">${Number(x.late)?`<div><span>Late</span>: <bdi dir="ltr">${e(dl(x.late_dates))}</bdi></div>`:""}${Number(x.after)?`<div><span>Submitted after deadline</span>: <bdi dir="ltr">${e(dl(x.after_dates))}</bdi></div>`:""}${Number(x.waiting)?`<div><span>Waiting for a decision on the reason</span>: <b>${num(x.waiting)}</b></div>`:""}${Number(x.after_ok)?`<div><span>Accepted after deadline</span>: <bdi dir="ltr">${e(dl(x.after_ok_dates))}</bdi></div>`:""}${Number(x.missed)?`<div><span>Not submitted</span>: <bdi dir="ltr">${e(dl(x.missed_dates))}</bdi></div>`:""}</td></tr>`:""}`;}).join("")}</tbody></table>`:`<div class="admin-empty">No members in this view.</div>`;
    }
    async function rpExcel(){
      if(!rp.data||!rp.data.members.length){toast("Nothing to export.","error");return;}
      const X=await needXLSX(),wb=X.utils.book_new(),m=rp.data.members;
      const head=["Member","Code","Team","Working days","Days off","Admin days","Double visits","Meeting days","Expected","Submitted","On time","Late","Submitted after deadline","Accepted after deadline","Not submitted","Still open","Late dates","Dates submitted after deadline","Dates accepted after deadline","Dates not submitted"].map(T);
      const n=v=>Number(v||0),rows=m.map(x=>[x.name,x.code||"",x.team||"",n(x.working),n(x.days_off),n(x.admin_days),n(x.other_exceptions),n(x.meeting_days),n(x.expected),n(x.submitted),n(x.on_time),n(x.late),n(x.after),n(x.after_ok),n(x.missed),n(x.pending),(x.late_dates||[]).join(", "),(x.after_dates||[]).join(", "),(x.after_ok_dates||[]).join(", "),(x.missed_dates||[]).join(", ")]);
      const ws=X.utils.aoa_to_sheet([[`${T("Report punctuality")} ${rp.data.from} → ${rp.data.to}`],[periodLine("rp")+(rp.data.counted_from&&rp.data.counted_from>rp.data.from?` · ${T("Counted from")} ${rp.data.counted_from}`:"")],[T("On time: submitted on the day. Late: submitted the next day. Submitted after deadline: sent after the next day ended. Not submitted: the deadline passed and nothing was sent. Still open: not sent yet, but there is still time.")+" "+T("Accepted after deadline: sent after the deadline, but the supervisor accepted the reason.")],[],head,...rows]);
      ws["!cols"]=head.map((h,i)=>({wch:i===0?24:i>=8?40:Math.max(10,String(h).length+2)}));
      X.utils.book_append_sheet(wb,ws,T("Reporting").slice(0,31));X.writeFile(wb,`Reporting ${rp.data.from} to ${rp.data.to}.xlsx`);
    }
    byId("rpTeam").addEventListener("change",loadPunctuality);
    byId("rpExcelBtn").addEventListener("click",()=>rpExcel().catch(err=>toast(err.message,"error")));
    byId("rpTable").addEventListener("click",ev=>{const g=ev.target.closest("[data-rp-go]");if(g){const x=(rp.data.members||[]).find(y=>y.id===g.dataset.rpGo);if(!x)return;const ds=(g.dataset.kind==="late"?x.late_dates:g.dataset.kind==="after"?x.after_dates:x.missed_dates)||[];if(!ds.length)return;
        svPreset={member:x.id,from:ds[0],to:ds[ds.length-1]};subState.visits="team";document.querySelector('[data-page="visits"]')?.click();setTimeout(()=>loadSupervisorReports(false),50);return;}
      const b=ev.target.closest("[data-rp-open]");if(!b)return;const id=b.dataset.rpOpen;rp.open.has(id)?rp.open.delete(id):rp.open.add(id);renderPunctuality();});
    async function scExcel(){
      if(!sc.data){toast("Nothing to export.","error");return;}const X=await needXLSX(),d=sc.data,wb=X.utils.book_new(),T0=scTotals(d);
      const pd=x=>{const w=Number(x.working_days)-Number(x.days_off);return w>0?Math.round(Number(x.doctor_visits)*10/w)/10:"";};const p=(a,b)=>b?Math.round(a*100/b)/100:"";
      const head=["Member","Code","Team","Working days","Days off","Reports","Late reports","Doctor visits","Per day","Doctors","Covered","Coverage","A-class doctors","A-class covered","A-class coverage","Planned","Plan followed","Pharmacy visits","Sample units","Sample value","Gifts","Gift value","Assessments","Assessment %","Missing reported"].map(T);
      const rows=(d.members||[]).map(x=>[x.name,x.code||"",x.team||"",Number(x.working_days),Number(x.days_off),Number(x.reports),Number(x.reports_late),Number(x.doctor_visits),pd(x),Number(x.doctors),Number(x.covered),p(x.covered,x.doctors),Number(x.a_doctors),Number(x.a_covered),p(x.a_covered,x.a_doctors),Number(x.planned),Number(x.plan_done),Number(x.pharmacy_visits),Number(x.sample_units),Number(x.sample_value),Number(x.gifts),Number(x.gift_value),Number(x.assessments),x.assessment_avg==null?"":Math.round(Number(x.assessment_avg)*10),Number(x.missing_reported)]);
      rows.push([T("Total"),"","",T0.wd,T0.off,T0.reps,T0.late,T0.dv,"",T0.doctors,T0.covered,p(T0.covered,T0.doctors),T0.a,T0.ac,p(T0.ac,T0.a),T0.planned,T0.done,T0.pv,T0.su,T0.sv,T0.gifts,T0.gv,T0.acount,T0.aavg==null?"":Math.round(T0.aavg*10),T0.missing]);
      const ws=X.utils.aoa_to_sheet([[`${T("Scorecard")} ${d.from} → ${d.through||d.to}`],[periodLine("sc")+(d.team?` · ${T("Team coverage (each doctor once)")}: ${d.team.covered}/${d.team.doctors}`:"")],head,...rows]);
      [11,14,16].forEach(c=>{for(let r=3;r<3+rows.length;r++){const ref=X.utils.encode_cell({r,c});if(ws[ref]&&typeof ws[ref].v==="number")ws[ref].z="0%";}});
      ws["!cols"]=head.map((h,i)=>({wch:i===0?24:Math.max(10,String(h).length+2)}));X.utils.book_append_sheet(wb,ws,T("Scorecard").slice(0,31));
      X.writeFile(wb,`Scorecard ${d.from} to ${d.to}.xlsx`);
    }
    // ---- Missing products at pharmacies ----
    const mp={products:null,picked:[],report:null,open:new Set(),seq:0};
    async function ensureAllProducts(){if(mp.products)return mp.products;const rows=await fetchAllStage8Rows(()=>supabaseClient.from("sample_products").select("id,name,name_ar").eq("is_active",true).order("name").order("id"));mp.products=rows;return rows;}
    const mpName=id=>{const p=(mp.products||[]).find(x=>x.id===id);return p?(document.documentElement.lang==="ar"&&p.name_ar?p.name_ar:p.name):"Product";};
    function renderMissingChips(){const box=byId("visitMissingChips");box.innerHTML=mp.picked.map(id=>`<span class="chip">${escapeHtml(mpName(id))}<button type="button" class="chip-x" data-mp-x="${escapeHtml(id)}" aria-label="Remove">×</button></span>`).join("")||'<span class="fine">None reported.</span>';}
    async function pickMissing(){
      let all;try{all=await ensureAllProducts();}catch(err){toast(err.message,"error");return;}
      const e=escapeHtml,chosen=new Set(mp.picked);
      const out=await openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Products missing at this pharmacy</h2>
        <p class="hint" style="margin:0">Tick every product the pharmacy does not have.</p>
        <input type="search" data-q placeholder="Search product" aria-label="Search product" dir="auto">
        <div class="mp-list" data-list>${all.map(p=>`<label class="mp-opt" data-name="${e(arNorm((p.name||"")+" "+(p.name_ar||"")))}"><input type="checkbox" value="${e(p.id)}"${chosen.has(p.id)?" checked":""}> <span>${e(p.name)}</span>${p.name_ar?` <span class="fine" dir="rtl">${e(p.name_ar)}</span>`:""}</label>`).join("")}</div>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Done</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button><span class="fine" data-n style="margin-inline-start:auto"></span></div></div>`,
        (dlg,fin)=>{const $=q=>dlg.querySelector(q);const n=()=>{$("[data-n]").textContent=`${dlg.querySelectorAll(".mp-opt input:checked").length} selected`;};n();
          $("[data-q]").addEventListener("input",()=>{const q=arNorm($("[data-q]").value.trim());dlg.querySelectorAll(".mp-opt").forEach(o=>o.classList.toggle("hidden",!!q&&!o.dataset.name.includes(q)));});
          $("[data-list]").addEventListener("change",n);$("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",()=>fin([...dlg.querySelectorAll(".mp-opt input:checked")].map(i=>i.value)));});
      if(out){mp.picked=out;renderMissingChips();}
    }
    async function saveMissingFor(visitId,ids){if(!visitId||!ids||!ids.length)return;const r=await supabaseClient.rpc("member_set_missing_products",{p_visit_id:visitId,p_product_ids:ids});if(r.error)throw r.error;}
    function mpRange(){const f=byId("mpFrom"),t=byId("mpTo");if(!f.value){f.value=weekStartISO(todayISO());t.value=todayISO();}return [f.value,t.value];}
    async function loadMissingReport(){
      if(!currentProfile||currentProfile.role==="member")return;
      const sd=await loadScopeLists();scopeTeamsSelect(byId("mpTeam"),sd);{const sel=byId("mpMember"),old=sel.value,list=scopeMembersOf(sd,byId("mpTeam").value);sel.innerHTML='<option value="">All members</option>'+list.map(m=>`<option value="${escapeHtml(m.id)}">${escapeHtml(m.full_name)}</option>`).join("");if(list.some(m=>m.id===old))sel.value=old;}
      const [f,t]=mpRange();if(f>t){toast("Choose a valid date range.","error");return;}
      const seq=++mp.seq;byId("mpTable").innerHTML='<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';
      try{const r=await supabaseClient.rpc("missing_products_report",{p_from:f,p_to:t,p_member_id:byId("mpMember").value||null,p_team_id:byId("mpTeam").value||null});if(r.error)throw r.error;if(seq!==mp.seq)return;mp.report=r.data||{products:[]};renderMissingReport();}
      catch(err){if(seq===mp.seq)byId("mpTable").innerHTML=`<div class="admin-empty">${escapeHtml(err.message)}</div>`;return false;}
    }
    function renderMissingReport(){
      const e=escapeHtml,d=mp.report,list=d.products||[],ar=document.documentElement.lang==="ar";
      byId("mpSummary").textContent=list.length?`${list.length} product(s) reported missing ${Number(d.reports)} time(s) at ${Number(d.pharmacies)} pharmacy(ies)`:"";
      byId("mpTable").innerHTML=list.length?`<table class="admin-table"><thead><tr><th>Product</th><th>Times reported</th><th>Pharmacies</th><th>Members</th><th>Last reported</th><th></th></tr></thead><tbody>${list.map(p=>{const open=mp.open.has(p.product_id);
        return `<tr><td><strong>${e(ar&&p.name_ar?p.name_ar:p.name)}</strong>${p.name_ar?`<div class="metric-note">${e(ar?p.name:p.name_ar)}</div>`:""}</td><td><span class="status-tag ${Number(p.times)>=5?"suspended":Number(p.times)>=2?"pending":"inactive"}">${Number(p.times)}</span></td><td>${Number(p.pharmacies)}</td><td>${Number(p.members)}</td><td><bdi dir="ltr">${e(p.last)}</bdi></td><td><button type="button" class="action-btn secondary" data-mp-open="${e(p.product_id)}" aria-expanded="${open}">${open?"Hide":"Where"}</button></td></tr>${open?`<tr class="mp-detail"><td colspan="6">${(p.details||[]).map(x=>`<div><bdi dir="ltr">${e(x.date)}</bdi> · <strong dir="auto">${e(x.pharmacy||"Pharmacy")}</strong> · <span>${e(x.member)}</span></div>`).join("")}</td></tr>`:""}`;}).join("")}</tbody></table>`
        :'<div class="admin-empty">No missing products were reported in this period.</div>';
    }
    async function mpExcel(){const d=mp.report;if(!d||!(d.products||[]).length){toast("Nothing to export.","error");return;}const X=await needXLSX(),wb=X.utils.book_new();
      X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([["Product","Arabic name","Times reported","Pharmacies","Members","Last reported"].map(T),...d.products.map(p=>[p.name,p.name_ar||"",Number(p.times),Number(p.pharmacies),Number(p.members),p.last])]),T("Summary").slice(0,31));
      const rows=[["Date","Pharmacy","Member","Product"].map(T)];d.products.forEach(p=>(p.details||[]).forEach(x=>rows.push([x.date,x.pharmacy||"",x.member,p.name])));
      X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),T("Details").slice(0,31));X.writeFile(wb,`Missing products ${d.from} to ${d.to}.xlsx`);}
    // ---- Announcements ----
    const ann={rows:[],sent:[],unread:0,seq:0};
    async function annCheck(){
      if(!supabaseClient||!currentProfile||currentProfile.status==="suspended")return;
      try{const r=await homeGet("badge_ann",()=>supabaseClient.from("announcement_recipients").select("announcement_id",{count:"exact",head:true}).eq("recipient_id",currentProfile.id).is("read_at",null));
        if(r.error)return;ann.unread=Number(r.count||0);const b=byId("annBanner");b.classList.toggle("hidden",!ann.unread);
        if(ann.unread)b.innerHTML=`<span>${ann.unread===1?"You have a new announcement.":`You have ${ann.unread} new announcements.`}</span> <button type="button" class="action-btn" data-ann-go>Read now</button>`;}catch(_){}
    }
    async function loadAnnouncements(){
      if(!currentProfile)return;const me=currentProfile.id,canSend=currentProfile.role!=="member";
      byId("annSendCard").classList.toggle("hidden",!canSend);byId("annSentCard").classList.toggle("hidden",!canSend);
      const seq=++ann.seq;
      const [mine,sent]=await Promise.all([
        fetchAllStage8Rows(()=>supabaseClient.from("announcement_recipients").select("announcement_id,read_at,hidden_at,announcements(id,title,body,author_id,created_at)").eq("recipient_id",me).order("announcement_id")),
        canSend?fetchAllStage8Rows(()=>supabaseClient.from("announcements").select("id,title,body,audience_label,created_at,archived_at,announcement_recipients(read_at)").eq("author_id",me).order("created_at",{ascending:false}).order("id")):Promise.resolve([])]);
      if(seq!==ann.seq)return;
      ann.rows=mine.filter(x=>x.announcements).sort((a,b)=>(!!a.read_at-!!b.read_at)||String(b.announcements.created_at).localeCompare(String(a.announcements.created_at)));ann.sent=sent;
      const authors=[...new Set(ann.rows.map(x=>x.announcements.author_id).filter(id=>!as.names[id]))];
      if(authors.length){const r=await supabaseClient.from("profiles").select("id,full_name").in("id",authors);(r.data||[]).forEach(p=>{as.names[p.id]=p.full_name;});}
      renderAnnouncements();if(canSend)setupAnnForm();annCheck();
    }
    function renderAnnouncements(){
      const e=escapeHtml,when=s=>String(s||"").slice(0,16).replace("T"," "),role=currentProfile?.role,card=byId("annInboxCard");
      byId("annInboxTitle").textContent=role==="member"?"Announcements":"Announcements for you";
      byId("annInboxHint").textContent=role==="member"?"Messages from the administrator and your supervisor. Press “I have read this” so they know you saw it.":role==="supervisor"?"Messages from the administrator. Press “I have read this” so they know you saw it.":"Announcements another administrator sent to you.";
      card.classList.toggle("hidden",role==="platform_admin"&&!ann.rows.length);
      const showArchIn=byId("annInboxFilter").value==="archived",inbox=ann.rows.filter(x=>!!x.hidden_at===showArchIn),showArchOut=byId("annSentFilter").value==="archived",sentRows=ann.sent.filter(a=>!!a.archived_at===showArchOut);
      if(role==="member")byId("annSendCard").before(card);else byId("annSentCard").after(card);
      byId("annInbox").innerHTML=inbox.length?inbox.map(x=>{const a=x.announcements;return `<article class="ann-item${x.read_at?"":" unread"}"><div class="ann-head"><strong dir="auto">${e(a.title)}</strong>${x.read_at?'<span class="status-tag active">Read</span>':'<span class="status-tag pending">New</span>'}</div>
        <div class="ann-body tp-plain" dir="auto">${e(a.body)}</div><div class="fine"><bdi>${e(as.names[a.author_id]||"")}</bdi> · <bdi dir="ltr">${e(when(a.created_at))}</bdi></div><div class="admin-actions" style="margin-top:8px">${x.hidden_at?`<button type="button" class="action-btn secondary" data-ann-unhide="${e(a.id)}">Restore</button>`:x.read_at?`<button type="button" class="action-btn secondary" data-ann-hide="${e(a.id)}">Archive</button>`:`<button type="button" class="action-btn" data-ann-ack="${e(a.id)}">I have read this</button>`}</div></article>`;}).join("")
        :`<div class="admin-empty">${showArchIn?"No archived announcements.":"No announcements yet."}</div>`;
      byId("annSent").innerHTML=sentRows.length?`<table class="admin-table"><thead><tr><th>Sent</th><th>Announcement</th><th>To</th><th>Read</th><th></th></tr></thead><tbody>${sentRows.map(a=>{const rc=a.announcement_recipients||[],rd=rc.filter(r=>r.read_at).length;
        return `<tr><td><bdi dir="ltr">${e(when(a.created_at))}</bdi></td><td><strong dir="auto">${e(a.title)}</strong></td><td dir="auto">${e(a.audience_label||"")}</td><td><span class="status-tag ${rd===rc.length?"active":"pending"}" dir="ltr">${rd} / ${rc.length}</span></td><td><button type="button" class="action-btn secondary" data-ann-who="${e(a.id)}">Who read it</button> ${a.archived_at?`<button type="button" class="action-btn secondary" data-ann-unarch="${e(a.id)}">Restore</button>`:`<button type="button" class="action-btn secondary" data-ann-arch="${e(a.id)}">Archive</button>`} <button type="button" class="action-btn danger" data-ann-del="${e(a.id)}">Delete</button></td></tr>`;}).join("")}</tbody></table>`:`<div class="admin-empty">${showArchOut?"No archived announcements.":"You have not sent any announcements."}</div>`;
    }
    let annFormReady=false;
    async function setupAnnForm(){
      const sd=await loadScopeLists(),adm=isAdminRole(),e=escapeHtml;
      byId("annAudAdmin").classList.toggle("hidden",!adm);
      byId("annTeams").innerHTML=(sd.teams||[]).map(t=>{const n=(sd.mta||[]).filter(a=>a.team_id===t.id).length;return `<label class="pick"><input type="checkbox" value="${e(t.id)}" data-name="${e(t.name)}"><span>${e(t.name)}</span><small>${n} member(s)</small></label>`;}).join("")||'<div class="pick"><span></span><span class="fine">No teams.</span></div>';
      let people=[];
      if(adm){const sups=(sd.supervisors||[]).map(p=>({id:p.id,name:p.full_name,role:"Supervisor"}));people=sups.concat((sd.members||[]).map(m=>({id:m.id,name:m.full_name,role:"Member"})));}
      else people=(sd.members||[]).map(m=>({id:m.id,name:m.full_name,role:"Member"}));
      byId("annPeople").innerHTML=people.map(p=>`<label class="pick" data-name="${e(arNorm(p.name))}"><input type="checkbox" value="${e(p.id)}" data-name="${e(p.name)}"><span>${e(p.name)}</span><small>${e(p.role)}</small></label>`).join("")||'<div class="pick"><span></span><span class="fine">No people.</span></div>';
      byId("annIncSup").closest("label").classList.toggle("hidden",!adm);annSummary();
      if(annFormReady)return;annFormReady=true;byId("annSendCard").addEventListener("change",annSummary);
      byId("annPeopleQ").addEventListener("input",()=>{const q=arNorm(byId("annPeopleQ").value.trim());byId("annPeople").querySelectorAll(".pick").forEach(o=>o.classList.toggle("hidden",!!q&&!o.dataset.name.includes(q)));});
      byId("annSendBtn").addEventListener("click",sendAnnouncement);
    }
    function annAudience(){
      const aud={team_ids:[],person_ids:[]},labels=[];const ev=v=>byId(v)&&!byId(v).closest(".hidden")&&byId(v).checked;
      if(ev("annEveryone")){aud.everyone=true;labels.push(T("Everyone"));}
      if(ev("annAllSup")){aud.all_supervisors=true;labels.push(T("All supervisors"));}
      if(ev("annAllMem")){aud.all_members=true;labels.push(T("All members"));}
      byId("annTeams").querySelectorAll("input:checked").forEach(i=>{aud.team_ids.push(i.value);labels.push(i.dataset.name);});
      aud.include_supervisors=!!byId("annIncSup").checked;
      byId("annPeople").querySelectorAll("input:checked").forEach(i=>{aud.person_ids.push(i.value);labels.push(i.dataset.name);});
      aud.label=labels.length>4?labels.slice(0,4).join(", ")+` +${labels.length-4}`:labels.join(", ");return aud;
    }
    function annSummary(){const a=annAudience(),el=byId("annSummary");el.textContent=a.label?`${T("Will be sent to:")} ${a.label}`:T("Choose who should receive this announcement.");el.classList.toggle("ready",!!a.label);}
    async function sendAnnouncement(){
      const b=byId("annSendBtn"),title=byId("annTitle").value.trim(),body=byId("annBody").value.trim(),aud=annAudience();
      if(!title||!body){toast("Write a title and a message.","error");return;}
      if(!aud.everyone&&!aud.all_supervisors&&!aud.all_members&&!aud.team_ids.length&&!aud.person_ids.length){toast("Choose who should receive this announcement.","error");return;}
      if(!await askConfirm("Send this announcement?",`To: ${aud.label}`,"Send"))return;
      setButtonBusy(b,true,"Sending…");
      try{const r=await supabaseClient.rpc("send_announcement",{p_title:title,p_body:body,p_audience:aud});if(r.error)throw r.error;
        toast(`Announcement sent to ${Number(r.data?.recipients||0)} people.`);byId("annTitle").value="";byId("annBody").value="";
        document.querySelectorAll("#annSendCard input[type=checkbox]").forEach(i=>{i.checked=i.id==="annIncSup";});annSummary();await loadAnnouncements();}
      catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}
    }
    async function showReaders(id){
      const r=await supabaseClient.rpc("announcement_readers",{p_id:id});if(r.error){toast(r.error.message,"error");return;}
      const e=escapeHtml,list=Array.isArray(r.data)?r.data:[],unread=list.filter(x=>!x.read_at);
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Who read it</h2>
        <p class="fine" style="margin:0"><span>${list.length-unread.length} of ${list.length} have read it.</span></p>
        <div class="mp-list">${list.map(x=>`<div class="mp-opt"><span>${e(x.name)}</span> ${x.read_at?`<span class="status-tag active">Read</span> <bdi class="fine" dir="ltr">${e(String(x.read_at).slice(0,16).replace("T"," "))}</bdi>`:'<span class="status-tag pending">Not yet</span>'}</div>`).join("")}</div>
        <div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,(dlg,fin)=>{dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));});
    }
    byId("assessCard").addEventListener("click",e=>{const n=e.target.closest("[data-as-new]");if(n){openAssessment(null).catch(err=>toast(err.message,"error"));return;}
      const o=e.target.closest("[data-as-open]");if(o){const r=as.rows.find(x=>x.id===o.dataset.asOpen);if(r)openAssessmentRow(r).catch(err=>toast(err.message,"error"));}});
    byId("asCritBtn").addEventListener("click",()=>editCriteria().catch(err=>toast(err.message,"error")));
    byId("asExcelBtn").addEventListener("click",()=>asExcel().catch(err=>toast(err.message,"error")));
    byId("asTeam").addEventListener("change",()=>{fillAsMembers();as.page=0;renderAssess();});
    ["asMember","asKind","asPeriod"].forEach(id=>byId(id).addEventListener("change",()=>{as.page=0;renderAssess();}));
    byId("scTeam").addEventListener("change",loadScorecard);
    byId("scExcelBtn").addEventListener("click",()=>scExcel().catch(err=>toast(err.message,"error")));
    byId("missingCard").addEventListener("click",e=>{const r=e.target.closest("[data-mp-range]");if(r){const t=todayISO(),ws=weekStartISO(t);
        if(r.dataset.mpRange==="week"){byId("mpFrom").value=ws;byId("mpTo").value=t;}else if(r.dataset.mpRange==="last"){byId("mpFrom").value=shiftISO(ws,-7);byId("mpTo").value=shiftISO(ws,-1);}else{byId("mpFrom").value=t.slice(0,8)+"01";byId("mpTo").value=t;}
        loadMissingReport();return;}
      const o=e.target.closest("[data-mp-open]");if(o){const id=o.dataset.mpOpen;mp.open.has(id)?mp.open.delete(id):mp.open.add(id);renderMissingReport();}});
    ["mpFrom","mpTo","mpMember"].forEach(id=>byId(id).addEventListener("change",loadMissingReport));byId("mpTeam").addEventListener("change",()=>{byId("mpMember").value="";loadMissingReport();});
    byId("mpExcelBtn").addEventListener("click",()=>mpExcel().catch(err=>toast(err.message,"error")));
    byId("visitMissingBtn").addEventListener("click",()=>pickMissing());
    byId("visitMissingChips").addEventListener("click",e=>{const x=e.target.closest("[data-mp-x]");if(x){mp.picked=mp.picked.filter(id=>id!==x.dataset.mpX);renderMissingChips();}});
    ["annInboxFilter","annSentFilter"].forEach(id=>byId(id).addEventListener("change",renderAnnouncements));
    byId("annBanner").addEventListener("click",e=>{if(!e.target.closest("[data-ann-go]"))return;subState.notifications="ann";document.querySelector('[data-page="notifications"]').click();});
    byId("notificationsManagementPage").addEventListener("click",async e=>{
      const ack=e.target.closest("[data-ann-ack]");if(ack){setButtonBusy(ack,true,"Saving…");const r=await supabaseClient.rpc("ack_announcement",{p_id:ack.dataset.annAck});if(r.error){toast(r.error.message,"error");setButtonBusy(ack,false);return;}await loadAnnouncements();refreshUnreadBadge?.();return;}
      const hb=e.target.closest("[data-ann-hide],[data-ann-unhide],[data-ann-arch],[data-ann-unarch]");if(hb){const d=hb.dataset,own=d.annArch!==undefined||d.annUnarch!==undefined,on=d.annHide!==undefined||d.annArch!==undefined,id=d.annHide||d.annUnhide||d.annArch||d.annUnarch;
        setButtonBusy(hb,true,"Saving…");const r=await supabaseClient.rpc(own?"archive_announcement":"hide_announcement",own?{p_id:id,p_archive:on}:{p_id:id,p_hide:on});if(r.error){toast(r.error.message,"error");setButtonBusy(hb,false);return;}toast(on?"Archived.":"Restored.");await loadAnnouncements();return;}
      const who=e.target.closest("[data-ann-who]");if(who){showReaders(who.dataset.annWho);return;}
      const del=e.target.closest("[data-ann-del]");if(del){if(!await askConfirm("Delete this announcement?","It is removed for everyone who received it.","Delete"))return;const r=await supabaseClient.rpc("delete_announcement",{p_id:del.dataset.annDel});if(r.error){toast(r.error.message,"error");return;}toast("Announcement deleted.");await loadAnnouncements();}});
