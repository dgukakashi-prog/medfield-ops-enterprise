    // ---- Meeting minutes: the supervisor's own notes for each team meeting.
    // Points that @mention someone become that person's task; open points carry on to the next meeting.
    const mn={data:null,team:null,date:null,ment:new Map(),pick:-1};
    function mnDays(a,b){return Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);}
    function mnFmt(d){if(!d)return "";try{return new Intl.DateTimeFormat(document.documentElement.lang==="ar"?"ar-SY":"en-GB",{timeZone:"UTC",weekday:"short",day:"numeric",month:"short"}).format(new Date(d+"T00:00:00Z"));}catch(_){return d;}}
    async function loadMinutes(team,date){
      const card=byId("minutesCard");if(!card)return;
      if(!currentProfile||currentProfile.role!=="supervisor"||!supabaseClient){card.classList.add("hidden");return;}
      card.classList.remove("hidden");
      if(team!==undefined)mn.team=team;if(date!==undefined)mn.date=date;
      try{const {data,error}=await supabaseClient.rpc("minutes_page",{p_team:mn.team||null,p_date:mn.date||null});if(error)throw error;
        mn.data=data||{};mn.team=mn.data.team_id||null;mn.date=mn.data.date||null;renderMinutes();}
      catch(err){byId("mnBody").innerHTML=`<div class="admin-empty">${escapeHtml(T("The minutes could not be loaded."))}</div>`;console.warn(err);}
    }
    function mnPeople(p){const e=escapeHtml;return (p.people||[]).map(x=>`<span class="mn-who${x.done?" done":""}${x.left?" left":""}"><bdi>${e(x.me?T("Me"):x.name)}</bdi>${x.done?' <span aria-label="Done">✓</span>':""}${x.left?` <span class="metric-note">${e(T("left the team"))}</span>`:""}</span>`).join("");}
    function mnRow(p,carried){
      const e=escapeHtml,d=mn.data,age=carried&&!p.done?Math.floor(mnDays(p.raised,d.date)/7):0;
      const notes=(p.people||[]).filter(x=>x.note).map(x=>`<div class="mn-note"><bdi>${e(x.me?T("Me"):x.name)}</bdi>: <bdi>${e(x.note)}</bdi></div>`).join("");
      const meta=[carried?`${e(T("From"))} <bdi>${e(mnFmt(p.raised))}</bdi>`:"",age>=1?`<span class="${age>=3?"mn-old":""}">${e(age===1?T("Open for 1 week"):T(`Open for ${age} weeks`))}</span>`:"",p.due_date&&!p.done?`${e(T("Due"))} <bdi>${e(mnFmt(p.due_date))}</bdi>`:"",p.done?e(T("Done")):""].filter(Boolean).join(" · ");
      return `<li class="mn-pt${p.done?" is-done":""}" data-mn-pt="${e(p.id)}"><label class="mn-chk"><input type="checkbox" data-mn-done="${e(p.id)}"${p.done?" checked":""} aria-label="${e(T("Done"))}"></label><div class="mn-main"><div class="mn-text" dir="auto">${e(p.text)}</div>${(p.people||[]).length?`<div class="mn-people">${mnPeople(p)}</div>`:""}${notes}<div class="metric-note">${meta}</div></div><div class="mn-acts"><button type="button" class="link-btn" data-mn-edit="${e(p.id)}">Edit</button><button type="button" class="link-btn mn-del" data-mn-del="${e(p.id)}">Delete</button></div></li>`;
    }
    function renderMinutes(){
      const d=mn.data||{},e=escapeHtml,teams=d.teams||[];
      const ts=byId("mnTeam");ts.innerHTML=teams.map(t=>`<option value="${e(t.id)}"${t.id===d.team_id?" selected":""}>${e(t.name)}</option>`).join("");ts.classList.toggle("hidden",teams.length<2);
      if(!teams.length){byId("mnDate").classList.add("hidden");byId("mnBody").innerHTML=`<div class="admin-empty">${e(T("You have no team yet."))}</div>`;return;}
      const opts=new Map();const add=(v,l)=>{if(v&&!opts.has(v))opts.set(v,l);};
      if(d.date===d.today&&d.is_meeting_day)add(d.today,T("Today's meeting")+" · "+mnFmt(d.today));
      add(d.next_meeting,T("Next meeting")+" · "+mnFmt(d.next_meeting));
      add(d.last_meeting,T("Last meeting")+" · "+mnFmt(d.last_meeting));
      (d.history||[]).forEach(h=>add(h.date,mnFmt(h.date)+(h.open?" · "+T(`${h.open} open`):"")));
      add(d.date,mnFmt(d.date));
      const ds=byId("mnDate");ds.classList.remove("hidden");ds.innerHTML=[...opts.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([v,l])=>`<option value="${e(v)}"${v===d.date?" selected":""}>${e(l)}</option>`).join("");
      const carried=d.carried||[],open=carried.filter(p=>!p.done),doneSince=carried.filter(p=>p.done),pts=d.points||[];
      byId("mnBody").innerHTML=`
        <div class="mn-block mn-obj"><label for="mnObjective"><strong>Team objective</strong></label><p class="fine">Your members see this at the top of their Overview. Change it any time.</p>
          <div class="mn-row"><textarea id="mnObjective" rows="2" maxlength="300" dir="auto" placeholder="${e(T("For example: cover all class A doctors this month"))}">${e(d.objective?d.objective.text:"")}</textarea><button type="button" class="action-btn secondary" id="mnObjSave">Save objective</button></div>
          ${d.minutes_objective&&d.objective&&d.minutes_objective!==d.objective.text?`<p class="fine">${e(T("At this meeting the objective was:"))} <bdi>${e(d.minutes_objective)}</bdi></p>`:""}</div>
        <div class="mn-block"><h3>${e(T("Open from earlier meetings"))} <span class="metric-note"><bdi>${open.length}</bdi></span></h3>${open.length?`<ul class="mn-list">${open.map(p=>mnRow(p,true)).join("")}</ul>`:`<p class="fine">${e(T("Nothing open. Well done."))}</p>`}
          ${doneSince.length?`<details class="mn-donesince"><summary>${e(T("Done since the last meeting"))} <bdi>${doneSince.length}</bdi></summary><ul class="mn-list">${doneSince.map(p=>mnRow(p,true)).join("")}</ul></details>`:""}</div>
        <div class="mn-block"><h3>${e(T("This meeting"))} · <bdi>${e(mnFmt(d.date))}</bdi></h3>
          <label for="mnNotes" class="sr-only">Notes</label><textarea id="mnNotes" rows="4" maxlength="5000" dir="auto" placeholder="${e(T("Notes from the meeting"))}">${e(d.notes||"")}</textarea>
          <div class="mn-row mn-saverow"><span class="fine" id="mnSaved" role="status">${d.saved_at?e(T("Saved")):""}</span><button type="button" class="action-btn secondary" id="mnNotesSave">Save notes</button></div>
          <h3 class="mn-h4">${e(T("Action points"))}</h3>${pts.length?`<ul class="mn-list">${pts.map(p=>mnRow(p,false)).join("")}</ul>`:""}
          <div class="mn-add"><div class="mn-inwrap"><input id="mnPoint" type="text" maxlength="500" dir="auto" autocomplete="off" placeholder="${e(T("Add a point. Type @ to give it to someone"))}" aria-label="${e(T("New point"))}" aria-autocomplete="list" aria-controls="mnSuggest"><div id="mnSuggest" class="mn-suggest hidden" role="listbox"></div></div>
            <label for="mnDue" class="sr-only">Due date</label><input id="mnDue" type="date" value="${e(d.due_default||"")}" min="${e(d.today||"")}" title="${e(T("Due date"))}"><button type="button" class="action-btn" id="mnAdd">Add point</button></div>
          <p class="fine">${e(T("@me makes it your own task. Without a mention it stays a team point that only you tick."))}</p></div>`;
      mn.ment=new Map();mn.pick=-1;
    }
    function mnCandidates(){const d=mn.data||{},me=d.me||{};return [{id:me.id,name:me.name,label:T("Me")+" · "+(me.name||""),me:true}].concat((d.members||[]).map(m=>({id:m.id,name:m.name,label:m.name})));}
    function mnQuery(inp){const v=inp.value.slice(0,inp.selectionStart==null?inp.value.length:inp.selectionStart),i=v.lastIndexOf("@");if(i<0||(i>0&&!/\s/.test(v[i-1])))return null;const q=v.slice(i+1);if(q.length>40||/\n/.test(q))return null;return {start:i,q};}
    function mnSuggest(){
      const inp=byId("mnPoint"),box=byId("mnSuggest");if(!inp||!box)return;const m=mnQuery(inp);
      if(!m){box.classList.add("hidden");box.innerHTML="";mn.pick=-1;return;}
      const q=m.q.trim().toLowerCase(),list=mnCandidates().filter(c=>!q||(" "+String(c.name||"").toLowerCase()).includes(" "+q)||(c.me&&("me".startsWith(q)||T("Me").toLowerCase().startsWith(q)))).slice(0,8);
      if(!list.length){box.classList.add("hidden");box.innerHTML="";mn.pick=-1;return;}
      mn.pick=Math.min(Math.max(mn.pick,0),list.length-1);box._list=list;
      box.innerHTML=list.map((c,i)=>`<button type="button" role="option" class="mn-opt${i===mn.pick?" on":""}" data-mn-opt="${i}" aria-selected="${i===mn.pick}"><bdi>${escapeHtml(c.label)}</bdi></button>`).join("");box.classList.remove("hidden");
    }
    function mnChoose(i){
      const inp=byId("mnPoint"),box=byId("mnSuggest"),c=box._list&&box._list[i],m=mnQuery(inp);if(!c||!m)return;
      const tag="@"+(c.me?"me":c.name)+" ",end=inp.selectionStart==null?inp.value.length:inp.selectionStart;
      inp.value=inp.value.slice(0,m.start)+tag+inp.value.slice(end);mn.ment.set(c.me?"@me":"@"+c.name,c.id);
      const pos=m.start+tag.length;try{inp.setSelectionRange(pos,pos);}catch(_){}
      box.classList.add("hidden");box.innerHTML="";mn.pick=-1;inp.focus();
    }
    function mnMentions(text){
      const ids=new Set(),d=mn.data||{},low=text.toLowerCase();
      if(/(^|\s)@me(\s|$|[.,،:;!?])/i.test(text)&&d.me)ids.add(d.me.id);
      mn.ment.forEach((id,tag)=>{if(low.includes(tag.toLowerCase()))ids.add(id);});
      (d.members||[]).forEach(m=>{if(low.includes("@"+String(m.name||"").toLowerCase()))ids.add(m.id);});
      return [...ids];
    }
    function mnFind(id){const d=mn.data||{};return [...(d.points||[]),...(d.carried||[])].find(p=>p.id===id);}
    async function mnCall(name,args,okMsg){const {data,error}=await supabaseClient.rpc(name,args);if(error)throw error;if(okMsg)toast(okMsg,"success");return data;}
    byId("mnTeam")?.addEventListener("change",e=>loadMinutes(e.target.value,null));
    byId("mnDate")?.addEventListener("change",e=>loadMinutes(undefined,e.target.value));
    byId("minutesCard")?.addEventListener("input",e=>{if(e.target.id==="mnPoint"){mn.pick=0;mnSuggest();}else if(e.target.id==="mnNotes"){const s=byId("mnSaved");if(s)s.textContent=T("Not saved yet");}});
    byId("minutesCard")?.addEventListener("keydown",e=>{
      if(e.target.id!=="mnPoint")return;const box=byId("mnSuggest"),open=box&&!box.classList.contains("hidden");
      if(open&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();const n=(box._list||[]).length;mn.pick=(mn.pick+(e.key==="ArrowDown"?1:n-1))%n;mnSuggest();return;}
      if(open&&(e.key==="Enter"||e.key==="Tab")){e.preventDefault();mnChoose(mn.pick);return;}
      if(open&&e.key==="Escape"){e.preventDefault();box.classList.add("hidden");return;}
      if(e.key==="Enter"){e.preventDefault();byId("mnAdd")?.click();}
    });
    byId("minutesCard")?.addEventListener("focusout",e=>{if(e.target.id==="mnNotes"&&mn.data&&e.target.value!==(mn.data.notes||""))byId("mnNotesSave")?.click();});
    byId("minutesCard")?.addEventListener("click",async e=>{
      const opt=e.target.closest("[data-mn-opt]");if(opt){mnChoose(Number(opt.dataset.mnOpt));return;}
      const t=e.target.closest("button,input[type=checkbox]");if(!t)return;const d=mn.data||{};
      try{
        if(t.id==="mnObjSave"){setButtonBusy(t,true,"Saving…");try{await mnCall("set_team_objective",{p_team:d.team_id,p_text:byId("mnObjective").value},T("Objective saved."));await loadMinutes();}finally{setButtonBusy(t,false);}return;}
        if(t.id==="mnNotesSave"){const v=byId("mnNotes").value;setButtonBusy(t,true,"Saving…");try{await mnCall("minutes_save_notes",{p_team:d.team_id,p_date:d.date,p_notes:v});d.notes=v;d.saved_at=new Date().toISOString();const s=byId("mnSaved");if(s)s.textContent=T("Saved");}finally{setButtonBusy(t,false);}return;}
        if(t.id==="mnAdd"){const txt=byId("mnPoint").value.trim();if(!txt){toast(T("Write the point first."),"error");return;}
          const notes=byId("mnNotes")?.value;setButtonBusy(t,true,"Adding…");
          try{if(notes!=null&&notes!==(d.notes||""))await mnCall("minutes_save_notes",{p_team:d.team_id,p_date:d.date,p_notes:notes});
            const ids=mnMentions(txt),r=await mnCall("minutes_add_point",{p_team:d.team_id,p_date:d.date,p_text:txt,p_mentions:ids,p_due:byId("mnDue").value||null});
            toast(r&&r.task_id?T("Point added and sent as a task."):T("Point added."),"success");await loadMinutes();byId("mnPoint")?.focus();}
          finally{setButtonBusy(t,false);}return;}
        if(t.dataset.mnDone){const on=t.checked;t.disabled=true;try{await mnCall("minutes_set_point_done",{p_point:t.dataset.mnDone,p_done:on});await loadMinutes();}catch(err){t.checked=!on;t.disabled=false;throw err;}return;}
        if(t.dataset.mnDel){const p=mnFind(t.dataset.mnDel);if(!await askConfirm(T("Delete this point?"),(p&&(p.people||[]).length)?T("The task it created is cancelled too."):T("It is removed from the minutes."),T("Delete"),true))return;
          await mnCall("minutes_delete_point",{p_point:t.dataset.mnDel},T("Point deleted."));await loadMinutes();return;}
        if(t.dataset.mnEdit){const p=mnFind(t.dataset.mnEdit);if(!p)return;const e2=escapeHtml;
          await openDialog(`<h2 style="margin:0 0 10px">${e2(T("Edit point"))}</h2><label for="mnEdText" style="display:block;font-weight:600">${e2(T("Point"))}</label><textarea id="mnEdText" rows="3" maxlength="500" dir="auto" style="width:100%">${e2(p.text)}</textarea>
            <label for="mnEdDue" style="display:block;font-weight:600;margin-top:10px">${e2(T("Due date"))}</label><input id="mnEdDue" type="date" value="${e2(p.due_date||"")}">
            ${(p.people||[]).length?`<p class="fine">${e2(T("The task updates too. Mentions cannot be changed; delete the point and add it again to give it to someone else."))}</p>`:""}
            <div class="admin-actions" style="margin-top:12px"><button type="button" class="action-btn" data-mn-save>Save</button><button type="button" class="action-btn secondary" data-mn-cancel>Cancel</button></div>`,(dlg,finish)=>{
            dlg.querySelector("[data-mn-cancel]").addEventListener("click",()=>finish(null));
            dlg.querySelector("[data-mn-save]").addEventListener("click",async ev=>{const b=ev.currentTarget;setButtonBusy(b,true,"Saving…");
              try{await mnCall("minutes_update_point",{p_point:p.id,p_text:dlg.querySelector("#mnEdText").value,p_due:dlg.querySelector("#mnEdDue").value||null},T("Point saved."));finish(true);await loadMinutes();}
              catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
          });return;}
      }catch(err){toast(err.message||T("Something went wrong."),"error");}
    });
    SUBRENDER.schedule=k=>{if(k==="minutes")loadMinutes();};
    // ---- Team objective card: top of Overview for members (and supervisors, for their own teams) ----
    async function loadObjectiveCard(){
      const card=byId("objCard");if(!card)return;
      if(!currentProfile||!supabaseClient||!["member","supervisor"].includes(currentProfile.role)){card.classList.add("hidden");return;}
      try{const {data,error}=await homeGet("objective",()=>supabaseClient.rpc("my_team_objective"));if(error)throw error;renderObjectiveCard(data||[]);}catch(err){card.classList.add("hidden");console.warn(err);}
    }
    function renderObjectiveCard(list){
      const card=byId("objCard"),e=escapeHtml;if(!list.length){card.classList.add("hidden");card.innerHTML="";return;}
      card.innerHTML=list.map(o=>`<button type="button" class="obj-item" aria-expanded="false"><span class="obj-label">${e(T("Team objective"))}${list.length>1?` · <bdi>${e(o.team)}</bdi>`:""}</span><span class="obj-text" dir="auto">${e(o.text)}</span></button>`).join("");
      card.classList.remove("hidden");
    }
    byId("objCard")?.addEventListener("click",e=>{const b=e.target.closest(".obj-item");if(b){const on=b.getAttribute("aria-expanded")!=="true";b.setAttribute("aria-expanded",String(on));b.classList.toggle("open",on);}});
