    // ---- Product information, distributors (agents) and factory offers ----
    const tp={open:new Set(),rows:null,dists:[],avail:new Map(),offers:[],offerProducts:[],aliases:null,specs:null,page:0,uploadFor:null};
    const TP_COLS="id,name,name_ar,indication,is_sample,is_active,talking_points,points_updated_at,composition,pack_form,net_price,public_price,normal_offer,target_specialties,objections,competitors,price_updated_at,dosage,competitor_list,category";
    const TP_CATS=[["drops","Drops"],["ampoules","Ampoules"],["suppositories","Suppositories and ovules"],["supplements","Supplements"],["medicines","Medicines"],["antibiotics","Antibiotics"],["topicals","Creams, gels and ointments"],["psychiatric","Psychiatric"]];
    const LIST_BUCKET="distributor-lists",LIST_STALE_DAYS=14;
    const PDFJS_URL="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",PDFJS_WORKER="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js",TESS_URL="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    const listAgeDays=iso=>Math.floor((Date.now()-new Date(iso).getTime())/864e5);
    const arNorm=s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[ً-ٰٟـ]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/(\d)([a-z؀-ۿ])/g,"$1 $2").replace(/([a-z؀-ۿ])(\d)/g,"$1 $2").replace(/[^a-z0-9؀-ۿ]+/g," ").trim();
    const aliasKey=line=>arNorm(line).replace(/لا/g,"ال").split(" ").filter(t=>t&&!/^\d+$/.test(t)).join(" ");
    function tpApply(prods,dists,avail,offers,ops){
      tp.rows=prods||[];tp.dists=dists||[];tp.offers=offers||[];tp.offerProducts=ops||[];
      tp.avail=new Map();(avail||[]).forEach(a=>{if(!tp.avail.has(a.distributor_id))tp.avail.set(a.distributor_id,new Set());tp.avail.get(a.distributor_id).add(a.product_id);});
      fillTpFilter();renderTalkingPoints();
      if(currentProfile.role==="platform_admin"){renderDistributors();renderOffers();}
      if(typeof renderPq==="function")renderPq();
    }
    async function loadTalkingPoints(force){
      if(tp.rows&&!force){renderTalkingPoints();return;}
      if(!tp.rows){const c=swrGet("tp");if(c){try{tpApply(...c);}catch(_){}}}
      const rows=fn=>fetchAllStage8Rows(fn);
      const [prods,dists,avail,offers,ops]=await Promise.all([
        rows(()=>supabaseClient.from("sample_products").select(TP_COLS).eq("is_active",true).order("name").order("id")),
        rows(()=>supabaseClient.from("distributors").select("id,name,contact_person,phone,notes,list_uploaded_at,list_file_name,list_file_path,list_source,list_unmatched,list_row_count,list_changes").order("name").order("id")),
        rows(()=>supabaseClient.from("distributor_availability").select("distributor_id,product_id").order("distributor_id").order("product_id")),
        rows(()=>supabaseClient.from("exceptional_offers").select("id,offer_text,notes,starts_on,ends_on,created_at,position").order("starts_on",{ascending:false}).order("id")),
        rows(()=>supabaseClient.from("exceptional_offer_products").select("offer_id,product_id").order("offer_id").order("product_id"))]);
      swrSet("tp",[prods,dists,avail,offers,ops]);tpApply(prods,dists,avail,offers,ops);
    }
    function activeOffers(pid){const t=todayISO(),ids=new Set(tp.offerProducts.filter(x=>x.product_id===pid).map(x=>x.offer_id));return tp.offers.filter(o=>ids.has(o.id)&&o.starts_on<=t&&o.ends_on>=t).sort((a,b)=>a.ends_on.localeCompare(b.ends_on)||(a.position||0)-(b.position||0));}
    // One line per end date, in the factory's order: "18+15 or 65+50 · until …".
    function offerLines(offs,tag){tag=tag||"div";const e=escapeHtml,by=new Map();offs.forEach(o=>{if(!by.has(o.ends_on))by.set(o.ends_on,[]);const l=by.get(o.ends_on);if(!l.includes(o.offer_text))l.push(o.offer_text);});
      return [...by].map(([end,l])=>`<${tag} class="tp-offer"><span>${l.length>1?"Factory offers":"Factory offer"}</span>: ${l.map(x=>`<bdi>${e(x)}</bdi>`).join(" <span>or</span> ")} · <span>until</span> <bdi dir="ltr">${e(end)}</bdi></${tag}>`).join("");}
    function availOf(d,pid){return !d.list_uploaded_at?"unk":(tp.avail.get(d.id)?.has(pid)?"yes":"no");}
    const hasInfo=p=>!!(p.composition||p.indication||p.talking_points||p.net_price!=null||p.public_price!=null||p.normal_offer||p.pack_form);
    function fillTpFilter(){
      const sel=byId("tpFilter"),old=sel.value,isAdmin=currentProfile.role==="platform_admin";
      sel.innerHTML='<option value="">All products</option><option value="offer">With a factory offer</option>'+tp.dists.map(d=>`<option value="d:${escapeHtml(d.id)}">Available at ${escapeHtml(d.name)}</option>`).join("")+(isAdmin?'<option value="missing">Missing information</option>':"");
      if([...sel.options].some(o=>o.value===old))sel.value=old;
    }
    const tpFormOf=p=>String(p.pack_form||"").split("·")[0].replace(/\(.*?\)/g,"").trim().split(" ")[0]||"";
    const tpPackOf=p=>{const parts=String(p.pack_form||"").split("·");return (parts[1]||"").trim();};
    function tpCard(p,o){
      o=o||{};const e=escapeHtml,isAdmin=currentProfile.role==="platform_admin"&&!o.noEdit,offs=activeOffers(p.id),specs=p.target_specialties||[];
      const open=o.open!=null?!!o.open:!!tp.open?.has(p.id);
      const money=v=>v!=null?e(fmtMoney(v)):"—";
      const sub=[(tpPackOf(p)||tpFormOf(p))?`<bdi>${e(tpPackOf(p)||tpFormOf(p))}</bdi>`:"",(p.net_price!=null||p.public_price!=null)?`<bdi dir="ltr">${money(p.net_price)} / ${money(p.public_price)}</bdi>`:"",p.normal_offer?`${o.facts?"<span>Normal offer</span>: ":""}<bdi>${e(p.normal_offer)}</bdi>`:""].filter(Boolean).join(" · ");
      const dots=tp.dists.length?tp.dists.map(d=>{const a=availOf(d,p.id);return `<span class="avail-dot ${a}" title="${e(d.name)}: ${a==="yes"?"Available":a==="no"?"Not available":"Unknown"}" aria-label="${e(d.name)}: ${a==="yes"?"Available":a==="no"?"Not available":"Unknown"}">${e(distInitial(d))}</span>`;}).join(""):"";
      const avail=tp.dists.length?`<div class="tp-avail">${tp.dists.map(d=>{const a=availOf(d,p.id);return `<span class="avail ${a}" title="${e(d.list_uploaded_at?String(d.list_uploaded_at).slice(0,10):"")}"><bdi>${e(d.name)}</bdi> <span>${a==="yes"?"Available":a==="no"?"Not available":"Unknown"}</span></span>`;}).join("")}</div>`:`<div class="tp-avail"><span class="avail unk"><span>Availability</span>: <span>Unknown</span></span></div>`;
      // Offer and distributors right in the result, so most questions need no tap.
      const facts=o.facts?`<span class="tp-facts">${offerLines(offs,"span")}${tp.dists.map(d=>{const a=availOf(d,p.id),w=a==="yes"?"Available":a==="no"?"Not available":"Unknown";return `<span class="avail ${a}" title="${e(d.name)}: ${w}"><span aria-hidden="true">${a==="yes"?"✓":a==="no"?"✕":"?"}</span> <bdi>${e(d.name)}</bdi><span class="sr-only">: ${w}</span></span>`;}).join("")}</span>`:"";
      const block=(label,text)=>text?`<div class="tp-block"><div class="tp-label">${label}</div><div class="tp-text tp-plain">${e(text)}</div></div>`:"";
      return `<article class="tp-card${hasInfo(p)?"":" empty"}${o.focus?" focus":""}${open?" open":""}" data-tp-id="${e(p.id)}">
        <button type="button" class="tp-row" data-tp-toggle="${e(p.id)}" aria-expanded="${open}">
          <span class="tp-main"><span class="tp-name"><bdi>${e(p.name)}</bdi>${p.name_ar?` <span class="tp-ar" dir="rtl">${e(p.name_ar)}</span>`:""}${offs.length&&!o.facts?' <span class="status-tag pending">Factory offer</span>':""}${o.suggested?' <span class="status-tag active">Suggested for this doctor</span>':""}</span>
          <span class="tp-sub">${sub||'<span>No information yet.</span>'}</span>${facts}</span>
          ${o.facts?"":`<span class="tp-dots">${dots}</span>`}<span class="tp-chev" aria-hidden="true">▾</span>
        </button>
        <div class="tp-detail">
          ${offerLines(offs)}
          ${p.pack_form?`<div class="tp-comp"><bdi>${e(p.pack_form)}</bdi>${p.category?` · <span>${e(T((TP_CATS.find(c=>c[0]===p.category)||[])[1]||""))}</span>`:""}</div>`:""}
          ${(()=>{const cl=Array.isArray(p.competitor_list)?p.competitor_list:[],hasSell=!!(p.talking_points||specs.length||p.objections),hasCmp=!!(cl.length||p.competitors);
            const tabs=[["ov","Overview"],hasSell?["sell","Selling"]:null,hasCmp?["cmp",`Competitors (${cl.length||"…"})`]:null].filter(Boolean);
            const longComp=(p.composition||"").length>160;
            const ov=`<div class="tp-tiles"><div><span class="tp-label">Net</span><b dir="ltr">${money(p.net_price)}</b></div><div><span class="tp-label">Public</span><b dir="ltr">${money(p.public_price)}</b></div><div><span class="tp-label">Offer</span><b><bdi>${e(p.normal_offer||"—")}</bdi></b></div></div>
              ${avail}
              ${p.dosage?`<div class="tp-block tp-dose"><div class="tp-label">Dosage</div><div class="tp-text tp-plain" dir="auto">${e(p.dosage)}</div></div>`:""}
              ${p.composition?`<div class="tp-block"><div class="tp-label">Composition</div><div class="tp-text tp-plain${longComp?" tp-clamp":""}" dir="auto">${e(p.composition)}</div>${longComp?'<button type="button" class="link-btn" data-tp-more>Show all</button>':""}</div>`:""}`;
            const sell=hasSell?`${block("Selling points",p.talking_points)}${specs.length?`<div class="tp-block"><div class="tp-label">For</div><div class="tp-specs">${specs.map(s=>`<span class="facet static"><bdi>${e(s)}</bdi></span>`).join("")}</div></div>`:""}${block("Objections and answers",p.objections)}`:"";
            const cmp=hasCmp?`${p.composition?`<div class="cmp-ours"><span class="tp-label">Ours</span> <span dir="auto">${e((p.composition||"").length>120?p.composition.slice(0,120)+"…":p.composition)}</span>${p.public_price!=null?` · <bdi dir="ltr">${money(p.public_price)}</bdi>`:""}</div>`:""}
              ${cl.length?`<div class="cmp-list${cl.length>6?" cmp-cut":""}">${cl.map((c,i)=>`<div class="cmp-row${i>=6?" cmp-extra":""}"><div class="cmp-main"><b dir="auto">${e(c.name||"")}</b>${c.company?` <span class="fine" dir="auto">${e(c.company)}</span>`:""}${c.detail?`<div class="fine" dir="auto">${e(c.detail)}</div>`:""}</div><div class="cmp-side">${c.price?`<b dir="ltr">${e(/^\d+$/.test(c.price)?fmtMoney(Number(c.price)):c.price)}</b>`:""}${c.pack?`<span class="fine" dir="auto">${e(c.pack)}</span>`:""}</div></div>`).join("")}</div>${cl.length>6?`<button type="button" class="link-btn" data-tp-cmpall>Show all ${cl.length}</button>`:""}`:""}
              ${block("Notes",p.competitors)}`:"";
            return (tabs.length>1?`<div class="tp-tabs" role="tablist">${tabs.map((t,i)=>`<button type="button" role="tab" class="tp-tab${i?"":" on"}" data-tp-tab="${t[0]}" aria-selected="${!i}">${e(t[1])}</button>`).join("")}</div>`:"")
              +`<div class="tp-pane on" data-pane="ov">${ov}</div>`+(hasSell?`<div class="tp-pane" data-pane="sell">${sell}</div>`:"")+(hasCmp?`<div class="tp-pane" data-pane="cmp">${cmp}</div>`:"");})()}
          <div class="tp-foot">${p.points_updated_at&&hasInfo(p)?`<span class="fine"><span>Updated</span> <bdi dir="ltr">${e(String(p.points_updated_at).slice(0,10))}</bdi></span>`:"<span></span>"}${isAdmin?`<button type="button" class="action-btn secondary" data-tp-edit="${e(p.id)}">${hasInfo(p)?"Edit":"Add information"}</button>`:""}</div>
        </div></article>`;
    }
    // Every typed word has to be found; names that start with the text come first.
    const tpFinds=(p,q)=>{const t=arNorm(`${p.name} ${p.name_ar||""} ${p.composition||""} ${p.indication||""} ${p.talking_points||""} ${(p.target_specialties||[]).join(" ")}`);return q.split(" ").every(w=>t.includes(w));};
    const tpRank=(p,q)=>{if(!q)return 0;let best=3;[p.name,p.name_ar].filter(Boolean).forEach(n=>{const t=arNorm(n);if(t.startsWith(q))best=0;else if(best>1&&t.split(/[\s\-\/(]+/).some(w=>w.startsWith(q)))best=1;else if(best>2&&q.split(" ").every(w=>t.includes(w)))best=2;});return best;};
    const tpAvailCount=p=>tp.dists.reduce((n,d)=>n+(availOf(d,p.id)==="yes"?1:0),0);
    const tpByRank=q=>(a,b)=>tpRank(a,q)-tpRank(b,q)||tpAvailCount(b)-tpAvailCount(a)||String(a.name||"").localeCompare(String(b.name||""),"en",{sensitivity:"base",numeric:true});
    // ---- Overview: quick product search and this month's factory offers ----
    const PQ_MAX=8,pq={offers:false,open:new Set(),html:"",at:0,busy:false,failed:false};
    const pqQuery=()=>arNorm(byId("pqSearch").value||"");
    function pqBuild(){
      const q=pqQuery(),all=tp.rows.filter(p=>(!pq.offers||activeOffers(p.id).length)&&(!q||tpFinds(p,q))).sort(tpByRank(q)),shown=pq.offers?all:all.slice(0,PQ_MAX);
      return {n:all.length,html:shown.length?`<div class="tp-list">${shown.map(p=>tpCard(p,{facts:true,noEdit:true,open:pq.open.has(p.id)})).join("")}</div>${all.length>shown.length?`<button type="button" class="link-btn" data-pq-all style="margin-top:8px">See all ${all.length} in Product info</button>`:""}`
        :`<div class="admin-empty">${pq.offers&&!q?"No factory offers are running now.":"No products match."}</div>`};
    }
    function renderPq(){
      const on=pq.offers||pqQuery().length>=2;
      byId("pqOut").classList.toggle("hidden",!on);byId("pqOffers").setAttribute("aria-pressed",String(pq.offers));byId("pqClose").classList.toggle("hidden",!on);
      if(!on){pq.html="";byId("pqList").innerHTML="";byId("pqCount").textContent="";return;}
      if(!tp.rows){pq.html="";byId("pqCount").textContent="";byId("pqList").innerHTML=pq.failed?'<div class="admin-empty">Products could not be loaded. Check your connection and try again.</div>':'<div class="skel" role="status"><span class="sr-only">Loading…</span><i></i><i></i></div>';return;}
      const r=pqBuild();byId("pqCount").textContent=r.n?`${r.n} products`:"";
      // A quiet refresh with the same data must not close what the person is reading.
      if(r.html!==pq.html){pq.html=r.html;byId("pqList").innerHTML=r.html;}
    }
    // Saved copy first, then a quiet refresh when it is older than five minutes.
    async function pqLoad(){
      if(pq.busy||(tp.rows&&Date.now()-pq.at<300000))return;
      pq.busy=true;pq.failed=false;
      try{await loadTalkingPoints(true);pq.at=Date.now();}catch(err){pq.failed=true;console.warn(err);}finally{pq.busy=false;renderPq();}
    }
    byId("pqSearch").addEventListener("focus",()=>{pqLoad();});
    byId("pqSearch").addEventListener("input",debounce(()=>{pq.open.clear();renderPq();if(pqQuery())pqLoad();},120));
    byId("pqSearch").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();byId("pqSearch").blur();}});
    byId("pqOffers").addEventListener("click",()=>{pq.offers=!pq.offers;pq.open.clear();renderPq();pqLoad();});
    byId("pqClose").addEventListener("click",()=>{pq.offers=false;pq.open.clear();byId("pqSearch").value="";renderPq();});
    byId("pqList").addEventListener("click",ev=>{if(!ev.target.closest("[data-pq-all]"))return;const v=byId("pqSearch").value;
      goPage("inventory",["inventory","cards"],()=>{["tpFilter","tpForm","tpCat"].forEach(i=>{byId(i).value="";});byId("tpSearch").value=v;tp.page=0;});if(tp.rows)renderTalkingPoints();});
    function renderTalkingPoints(){
      if(tp.wantDist&&tp.dists.some(d=>d.id===tp.wantDist)){byId("tpFilter").value="d:"+tp.wantDist;byId("tpForm").value="";byId("tpCat").value="";byId("tpSearch").value="";tp.page=0;tp.wantDist=null;}
      const q=arNorm(byId("tpSearch").value||""),f=byId("tpFilter").value,fm=byId("tpForm").value,cat=byId("tpCat").value,rows=tp.rows||[];
      {const sel=byId("tpCat"),cnt={};rows.forEach(p=>{if(p.category)cnt[p.category]=(cnt[p.category]||0)+1;});sel.innerHTML='<option value="">'+escapeHtml(T("All groups"))+'</option>'+TP_CATS.filter(([k])=>cnt[k]).map(([k,l])=>`<option value="${k}"${k===cat?" selected":""}>${escapeHtml(T(l))} (${cnt[k]})</option>`).join("");if(cat&&!cnt[cat])sel.value="";}
      {const sel=byId("tpForm"),cnt={};rows.forEach(p=>{const k=tpFormOf(p);if(k)cnt[k]=(cnt[k]||0)+1;});sel.innerHTML='<option value="">All forms</option>'+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||a.localeCompare(b,"ar")).map(k=>`<option value="${escapeHtml(k)}"${k===fm?" selected":""}>${escapeHtml(k)} (${cnt[k]})</option>`).join("");if(fm&&!cnt[fm])sel.value="";}
      const list=rows.filter(p=>{if(fm&&tpFormOf(p)!==fm)return false;if(f==="offer"&&!activeOffers(p.id).length)return false;if(f==="missing"&&hasInfo(p))return false;if(f.startsWith("d:")){const d=tp.dists.find(x=>x.id===f.slice(2));if(!d||availOf(d,p.id)!=="yes")return false;}
        if(cat&&p.category!==cat)return false;
        return !q||tpFinds(p,q);});
      list.sort(tpByRank(q));
      const notes=tp.dists.map(d=>!d.list_uploaded_at?`<div><span>No list yet from</span> <bdi>${escapeHtml(d.name)}</bdi> <span>— availability shows as Unknown.</span></div>`:listAgeDays(d.list_uploaded_at)>LIST_STALE_DAYS?`<div><bdi>${escapeHtml(d.name)}</bdi> <span>list is old</span> (<bdi dir="ltr">${escapeHtml(String(d.list_uploaded_at).slice(0,10))}</bdi>) <span>— availability may be out of date.</span></div>`:"").filter(Boolean);
      if(f.startsWith("d:")){const d=tp.dists.find(x=>x.id===f.slice(2)),ch=d&&d.list_changes;if(ch&&!ch.first&&((ch.gained||[]).length||(ch.lost||[]).length||(ch.offers||[]).length)){const nm=ids=>(ids||[]).map(id=>(rows.find(p=>p.id===id)||{}).name).filter(Boolean).sort((a,b)=>a.localeCompare(b));const g=nm(ch.gained),l=nm(ch.lost),o=nm(ch.offers),e=escapeHtml;
        notes.unshift(`<div class="dist-changes"><strong><span>Changes in the latest list</span> (<bdi dir="ltr">${e(String(ch.at||"").slice(0,10))}</bdi>)</strong>${o.length?`<div><span class="status-tag pending">Offer changed</span> <bdi>${e(o.join("، "))}</bdi></div>`:""}${g.length?`<div><span class="status-tag active">Available now</span> <bdi>${e(g.join("، "))}</bdi></div>`:""}${l.length?`<div><span class="status-tag suspended">Not available now</span> <bdi>${e(l.join("، "))}</bdi></div>`:""}</div>`);}}
      byId("tpNote").innerHTML=notes.length?`<div class="admin-note">${notes.join("")}</div>`:"";byId("tpNote").classList.toggle("hidden",!notes.length);
      const pages=Math.max(1,Math.ceil(list.length/PG_SIZE));if(tp.page>=pages)tp.page=pages-1;
      const shown=list.slice(tp.page*PG_SIZE,(tp.page+1)*PG_SIZE);
      byId("tpCount").textContent=rows.length?`${list.length} of ${rows.length} products`:"";
      byId("tpList").innerHTML=shown.length?shown.map(p=>tpCard(p)).join(""):`<div class="admin-empty">${rows.length?"No products match.":"No products yet."}</div>`;
      byId("tpList").classList.toggle("tp-list",shown.length>0);
      pgRender("tpPager","tp",list.length,tp.page,dir=>{tp.page=Math.max(0,tp.page+dir);renderTalkingPoints();});
    }
    async function specialtyChoices(){
      if(tp.specs)return tp.specs;
      const r=await fetchAllStage8Rows(()=>supabaseClient.from("doctors").select("id,specialty").not("specialty","is",null).order("id")).catch(()=>[]);
      tp.specs=[...new Set((r||[]).map(x=>(x.specialty||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ar"));return tp.specs;
    }
    async function editTalkingPoints(p){
      const specs=await specialtyChoices(),e=escapeHtml,chosen=[...(p.target_specialties||[])];
      const fld=(id,label,val,extra)=>`<div><label for="${id}">${label}</label><input id="${id}" value="${e(val??"")}" ${extra||""}></div>`;
      const area=(id,label,val,max,ph)=>`<div class="wide"><label for="${id}">${label}</label><textarea id="${id}" maxlength="${max}" rows="4" dir="auto" placeholder="${e(ph||"")}">${e(val||"")}</textarea></div>`;
      return openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px" dir="auto">${e(p.name)}</h2>
        ${fld("piAr","Arabic name",p.name_ar,'maxlength="180" dir="rtl"')}<div><label for="piCat">Group</label><select id="piCat"><option value="">—</option>${TP_CATS.map(([k,l])=>`<option value="${k}"${p.category===k?" selected":""}>${e(T(l))}</option>`).join("")}</select></div>
        ${fld("piPack","Form and pack size",p.pack_form,'maxlength="200" dir="auto" placeholder="e.g. 20 tablets"')}${area("piComp","Composition",p.composition,2000,"e.g. Paracetamol 500 mg")}${area("piDose","Dosage",p.dosage,500,"e.g. One tablet daily")}
        ${fld("piNet","Net price",p.net_price,'type="number" min="0" step="any" inputmode="decimal"')}${fld("piPub","Public price",p.public_price,'type="number" min="0" step="any" inputmode="decimal"')}
        ${fld("piOffer","Normal offer",p.normal_offer,'maxlength="200" dir="auto" placeholder="e.g. 10+1"')}
        <div><label for="piSpecIn">Who it is for (specialties)</label><div style="display:flex;gap:6px"><input id="piSpecIn" list="piSpecList" dir="auto" maxlength="80" placeholder="Pick or type a specialty"><button type="button" class="action-btn secondary" data-spec-add>Add</button></div><datalist id="piSpecList">${specs.map(s=>`<option value="${e(s)}"></option>`).join("")}</datalist><div class="tp-specs" data-spec-chips style="margin-top:6px"></div></div>
        ${area("piPoints","Selling points",p.talking_points,3000,"One point per line")}${area("piObj","Objections and answers",p.objections,3000,"e.g. It is expensive → cheaper per day than…")}${area("piCmpList","Competitor list",(Array.isArray(p.competitor_list)?p.competitor_list:[]).map(c=>[c.name,c.company,c.detail,c.price,c.pack].map(x=>x||"").join(" | ").replace(/( \| )+$/,"")).join("\n"),20000,"One per line: Name | Company | Composition | Price | Pack")}${area("piComp2","Competitor notes",p.competitors,1500,"How we compare, in a few words")}
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="720px";dlg.style.width="94%";const $=q=>dlg.querySelector(q);
          const chips=()=>{$("[data-spec-chips]").innerHTML=chosen.map((s,i)=>`<span class="facet static"><bdi>${e(s)}</bdi> <button type="button" class="chip-x" data-spec-del="${i}" aria-label="Remove">×</button></span>`).join("");};
          const addSpec=()=>{const v=$("#piSpecIn").value.trim();if(v&&!chosen.some(x=>arNorm(x)===arNorm(v)))chosen.push(v);$("#piSpecIn").value="";chips();};
          $("[data-spec-add]").addEventListener("click",addSpec);$("#piSpecIn").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();addSpec();}});
          $("[data-spec-chips]").addEventListener("click",ev=>{const b=ev.target.closest("[data-spec-del]");if(b){chosen.splice(Number(b.dataset.specDel),1);chips();}});chips();
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]");if($("#piSpecIn").value.trim())addSpec();
            const num=id=>{const v=$(id).value.trim();return v===""?null:Number(v);};const net=num("#piNet"),pub=num("#piPub");
            if((net!=null&&!(net>=0))||(pub!=null&&!(pub>=0))){const er=$("[data-err]");er.textContent="Enter prices as positive numbers.";er.classList.remove("hidden");return;}
            const info={name_ar:$("#piAr").value,category:$("#piCat").value,composition:$("#piComp").value,pack_form:$("#piPack").value,net_price:net,public_price:pub,normal_offer:$("#piOffer").value,target_specialties:chosen,talking_points:$("#piPoints").value,objections:$("#piObj").value,competitors:$("#piComp2").value,dosage:$("#piDose").value,competitor_list:$("#piCmpList").value.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(a=>a[0]).map(a=>({name:a[0],company:a[1]||"",detail:a[2]||"",price:a[3]||"",pack:a[4]||""}))};
            setButtonBusy(b,true,"Saving…");const r=await supabaseClient.rpc("admin_set_product_info",{p_product_id:p.id,p_info:info});
            if(r.error){const er=$("[data-err]");er.textContent=r.error.message;er.classList.remove("hidden");setButtonBusy(b,false);return;}
            const t=v=>{v=String(v??"").trim();return v||null;};
            Object.assign(p,{name_ar:t(info.name_ar),category:info.category||null,composition:t(info.composition),pack_form:t(info.pack_form),net_price:net,public_price:pub,normal_offer:t(info.normal_offer),target_specialties:chosen.slice(),talking_points:t(info.talking_points),objections:t(info.objections),competitors:t(info.competitors),dosage:t(info.dosage),competitor_list:info.competitor_list,points_updated_at:new Date().toISOString()});fin(true);});})
        .then(ok=>{if(ok){renderTalkingPoints();toast("Product information saved.");}});
    }
    async function openTalkingPointsDialog(pid){
      try{if(!tp.rows)await loadTalkingPoints();}catch(err){toast(err.message,"error");return;}
      const spec=arNorm(byId("visitSpecialty")?.value||""),fits=p=>!!spec&&(p.target_specialties||[]).some(s=>arNorm(s)===spec);
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Product information</h2><input data-q type="search" placeholder="Search products" aria-label="Search products"><div data-list style="display:grid;gap:10px;max-height:62vh;overflow:auto"></div><div class="admin-actions"><button type="button" class="action-btn secondary" data-cancel>Close</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="640px";dlg.style.width="94%";
          const rank=p=>p.id===pid?0:fits(p)?1:hasInfo(p)?2:3;
          const draw=()=>{const q=arNorm(dlg.querySelector("[data-q]").value);const list=(tp.rows||[]).filter(p=>(q?arNorm(`${p.name} ${p.name_ar||""} ${p.composition||""} ${p.indication||""} ${p.talking_points||""}`).includes(q):(p.id===pid||hasInfo(p)||activeOffers(p.id).length))).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
            dlg.querySelector("[data-list]").classList.add("tp-list");dlg.querySelector("[data-list]").innerHTML=list.length?list.slice(0,40).map(p=>tpCard(p,{focus:p.id===pid,open:p.id===pid,suggested:fits(p),noEdit:true})).join("")+(list.length>40?'<p class="fine">Search to see more products.</p>':""):`<div class="admin-empty">${q?"No products match.":"No product information has been added yet."}</div>`;};
          dlg.querySelector("[data-q]").addEventListener("input",debounce(draw,150));dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));draw();});
    }
    document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-tp-tab],[data-tp-more],[data-tp-cmpall]");if(!t)return;const card=t.closest(".tp-card");if(!card)return;
      if(t.dataset.tpTab){card.querySelectorAll(".tp-tab").forEach(b=>{const on=b===t;b.classList.toggle("on",on);b.setAttribute("aria-selected",String(on));});card.querySelectorAll(".tp-pane").forEach(x=>x.classList.toggle("on",x.dataset.pane===t.dataset.tpTab));return;}
      if(t.matches("[data-tp-more]")){const c=t.previousElementSibling;const open=c.classList.toggle("tp-clamp");t.textContent=T(open?"Show all":"Show less");return;}
      if(t.matches("[data-tp-cmpall]")){const l=card.querySelector(".cmp-list");l.classList.remove("cmp-cut");t.remove();}});
    document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-tp-toggle]");if(!t)return;const id=t.dataset.tpToggle,card=t.closest(".tp-card");const open=!card.classList.contains("open");card.classList.toggle("open",open);t.setAttribute("aria-expanded",String(open));if(card.closest("#tpList")){open?tp.open.add(id):tp.open.delete(id);}else if(card.closest("#pqList")){open?pq.open.add(id):pq.open.delete(id);pq.html=pqBuild().html;}});
    byId("tpForm").addEventListener("change",()=>{tp.page=0;renderTalkingPoints();});
    byId("tpCat").addEventListener("change",()=>{tp.page=0;renderTalkingPoints();});
    byId("tpList").addEventListener("click",e=>{const b=e.target.closest("[data-tp-edit]");if(!b)return;const p=(tp.rows||[]).find(x=>x.id===b.dataset.tpEdit);if(p)editTalkingPoints(p).catch(err=>toast(err.message,"error"));});
    byId("tpSearch").addEventListener("input",debounce(()=>{tp.page=0;renderTalkingPoints();},200));
    byId("tpFilter").addEventListener("change",()=>{tp.page=0;renderTalkingPoints();});
    byId("visitTpBtn").addEventListener("click",()=>openTalkingPointsDialog(byId("visitSampleProduct").value||null));

    // Distributors (admin)
    function renderDistributors(){
      const e=escapeHtml,host=byId("distTable");
      host.innerHTML=tp.dists.length?`<table class="admin-table"><thead><tr><th>Distributor</th><th>Product list</th><th>Not matched</th><th>Actions</th></tr></thead><tbody>${tp.dists.map(d=>{const n=tp.avail.get(d.id)?.size||0,um=Array.isArray(d.list_unmatched)?d.list_unmatched.length:0,old=d.list_uploaded_at&&listAgeDays(d.list_uploaded_at)>LIST_STALE_DAYS;
        return `<tr><td><strong>${e(d.name)}</strong>${d.contact_person||d.phone?`<div class="metric-note"><bdi>${e([d.contact_person,d.phone].filter(Boolean).join(" · "))}</bdi></div>`:""}${d.notes?`<div class="metric-note" dir="auto">${e(d.notes)}</div>`:""}</td>
          <td>${d.list_uploaded_at?`<span><span>${n} available</span> · <bdi dir="ltr">${e(String(d.list_uploaded_at).slice(0,10))}</bdi></span>${old?' <span class="status-tag pending">Old list</span>':""}${d.list_file_name?`<div class="metric-note"><bdi>${e(d.list_file_name)}</bdi></div>`:""}`:'<span class="status-tag inactive">No list yet</span>'}</td>
          <td>${um?`<button type="button" class="action-btn secondary" data-dist-unmatched="${e(d.id)}">${um} lines</button>`:"0"}</td>
          <td><button type="button" class="action-btn" data-dist-upload="${e(d.id)}">Upload list</button> <button type="button" class="action-btn secondary" data-dist-manual="${e(d.id)}">Edit list by hand</button>${d.list_file_path?` <button type="button" class="action-btn secondary" data-dist-file="${e(d.id)}">Original file</button>`:""} <button type="button" class="action-btn secondary" data-dist-edit="${e(d.id)}">Edit</button> <button type="button" class="action-btn danger" data-dist-del="${e(d.id)}">Remove</button></td></tr>`;}).join("")}</tbody></table>`:'<div class="admin-empty">No distributors yet. Add the first one above.</div>';
    }
    async function ensureAliases(){if(tp.aliases)return tp.aliases;tp.aliases=await fetchAllStage8Rows(()=>supabaseClient.from("product_aliases").select("alias,product_id").order("alias")).catch(()=>[]);return tp.aliases;}
    // List matching: Arabic or English names, tolerant of the letters some PDFs lose (ر ن, لا), with "not available" marks.
    const LIST_GENERIC=new Set("syrup syr suspension susp tablets tablet tabs tab caps capsules capsule cap drops drop spray cream gel ampoules ampoule amp amps suppositories supp vial vials ml mg g gm mcg oral شراب معلق مضغوطات مضغوطه مضغوط كبسول كبسولات كبسوله نقط بخاخ كريم جل امبول امبولات امبوله تحاميل تحميله فيال فياله مل ملغ غ مكغ".split(" "));
    const LIST_PACK_UNIT=/^(ml|g|gm|caps|tabs|مل|غ|كبسول|كبسوالت|كبسوله|مضغوطه|مضغوطات)$/;
    const LIST_NA=/(غير|غي) ?متوفر|غير ?متاح|مقطوع|not ?available|unavailable|out ?of ?stock/i;
    const listNorm=s=>arNorm(String(s||"").replace(/(\d+)[.,٫](\d+)/g,"$10000$2")).replace(/لا/g,"ال");
    LIST_GENERIC.forEach(w=>LIST_GENERIC.add(w.replace(/لا/g,"ال")));
    const listSkel=t=>/[؀-ۿ]/.test(t)?t.replace(/[رن]/g,""):t;
    function listEditDist(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let prev=d[0];d[0]=i;let m=d[0];for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t;m=Math.min(m,d[j]);}if(m>max)return max+1;}return d[b.length];}
    // 2 = sure match, 1 = close (needs a check), 0 = no match
    function listTokHit(t,toks,joins){
      if(toks.has(t))return 3;
      if(/^\d+$/.test(t))return 0;
      const st=listSkel(t);
      for(const u of toks){if(/^\d+$/.test(u))continue;
        if(st.length>=3&&listSkel(u)===st)return 3;
        if(t.length>=4&&u.length>=3&&(t.startsWith(u)||u.startsWith(t))&&Math.abs(t.length-u.length)<=2)return 3;}
      if(t.length>=4&&(joins.has(t)||joins.has(st)))return 3;
      let best=0;
      for(const u of toks){if(/^\d+$/.test(u)||u.length<3)continue;const su=listSkel(u);
        if(t.length>=6&&st.length>=5&&su.length>=5&&st[0]===su[0]&&listEditDist(st,su,1)<=1)best=Math.max(best,2);
        else if(t.length>=4&&t[0]===u[0]&&listEditDist(t,u,t.length>=7?2:1)<=(t.length>=7?2:1))best=Math.max(best,1);}
      return best;
    }
    function listVariants(rows,aliases){
      const out=[];
      (rows||[]).forEach(p=>[p.name,p.name_ar].filter(Boolean).forEach(n=>{
        const seq=listNorm(n).split(" ").filter(Boolean),req=[],opt=[];
        seq.forEach((t,i)=>{const nx=seq[i+1]||"";if(LIST_GENERIC.has(t)||t.length<2&&!/^\d+$/.test(t))opt.push(t);else if(/^\d+$/.test(t)&&LIST_PACK_UNIT.test(nx))opt.push(t);else req.push(t);});
        const r=[...new Set(req)];if(!r.some(t=>!/^\d+$/.test(t)))return;
        const word=r.filter(t=>!/^\d+$/.test(t)).join(""),pack=[...new Set(listNorm(p.pack_form||"").split(" ").filter(t=>/^\d+$/.test(t)))];
        out.push({p,req:r,opt:[...new Set(opt)],pack,joined:listSkel(word),key:r.slice().sort().join(" ")});}));
      (aliases||[]).forEach(a=>{const p=(rows||[]).find(x=>x.id===a.product_id);const r=listNorm(a.alias).split(" ").filter(Boolean);if(p&&r.length)out.push({p,req:r,opt:[],pack:[],joined:"",key:"alias "+a.alias,alias:true});});
      return out;
    }
    function matchListLines(lines,aliases,rowsArg){
      const rows=rowsArg||(typeof tp!=="undefined"?tp.rows:[])||[],variants=listVariants(rows,aliases),per=[];
      (lines||[]).forEach(raw=>{
        const line=String(raw??"").replace(/\s+/g," ").trim(),nt=listNorm(line),compact=nt.replace(/ /g,"");
        const na=LIST_NA.test(line)||/غيمتوفر|غيرمتوفر/.test(compact);
        if(!line||!/[a-z؀-ۿ]{2}/.test(nt)){per.push({line,na,hits:[],text:false});return;}
        const arr=nt.split(" "),toks=new Set(arr),joins=new Set();
        for(let i=0;i<arr.length;i++){let c="";for(let j=i;j<Math.min(arr.length,i+4);j++){if(/^\d+$/.test(arr[j]))break;c+=arr[j];if(j>i){joins.add(c);joins.add(listSkel(c));}}}
        const singles=new Set(arr.filter(t=>!/^\d+$/.test(t)).map(listSkel));
        const near=new Set();line.split("|").forEach(seg=>{const sa=listNorm(seg).split(" ");sa.forEach((t,i)=>{if(/^\d+$/.test(t)&&(LIST_PACK_UNIT.test(sa[i-1]||"")||LIST_PACK_UNIT.test(sa[i+1]||"")))near.add(t);});});
        let cands=[];
        variants.forEach(v=>{let tier=3;
          const nums=v.req.filter(t=>/^\d+$/.test(t)),words=v.req.filter(t=>!/^\d+$/.test(t));
          if(!nums.every(t=>toks.has(t)))return;
          if(!(words.length>1&&v.joined.length>=5&&(joins.has(v.joined)||singles.has(v.joined)))){for(const t of words){const h=listTokHit(t,toks,joins);if(!h)return;tier=Math.min(tier,h);}}
          cands.push({v,tier,score:v.req.length*10+v.opt.filter(t=>toks.has(t)).length*2-v.opt.filter(t=>!toks.has(t)&&!/^\d+$/.test(t)).length+v.pack.filter(t=>near.has(t)).length*3});});
        const topTier=Math.max(0,...cands.map(c=>c.tier));cands=cands.filter(c=>c.tier===topTier);
        cands=cands.filter(c=>!cands.some(o=>o!==c&&o.v.req.length>c.v.req.length&&c.v.req.every(t=>o.v.req.includes(t))));
        const best=new Map();cands.forEach(c=>{const b=best.get(c.v.p.id);if(!b||c.score>b.score)best.set(c.v.p.id,c);});
        const groups={};[...best.values()].forEach(c=>{const k=c.v.alias?c.v.p.id:c.v.key;(groups[k]=groups[k]||[]).push(c);});
        const hits=[];Object.values(groups).forEach(g=>{const top=Math.max(...g.map(c=>c.score)),w=g.filter(c=>c.score===top);w.forEach(c=>hits.push({id:c.v.p.id,sure:c.tier>=2&&w.length===1}));});
        per.push({line,na,hits,text:true});
      });
      // A "not available" mark printed on its own line belongs to the closest line naming a product.
      per.forEach((r,i)=>{if(!r.na||r.hits.length)return;for(let d=1;d<=3;d++){const a=per[i-d],b=per[i+d],ok=x=>x&&x.hits.length&&!x.na;if(ok(a)||ok(b)){(ok(a)?a:b).naFrom=true;r.used=true;break;}}});
      const found=new Map(),unmatched=[],seen=new Set();
      per.forEach(r=>{const na=!!(r.na||r.naFrom);
        if(!r.hits.length){if(r.text&&!r.used&&!seen.has(r.line)){seen.add(r.line);unmatched.push({line:r.line,na:r.na});}return;}
        r.hits.forEach(h=>{const cur=found.get(h.id),next={line:r.line,sure:h.sure,na};
          if(!cur)found.set(h.id,next);else if(h.sure&&!cur.sure)found.set(h.id,next);else if(h.sure===cur.sure&&na)cur.na=true;});});
      return {found,unmatched:unmatched.slice(0,300)};
    }
    const scriptLoads={};
    function loadScriptOnce(src,ready,ms){
      if(ready())return Promise.resolve();if(scriptLoads[src])return scriptLoads[src];
      const fail="A reading tool could not be loaded. Check your connection and try again.";
      scriptLoads[src]=new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=src;sc.async=true;const t=setTimeout(()=>{delete scriptLoads[src];rej(new Error(fail));},ms||30000);
        sc.onload=()=>{clearTimeout(t);if(ready())res();else{delete scriptLoads[src];rej(new Error(fail));}};sc.onerror=()=>{clearTimeout(t);delete scriptLoads[src];rej(new Error(fail));};document.head.appendChild(sc);});
      return scriptLoads[src];
    }
    function askOcrLang(){
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Read the picture</h2><p style="margin:0;color:var(--soft)">Which language is the list written in? Reading happens on this device and can take up to a minute. Clear, straight photos work best.</p><div class="admin-actions"><button type="button" class="action-btn" data-l="eng">English</button> <button type="button" class="action-btn secondary" data-l="ara">Arabic</button> <button type="button" class="action-btn secondary" data-l="eng+ara">Both</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (d,fin)=>{d.querySelectorAll("[data-l]").forEach(b=>b.addEventListener("click",()=>fin(b.dataset.l)));d.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));});
    }
    async function readListFile(file){
      const name=String(file.name||"").toLowerCase(),type=file.type||"";
      if(/\.(xlsx|xls|csv)$/.test(name)){
        await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"}),lines=[];
        wb.SheetNames.forEach(sn=>XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:"",raw:false}).forEach(r=>{const l=r.map(c=>String(c).trim()).filter(Boolean).join(" | ");if(l)lines.push(l);}));
        return {lines,source:"excel"};
      }
      if(/\.pdf$/.test(name)||type==="application/pdf"){
        await loadScriptOnce(PDFJS_URL,()=>!!window.pdfjsLib);window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;
        const doc=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,lines=[];
        for(let i=1;i<=Math.min(doc.numPages,40);i++){const pg=await doc.getPage(i),tc=await pg.getTextContent(),rows=new Map();
          tc.items.forEach(it=>{if(!it.str||!it.str.trim())return;const y=Math.round(it.transform[5]/3);if(!rows.has(y))rows.set(y,[]);rows.get(y).push(it);});
          [...rows.entries()].sort((a,b)=>b[0]-a[0]).forEach(([,its])=>lines.push(its.sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str.trim()).join(" ")));}
        if(!lines.length)throw new Error("This PDF has no readable text (it may be a scanned picture). Upload a photo of it instead, or edit the list by hand.");
        return {lines,source:"pdf"};
      }
      if(/^image\//.test(type)||/\.(jpe?g|png|webp)$/.test(name)){
        const lang=await askOcrLang();if(!lang)return null;
        await loadScriptOnce(TESS_URL,()=>!!window.Tesseract,60000);toast("Reading the picture… this can take up to a minute.");
        const w=await window.Tesseract.createWorker(lang.split("+"));
        try{const {data}=await w.recognize(file);return {lines:String(data.text||"").split(/\r?\n/),source:"image"};}finally{try{await w.terminate();}catch(_){}}
      }
      throw new Error("Use an Excel, CSV, PDF or picture (JPG, PNG) file.");
    }
    function reviewDistributorList(d,src){
      const e=escapeHtml,{found,unmatched}=src.lines?matchListLines(src.lines,tp.aliases):{found:new Map(),unmatched:[]};
      const items=[];found.forEach((v,id)=>items.push({id,line:v.line,checked:v.sure&&!v.na,unsure:!v.sure,na:!!v.na}));
      if(!src.lines)(tp.avail.get(d.id)||new Set()).forEach(id=>items.push({id,line:"",checked:true}));
      const looks=u=>u.na||arNorm(u.line).split(" ").filter(w=>/^\d+$/.test(w)&&+w>=40).length>=2;
      const um=unmatched.map(u=>({line:u.line,na:!!u.na,pid:null,likely:looks(u)})).sort((a,b)=>b.likely-a.likely);let umAll=false;
      const nameOf=id=>((tp.rows||[]).find(p=>p.id===id)||{}).name||"";
      const byName=new Map((tp.rows||[]).flatMap(p=>[[p.name.trim().toLowerCase(),p.id]].concat(p.name_ar?[[p.name_ar.trim().toLowerCase(),p.id]]:[])));
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px"><span>Product list</span> · <bdi>${e(d.name)}</bdi></h2>
        <p class="hint" style="margin:0" data-sum></p>
        <datalist id="dlProdList">${(tp.rows||[]).map(p=>`<option value="${e(p.name)}">${e(p.name_ar||"")}</option>`).join("")}</datalist>
        <div><strong>Available products</strong> <span class="fine">Untick anything that is wrong. Products not ticked show as Not available.</span></div>
        <div class="pick-list" data-items style="max-height:34vh"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><input data-addp list="dlProdList" dir="auto" placeholder="Add a product by name" style="flex:1 1 200px"><button type="button" class="action-btn secondary" data-addp-btn>Add</button></div>
        <div data-umwrap><strong>Lines not matched</strong> <span class="fine">Match a line to a product and the app will remember it next time.</span><div class="pick-list" data-um style="max-height:26vh"></div></div>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-notify checked> <span>Notify members and supervisors about what changed</span></label>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save list</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="760px";dlg.style.width="95%";const $=q=>dlg.querySelector(q);
          const draw=()=>{const sorted=items.slice().sort((a,b)=>(b.unsure-a.unsure)||(a.na-b.na)||nameOf(a.id).localeCompare(nameOf(b.id)));
            $("[data-items]").innerHTML=sorted.length?sorted.map(it=>`<label class="pick-row"><input type="checkbox" data-it="${e(it.id)}"${it.checked?" checked":""}><span style="flex:1;min-width:0"><span style="font-weight:600" dir="auto">${e(nameOf(it.id))}</span>${it.unsure?' <span class="status-tag pending">Check this</span>':""}${it.na?' <span class="status-tag suspended">Marked not available in the list</span>':""}${it.line?`<br><span class="fine" dir="auto">${e(it.line)}</span>`:""}</span></label>`).join(""):'<div class="admin-empty">No products found yet.</div>';
            $("[data-umwrap]").classList.toggle("hidden",!um.length);
            const showUm=umAll?um:um.filter(u=>u.likely||u.pid);
            $("[data-um]").innerHTML=showUm.map(u=>{const i=um.indexOf(u);return `<div class="pick-row" style="flex-wrap:wrap"><span style="flex:1 1 220px;min-width:0" class="fine" dir="auto">${u.na?'<span class="status-tag suspended">Not available</span> ':""}${e(u.line)}</span><input data-umi="${i}" list="dlProdList" dir="auto" placeholder="Match to a product…" value="${e(u.pid?nameOf(u.pid):"")}" style="flex:1 1 180px"></div>`;}).join("")+(um.length>showUm.length?`<button type="button" class="action-btn secondary" data-um-all>Show ${um.length-showUm.length} more lines</button>`:"");
            const n=items.filter(x=>x.checked).length,nna=items.filter(x=>x.na&&!x.checked).length;$("[data-sum]").textContent=`${n} products will show as available. ${nna} marked not available. ${um.filter(u=>!u.pid&&u.likely).length} lines need a look.`;};
          $("[data-um]").addEventListener("click",ev=>{if(ev.target.closest("[data-um-all]")){umAll=true;draw();}});
          $("[data-items]").addEventListener("change",ev=>{const cb=ev.target.closest("[data-it]");if(!cb)return;const it=items.find(x=>x.id===cb.dataset.it);if(it){it.checked=cb.checked;}draw();});
          $("[data-um]").addEventListener("change",ev=>{const inp=ev.target.closest("[data-umi]");if(!inp)return;const u=um[Number(inp.dataset.umi)],pid=byName.get(inp.value.trim().toLowerCase())||null;
            if(inp.value.trim()&&!pid){$("[data-err]").textContent="Pick a product name from the list.";$("[data-err]").classList.remove("hidden");return;}$("[data-err]").classList.add("hidden");
            u.pid=pid;if(pid){const it=items.find(x=>x.id===pid);if(it){it.checked=!u.na;it.na=u.na;it.unsure=false;it.alias=u.line;}else items.push({id:pid,line:u.line,checked:!u.na,na:u.na,alias:u.line});}draw();});
          const addP=()=>{const pid=byName.get($("[data-addp]").value.trim().toLowerCase());if(!pid){$("[data-err]").textContent="Pick a product name from the list.";$("[data-err]").classList.remove("hidden");return;}
            $("[data-err]").classList.add("hidden");const it=items.find(x=>x.id===pid);if(it)it.checked=true;else items.push({id:pid,line:"",checked:true});$("[data-addp]").value="";draw();};
          $("[data-addp-btn]").addEventListener("click",addP);$("[data-addp]").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();addP();}});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            try{
              let path=null;
              if(src.file){const safe=String(src.file.name||"list").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-80);path=`${d.id}/${Date.now()}-${safe}`;
                const up=await supabaseClient.storage.from(LIST_BUCKET).upload(path,src.file,{upsert:false,contentType:src.file.type||undefined});if(up.error){path=null;toast("The original file could not be stored, but the list will be saved.","warning");}}
              const chosen=items.filter(x=>x.checked),lines={};chosen.forEach(x=>{if(x.line)lines[x.id]=x.line;});
              const aliases=items.filter(x=>(x.checked||x.na)&&x.alias).map(x=>({alias:aliasKey(x.alias||x.line),product_id:x.id})).filter(a=>a.alias);
              items.forEach(x=>{if((x.checked||x.na)&&x.line&&found.get(x.id)&&!found.get(x.id).sure){const k=aliasKey(x.line);if(k&&!aliases.some(a=>a.alias===k))aliases.push({alias:k,product_id:x.id});}});
              const r=await supabaseClient.rpc("admin_set_distributor_list",{p_distributor_id:d.id,p_product_ids:chosen.map(x=>x.id),p_lines:lines,p_aliases:aliases,p_unmatched:um.filter(u=>!u.pid&&u.likely).map(u=>u.line),p_file_name:src.file?src.file.name:null,p_file_path:path,p_source:src.source||"manual",p_notify:$("[data-notify]").checked});
              if(r.error)throw r.error;fin(chosen.length);
            }catch(err){$("[data-err]").textContent=err.message;$("[data-err]").classList.remove("hidden");setButtonBusy(b,false);}});
          draw();});
    }
    async function distReloadAfterSave(n){if(n==null)return;tp.aliases=null;await loadTalkingPoints(true);toast(`List saved: ${n} products available.`);}
    byId("distForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter||byId("distForm").querySelector("button"),name=byId("distName").value.trim();if(!name)return;
      setButtonBusy(b,true,"Saving…");
      try{const r=await supabaseClient.from("distributors").insert({name,contact_person:byId("distContact").value.trim()||null,phone:byId("distPhone").value.trim()||null,notes:byId("distNotes").value.trim()||null,created_by:currentProfile.id});
        if(r.error)throw new Error(/duplicate|unique/i.test(r.error.message)?"A distributor with this name already exists.":r.error.message);
        byId("distForm").reset();await loadTalkingPoints(true);toast("Distributor added.");}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("distTable").addEventListener("click",async e=>{
      const t=e.target.closest("[data-dist-upload],[data-dist-manual],[data-dist-file],[data-dist-edit],[data-dist-del],[data-dist-unmatched]");if(!t)return;
      const id=t.dataset.distUpload||t.dataset.distManual||t.dataset.distFile||t.dataset.distEdit||t.dataset.distDel||t.dataset.distUnmatched,d=tp.dists.find(x=>x.id===id);if(!d)return;
      if(t.dataset.distUpload){tp.uploadFor=d.id;byId("distFile").value="";byId("distFile").click();return;}
      if(t.dataset.distManual){await ensureAliases();distReloadAfterSave(await reviewDistributorList(d,{lines:null,source:"manual"})).catch(err=>toast(err.message,"error"));return;}
      if(t.dataset.distUnmatched){showInfoDialog(`<h2 style="margin:0 0 8px;font-size:17px">Lines not matched</h2><div class="pick-list" style="max-height:60vh">${(d.list_unmatched||[]).map(l=>`<div class="pick-row fine" dir="auto">${escapeHtml(l)}</div>`).join("")}</div>`);return;}
      if(t.dataset.distFile){const r=await supabaseClient.storage.from(LIST_BUCKET).createSignedUrl(d.list_file_path,300);if(r.error||!r.data?.signedUrl){toast(r.error?.message||"The file could not be opened.","error");return;}window.open(r.data.signedUrl,"_blank","noopener");return;}
      if(t.dataset.distEdit){const ok=await openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">Edit distributor</h2><div><label for="deName">Name *</label><input id="deName" maxlength="120" value="${escapeHtml(d.name)}"></div><div><label for="deContact">Contact person</label><input id="deContact" maxlength="120" value="${escapeHtml(d.contact_person||"")}"></div><div><label for="dePhone">Phone</label><input id="dePhone" maxlength="60" value="${escapeHtml(d.phone||"")}"></div><div class="wide"><label for="deNotes">Notes</label><textarea id="deNotes" maxlength="1000" rows="3">${escapeHtml(d.notes||"")}</textarea></div><p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p><div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
          (dlg,fin)=>{const $=q=>dlg.querySelector(q);$("[data-cancel]").addEventListener("click",()=>fin(null));$("[data-ok]").addEventListener("click",async()=>{const nm=$("#deName").value.trim();if(!nm)return;const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            const r=await supabaseClient.from("distributors").update({name:nm,contact_person:$("#deContact").value.trim()||null,phone:$("#dePhone").value.trim()||null,notes:$("#deNotes").value.trim()||null}).eq("id",d.id);
            if(r.error){const er=$("[data-err]");er.textContent=/duplicate|unique/i.test(r.error.message)?"A distributor with this name already exists.":r.error.message;er.classList.remove("hidden");setButtonBusy(b,false);return;}fin(true);});});
        if(ok){await loadTalkingPoints(true);toast("Distributor saved.");}return;}
      if(t.dataset.distDel){if(!await askConfirm("Remove this distributor?",`${d.name} and its product list will be removed. Product cards will no longer show it.`,"Remove",true))return;
        const r=await supabaseClient.from("distributors").delete().eq("id",d.id);if(r.error){toast(r.error.message,"error");return;}
        if(d.list_file_path)Promise.resolve(supabaseClient.storage.from(LIST_BUCKET).remove([d.list_file_path])).catch(()=>{});
        await loadTalkingPoints(true);toast("Distributor removed.");}
    });
    byId("distFile").addEventListener("change",async()=>{
      const file=byId("distFile").files[0],d=tp.dists.find(x=>x.id===tp.uploadFor);if(!file||!d)return;
      if(file.size>15*1024*1024){toast("The file is larger than 15 MB.","error");return;}
      const btn=byId("distTable").querySelector(`[data-dist-upload="${CSS.escape?CSS.escape(d.id):d.id}"]`);if(btn)setButtonBusy(btn,true,"Reading…");
      try{await ensureAliases();const src=await readListFile(file);if(!src)return;src.file=file;await distReloadAfterSave(await reviewDistributorList(d,src));}
      catch(err){toast(err.message,"error");}finally{if(btn&&document.body.contains(btn))setButtonBusy(btn,false);}
    });


    // Upload all distributor lists from one Excel file: one sheet per distributor, named after it.
    // Letter shown in a distributor's availability circle: its first letter, or the first two when another distributor shares it.
    function distInitial(d){const first=n=>[...String(n||"").trim()][0]||"?",two=n=>[...String(n||"").trim()].slice(0,2).join("")||"?";
      const f=first(d.name).toUpperCase(),clash=(tp.dists||[]).some(x=>x!==d&&first(x.name).toUpperCase()===f);
      if(!clash)return f;const t=two(d.name);return t.charAt(0).toUpperCase()+t.slice(1).toLowerCase();}
    function distSheetMatch(sheet){
      const k=arNorm(sheet).replace(/\b\d+\b/g," ").replace(/\s+/g," ").trim(),kw=k.split(" ").filter(w=>w.length>=3);
      if(!k)return null;
      return tp.dists.find(d=>arNorm(d.name)===k)||tp.dists.find(d=>{const dn=arNorm(d.name);return dn.length>=3&&(` ${k} `.includes(` ${dn} `)||` ${dn} `.includes(` ${k} `));})
        ||tp.dists.find(d=>arNorm(d.name).split(" ").filter(w=>w.length>=3).some(w=>kw.some(x=>x===w||(Math.min(x.length,w.length)>=3&&(x.startsWith(w)||w.startsWith(x))&&Math.abs(x.length-w.length)<=2))))||null;
    }
    function distParseSheet(rows){
      const exact=new Map();(tp.rows||[]).forEach(p=>[p.name_ar,p.name].filter(Boolean).forEach(n=>{const key=arNorm(n);if(key&&!exact.has(key))exact.set(key,p.id);}));
      const out={rows:0,avail:[],na:[],unmatched:[]};
      (rows||[]).forEach((r,i)=>{const name=String(r[0]??"").replace(/\s+/g," ").trim(),offer=String(r[1]??"").replace(/\s+/g," ").trim();
        if(!name)return;if(i===0&&/اسم المادة|^name$|^product/i.test(name))return;out.rows++;
        let id=exact.get(arNorm(name));
        if(!id){const m=matchListLines([name],tp.aliases);const sure=[...m.found.entries()].filter(([,v])=>v.sure);if(sure.length===1)id=sure[0][0];}
        if(!id){out.unmatched.push(name+(offer?" | "+offer:""));return;}
        const na=LIST_NA.test(offer);(na?out.na:out.avail).push({id,line:name+(offer?" | "+offer:"")});});
      const seen=new Set();out.avail=out.avail.filter(x=>!seen.has(x.id)&&seen.add(x.id));out.na=out.na.filter(x=>!seen.has(x.id));
      return out;
    }
    function distBulkReview(file,sheets){
      const e=escapeHtml,nameOf=id=>((tp.rows||[]).find(p=>p.id===id)||{}).name||"";
      const items=sheets.map(sh=>({...sh,distId:(distSheetMatch(sh.sheet)||{}).id||""}));
      return openDialog(`<div class="doctor-form" style="grid-template-columns:1fr;min-width:0"><h2 style="margin:0;font-size:17px">Upload all lists</h2>
        <p class="hint" style="margin:0"><bdi>${e(file.name)}</bdi> · <span>Check each sheet, then save. Each list replaces that distributor's current list.</span></p>
        <div data-list style="display:grid;gap:10px;max-height:58vh;overflow:auto"></div>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-notify checked> <span>Notify members and supervisors about what changed</span></label>
        <p class="hidden" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions"><button type="button" class="action-btn" data-ok>Save all</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="760px";dlg.style.width="95%";const $=q=>dlg.querySelector(q);
          const draw=()=>{const used={};items.forEach(it=>{if(it.distId)used[it.distId]=(used[it.distId]||0)+1;});
            $("[data-list]").innerHTML=items.map((it,i)=>{const d=tp.dists.find(x=>x.id===it.distId);
              const warn=[];if(!it.distId)warn.push(T("Choose a distributor or skip this sheet."));if(it.distId&&used[it.distId]>1)warn.push(T("Two sheets point to the same distributor."));
              if(d&&d.list_row_count&&it.rows<d.list_row_count*0.85)warn.push(`${T("Fewer rows than last time")}: ${it.rows} / ${d.list_row_count}. ${T("Check that nothing was cut off.")}`);
              if(!it.rows)warn.push(T("This sheet has no product rows."));
              let ch="";if(d&&d.list_uploaded_at){const old=tp.avail.get(d.id)||new Set(),nw=new Set(it.avail.map(x=>x.id));const g=[...nw].filter(x=>!old.has(x)).map(nameOf).sort(),l=[...old].filter(x=>!nw.has(x)).map(nameOf).sort();
                ch=(g.length?`<div class="fine"><span class="status-tag active">Available now</span> <bdi>${e(g.join("، "))}</bdi></div>`:"")+(l.length?`<div class="fine"><span class="status-tag suspended">Not available now</span> <bdi>${e(l.join("، "))}</bdi></div>`:"")+(!g.length&&!l.length?`<div class="fine">${e(T("No changes in availability."))}</div>`:"");}
              return `<div class="pick-row" style="display:grid;gap:6px;align-items:start"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><strong><span>Sheet</span>: <bdi>${e(it.sheet)}</bdi></strong> <span>→</span> <select data-di="${i}" aria-label="Distributor"><option value="">${e(T("Skip this sheet"))}</option>${tp.dists.map(x=>`<option value="${e(x.id)}"${x.id===it.distId?" selected":""}>${e(x.name)}</option>`).join("")}</select></div>
                <div class="fine"><span>${it.rows} rows</span> · <span>${it.avail.length} available</span> · <span>${it.na.length} not available</span>${it.unmatched.length?` · <span class="status-tag pending">${it.unmatched.length} not matched</span>`:""}</div>
                ${it.unmatched.length?`<div class="fine" dir="auto">${e(it.unmatched.slice(0,12).join(" · "))}${it.unmatched.length>12?" …":""}</div>`:""}${ch}
                ${warn.map(w=>`<div class="fine" style="color:var(--warnfg)">⚠ ${e(w)}</div>`).join("")}</div>`;}).join("")||`<div class="admin-empty">${e(T("No sheets found."))}</div>`;};
          $("[data-list]").addEventListener("change",ev=>{const s=ev.target.closest("[data-di]");if(!s)return;items[Number(s.dataset.di)].distId=s.value;draw();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const err=m=>{$("[data-err]").textContent=m;$("[data-err]").classList.toggle("hidden",!m);};
            const chosen=items.filter(it=>it.distId);if(!chosen.length){err(T("Choose a distributor for at least one sheet."));return;}
            const ids=chosen.map(it=>it.distId);if(new Set(ids).size!==ids.length){err(T("Two sheets point to the same distributor."));return;}
            if(chosen.some(it=>!it.rows)){err(T("This sheet has no product rows."));return;}
            const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            try{const safe=String(file.name||"lists.xlsx").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-80),lists=[];
              for(const it of chosen){let path=`${it.distId}/${Date.now()}-${safe}`;const up=await supabaseClient.storage.from(LIST_BUCKET).upload(path,file,{upsert:false,contentType:file.type||undefined});if(up.error)path=null;
                const lines={};it.avail.forEach(x=>{lines[x.id]=x.line;});
                lists.push({distributor_id:it.distId,product_ids:it.avail.map(x=>x.id),lines,aliases:[],unmatched:it.unmatched.slice(0,300),file_name:`${file.name} › ${it.sheet}`,file_path:path,source:"excel",row_count:it.rows});}
              const r=await supabaseClient.rpc("admin_set_distributor_lists",{p_lists:lists,p_notify:$("[data-notify]").checked});if(r.error)throw r.error;fin(r.data||[]);
            }catch(x){err(x.message);setButtonBusy(b,false);}});
          draw();});
    }
    byId("distBulkBtn").addEventListener("click",()=>{byId("distBulkFile").value="";byId("distBulkFile").click();});
    byId("distBulkFile").addEventListener("change",async()=>{
      const file=byId("distBulkFile").files[0];if(!file)return;
      if(file.size>15*1024*1024){toast("The file is larger than 15 MB.","error");return;}
      const btn=byId("distBulkBtn");setButtonBusy(btn,true,"Reading…");
      try{await ensureAliases();await ensureXLSX();if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
        const sheets=wb.SheetNames.map(sn=>({sheet:sn,...distParseSheet(XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:"",raw:false}))}));
        setButtonBusy(btn,false);const res=await distBulkReview(file,sheets);if(!res)return;
        tp.aliases=null;await loadTalkingPoints(true);
        toast(res.map(x=>`${x.name}: ${x.available}`).join(" · ")+" — "+T("lists saved."));
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(btn,false);}
    });

    // Factory offers (admin)
    function offerState(o){const t=todayISO();return o.ends_on<t?"ended":o.starts_on>t?"upcoming":"running";}
    function renderOffers(){
      const e=escapeHtml,nameOf=id=>((tp.rows||[]).find(p=>p.id===id)||{}).name||"";
      const list=tp.offers.slice().sort((a,b)=>({running:0,upcoming:1,ended:2}[offerState(a)]-{running:0,upcoming:1,ended:2}[offerState(b)])||b.starts_on.localeCompare(a.starts_on)||(a.position||0)-(b.position||0));
      byId("offersTable").innerHTML=list.length?`<table class="admin-table"><thead><tr><th>Offer</th><th>Products</th><th>Period</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map(o=>{const ps=tp.offerProducts.filter(x=>x.offer_id===o.id).map(x=>nameOf(x.product_id)).filter(Boolean).sort();const st=offerState(o);
        return `<tr><td><strong dir="auto">${e(o.offer_text)}</strong>${o.notes?`<div class="metric-note" dir="auto">${e(o.notes)}</div>`:""}</td><td><bdi>${e(ps.slice(0,4).join(", "))}</bdi>${ps.length>4?` <span class="fine">+${ps.length-4}</span>`:""}</td><td><bdi dir="ltr">${e(o.starts_on)} → ${e(o.ends_on)}</bdi></td><td><span class="status-tag ${st==="running"?"active":st==="upcoming"?"pending":"inactive"}">${st==="running"?"Running":st==="upcoming"?"Upcoming":"Ended"}</span></td><td><button type="button" class="action-btn secondary" data-offer-edit="${e(o.id)}">Edit</button> <button type="button" class="action-btn danger" data-offer-del="${e(o.id)}">Delete</button></td></tr>`;}).join("")}</tbody></table>`:'<div class="admin-empty">No factory offers yet.</div>';
    }
    function editOffer(o){
      const e=escapeHtml,chosen=new Set(o?tp.offerProducts.filter(x=>x.offer_id===o.id).map(x=>x.product_id):[]),t=todayISO();
      return openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">${o?"Edit factory offer":"New factory offer"}</h2>
        <div class="wide"><label for="ofText">Offer *</label><input id="ofText" maxlength="300" dir="auto" placeholder="e.g. 10+3 or 15% extra" value="${e(o?.offer_text||"")}"></div>
        <div><label for="ofFrom">From *</label><input id="ofFrom" type="date" value="${e(o?.starts_on||t)}"></div><div><label for="ofTo">To *</label><input id="ofTo" type="date" value="${e(o?.ends_on||shiftISO(t,30))}"></div>
        <div class="wide"><label for="ofNotes">Notes</label><input id="ofNotes" maxlength="1000" dir="auto" value="${e(o?.notes||"")}"></div>
        <div class="wide"><label for="ofSearch">Products *</label><input id="ofSearch" type="search" placeholder="Search products"><div class="fine" data-count style="margin:4px 0"></div><div class="pick-list" data-list style="max-height:32vh"></div></div>
        <label class="wide" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ofNotify"${o?"":" checked"}> <span>Notify members and supervisors</span></label>
        <p class="hidden wide" data-err style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save offer</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="720px";dlg.style.width="94%";const $=q=>dlg.querySelector(q),err=m=>{$("[data-err]").textContent=m;$("[data-err]").classList.toggle("hidden",!m);};
          const draw=()=>{const q=arNorm($("#ofSearch").value);const list=(tp.rows||[]).filter(p=>!q||arNorm(`${p.name} ${p.name_ar||""}`).includes(q)).sort((a,b)=>(chosen.has(b.id)-chosen.has(a.id))||a.name.localeCompare(b.name));
            $("[data-list]").innerHTML=list.map(p=>`<label class="pick-row"><input type="checkbox" value="${e(p.id)}"${chosen.has(p.id)?" checked":""}><span dir="auto">${e(p.name)}</span></label>`).join("");$("[data-count]").textContent=`${chosen.size} selected`;};
          $("#ofSearch").addEventListener("input",debounce(draw,150));
          $("[data-list]").addEventListener("change",ev=>{const cb=ev.target.closest("input[type=checkbox]");if(!cb)return;cb.checked?chosen.add(cb.value):chosen.delete(cb.value);$("[data-count]").textContent=`${chosen.size} selected`;});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{const text=$("#ofText").value.trim(),f=$("#ofFrom").value,to=$("#ofTo").value;
            if(!text){err("Describe the offer.");return;}if(!f||!to||to<f){err("Choose a valid offer period.");return;}if(!chosen.size){err("Choose at least one product.");return;}
            const b=$("[data-ok]");setButtonBusy(b,true,"Saving…");
            const r=await supabaseClient.rpc("admin_save_offer",{p_id:o?o.id:null,p_offer_text:text,p_notes:$("#ofNotes").value,p_starts:f,p_ends:to,p_product_ids:[...chosen],p_notify:$("#ofNotify").checked});
            if(r.error){err(r.error.message);setButtonBusy(b,false);return;}fin(true);});draw();})
        .then(async ok=>{if(ok){await loadTalkingPoints(true);toast("Offer saved.");}});
    }
    // Upload offers: read an Excel sheet, review every row, then save all of them in one go.
    const digitsEn=s=>String(s??"").normalize("NFKC").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const offerCell=s=>{const t=digitsEn(s).replace(/\s*\+\s*/g,"+").replace(/\s+/g," ").trim();return /[\p{L}\p{N}]/u.test(t)&&!/^(لا يوجد|none|no offer|0)$/i.test(t)?t.slice(0,300):"";};
    const offerUsual=t=>/^\d{1,3}\+\d{1,3}$/.test(t);
    const monthEnd=(y,m)=>new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
    function offerMonth(text){const t=digitsEn(text);let m=t.match(/(?:^|\D)(0?[1-9]|1[0-2])\s*[\/\-.]\s*(20\d\d)(?!\d)/),y,mo;if(m){mo=+m[1];y=+m[2];}else{m=t.match(/(?:^|\D)(20\d\d)\s*[\/\-.]\s*(1[0-2]|0?[1-9])(?!\d)/);if(!m)return null;y=+m[1];mo=+m[2];}
      return {from:`${y}-${String(mo).padStart(2,"0")}-01`,to:monthEnd(y,mo)};}
    function parseOfferSheets(sheets,fileName){
      const items=[];let period=null,skipped=0,header=false;
      const dist=new Set(tp.dists.map(d=>d.name.trim().toLowerCase()));
      if(sheets.some(s=>dist.has(String(s.name).trim().toLowerCase())))throw new Error("This looks like a distributor list. Upload it under Distributors instead.");
      sheets.forEach(sh=>{let cols=null;
        sh.rows.forEach(r=>{const cells=r.map(c=>String(c??"").trim());
          if(!cols){
            const norm=cells.map(arNorm),name=norm.findIndex(c=>/^(اسم|الصنف|الماده|المنتج|المستحضر|product|item|name)/.test(c)),all=norm.map((c,i)=>i).filter(i=>i!==name&&/عرض|offer/.test(norm[i]));
            const usual=i=>/طبيعي|عادي|نظامي|normal|regular/.test(norm[i]),offers=all.filter(i=>!usual(i)),normal=all.find(usual);
            if(name>=0&&offers.length){cols={name,offers,normal:normal??-1,note:norm.findIndex((c,i)=>i!==name&&/^(ملاحظ|note)/.test(c))};header=true;return;}
            period=period||offerMonth(cells.join(" "));return;}
          const nm=cells[cols.name];if(!nm||!/\p{L}/u.test(nm))return;
          const offers=[...new Set(cols.offers.map(i=>offerCell(cells[i])).filter(Boolean))];
          if(!offers.length){skipped++;return;}
          items.push({line:nm,offers,normal:cols.normal>=0?offerCell(cells[cols.normal]):"",note:cols.note>=0?cells[cols.note]:""});});
        period=period||offerMonth(sh.name);});
      if(!header)throw new Error("No offer columns were found. The sheet needs a heading row with the product name and the offer.");
      if(!items.length)throw new Error("No offers were found in this file.");
      return {items,skipped,period:period||offerMonth(fileName||"")};
    }
    function matchOfferName(line){
      const n=arNorm(line),exact=(tp.rows||[]).filter(p=>arNorm(p.name)===n||arNorm(p.name_ar)===n);
      if(exact.length===1)return {pid:exact[0].id,sure:true};
      const hits=[...matchListLines([line],tp.aliases).found.entries()];
      return hits.length===1?{pid:hits[0][0],sure:hits[0][1].sure}:{pid:null,sure:false};
    }
    function reviewOffers(src){
      const e=escapeHtml,byPid=new Map((tp.rows||[]).map(p=>[p.id,p])),t=todayISO();
      const byName=new Map((tp.rows||[]).flatMap(p=>[[p.name.trim().toLowerCase(),p.id]].concat(p.name_ar?[[p.name_ar.trim().toLowerCase(),p.id]]:[])));
      const cols=Math.max(2,...src.items.map(x=>x.offers.length));
      const items=src.items.map(x=>{const m=matchOfferName(x.line);return {line:x.line,note:x.note||"",normal:x.normal||"",setNormal:false,offers:[...x.offers],pid:m.pid,typed:m.pid?byPid.get(m.pid).name:"",unsure:!m.sure,auto:m.sure?m.pid:null,on:true};});
      // Rows that need a look come first.
      // The file's normal offer, when it isn't the one in the app.
      const newNormal=x=>x.on&&x.pid&&x.normal&&x.normal!==offerCell(byPid.get(x.pid).normal_offer)?x.normal:"";
      const rank=x=>!x.pid?0:x.unsure||x.offers.some(o=>!offerUsual(o))?1:newNormal(x)?2:3;items.sort((a,b)=>rank(a)-rank(b));
      const P=src.period||{from:t,to:shiftISO(t,30)};
      return openDialog(`<div class="doctor-form" style="min-width:0"><h2 class="wide" style="margin:0;font-size:17px">Check the offers</h2>
        <p class="hint wide" style="margin:0">Nothing is saved or sent until you press Save offers.</p>
        <datalist id="ouProds">${(tp.rows||[]).map(p=>`<option value="${e(p.name)}">${e(p.name_ar||"")}</option>`).join("")}</datalist>
        <div><label for="ouFrom">From *</label><input id="ouFrom" type="date" value="${e(P.from)}"></div><div><label for="ouTo">To *</label><input id="ouTo" type="date" value="${e(P.to)}"></div>
        ${src.period?"":'<p class="fine wide" style="margin:0;color:var(--badfg)">The file does not say which month. Check the dates.</p>'}
        <div class="wide fine" data-sum role="status"></div>
        <div class="wide pick-list" data-rows style="max-height:44vh"></div>
        <div class="wide"><button type="button" class="action-btn secondary" data-add>Add a product</button></div>
        <label class="wide" data-repwrap style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-replace checked> <span data-reptext></span></label>
        <label class="wide" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-notify checked> <span>Notify members and supervisors</span></label>
        <p class="hidden wide" data-err role="alert" style="margin:0;color:var(--badfg)"></p>
        <div class="admin-actions wide"><button type="button" class="action-btn" data-ok>Save offers</button> <button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></div>`,
        (dlg,fin)=>{dlg.style.maxWidth="820px";dlg.style.width="95%";const $=q=>dlg.querySelector(q),err=m=>{$("[data-err]").textContent=m;$("[data-err]").classList.toggle("hidden",!m);};
          const tag=(c,x)=>`<span class="status-tag ${c}">${x}</span>`;
          const status=it=>!it.on?"":!it.pid?tag("suspended","Choose the product"):it.unsure||it.offers.filter(Boolean).some(o=>!offerUsual(o))?tag("pending","Check this"):"";
          const normalBox=it=>{const n=newNormal(it);if(!n)return "";const cur=byPid.get(it.pid).normal_offer;
            return `<label class="fine" style="display:flex;gap:8px;align-items:center;margin:0;font-weight:400"><input type="checkbox" data-setn${it.setNormal?" checked":""}> <span>${cur?`<span>Normal offer in the app</span>: <bdi>${e(cur)}</bdi> · <span>in the file</span>: <bdi>${e(n)}</bdi>`:`<span>No normal offer in the app</span> · <span>in the file</span>: <bdi>${e(n)}</bdi>`} · <strong>Update the app</strong></span></label>`;};
          const overlap=()=>{const f=$("#ouFrom").value,to=$("#ouTo").value,on=new Set(items.filter(x=>x.on&&x.pid).map(x=>x.pid)),ids=new Set(tp.offers.filter(o=>o.starts_on<=to&&o.ends_on>=f).map(o=>o.id));
            return new Set(tp.offerProducts.filter(x=>ids.has(x.offer_id)&&on.has(x.product_id)).map(x=>x.product_id)).size;};
          const sum=()=>{const on=items.filter(x=>x.on),bad=on.filter(x=>status(x)).length,nn=on.filter(newNormal).length,n=overlap();
            $("[data-sum]").innerHTML=`<span>${on.length} products to save</span> · <span>${bad} need a look</span>${nn?` · <span>${nn} with a different normal offer</span>`:""}${src.skipped?` · <span>${src.skipped} left out because they have no offer</span>`:""}`;
            $("[data-repwrap]").classList.toggle("hidden",!n);$("[data-repwrap]").style.display=n?"flex":"none";$("[data-reptext]").textContent=`${n} of these products already have an offer in this period. Replace it.`;};
          const row=(it,i)=>`<div class="pick-row" data-row="${i}" style="flex-wrap:wrap;align-items:center;cursor:default"><input type="checkbox" data-on${it.on?" checked":""} aria-label="Include this offer">
            <span style="flex:1 1 230px;min-width:0"><input data-prod list="ouProds" dir="auto" aria-label="Product" placeholder="Choose the product" value="${e(it.typed)}" style="width:100%;min-height:38px"><span class="fine" dir="auto">${e(it.line)}</span> <span data-st>${status(it)}</span></span>
            ${Array.from({length:cols},(_,k)=>`<input data-of="${k}" maxlength="300" dir="auto" aria-label="Offer ${k+1}" placeholder="Offer ${k+1}" value="${e(it.offers[k]||"")}" style="flex:1 1 84px;width:84px;min-width:0;min-height:38px">`).join("")}<span data-nd style="flex:1 1 100%">${normalBox(it)}</span></div>`;
          const draw=()=>{$("[data-rows]").innerHTML=items.map(row).join("");sum();};
          const edit=ev=>{const el=ev.target.closest("[data-row]");if(!el)return;const it=items[+el.dataset.row],q=ev.target;err("");
            if(q.matches("[data-setn]")){it.setNormal=q.checked;return;}
            if(q.matches("[data-on]"))it.on=q.checked;
            else if(q.matches("[data-prod]")){it.typed=q.value;it.pid=byName.get(q.value.trim().toLowerCase())||null;it.unsure=false;it.setNormal=false;}
            else if(q.matches("[data-of]"))it.offers[+q.dataset.of]=offerCell(q.value);
            el.querySelector("[data-st]").innerHTML=status(it);if(!q.matches("[data-of]"))el.querySelector("[data-nd]").innerHTML=normalBox(it);sum();};
          $("[data-rows]").addEventListener("input",edit);
          ["#ouFrom","#ouTo"].forEach(q=>$(q).addEventListener("change",sum));
          $("[data-add]").addEventListener("click",()=>{items.push({line:"",note:"",normal:"",setNormal:false,offers:[],pid:null,typed:"",unsure:false,auto:null,on:true});draw();const l=$("[data-rows]").lastElementChild;l.scrollIntoView({block:"nearest"});l.querySelector("[data-prod]").focus();});
          $("[data-cancel]").addEventListener("click",()=>fin(null));
          $("[data-ok]").addEventListener("click",async()=>{
            const f=$("#ouFrom").value,to=$("#ouTo").value,on=items.filter(x=>x.on);
            const stop=(m,it)=>{err(m);if(it){const el=$(`[data-row="${items.indexOf(it)}"]`);el.scrollIntoView({block:"center"});el.querySelector(it.pid?"[data-of]":"[data-prod]").focus();}};
            if(!f||!to||to<f)return stop("Choose a valid offer period.");if(!on.length)return stop("Choose at least one product.");
            let b=on.find(x=>!x.pid);if(b)return stop("Choose the product for every row, or untick the row.",b);
            b=on.find(x=>!x.offers.some(Boolean));if(b)return stop("Type the offer for every row, or untick the row.",b);
            const seen=new Set();b=on.find(x=>seen.has(x.pid)||!seen.add(x.pid));if(b)return stop(`${byPid.get(b.pid).name} is in the list twice. Untick one of them.`,b);
            const groups=new Map();on.forEach(x=>[...new Set(x.offers.filter(Boolean))].forEach((o,i)=>{const k=i+"|"+o+"|"+x.note;if(!groups.has(k))groups.set(k,{text:o,notes:x.note,position:i,products:[]});groups.get(k).products.push(x.pid);}));
            // Remember hand-picked names, except ones with numbers: 100 ml and 200 ml would look the same.
            const aliases=on.filter(x=>x.line&&x.pid!==x.auto&&!/\d/.test(digitsEn(x.line))).map(x=>({alias:aliasKey(x.line),product_id:x.pid})).filter(a=>a.alias);
            const btn=$("[data-ok]");setButtonBusy(btn,true,"Saving…");
            try{const r=await supabaseClient.rpc("admin_save_offers",{p_offers:[...groups.values()],p_starts:f,p_ends:to,p_replace:overlap()>0&&$("[data-replace]").checked,p_aliases:aliases,p_notify:$("[data-notify]").checked,p_normals:on.filter(x=>x.setNormal&&newNormal(x)).map(x=>({product_id:x.pid,normal:newNormal(x)}))});
              if(r.error)throw r.error;fin(on.length);}catch(x){err(x.message);setButtonBusy(btn,false);}});
          draw();});
    }
    async function offerFileChosen(file){
      if(file.size>15*1024*1024)throw new Error("The file is larger than 15 MB.");
      if(!/\.(xlsx|xls|csv)$/i.test(file.name||""))throw new Error("Use an Excel or CSV file.");
      await loadTalkingPoints(true);await ensureAliases();await ensureXLSX();
      if(!window.XLSX)throw new Error("The spreadsheet library did not load. Check your connection and try again.");
      const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
      const src=parseOfferSheets(wb.SheetNames.map(n=>({name:n,rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:"",raw:false})})),file.name);
      const n=await reviewOffers(src);if(n==null)return;
      tp.aliases=null;await loadTalkingPoints(true);toast(`Offers saved for ${n} products.`);
    }
    byId("offerUploadBtn").addEventListener("click",()=>{byId("offerFile").value="";byId("offerFile").click();});
    byId("offerFile").addEventListener("change",async()=>{const f=byId("offerFile").files[0];if(!f)return;const b=byId("offerUploadBtn");setButtonBusy(b,true,"Reading…");
      try{await offerFileChosen(f);}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);}});
    byId("offerNewBtn").addEventListener("click",()=>{(tp.rows?Promise.resolve():loadTalkingPoints()).then(()=>editOffer(null)).catch(err=>toast(err.message,"error"));});
    byId("offersTable").addEventListener("click",async e=>{
      const ed=e.target.closest("[data-offer-edit]");if(ed){const o=tp.offers.find(x=>x.id===ed.dataset.offerEdit);if(o)editOffer(o);return;}
      const del=e.target.closest("[data-offer-del]");if(!del)return;
      if(!await askConfirm("Delete this offer?","It disappears from the product cards.","Delete",true))return;
      const r=await supabaseClient.rpc("admin_delete_offer",{p_id:del.dataset.offerDel});if(r.error){toast(r.error.message,"error");return;}await loadTalkingPoints(true);toast("Offer deleted.");
    });


