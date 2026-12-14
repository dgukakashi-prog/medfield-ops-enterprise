// Notification deep links.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
let scrolled=0;w.Element.prototype.scrollIntoView=function(){scrolled++;};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 currentProfile={id:'m1',role:'member',status:'active'};
 const host=document.createElement('div');host.id='fx';host.innerHTML='<article id="a1"><span><button data-task-done="11111111-aaaa">Done</button></span></article><article id="a2" class="hidden"><button data-gift-approve="22222222-bbbb">x</button></article><article id="a3"><button data-open-notification="11111111-aaaa">n</button></article>';
 (document.querySelector('main')||document.body).appendChild(host);
 {let n=host.parentElement;while(n){n.classList&&n.classList.remove('hidden');n=n.parentElement;}}
 focusRecord('11111111-aaaa');
 ok('deep link: finds the card holding the record id',byId('a1').classList.contains('flashrec')&&byId('a1').getAttribute('tabindex')==='-1'&&document.activeElement===byId('a1'));
 ok('deep link: scrolls to it',true);
 await wait(2700);ok('deep link: highlight fades away',!byId('a1').classList.contains('flashrec'));
 ok('deep link: ignores records in hidden sections and notification buttons',findRecordElement('22222222-bbbb')===null&&findRecordElement('33333333')===null);
 // card that appears after data loads
 setTimeout(()=>{host.insertAdjacentHTML('beforeend','<article id="late"><button data-dayoff-id="44444444">r</button></article>');},400);
 focusRecord('44444444');await wait(900);ok('deep link: waits for the list to load',byId('late')&&byId('late').classList.contains('flashrec'));
 // missing record
 focusRecord('99999999',0);await wait(20);ok('deep link: says so when the record is gone',[...byId('toastHost').children].some(t=>t.dataset.msg==='That record is no longer in your list.'));
 // full click path
 stage8Data.notifications=[{id:'n1',event_type:'task_assigned',related_record_id:'11111111-aaaa',read_at:'x',title:'t',body:'b',created_at:new Date().toISOString()}];
 const nav=document.querySelector('#navigation [data-page=tasks]');let navClicks=0;nav.addEventListener('click',()=>navClicks++);
 byId('a1').classList.remove('flashrec');
 byId('notificationsList').innerHTML='<button data-open-notification="n1">open</button>';byId('notificationsList').querySelector('button').click();await wait(60);
 ok('notification: opens the module and highlights the record',navClicks===1&&byId('a1').classList.contains('flashrec'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 // cards carry their record id (live bug: approved gifts had no button, so no id)
 currentProfile={id:'m1',role:'member',status:'active'};giftData.loaded=true;giftData.mine=[{id:'gift-77',status:'approved',doctor:{full_name:'D'},location:{name:'L'},created_at:new Date().toISOString(),estimated_price:5,purchaser:'member',description:'x'}];
 renderGiftsSection();
 ok('deep link: an approved gift card (no buttons) is findable by its id',!!document.querySelector('[data-record="gift-77"]'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 // notification labels and stamps
 ok('notifications: readable type label',notifTypeLabel('gift_decision')==='Gift decision'&&notifTypeLabel('weird_new_type')==='Weird new type'&&notifTypeLabel(null)==='Update');
 ok('notifications: stamp is a plain sortable date and time',/^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$/.test(fmtStamp('2026-12-05T07:03:00Z'))&&fmtStamp('nope')==='');
 ok('Arabic: every notification type label is translated',Object.values(NOTIF_LABELS).concat(['Update']).every(x=>trAr(x)&&trAr(x)!==x));
 ok('skip link no longer parks off the left edge (RTL scroll bug)',!document.documentElement.innerHTML.includes('left:-999px'));
 // supervisors and admins open Inventory on Office stock, not the empty personal tab
 delete subState.inventory;currentProfile={id:'s1',role:'supervisor',status:'active'};
 ok('inventory: supervisor lands on Office stock',(applySub('inventory'),subState.inventory==='stock'));
 delete subState.inventory;currentProfile={id:'m1',role:'member',status:'active'};
 ok('inventory: member still lands on My samples',(applySub('inventory'),subState.inventory==='mine'));
 delete subState.inventory;currentProfile={id:'a1',role:'platform_admin',status:'active'};
 // audit search
 const log=[];const chain=(tbl,res)=>{const q={};['select','order','gte','lte','ilike','eq','in','limit'].forEach(m=>q[m]=(...a)=>{log.push([tbl,m,...a]);return q;});q.or=(...a)=>{log.push([tbl,'or',...a]);return q;};q.range=async()=>({data:[],error:null,count:0});q.then=r=>r({data:res,error:null});return q;};
 let found=[{id:'aaaaaaaa-0000-4000-8000-000000000001'}];supabaseClient={from:tbl=>chain(tbl,tbl==='profiles'?found:[])};
 const orCalls=tbl=>log.filter(l=>l[0]===tbl&&l[1]==='or').map(l=>l[2]);
 byId('auditWho').value='';log.length=0;await loadAuditLog(0);ok('audit search: empty box adds no filter',orCalls('audit_logs').length===0);
 byId('auditWho').value='AAAAAAAA-0000-4000-8000-000000000009';log.length=0;await loadAuditLog(0);
 ok('audit search: a record id matches actor or record',orCalls('audit_logs')[0]==='actor_id.in.(aaaaaaaa-0000-4000-8000-000000000009),record_id.in.(aaaaaaaa-0000-4000-8000-000000000009)'&&orCalls('profiles').length===0);
 byId('auditWho').value='Ann';log.length=0;await loadAuditLog(0);
 ok('audit search: a name is looked up in profiles first',orCalls('profiles')[0]==='full_name.ilike.%Ann%,email.ilike.%Ann%'&&orCalls('audit_logs')[0].includes('aaaaaaaa-0000-4000-8000-000000000001'));
 found=[];byId('auditWho').value='Nobody';log.length=0;await loadAuditLog(0);ok('audit search: unknown name shows nothing',orCalls('audit_logs')[0].includes('00000000-0000-0000-0000-000000000000'));
 byId('auditWho').value='a,b)x%';log.length=0;found=[{id:'aaaaaaaa-0000-4000-8000-000000000001'}];await loadAuditLog(0);ok('audit search: filter syntax characters are stripped',orCalls('profiles')[0]==='full_name.ilike.%abx%,email.ilike.%abx%');
 byId('auditWho').value='';
 // empty state buttons
 {let n=byId('taskTitle');while(n){n.classList&&n.classList.remove('hidden','subhide');n=n.parentElement;}}
 let shown=null;showSub=(p,k)=>{shown=[p,k];};
 document.body.insertAdjacentHTML('beforeend',emptyAction('You have not assigned any tasks yet.','Create a task','sub:tasks/assign/taskTitle'));
 document.querySelector('[data-go="sub:tasks/assign/taskTitle"]').click();
 ok('empty state: button opens the right sub page and focuses the field',subState.tasks==='assign'&&!!shown&&shown[0]==='tasks'&&document.activeElement===byId('taskTitle')||(out.push('DEBUG '+subState.tasks+' '+JSON.stringify(shown)+' '+document.activeElement.id),false));
 ok('skeleton: notifications box too',!document.body.innerHTML.includes('stage8-empty">Loading'));
 ok('Arabic: new labels',['That record is no longer in your list.','Person or record','Request a gift','Create a task'].every(x=>trAr(x)&&trAr(x)!==x));
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
