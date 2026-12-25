    // ---- Double visit report: the member who applied writes it, only the visited member's supervisor reads it ----
    const DV_OBJ=[["real","Real objection"],["no_interest","Lack of interest"],["misconception","Misconception"],["skeptical","Skeptical"],["price","Price objection"]];
    const dv={rows:[]};
    const DV_STATE={due:["Due","pending"],overdue:["Not submitted","suspended"],submitted:["Submitted","active"],late:["Submitted after deadline","pending"]};
    async function loadDoubleReports(){
      const card=byId("doubleReportsCard");
      if(currentProfile?.role!=="member"){card.classList.add("hidden");return;}
      const r=await supabaseClient.rpc("my_double_reports");if(r.error)throw r.error;
      dv.rows=r.data||[];const e=escapeHtml;
      card.classList.toggle("hidden",!dv.rows.length);
      byId("doubleReportsList").innerHTML=dv.rows.map(x=>{const [t,c]=DV_STATE[x.state]||DV_STATE.due;
        return `<div class="dv-line" data-record="${e(x.id)}"><div><strong dir="auto">${e(x.member_name)}</strong> <span class="status-tag ${c}">${t}</span><div class="fine"><bdi dir="ltr">${e(x.date)}</bdi>${x.report?"":` · <span>Send it by</span> <bdi dir="ltr">${e(x.due)}</bdi>`}</div></div><button type="button" class="action-btn${x.report?" secondary":""}" data-dv-open="${e(x.id)}">${x.report?(x.can_edit?"Edit report":"View report"):"Write report"}</button></div>`;}).join("");
      if(typeof applySub==="function"&&!byId("visitsManagementPage").classList.contains("hidden"))applySub("visits");
    }
    const levelCls=s=>s.word?(Number(s.score)>=3?"active":Number(s.score)===2?"pending":"suspended"):scoreCls(Number(s.score)*10/(Number(s.max)||10));
    const levelButtons=(r,ro)=>`<div class="as-lvs" role="group" aria-label="${escapeHtml(r.label)}">${(r.scale||[]).map((w,i)=>w?`<button type="button" class="as-lv" data-lv="${4-i}" aria-pressed="${String(r.score)===String(4-i)}"${ro?" disabled":""}>${escapeHtml(w)}</button>`:"").join("")}<button type="button" class="as-lv ns" data-lv="" aria-pressed="${r.answered&&r.score===""?"true":"false"}"${ro?" disabled":""}>Not seen</button></div>`;
    // Rows with a four-step scale, grouped under their section. The hidden field holds the score (4 = best).
    function levelRowsHtml(rows,ro){
      let last=null;const e=escapeHtml;
      return rows.map(r=>{const s=r.section||"";const head=s&&s!==last?`<h3 class="as-sec" dir="auto">${e(s)}</h3>`:"";last=s;
        return `${head}<div class="as-row lv" data-c="${e(r.c)}" data-label="${e(r.label)}" data-max="4"${r.answered||r.score!==""?' data-answered="1"':""}><span dir="auto">${e(r.label)}</span><input type="hidden" data-score data-max="4" value="${e(String(r.score))}">${levelButtons(r,ro)}</div>`;}).join("");
    }
    function pressLevel(ev){
      const b=ev.target.closest("[data-lv]");if(!b||b.disabled)return false;const row=b.closest(".as-row"),h=row.querySelector("[data-score]");
      row.querySelectorAll("[data-lv]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));h.value=b.dataset.lv;row.dataset.answered="1";row.classList.remove("need");
      h.dispatchEvent(new Event("change",{bubbles:true}));return true;
    }
    const objectionBoxes=(list,ro)=>`<div class="as-objs" data-objs><span class="fine">Which objections came up?</span><div class="as-lvs">${DV_OBJ.map(([k,l])=>`<button type="button" class="as-lv" data-obj="${k}" aria-pressed="${(list||[]).includes(k)}"${ro?" disabled":""}>${l}</button>`).join("")}</div></div>`;
    const pickedObjections=dlg=>[...dlg.querySelectorAll('[data-obj][aria-pressed="true"]')].map(b=>b.dataset.obj);
    function pressObjection(ev){const b=ev.target.closest("[data-obj]");if(!b||b.disabled)return false;b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));return true;}

    // Read-only sheet: the supervisor's view, and the writer's own copy once it can no longer change.
    function doubleReportHtml(r,who){
      const e=escapeHtml,v=r.visited||{},docs=v.doctors||[],ph=v.pharmacies||[],areas=v.areas||[];let last=null;
      const names=(t,a)=>`<div class="dv-block"><h3 class="as-sec"><span>${t}</span> <b dir="ltr">${a.length}</b></h3>${a.length?`<div class="chips">${a.map(x=>`<span class="chip dv-chip" dir="auto">${e(x)}</span>`).join("")}</div>`:'<p class="fine" style="margin:0">None</p>'}</div>`;
      const note=(t,x)=>x?`<div class="dv-block"><h3 class="as-sec">${t}</h3><p class="dv-text" dir="auto">${e(x)}</p></div>`:"";
      return `<h2 tabindex="-1" autofocus style="margin:0;font-size:17px;outline:0">Double visit report</h2>
        <p class="fine" style="margin:0"><bdi>${e(who.member)}</bdi> · <bdi dir="ltr">${e(r.assessed_on)}</bdi>${who.by?` · <span>Scored by</span> <bdi>${e(who.by)}</bdi>`:""}</p>
        <div class="as-avg" dir="ltr" style="text-align:start">${Number(r.total_points)} / ${Number(r.max_points)} · ${fmtPct(r.avg_score)}</div>
        ${names("Areas",areas.map(x=>x.name))}${names("Doctors",docs.map(x=>x.name))}
        ${v.approved_doctors!=null&&Number(v.approved_doctors)!==docs.length?`<p class="hint" style="margin:0"><span>Doctors in the approved request:</span> <b dir="ltr">${Number(v.approved_doctors)}</b></p>`:""}
        ${names("Pharmacies",ph)}
        ${(r.scores||[]).map(s=>{const h=s.section&&s.section!==last?`<h3 class="as-sec" dir="auto">${e(s.section)}</h3>`:"";last=s.section;return `${h}<div class="dv-score"><span dir="auto">${e(s.label)}</span><span class="status-tag ${levelCls(s)}">${e(s.word||`${s.score} / ${s.max}`)}</span></div>`;}).join("")}
        ${(r.objections||[]).length?names("Objections that came up",r.objections.map(k=>T((DV_OBJ.find(x=>x[0]===k)||[k,k])[1]))):""}
        ${note("Strengths",r.strengths)}${note("Points to improve",r.improvements)}${note("Special notes",r.comments)}`;
    }
    function viewDoubleReport(r,who){
      return openDialog(`<div class="doctor-form dv-view" style="grid-template-columns:1fr;min-width:0">${doubleReportHtml(r,who)}<div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="640px";dlg.style.width="94%";dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));});
    }
    async function openDoubleReport(id){
      await loadDoubleReports();const x=dv.rows.find(r=>r.id===id);
      if(!x){toast("This double visit report was not found.","error");return;}
      if(x.report&&!x.can_edit){await viewDoubleReport(x.report,{member:x.member_name});return;}
      const f=await supabaseClient.rpc("double_report_form",{p_exception_id:id});if(f.error)throw f.error;
      const F=f.data,e=escapeHtml,key="dvr."+id,old=x.report,draft=swrGet(key,30*864e5);
      const st=draft||{areas:(old?.visited?.areas||[]).map(a=>a.id),docs:(old?.visited?.doctors||[]).map(d=>d.id),ph:(old?.visited?.pharmacies||[]).slice(),scores:null,obj:old?.objections||[],str:old?.strengths||"",imp:old?.improvements||"",com:old?.comments||""};
      // Doctors or areas that left the lists since the report was sent stay on it.
      (old?.visited?.areas||[]).forEach(a=>{if(!F.areas.some(y=>y.id===a.id))F.areas.push(a);});(old?.visited?.doctors||[]).forEach(d=>{if(!F.doctors.some(y=>y.id===d.id))F.doctors.push({...d,areas:[]});});
      st.areas=st.areas.filter(i=>F.areas.some(a=>a.id===i));st.docs=st.docs.filter(i=>F.doctors.some(d=>d.id===i));
      const rows=F.criteria.map(c=>{const d=st.scores?st.scores[c.id]:undefined,p=old&&(old.scores||[]).find(s=>s.c===c.id);
        return {c:c.id,label:c.label,section:c.section,scale:c.scale,score:d!==undefined?d:p?p.score:"",answered:d!==undefined||!!old};});
      const out=await openDialog(`<div class="doctor-form dv-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Double visit report</h2>
        <p class="fine" style="margin:0"><bdi>${e(x.member_name)}</bdi> · <bdi dir="ltr">${e(x.date)}</bdi> · <span>Send it by</span> <bdi dir="ltr">${e(x.due)}</bdi></p>
        <p class="hint" style="margin:0">Only the supervisor reads this report. Your colleague will not see it.</p>
        <div><h3 class="as-sec">Where was the double visit? *</h3><div class="as-lvs" data-areas>${F.areas.map(a=>`<button type="button" class="as-lv" data-area="${e(a.id)}" aria-pressed="${st.areas.includes(a.id)}" dir="auto">${e(a.name)}</button>`).join("")||'<p class="fine" style="margin:0">No areas are assigned to you or your colleague. Ask your supervisor.</p>'}</div></div>
        <div><h3 class="as-sec"><span>Doctors visited together *</span> <b dir="ltr" data-dn></b></h3><div class="chips" data-docchips></div><input type="search" data-dq placeholder="Search for a doctor" aria-label="Search for a doctor" autocomplete="off" style="margin-top:8px"><div class="pick-box" style="margin-top:8px"><div class="pick-scroll dv-docs" data-docs></div></div></div>
        <div><h3 class="as-sec"><span>Pharmacies visited together</span> <b dir="ltr" data-pn></b></h3><div class="chips" data-phchips></div><div class="dv-add"><input data-ph list="dvPh" maxlength="160" dir="auto" placeholder="Pharmacy name" aria-label="Pharmacy name"><datalist id="dvPh">${F.pharmacies.map(p=>`<option value="${e(p)}"></option>`).join("")}</datalist><button type="button" class="action-btn secondary" data-phadd>Add</button></div></div>
        <div><h2 class="dv-h">Assessment</h2><p class="hint" style="margin:0">Choose one level for each item, or “Not seen” if it did not come up.</p></div>
        <div class="as-rows" data-rows>${levelRowsHtml(rows,false)}</div>${objectionBoxes(st.obj,false)}
        <div class="as-avg" data-avg>—</div>
        <div><label for="dvStr">Strengths</label><textarea id="dvStr" rows="2" maxlength="2000" dir="auto">${e(st.str)}</textarea></div>
        <div><label for="dvImp">Points to improve</label><textarea id="dvImp" rows="3" maxlength="2000" dir="auto" placeholder="What should your colleague work on?">${e(st.imp)}</textarea></div>
        <div><label for="dvCom">Special notes</label><textarea id="dvCom" rows="2" maxlength="3000" dir="auto">${e(st.com)}</textarea></div>
        <p class="hidden" data-err role="alert" style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>${old?"Save changes":"Send report"}</button> <button type="button" class="action-btn secondary" data-cancel>Close</button></div>
        <p class="fine" style="margin:0">What you write is kept on this device until you send it.</p></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="680px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);let sent=false;
          const scoresNow=()=>{const o={};dlg.querySelectorAll(".as-row.lv").forEach(r=>{if(r.dataset.answered)o[r.dataset.c]=r.querySelector("[data-score]").value;});return o;};
          const keep=()=>{if(!sent)swrSet(key,{areas:st.areas,docs:st.docs,ph:st.ph,scores:scoresNow(),obj:pickedObjections(dlg),str:$("#dvStr").value,imp:$("#dvImp").value,com:$("#dvCom").value});};
          const chip=(t,k,v)=>`<span class="chip" dir="auto">${e(t)}<button type="button" class="chip-x" data-${k}="${e(v)}" aria-label="Remove">×</button></span>`;
          const calc=()=>{let t=0,n=0;dlg.querySelectorAll("[data-score]").forEach(s=>{if(s.value!==""){t+=Number(s.value);n++;}});$("[data-avg]").innerHTML=n?`<bdi dir="ltr">${t} / ${n*4} · ${Math.round(t*100/(n*4))}%</bdi>`:"—";};
          const docs=()=>{const q=$("[data-dq]").value.trim().toLowerCase();const list=F.doctors.filter(d=>(!st.areas.length||st.docs.includes(d.id)||(d.areas||[]).some(a=>st.areas.includes(a)))&&(!q||(d.name+" "+(d.specialty||"")).toLowerCase().includes(q)));
            $("[data-docs]").innerHTML=list.slice(0,150).map(d=>`<label class="pick"><input type="checkbox" value="${e(d.id)}"${st.docs.includes(d.id)?" checked":""}><span dir="auto">${e(d.name)}</span><small dir="auto">${e(d.specialty||"")}</small></label>`).join("")||'<div class="admin-empty">No doctors match.</div>';};
          const chips=()=>{$("[data-dn]").textContent=st.docs.length||"";$("[data-pn]").textContent=st.ph.length||"";
            $("[data-docchips]").innerHTML=st.docs.map(i=>chip(F.doctors.find(d=>d.id===i).name,"dx",i)).join("");$("[data-phchips]").innerHTML=st.ph.map((p,i)=>chip(p,"px",i)).join("");};
          const addPh=()=>{const i=$("[data-ph]"),v=i.value.trim();if(!v)return;if(!st.ph.some(p=>p.toLowerCase()===v.toLowerCase()))st.ph.push(v);i.value="";chips();keep();};
          docs();chips();calc();
          dlg.addEventListener("click",ev=>{
            if(pressLevel(ev)||pressObjection(ev)){keep();return;}
            const a=ev.target.closest("[data-area]");if(a){const i=a.dataset.area,on=!st.areas.includes(i);st.areas=on?[...st.areas,i]:st.areas.filter(y=>y!==i);a.setAttribute("aria-pressed",String(on));docs();keep();return;}
            const d=ev.target.closest("[data-dx]");if(d){st.docs=st.docs.filter(y=>y!==d.dataset.dx);docs();chips();keep();return;}
            const p=ev.target.closest("[data-px]");if(p){st.ph.splice(Number(p.dataset.px),1);chips();keep();}});
          dlg.addEventListener("change",ev=>{if(ev.target.matches("[data-score]"))calc();if(ev.target.closest("[data-docs]")){const i=ev.target.value;st.docs=ev.target.checked?[...st.docs.filter(y=>y!==i),i]:st.docs.filter(y=>y!==i);chips();keep();}});
          $("[data-dq]").addEventListener("input",docs);$("[data-phadd]").addEventListener("click",addPh);$("[data-ph]").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();addPh();}});
          ["#dvStr","#dvImp","#dvCom"].forEach(q=>$(q).addEventListener("input",keep));
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]"),er=$("[data-err]");er.classList.add("hidden");addPh();
            const bad=(m,el)=>{er.textContent=m;er.classList.remove("hidden");el?.scrollIntoView?.({block:"center",behavior:"smooth"});if(el)toast(m,"error");};
            if(!st.areas.length)return bad("Choose where the double visit happened.",$("[data-areas]"));
            if(!st.docs.length)return bad("Choose the doctors you visited together.",$("[data-dq]"));
            const need=[...dlg.querySelectorAll(".as-row.lv")].filter(r=>!r.dataset.answered);need.forEach(r=>r.classList.add("need"));
            if(need.length)return bad("Answer every item, or mark it as not seen.",need[0]);
            const sc=scoresNow();if(!Object.values(sc).some(v=>v!==""))return bad("Give a score to at least one item.",$("[data-rows]"));
            if(!old&&!await askConfirm("Send this double visit report?","The supervisor will read it. You can still correct it until the deadline.","Send report"))return;
            setButtonBusy(b,true,"Saving…");
            try{const r=await supabaseClient.rpc("submit_double_report",{p_exception_id:id,p_area_ids:st.areas,p_doctor_ids:st.docs,p_pharmacies:st.ph,p_scores:Object.entries(sc).map(([c,score])=>({c,score})),p_objections:pickedObjections(dlg),p_strengths:$("#dvStr").value,p_improvements:$("#dvImp").value,p_comments:$("#dvCom").value});
              if(r.error)throw r.error;sent=true;try{localStorage.removeItem(swrKey(key));}catch(_){}fin("sent");}
            catch(err){setButtonBusy(b,false);bad(isNetworkError(err)?"No connection. Your report is kept on this device; send it when you are online.":err.message);}});});
      if(out){toast(old?"Changes saved.":"Double visit report sent.");await loadDoubleReports();loadAttention().catch(()=>null);}
    }
    byId("doubleReportsList").addEventListener("click",e=>{const b=e.target.closest("[data-dv-open]");if(b)openDoubleReport(b.dataset.dvOpen).catch(err=>toast(err.message,"error"));});
    // From a notification or the scorecard list: the supervisor opens one report.
    async function openAssessmentById(id){
      goPage("coaching",["coaching","assess"]);await loadAssess(true);const r=as.rows.find(x=>x.id===id);
      if(!r){toast("This assessment was not found.","error");return;}await openAssessmentRow(r);
    }
    const asWho=r=>r.assessor_name||as.names[r.assessor_id]||"Supervisor";
    const openAssessmentRow=r=>r.exception_id?viewDoubleReport(r,{member:memberNameOf(r.member_id),by:asWho(r)}):openAssessment(r);

    // ---- Compare: one person at two dates, or two people's averages ----
    const cmpKey=s=>s.c||"l:"+s.label,cmpPct=s=>Number(s.score)*100/(Number(s.max)||10);
    function cmpDelta(d){return d==null?'<span class="fine">—</span>':d>0?`<b class="cmp-up" dir="ltr">▲ ${d}</b>`:d<0?`<b class="cmp-down" dir="ltr">▼ ${-d}</b>`:'<span class="fine">Same</span>';}
    function cmpThenNow(a,b){
      const e=escapeHtml,A=new Map((a.scores||[]).map(s=>[cmpKey(s),s])),B=new Map((b.scores||[]).map(s=>[cmpKey(s),s])),keys=[...new Set([...B.keys(),...A.keys()])];
      const cell=s=>s?`<span class="status-tag ${levelCls(s)}">${e(s.word||`${s.score} / ${s.max}`)}</span>`:'<span class="fine">Not seen</span>';
      const who=(t,r)=>`<div><strong>${t}</strong> · <bdi dir="ltr">${e(r.assessed_on)}</bdi> · <span>Scored by</span> <bdi>${e(asWho(r))}</bdi></div>`;
      const tot=Math.round(Number(b.avg_score)*10)-Math.round(Number(a.avg_score)*10);
      return `<div class="cmp-who">${who("Earlier",a)}${who("Later",b)}</div><table class="admin-table cmp-table"><thead><tr><th>Item</th><th>Earlier</th><th>Later</th><th>Difference</th></tr></thead><tbody><tr class="cmp-tot"><td><strong>Total</strong></td><td><strong dir="ltr">${fmtPct(a.avg_score)}</strong></td><td><strong dir="ltr">${fmtPct(b.avg_score)}</strong></td><td>${cmpDelta(tot)}</td></tr>${keys.map(k=>{const x=A.get(k),y=B.get(k);return `<tr><td dir="auto">${e((y||x).label)}</td><td>${cell(x)}</td><td>${cell(y)}</td><td>${cmpDelta(x&&y?Math.round(cmpPct(y))-Math.round(cmpPct(x)):null)}</td></tr>`;}).join("")}</tbody></table>`;
    }
    function cmpItems(rows){const m=new Map();rows.forEach(r=>(r.scores||[]).forEach(s=>{const k=cmpKey(s);if(!m.has(k))m.set(k,{label:s.label,v:[]});m.get(k).v.push(cmpPct(s));}));return m;}
    function cmpPeople(aRows,bRows,an,bn){
      const e=escapeHtml,A=cmpItems(aRows),B=cmpItems(bRows),avg=v=>v&&v.length?Math.round(v.reduce((s,x)=>s+x,0)/v.length):null,keys=[...new Set([...A.keys(),...B.keys()])];
      const cell=v=>v==null?'<span class="fine">Not scored</span>':`<span class="status-tag ${scoreCls(v/10)}"><bdi dir="ltr">${v}%</bdi></span>`;
      const who=(n,rows)=>`<div><strong><bdi>${e(n)}</bdi></strong> · <span>${rows.length} assessment(s)</span>${rows.length?` · <span>Scored by</span> <bdi>${e([...new Set(rows.map(asWho))].join(", "))}</bdi>`:""}</div>`;
      const ta=avg(aRows.map(r=>Number(r.avg_score)*10)),tb=avg(bRows.map(r=>Number(r.avg_score)*10));
      return `<div class="cmp-who">${who(an,aRows)}${who(bn,bRows)}</div><table class="admin-table cmp-table"><thead><tr><th>Item</th><th>${e(an)}</th><th>${e(bn)}</th></tr></thead><tbody><tr class="cmp-tot"><td><strong>Average</strong></td><td>${cell(ta)}</td><td>${cell(tb)}</td></tr>${keys.map(k=>`<tr><td dir="auto">${e((A.get(k)||B.get(k)).label)}</td><td>${cell(avg(A.get(k)?.v))}</td><td>${cell(avg(B.get(k)?.v))}</td></tr>`).join("")}</tbody></table>`;
    }
    async function openCompare(){
      if(!as.loaded)await loadAssess();const e=escapeHtml,people=scopeMembersOf(scopeData,byId("asTeam").value);
      const opts=(sel,first)=>`<option value="">${first}</option>`+people.map(m=>`<option value="${e(m.id)}"${m.id===sel?" selected":""}>${e(m.full_name)}</option>`).join("");const cur=byId("asMember").value;
      return openDialog(`<div class="doctor-form cmp" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Compare</h2>
        <div class="as-lvs"><button type="button" class="as-lv" data-mode="time" aria-pressed="true">One person, then and now</button><button type="button" class="as-lv" data-mode="people" aria-pressed="false">Two people</button></div>
        <div class="cmp-f"><div><label for="cmKind">Type</label><select id="cmKind">${AS_KINDS.map(([k,l])=>`<option value="${k}"${k===(byId("asKind").value||"double_visit")?" selected":""}>${l}</option>`).join("")}</select></div>
          <div><label for="cmA">Member</label><select id="cmA">${opts(cur,"Choose a member")}</select></div>
          <div data-m="people" class="hidden"><label for="cmB">Second member</label><select id="cmB">${opts("","Choose a member")}</select></div>
          <div data-m="people" class="hidden"><label for="cmPer">Period</label><select id="cmPer"><option value="92">Last 3 months</option><option value="183">Last 6 months</option><option value="365">Last 12 months</option><option value="">All time</option></select></div>
          <div data-m="time"><label for="cmThen">Earlier</label><select id="cmThen"></select></div><div data-m="time"><label for="cmNow">Later</label><select id="cmNow"></select></div></div>
        <div data-out class="admin-table-wrap"></div><p class="hint" style="margin:0">Different people may score more strictly than others, so check who did the scoring.</p>
        <div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="760px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);let mode="time";const empty=t=>{$("[data-out]").innerHTML=`<div class="admin-empty">${t}</div>`;};
          const of=(id,kind)=>as.rows.filter(r=>r.member_id===id&&r.kind===kind).sort((a,b)=>a.assessed_on.localeCompare(b.assessed_on)||String(a.created_at).localeCompare(String(b.created_at)));
          const dates=()=>{const l=of($("#cmA").value,$("#cmKind").value),o=i=>l.map((r,n)=>`<option value="${e(r.id)}"${n===i?" selected":""}>${e(r.assessed_on)} · ${e(asWho(r))} · ${fmtPct(r.avg_score)}</option>`).join("");$("#cmThen").innerHTML=o(l.length-2);$("#cmNow").innerHTML=o(l.length-1);};
          const draw=()=>{const k=$("#cmKind").value,a=$("#cmA").value;
            if(mode==="time"){if(!a)return empty("Choose a member.");const l=of(a,k);if(l.length<2)return empty("This member needs at least two assessments of this type to compare.");
              const x=l.find(r=>r.id===$("#cmThen").value),y=l.find(r=>r.id===$("#cmNow").value);if(!x||!y||x===y)return empty("Choose two different assessments.");$("[data-out]").innerHTML=cmpThenNow(x,y);return;}
            const b=$("#cmB").value;if(!a||!b||a===b)return empty("Choose two different members.");const per=$("#cmPer").value,from=per?shiftISO(todayISO(),-Number(per)):"",f=id=>of(id,k).filter(r=>r.assessed_on>=from),ra=f(a),rb=f(b);
            if(!ra.length&&!rb.length)return empty("No assessments in this period.");$("[data-out]").innerHTML=cmpPeople(ra,rb,memberNameOf(a),memberNameOf(b));};
          dlg.addEventListener("click",ev=>{const m=ev.target.closest("[data-mode]");if(!m)return;mode=m.dataset.mode;dlg.querySelectorAll("[data-mode]").forEach(x=>x.setAttribute("aria-pressed",String(x===m)));dlg.querySelectorAll("[data-m]").forEach(x=>x.classList.toggle("hidden",x.dataset.m!==mode));draw();});
          dlg.addEventListener("change",ev=>{if(/^cm(A|Kind)$/.test(ev.target.id))dates();draw();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));dates();draw();});
    }
    byId("asCompareBtn").addEventListener("click",()=>openCompare().catch(err=>toast(err.message,"error")));
