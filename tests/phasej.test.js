// Phase J: quick fixes, supervisor tracking, coverage priorities, weekly summary, push/telegram, 2FA.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync("index.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 ok('low stock: only when a minimum is set',isLowStock(0,0)===false&&isLowStock(3,5)===true&&isLowStock(6,5)===false&&isLowStock(5,5)===true);
 auditNames=new Map([['744e8bae-dd98-4199-9cc2-cea46e2851c2','Dr Test']]);
 ok('audit: ids show names, unknown ids are shortened',fmtAuditVal('744e8bae-dd98-4199-9cc2-cea46e2851c2')==='Dr Test'&&fmtAuditVal('28d82b1e-49d6-4b00-b465-effc79dbd389')==='28d82b1e…');
 ok('audit: arrays of ids are readable',fmtAuditVal(['744e8bae-dd98-4199-9cc2-cea46e2851c2']).includes('Dr Test'));
 ok('registration hint: separate text for supervisors',!!byId('regSupHint')&&!!byId('regAdminHint'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 renderTeamToday({target:12,members:[
  {member_id:'a',name:'Amal',team:'Team 1',report_status:'submitted',doctors:12,pharmacies:1,day_off:false,reminded:false},
  {member_id:'b',name:'Bassam',team:'Team 1',report_status:'open',doctors:3,pharmacies:0,day_off:false,reminded:true},
  {member_id:'c',name:'Carla',team:'Team 1',report_status:null,doctors:0,pharmacies:0,day_off:false,reminded:false},
  {member_id:'d',name:'Dana',team:'Team 1',report_status:null,doctors:0,pharmacies:0,day_off:true,reminded:false}]});
 const rowsT=[...byId('teamTodayList').querySelectorAll('tbody tr')].map(r=>r.dataset.record);
 ok('team today: not started first, then in progress, submitted, day off',rowsT.join('')==='cbad');
 ok('team today: summary counts submitted among active members',byId('teamTodaySummary').textContent==='1 of 3 submitted · 1 on leave');
 ok('team today: remind button only for members who still owe a report',byId('teamTodayList').querySelectorAll('[data-remind-member]').length===2&&!byId('teamTodayList').querySelector('tr[data-record="a"] button')&&!byId('teamTodayList').querySelector('tr[data-record="d"] button'));
 ok('team today: progress against the 12 target',byId('teamTodayList').textContent.includes('3 / 12'));
 let remindArgs=null,rpcCalls=[];
 supabaseClient={rpc:async(n,a)=>{rpcCalls.push(n);if(n==='remind_member_report'){remindArgs=a;return {data:{sent:true},error:null};}if(n==='team_today_status')return {data:{target:12,members:[]},error:null};return {data:null,error:null};}};
 byId('teamTodayList').innerHTML='<button data-remind-member="b">Remind</button>';
 byId('teamTodayList').querySelector('button').click();await wait(30);
 ok('team today: Remind calls the server and reloads the list',remindArgs&&remindArgs.p_member_id==='b'&&rpcCalls.includes('team_today_status'));
 currentProfile={id:'m1',role:'member',status:'active'};await loadTeamToday();
 ok('team today: hidden for members',byId('teamTodaySection').classList.contains('hidden'));
 ok('Arabic: team today strings',["Today's team","Not started","Remind","Reminder sent."].every(x=>trAr(x)&&trAr(x)!==x)&&trAr('1 of 3 submitted')==='1 من 3 أرسلوا التقرير');
 const cov=[{name:'Zed',classification:'B',last_any:'2026-11-01'},{name:'Amr',classification:'A+',last_any:'2026-11-20'},{name:'Bob',classification:'A+',last_any:null},{name:'Cy',classification:null,last_any:null},{name:'Dee',classification:'A',last_any:'2026-10-01'},{name:'Eli',classification:'A+',last_any:'2026-11-05'}];
 ok('coverage priority: class first, never visited and oldest first, unknown class last',sortCoverageRows(cov,'priority','2026-12-05').map(r=>r.name).join()==='Bob,Eli,Amr,Dee,Zed,Cy');
 ok('coverage name order',sortCoverageRows(cov,'name').map(r=>r.name).join()==='Amr,Bob,Cy,Dee,Eli,Zed');
 ok('coverage: days since last visit',daysSince('2026-12-01','2026-12-05')===4&&daysSince(null,'2026-12-05')===null);
 coverageData=[{t:{label:'Team 1'},d:{total:3,covered:0,missed:3,from:'2026-11-30',to:'2026-12-06',rows:[{name:'Zed',classification:'B',last_any:null,visits:0,locations:'L',specialty:'S'},{name:'Amr',classification:'A+',last_any:null,visits:0,locations:'L',specialty:'S'}]}}];
 byId('cvShow').innerHTML='<option value="missed">m</option>';byId('cvSort').value='priority';renderCoverage();
 ok('coverage table: priority order and Days since column',byId('cvResults').querySelectorAll('tbody tr')[0].textContent.startsWith('Amr')&&byId('cvResults').textContent.includes('Days since')&&byId('cvResults').textContent.includes('Never'));
 ok('Arabic: coverage order strings',['Order','Days since','Never'].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 renderWeeklySummary({members:[{name:'Amal',team:'T1',doctor_visits:10,pharmacy_visits:2,doctors_covered:5,doctors_in_scope:20,samples_used:7,reports_submitted:5,reports_late:1,day_offs:1},{name:'Bassam',team:'T1',doctor_visits:4,pharmacy_visits:0,doctors_covered:2,doctors_in_scope:0,samples_used:0,reports_submitted:2,reports_late:0,day_offs:0}]});
 const wkRows=[...byId('wkTable').querySelectorAll('tbody tr')].map(r=>[...r.children].map(c=>c.textContent));
 ok('weekly summary: rows, coverage percent and no divide by zero',wkRows[0][5]==='25%'&&wkRows[1][5]==='—'&&wkRows[0][4]==='5 / 20');
 ok('weekly summary: totals row sums the members',wkRows[2][0]==='Total'&&wkRows[2][2]==='14'&&wkRows[2][6]==='7'&&wkRows[2][9]==='1');
 ok('weekly summary: export bar present with Excel and PDF buttons',!!document.querySelector('[data-export-for="wkTable"] [data-export="xlsx"]')&&!!document.querySelector('[data-export-for="wkTable"] [data-export="print"],[data-export-for="wkTable"] [data-export="pdf"]'));
 ok('Arabic: weekly summary strings',['Weekly team summary','Show summary','Samples used','Days off'].every(x=>trAr(x)&&trAr(x)!==x));
 ok('channels panel present with push and telegram controls',!!byId('pushToggleButton')&&!!byId('tgLinkButton')&&!!byId('tgUnlinkButton'));
 ok('push key converts to 65 bytes',b64ToBytes(VAPID_PUBLIC).length===65);
 ok('push unsupported in plain test browser',pushSupported()===false);
 ok('Arabic: channel strings',['Notification channels','Link Telegram','Turn on alerts','Telegram is linked.'].every(x=>trAr(x)&&trAr(x)!==x));
 let mfaCalls=[];
 supabaseClient={auth:{signOut:async()=>{mfaCalls.push('signout');},mfa:{
  getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:'aal2'},error:null}),
  listFactors:async()=>({data:{totp:[{id:'f1',status:'verified'}],all:[{id:'f1',status:'verified'}]},error:null}),
  challenge:async()=>({data:{id:'c1'},error:null}),
  verify:async o=>{mfaCalls.push('verify:'+o.code);return o.code==='123456'?{data:{},error:null}:{data:null,error:{message:'bad'}};}}}};
 await mfaGate({role:'member'});
 ok('two-step: members are never asked for a code',mfaCalls.length===0&&!document.querySelector('dialog'));
 const gate=mfaGate({role:'supervisor'});await wait(40);
 const mdlg=document.querySelector('dialog');ok('two-step: supervisor with aal1 gets the code dialog',!!mdlg&&!!mdlg.querySelector('#mfaCode'));
 mdlg.querySelector('#mfaCode').value='000000';mdlg.querySelector('form').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(40);
 ok('two-step: wrong code keeps the dialog open with a message',!!document.querySelector('dialog')&&document.querySelector('#mfaErr').textContent.length>0);
 document.querySelector('#mfaCode').value='12 34 56';document.querySelector('dialog form').dispatchEvent(new window.Event('submit',{cancelable:true}));await gate;
 ok('two-step: correct code lets the person in',mfaCalls.includes('verify:123456')&&!document.querySelector('dialog'));
 supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:'aal2',nextLevel:'aal2'},error:null});mfaCalls=[];
 await mfaGate({role:'platform_admin'});ok('two-step: already verified session is not asked again',!document.querySelector('dialog')&&mfaCalls.length===0);
 supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:'aal1',nextLevel:'aal1'},error:null});
 await mfaGate({role:'platform_admin'});ok('two-step: no factor means no prompt',!document.querySelector('dialog'));
 const g2=(supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel=async()=>({data:{currentLevel:'aal1',nextLevel:'aal2'},error:null}),mfaGate({role:'supervisor'}));await wait(40);
 document.querySelector('dialog [data-cancel]').click();let cancelled=false;try{await g2;}catch(e){cancelled=/cancelled/.test(e.message);}
 ok('two-step: cancelling signs out and stops sign-in',cancelled&&mfaCalls.includes('signout'));
 ok('two-step panel present; Arabic strings',!!byId('mfaPanel')&&['Two-step sign-in','Verify','Turn on'].every(x=>trAr(x)&&trAr(x)!==x));
 // @@TESTS@@
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
