    // Stage 4 — Sample catalogue and inventory
    // The spreadsheet library (about 900 KB) is loaded only when someone imports or exports Excel.
    let xlsxLoading=null;
    // Gives the library itself, or says why there is no file.
    async function needXLSX(){const X=await ensureXLSX();if(!X)throw new Error("The spreadsheet library did not load. Check your connection and try again.");return X;}
    function ensureXLSX(){
      if(window.XLSX)return Promise.resolve(window.XLSX);
      if(xlsxLoading)return xlsxLoading;
      xlsxLoading=new Promise(res=>{
        const done=ok=>{clearTimeout(t);if(!ok)xlsxLoading=null;res(window.XLSX||false);};
        const t=setTimeout(()=>done(false),window.__xlsxTimeout||20000);
        const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/@e965/xlsx@0.20.3/dist/xlsx.full.min.js";sc.async=true;
        sc.onload=()=>done(true);sc.onerror=()=>done(false);document.head.appendChild(sc);});
      return xlsxLoading;
    }
    let inventoryData = {products:[], central:[], ledger:[], transactions:[]};
    let pendingSampleImportNames = [];
    function showInventoryMessage(message,type="success"){toast(message,type);}
    function inventoryBalances(){
      const map=new Map();
      for(const row of inventoryData.ledger){map.set(row.product_id,(map.get(row.product_id)||0)+Number(row.quantity_delta));}
      return map;
    }
    const MEMBER_LOW_STOCK=5;
    // Products this member has held that are now down to MEMBER_LOW_STOCK units or fewer.
    function ownLowStockCount(rows){const m=new Map();for(const r of rows)m.set(r.product_id,(m.get(r.product_id)||0)+Number(r.quantity_delta));return [...m.values()].filter(q=>q<=MEMBER_LOW_STOCK).length;}
    const invHist={page:0,rows:[],total:0};
    function drawInventoryHistory(){
      if(currentProfile?.role==="member")return;
      const names=new Map((inventoryData.products||[]).map(p=>[p.id,p.name]));
      const hist=invHist.rows.map(t=>`<tr><td>${new Date(t.created_at).toLocaleString()}</td><td>${escapeHtml(names.get(t.product_id)||"Unknown product")}</td><td>${escapeHtml(String(t.transaction_type).replaceAll("_"," "))}</td><td>${Number(t.central_quantity_delta)>0?"+":""}${Number(t.central_quantity_delta)}</td><td>${escapeHtml(inventoryData.people?.get(t.member_id)||(t.member_id?"Member":"—"))}</td><td>${escapeHtml(t.reason||"—")}</td></tr>`).join("");
      byId("inventoryHistoryTable").innerHTML=hist?`<table class="admin-table"><thead><tr><th>Date</th><th>Product</th><th>Type</th><th>Central change</th><th>Member</th><th>Reason</th></tr></thead><tbody>${hist}</tbody></table>`:`<div class="admin-empty">${byId("invHistType").value?"No transactions of this type.":"No inventory transactions yet."}</div>`;
      byId("invHistCount").textContent=invHist.total?`${invHist.total} ${invHist.total===1?"transaction":"transactions"}`:"";
      pgRender("invHistPager","invhist",invHist.total,invHist.page,d=>{invHist.page=Math.max(0,invHist.page+d);loadInventoryHistory();});
    }
    async function loadInventoryHistory(){
      if(!supabaseClient||!currentProfile||currentProfile.role==="member")return;
      try{
        let q=supabaseClient.from("inventory_transactions").select("id,transaction_type,product_id,quantity,central_quantity_delta,member_id,reason,created_at",{count:"exact"});
        const ty=byId("invHistType").value;if(ty)q=q.eq("transaction_type",ty);
        const r=await q.order("created_at",{ascending:false}).order("id",{ascending:false}).range(invHist.page*PG_SIZE,invHist.page*PG_SIZE+PG_SIZE-1);if(r.error)throw r.error;
        invHist.total=Number(r.count||0);
        if(!(r.data||[]).length&&invHist.page>0){invHist.page=Math.max(0,Math.ceil(invHist.total/PG_SIZE)-1);return loadInventoryHistory();}
        invHist.rows=r.data||[];drawInventoryHistory();
      }catch(err){showInventoryMessage(`Could not load inventory history: ${err.message}`,"error");}
    }
    byId("invHistType").addEventListener("change",()=>{invHist.page=0;loadInventoryHistory();});
    function renderInventoryData(){
      const role=currentProfile.role,isAdmin=role==="platform_admin",isMember=role==="member";
      byId("adminInventoryControls").classList.toggle("hidden",!isAdmin);
      byId("distCard").classList.toggle("hidden",!isAdmin);byId("missingCard").classList.toggle("hidden",isMember);
      byId("memberCollectionCard").classList.toggle("hidden",!isMember);
      byId("memberInventoryCard").classList.toggle("hidden",!isMember);
      byId("inventoryHistoryCard").classList.toggle("hidden",isMember);applySub("inventory");
      const centralMap=new Map(inventoryData.central.map(x=>[x.product_id,x]));
      const balances=inventoryBalances();
      const centralTotal=inventoryData.central.reduce((n,x)=>n+Number(x.quantity),0);
      const memberTotal=[...balances.values()].reduce((n,x)=>n+x,0);
      const low=inventoryData.products.filter(p=>{const c=centralMap.get(p.id);return c&&Number(c.quantity)<=Number(c.minimum_quantity);}).length;
      // Members see only what the office has in stock; "inStock" is null for everyone else.
      const shown=isMember?inventoryData.products.filter(p=>inventoryData.inStock?.has(p.id)):inventoryData.products;
      byId("invStatProducts").textContent=shown.length;byId("invStatProductsLabel").textContent=isMember?"Products in stock":"Active products";
      byId("memberCollectionForm").classList.toggle("hidden",isMember&&!shown.length);byId("collectEmpty").classList.toggle("hidden",!isMember||!!shown.length);
      byId("invStatCentral").textContent=isMember?"—":centralTotal.toLocaleString();
      byId("invStatMember").textContent=isMember?memberTotal.toLocaleString():"—";
      byId("invStatMemberLabel").textContent=isMember?"Your inventory units":"Member inventory units";
      byId("invStatLow").textContent=isMember?ownLowStockCount(inventoryData.ledger):low;
      byId("invStatLowLabel").textContent=isMember?"Your low-stock samples":"Low-stock products";
      byId("invStatCentralCard").classList.toggle("hidden",isMember);
      byId("catalogueTitle").textContent=isMember?"Sample catalogue":"Sample catalogue & stock";
      byId("catalogueHint").textContent=isMember?"Products you can collect from the office.":"Live product balances. Platform Admin can also set minimum stock thresholds.";
      const options=shown.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join("");
      ["collectProduct","receiveProduct","adjustProduct"].forEach(id=>{const el=byId(id);if(el){const old=el.value;el.innerHTML='<option value="">Select product</option>'+options;el.value=old;}});
      const q=(byId("sampleSearch")?.value||"").trim().toLowerCase();
      const matchedProducts=shown.filter(p=>p.name.toLowerCase().includes(q));const rows=limitRows("catalogue",matchedProducts,q,renderInventoryData).map(p=>{
        if(isMember)return `<tr><td><strong>${escapeHtml(p.name)}</strong></td></tr>`;
        const c=centralMap.get(p.id);const qty=c?Number(c.quantity):0;const min=c?Number(c.minimum_quantity):0;
        const stock=`${qty.toLocaleString()}${isLowStock(qty,min)?` <span class="status-tag pending">Low stock</span>`:""}`;
        const minimum=isAdmin?`<input type="number" min="0" step="1" value="${min}" data-minimum-value="${escapeHtml(p.id)}" style="width:80px;padding:6px;border:1px solid var(--bd);border-radius:6px"> <button class="action-btn secondary" data-save-minimum="${escapeHtml(p.id)}">Save</button>`:"—";
        return `<tr><td><strong>${escapeHtml(p.name)}</strong></td><td>${stock}</td><td>${minimum}</td></tr>`;
      }).join("");
      byId("sampleCatalogueTable").innerHTML=rows?`<table class="admin-table"><thead><tr><th>Product</th>${isMember?"":"<th>Central availability</th><th>Minimum stock</th>"}</tr></thead><tbody>${rows}</tbody></table>${moreBar("catalogue",matchedProducts.length)}`:emptyAction(isMember&&!shown.length?"No samples in stock at the office right now.":"No matching sample products.",q?"Clear search":"","clear:sampleSearch");
      const invRows=inventoryData.products.map(p=>({name:p.name,quantity:balances.get(p.id)||0})).filter(x=>x.quantity!==0).sort((a,b)=>a.name.localeCompare(b.name));
      byId("memberInventoryTable").innerHTML=invRows.length?`<table class="admin-table"><thead><tr><th>Sample product</th><th>Current quantity</th></tr></thead><tbody>${invRows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td><strong>${x.quantity.toLocaleString()}</strong></td></tr>`).join("")}</tbody></table>`:'<div class="admin-empty">No sample inventory recorded yet.</div>';
      if(!isMember){
        const names=new Map(inventoryData.products.map(p=>[p.id,p.name]));
        drawInventoryHistory();
      }
    }
    // One shared copy of the people list (names, codes, roles), reused for 60 seconds by every screen.
    let peopleCache={at:0,uid:null,p:null};
    function peopleIndex(){
      const fresh=peopleCache.p&&peopleCache.uid===currentProfile?.id&&Date.now()-peopleCache.at<60000;
      if(fresh)return peopleCache.p;
      const p=fetchAllStage8Rows(()=>supabaseClient.from("profiles").select("id,full_name,member_code,role,status").order("id")).catch(e=>{peopleCache.p=null;throw e;});
      peopleCache={at:Date.now(),uid:currentProfile?.id,p};return p;
    }
    async function loadInventoryData(){
      if(!supabaseClient||!currentProfile)return;
      try{
        const [productsRows,centralRows,ledgerRows,transactions,inStock]=await Promise.all([
          fetchAllStage8Rows(()=>supabaseClient.from("sample_products").select("id,name,is_active").eq("is_active",true).eq("is_sample",true).order("name").order("id")),
          currentProfile.role==="member"?Promise.resolve([]):fetchAllStage8Rows(()=>supabaseClient.from("central_stock").select("product_id,quantity,minimum_quantity,updated_at").order("product_id")),
          fetchAllStage8Rows(()=>supabaseClient.from("member_inventory_ledger").select("member_id,product_id,quantity_delta,transaction_id,created_at").order("created_at").order("id")),
          Promise.resolve([]),
          currentProfile.role==="member"?supabaseClient.rpc("member_samples_in_stock").then(r=>{if(r.error)throw r.error;return new Set(Array.isArray(r.data)?r.data:[]);}):null
        ]);
        let people=[];if(currentProfile.role!=="member"){people=await peopleIndex();}
        inventoryData={products:productsRows||[],central:centralRows||[],ledger:(ledgerRows||[]).filter(x=>x.member_id===currentProfile.id),transactions:transactions||[],inStock,people:new Map(people.map(p=>[p.id,p.full_name]))};
        renderInventoryData();if(["cards","dist"].includes(subState.inventory))loadTalkingPoints(true).catch(err=>console.warn(err));await loadInventoryHistory();
      }catch(err){showInventoryMessage(`Could not load inventory: ${err.message}`,"error");}
    }
    // A stock movement keeps the same idempotency key until it succeeds, so a retry after a timeout cannot record it twice.
    const IDEM={};
    function idemKey(name,payload){const sig=JSON.stringify(payload);if(!IDEM[name]||IDEM[name].sig!==sig)IDEM[name]={sig,key:crypto.randomUUID()};return IDEM[name].key;}
    const idemDone=name=>{delete IDEM[name];};
    // While one Approve/Reject button is working, its neighbour in the same row cannot be pressed.
    document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button");if(!b||!b.parentElement)return;
      if(![...b.attributes].some(a=>/^data-(?:[a-z]+-)*(decision|approve|reject)/i.test(a.name)))return;
      if([...b.parentElement.querySelectorAll("button")].some(x=>x!==b&&x.disabled)){e.stopPropagation();e.preventDefault();}},true);
    byId("memberCollectionForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="member")return;
      const button=byId("collectButton");setButtonBusy(button,true,"Collecting…");
      try{const {error}=await supabaseClient.rpc("member_collect_samples",{p_product_id:byId("collectProduct").value,p_quantity:Number(byId("collectQuantity").value),p_idempotency_key:idemKey("collect",[byId("collectProduct").value,byId("collectQuantity").value])});if(error)throw error;idemDone("collect");byId("memberCollectionForm").reset();await loadInventoryData();showInventoryMessage("Samples collected successfully. Your inventory has been updated.");}
      catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("stockReceiveForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="platform_admin")return;const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("admin_receive_sample_stock",{p_product_id:byId("receiveProduct").value,p_quantity:Number(byId("receiveQuantity").value),p_reason:byId("receiveReason").value.trim()||null,p_idempotency_key:idemKey("receive",[byId("receiveProduct").value,byId("receiveQuantity").value,byId("receiveReason").value.trim()])});if(error)throw error;idemDone("receive");byId("stockReceiveForm").reset();await loadInventoryData();showInventoryMessage("Central stock received successfully.");}
      catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("stockAdjustForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="platform_admin")return;const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("admin_adjust_sample_stock",{p_product_id:byId("adjustProduct").value,p_delta:Number(byId("adjustDelta").value),p_reason:byId("adjustReason").value.trim(),p_idempotency_key:idemKey("adjust",[byId("adjustProduct").value,byId("adjustDelta").value,byId("adjustReason").value.trim()])});if(error)throw error;idemDone("adjust");byId("stockAdjustForm").reset();await loadInventoryData();showInventoryMessage("Central stock adjustment saved.");}
      catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("sampleProductForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="platform_admin")return;const button=e.submitter;setButtonBusy(button,true);
      try{const {error}=await supabaseClient.rpc("admin_create_sample_product",{p_name:byId("newSampleName").value.trim()});if(error)throw error;byId("sampleProductForm").reset();await loadInventoryData();showInventoryMessage("Sample product added to the catalogue.");}
      catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("sampleImportForm").addEventListener("submit",async e=>{
      e.preventDefault();if(currentProfile.role!=="platform_admin")return;const file=byId("sampleImportFile").files[0];if(!file)return;
      const button=byId("sampleImportButton"),out=byId("sampleImportResult");setButtonBusy(button,true,"Reading file…");out.classList.add("hidden");pendingSampleImportNames=[];
      try{
        await ensureXLSX();if(!window.XLSX)throw new Error("Spreadsheet reader did not load.");
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:""});
        if(!rows.length)throw new Error("The selected file is empty.");
        const headers=rows[0].map(x=>String(x).trim().toLowerCase().replace(/[ _-]+/g,""));
        let col=headers.findIndex(x=>["productname","samplename","name","product"].includes(x));
        const hasHeader=col>=0;if(!hasHeader)col=0;
        const existing=new Set(inventoryData.products.map(x=>x.name.trim().toLowerCase()));
        const seen=new Set();let duplicates=0,blank=0;
        for(let i=hasHeader?1:0;i<rows.length;i++){
          const name=String(rows[i][col]??"").trim();if(!name){blank++;continue;}
          const key=name.toLocaleLowerCase();if(existing.has(key)||seen.has(key)){duplicates++;continue;}
          seen.add(key);pendingSampleImportNames.push(name);
        }
        out.classList.remove("hidden");
        if(!pendingSampleImportNames.length){out.textContent=`Preview complete. No new products found. ${duplicates} duplicate/existing rows skipped; ${blank} blank rows ignored.`;showInventoryMessage("The import file contains no new sample products.","warning");return;}
        const preview=pendingSampleImportNames.slice(0,30).map(n=>`<li>${escapeHtml(n)}</li>`).join("");
        out.innerHTML=`<strong>Import preview</strong><p>${pendingSampleImportNames.length} new product name(s) found. ${duplicates} duplicate/existing rows and ${blank} blank rows will be skipped.</p><ul style="margin:8px 0 12px;padding-left:20px">${preview}</ul>${pendingSampleImportNames.length>30?`<p>And ${pendingSampleImportNames.length-30} more…</p>`:""}<div class="admin-actions"><button type="button" class="action-btn" id="confirmSampleImportButton">Add these products</button><button type="button" class="action-btn secondary" id="cancelSampleImportButton">Cancel</button></div><p class="metric-note">Only product names will be imported. New products start with zero central stock. This action is available to Platform Admin only.</p>`;
        showInventoryMessage("Review the new product names, then confirm to add them.","success");
      }catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}
    });
    byId("sampleImportResult").addEventListener("click",async e=>{
      const confirmButton=e.target.closest("#confirmSampleImportButton"),cancelButton=e.target.closest("#cancelSampleImportButton");
      if(cancelButton){pendingSampleImportNames=[];byId("sampleImportResult").classList.add("hidden");showInventoryMessage("Sample import cancelled.","warning");return;}
      if(!confirmButton||currentProfile.role!=="platform_admin"||!pendingSampleImportNames.length)return;
      setButtonBusy(confirmButton,true,"Adding products…");let added=0,failed=[];
      try{
        {const {data:res,error:impErr}=await supabaseClient.rpc("admin_import_sample_products",{p_names:pendingSampleImportNames});if(impErr)throw impErr;added=res.added;(res.errors||[]).forEach(x=>failed.push(`${x.name}: ${x.error}`));}
        pendingSampleImportNames=[];await loadInventoryData();
        byId("sampleImportResult").classList.remove("hidden");byId("sampleImportResult").textContent=`Import finished: ${added} product(s) added; ${failed.length} failed.`+(failed.length?" "+failed.slice(0,10).join(" | "):"");
        showInventoryMessage(`Catalogue import completed: ${added} new product(s) added.${failed.length?` ${failed.length} failed.`:""}`,failed.length?"error":"success");
        byId("sampleImportForm").reset();
      }catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(confirmButton,false);}
    });
    byId("sampleSearch").addEventListener("input",renderInventoryData);
    byId("sampleCatalogueTable").addEventListener("click",async e=>{const button=e.target.closest("[data-save-minimum]");if(!button)return;const id=button.dataset.saveMinimum;const input=byId("sampleCatalogueTable").querySelector(`[data-minimum-value="${id}"]`);setButtonBusy(button,true);try{const {error}=await supabaseClient.rpc("admin_set_sample_minimum",{p_product_id:id,p_minimum:Number(input.value)});if(error)throw error;await loadInventoryData();showInventoryMessage("Minimum stock level updated.");}catch(err){showInventoryMessage(err.message,"error");}finally{setButtonBusy(button,false);}});

