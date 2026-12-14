// Phase A: toast notices, clean state between accounts, members never see office stock.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
w.Element.prototype.scrollIntoView=function(){};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
const toasts=()=>[...document.querySelectorAll('#toastHost .toast')];
(async()=>{try{
 await wait(20);
 ok('no inline notice bars remain',!document.querySelector('[id$="Notice"]'));
 showVisitsMessage('Daily report submitted successfully.');showVisitsMessage('Something failed','error');showDayOffMessage('Careful','warning');
 ok('toasts carry their type',toasts().map(t=>t.className).join()==='toast success,toast error,toast warning');
 showVisitsMessage('Something failed','error');
 ok('same message is not stacked twice',toasts().length===3);
 await wait(4300);
 ok('success toast disappears after about 4 seconds',!toasts().some(t=>t.classList.contains('success')));
 await wait(4000);
 ok('warning disappears later, error stays',toasts().map(t=>t.className).join()==='toast error');
 toasts()[0].querySelector('button').click();
 ok('error closes with its button',toasts().length===0);
 showVisitsMessage('<img src=x onerror=alert(1)>','error');
 ok('toast text is never parsed as HTML',!document.querySelector('#toastHost img'));
 // sign-out
 let reloads=0;reloadApp=()=>{reloads++;};
 const key='sb-'+new URL(SUPABASE_URL).hostname.split('.')[0]+'-auth-token';
 localStorage.setItem(key,'session');localStorage.setItem('medfield_offline_queue_m1','[{"cid":"1"}]');
 let signOuts=0;supabaseClient={auth:{signOut:async()=>{signOuts++;return {error:{message:'Failed to fetch'}};}}};
 currentProfile={id:'m1',role:'member',status:'active'};
 byId('email').value='a@b.c';byId('password').value='secret';
 byId('logoutButton').click();await wait(20);
 ok('sign-out reloads the page once',signOuts===1&&reloads===1);
 ok('sign-out clears the user and the login fields',currentProfile===null&&byId('password').value===''&&byId('email').value==='');
 ok('offline sign-out still removes the stored session',localStorage.getItem(key)===null);
 ok('unsent offline visits are kept',localStorage.getItem('medfield_offline_queue_m1')!==null);
 endingSession=false;currentProfile={id:'m1',role:'member'};supabaseClient={auth:{signOut:async()=>({error:null})}};
 await signOutAndReset('You have been signed out after 30 minutes of inactivity.');
 ok('inactivity reason survives the reload',sessionStorage.getItem('medfield_signin_message').includes('30 minutes'));
 // another account / signed out elsewhere
 let listener;window.__client={auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:f=>{listener=f;}}};
 window.supabase={createClient:()=>window.__client};
 await restoreSession();
 ok('reason is shown on the sign-in page after reload',byId('loginError').textContent.includes('30 minutes'));
 const fire=(e,s)=>{endingSession=false;reloads=0;listener(e,s);return reloads;};
 currentProfile=null;ok('no reload loop on the sign-in page',fire('SIGNED_OUT',null)===0&&fire('INITIAL_SESSION',null)===0);
 currentProfile={id:'m1'};ok('same user token refresh does not reload',fire('TOKEN_REFRESHED',{user:{id:'m1'}})===0);
 currentProfile={id:'m1'};ok('different account signing in reloads',fire('SIGNED_IN',{user:{id:'m2'}})===1);
 currentProfile={id:'m1'};ok('signed out elsewhere reloads',fire('SIGNED_OUT',null)===1);
 // stock visibility
 const asked=[];
 const tables={sample_products:[{id:'p1',name:'Alpha'},{id:'p2',name:'Beta'},{id:'p3',name:'Gamma'}],central_stock:[{product_id:'p1',quantity:987,minimum_quantity:5}],
  member_inventory_ledger:[{member_id:'m1',product_id:'p1',quantity_delta:5},{member_id:'m1',product_id:'p2',quantity_delta:40},{member_id:'m1',product_id:'p3',quantity_delta:2},{member_id:'m1',product_id:'p3',quantity_delta:-2}]};
 const from=t=>{asked.push(t);const q=new Proxy({},{get:(_,k)=>k==='then'?res=>res({data:tables[t]||[],error:null,count:0}):k==='range'?(a)=>({then:res=>res({data:a?[]:(tables[t]||[]),error:null})}):()=>q});return q;};
 supabaseClient={from,rpc:async()=>({data:{doctor_visits:0,pharmacy_visits:0,reports_total:0,reports_submitted:0},error:null})};
 currentProfile={id:'m1',role:'member',status:'active'};
 await loadInventoryData();
 const cat=byId('sampleCatalogueTable').textContent;
 ok('member: office stock is never requested',!asked.includes('central_stock'));
 ok('member: catalogue lists names only',cat.includes('Alpha')&&!/available|Central|Minimum|987/i.test(cat));
 ok('member: office stock card hidden',byId('invStatCentralCard').classList.contains('hidden'));
 ok('member: low stock counts own items at 5 or fewer, including run-out',byId('invStatLow').textContent==='2');
 asked.length=0;await loadDashboardData();
 ok('member dashboard: own low stock, no office stock',byId('dashLowStock').textContent==='2'&&byId('dashLowStockNote').textContent.includes('Your inventory')&&!asked.includes('central_stock'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};asked.length=0;await loadInventoryData();
 ok('admin: still sees office stock',asked.includes('central_stock')&&byId('sampleCatalogueTable').textContent.includes('987')&&!byId('invStatCentralCard').classList.contains('hidden'));
 // Arabic strings exist for the new messages
 ok('Arabic for server messages and notifications',!!trAr('This product is not available')&&!!trAr('You have an approved day off on this date')&&trAr('Sara submitted the report for 2026-12-01.').includes('Sara')&&!!trAr('Daily report needs attention'));
}catch(e){out.push('ERROR '+e.message);}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>20000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
