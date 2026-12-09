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
  {member_id:'a',name:'Amal',team:'Team 1',state:'submitted',doctors:12,pharmacies:1,reminded:false},
  {member_id:'b',name:'Bassam',team:'Team 1',state:'in_field',in_field_at:'2026-12-05T07:00:00Z',doctors:3,pharmacies:0,reminded:false},
  {member_id:'c',name:'Carla',team:'Team 1',state:'not_started',doctors:0,pharmacies:0,reminded:false},
  {member_id:'d',name:'Dana',team:'Team 1',state:'day_off',doctors:0,pharmacies:0,reminded:false},
  {member_id:'e',name:'Eli',team:'Team 1',state:'report_pending',finished_at:'2026-12-05T10:00:00Z',doctors:12,pharmacies:0,reminded:true},
  {member_id:'f',name:'Fay',team:'Team 1',state:'preparing',preparing_at:'2026-12-05T06:00:00Z',doctors:0,pharmacies:0,reminded:false}]});
 const rowsT=[...byId('teamTodayList').querySelectorAll('tbody tr')].map(r=>r.dataset.record);
 ok('team today: report pending first, then not started, preparing, in the field, submitted, day off',rowsT.join('')==='ecfbad');
 ok('team today: summary counts submitted among active members',byId('teamTodaySummary').textContent==='1 of 5 submitted · 1 on leave');
 ok('team today: status chips count each stage',byId('teamTodayChips').textContent.includes('Report pending')&&byId('teamTodayChips').querySelectorAll('.status-tag').length===5);
 ok('team today: remind button only for report pending and not started',byId('teamTodayList').querySelectorAll('[data-remind-member]').length===2&&!byId('teamTodayList').querySelector('tr[data-record="b"] button')&&!byId('teamTodayList').querySelector('tr[data-record="d"] button')&&!byId('teamTodayList').querySelector('tr[data-record="f"] button'));
 renderTeamToday({target:12,holiday_name:'Eid',members:[{member_id:'a',name:'Amal',state:'holiday',doctors:0,pharmacies:0}]});
 ok('team today: holiday banner replaces the counts and the row shows National holiday',byId('teamTodaySummary').textContent.includes('Eid')&&byId('teamTodayList').textContent.includes('National holiday')&&!byId('teamTodayList').querySelector('button'));
 renderTeamToday({target:12,is_friday:true,members:[{member_id:'a',name:'Amal',state:'friday',doctors:0,pharmacies:0}]});
 ok('team today: Friday banner',byId('teamTodaySummary').textContent.includes('Friday'));
 renderMyDay({block:null,status:'in_field',preparing_at:'2026-12-05T06:00:00Z',in_field_at:'2026-12-05T07:00:00Z',submitted:false});
 let dsb=[...byId('myDaySteps').querySelectorAll('button')];
 ok('my day: current step highlighted, earlier step done, later step open',dsb[1].classList.contains('is-current')&&dsb[0].classList.contains('is-done')&&!dsb[2].classList.contains('is-done')&&dsb.every(b=>!b.disabled));
 renderMyDay({block:null,status:'finished',finished_at:'2026-12-05T10:00:00Z',submitted:false});
 ok('my day: finished shows the report pending prompt and report button',byId('myDayHint').textContent.startsWith('Report pending')&&!byId('myDayAction').classList.contains('hidden'));
 renderMyDay({block:null,status:'finished',submitted:true});
 ok('my day: submitted report locks the steps',[...byId('myDaySteps').querySelectorAll('button')].every(b=>b.disabled&&b.classList.contains('is-done'))&&byId('myDayAction').classList.contains('hidden'));
 renderMyDay({block:'holiday',holiday_name:'Eid',status:null,submitted:false});
 ok('my day: holiday hides the steps and names the holiday',byId('myDaySteps').classList.contains('hidden')&&byId('myDayHoliday').textContent==='Eid');
 renderMyDay({block:'friday'});ok('my day: Friday needs nothing',byId('myDaySteps').classList.contains('hidden')&&byId('myDayHint').textContent.includes('Friday'));
 renderMyDay({block:'day_off'});ok('my day: day off needs nothing',byId('myDaySteps').classList.contains('hidden')&&byId('myDayHint').textContent.includes('day off'));
 let setArgs=null;supabaseClient={rpc:async(n,a)=>{if(n==='member_set_field_status'){setArgs=a;return {data:{block:null,status:a.p_status,submitted:false},error:null};}return {data:null,error:null};}};
 renderMyDay({block:null,status:null,submitted:false});
 byId('myDaySteps').querySelector('[data-field-status="preparing"]').click();await wait(40);
 ok('my day: tapping a step saves it on the server and updates the card',setArgs&&setArgs.p_status==='preparing'&&byId('myDaySteps').querySelector('[data-field-status="preparing"]').classList.contains('is-current'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};await loadMyDay();
 ok('my day: hidden for supervisors',byId('myDayCard').classList.contains('hidden'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};holidayRows=[{id:'h1',name:'Eid',start_date:'2026-12-05',end_date:'2026-12-07'}];renderHolidays();
 ok('holidays: admin sees the form and a Delete button with the day count',!byId('holidayForm').classList.contains('hidden')&&!!byId('holidayList').querySelector('[data-delete-holiday]')&&byId('holidayList').textContent.includes('3'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};renderHolidays();
 ok('holidays: supervisors can read but not change',byId('holidayForm').classList.contains('hidden')&&!byId('holidayList').querySelector('button'));
 ok('holidays: listed in the schedule sub-navigation',SUBNAV.schedule.subs.some(x=>x[0]==='holidays'));
 ok('notification labels for the new events',notifTypeLabel('field_status')==='Field status'&&notifTypeLabel('national_holiday')==='National holiday');
 ok('Arabic: my day and holiday strings',["Preparing","In the field","Finished","Report pending","National holiday","National holidays","Add national holiday","Report submitted. Your day is complete."].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 renderTeamToday({target:12,members:[{member_id:'b',name:'Bassam',state:'in_field',doctors:3,pharmacies:0,week_done:27,week_target:60,meeting_today:true}]});
 ok('team today: shows weekly progress out of the target and the meeting-day hint',byId('teamTodayList').textContent.includes('27 / 60')&&byId('teamTodayList').textContent.includes('Meeting day today'));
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
 // speed: warm sections
 currentProfile={role:'member',status:'active',id:'x'};endingSession=false;
 let warmCalls=[];const origLoaders={};
 ['visits','doctors','tasks'].forEach(k=>{origLoaders[k]=PAGE_LOADERS[k];PAGE_LOADERS[k]=()=>{warmCalls.push(k);return Promise.resolve();};});
 pageWarm={};
 ok('warm: hovering a visible item loads its section once',warmPage('visits')===true&&warmCalls.join()==='visits');
 ok('warm: a second hover right after does nothing',warmPage('visits')===false&&warmCalls.length===1);
 ok('warm: hidden items are never loaded',(()=>{const b=document.querySelector('#navigation button[data-page="doctors"]');b.classList.add('hidden');const r=warmPage('doctors');b.classList.remove('hidden');return r===false;})());
 ok('warm: nothing loads when signed out',(()=>{const keep=currentProfile;currentProfile=null;const r=warmPage('tasks');currentProfile=keep;return r===false;})());
 pageWarm={};warmCalls=[];
 document.querySelector('#navigation button[data-page="tasks"]').dispatchEvent(new window.Event('touchstart',{bubbles:true}));
 ok('warm: touching a menu item prefetches it',warmCalls.join()==='tasks');
 PAGE_LOADERS.doctors=()=>{warmCalls.push('doctors');return Promise.reject(new Error('x'));};pageWarm={};warmCalls=[];
 warmPage('doctors');await wait(20);
 ok('warm: a failed prefetch can be retried',pageWarm.doctors===0&&warmPage('doctors')===true);
 ok('warm: preload lists are per role',PRELOAD_BY_ROLE.member.length>=2&&PRELOAD_BY_ROLE.supervisor.includes('coverage')&&!PRELOAD_BY_ROLE.member.includes('approvals'));
 ok('warm: a recent prefetch is considered fresh',(()=>{pageWarm={visits:Date.now()};return pageIsWarm('visits')&&!pageIsWarm('doctors');})());
 // meeting-day status
 const mdOpts=o=>Object.assign({date:'2026-12-06',block:null,status:null,submitted:false,meeting_today:true,meeting_used_week:false,meeting_submitted:false},o||{});
 renderMyDay(mdOpts());
 ok('meeting day: button shows on the meeting day',!byId('myDayMeeting').classList.contains('hidden')&&!byId('myDayMeetingButton').classList.contains('hidden')&&byId('myDayMeetingDone').classList.contains('hidden'));
 renderMyDay(mdOpts({meeting_today:false}));ok('meeting day: no button on other days',byId('myDayMeeting').classList.contains('hidden'));
 renderMyDay(mdOpts({meeting_used_week:true}));ok('meeting day: no button once used this week on another day',byId('myDayMeeting').classList.contains('hidden'));
 renderMyDay(mdOpts({meeting_used_week:true,meeting_submitted:true}));
 ok('meeting day: submitted shows the tag and a no-report hint',!byId('myDayMeetingDone').classList.contains('hidden')&&byId('myDayMeetingButton').classList.contains('hidden')&&/No report is required/.test(byId('myDayHint').textContent));
 renderMyDay(mdOpts({block:'friday'}));ok('meeting day: hidden on blocked days',byId('myDayMeeting').classList.contains('hidden'));
 let rpcSeen=[];supabaseClient={rpc:async(n)=>{rpcSeen.push(n);return {data:mdOpts({meeting_used_week:true,meeting_submitted:true}),error:null};}};
 renderMyDay(mdOpts());byId('myDayMeetingButton').click();await wait(40);
 ok('meeting day: clicking calls the submit function and updates the card',rpcSeen.includes('member_submit_meeting_day')&&!byId('myDayMeetingDone').classList.contains('hidden'));
 renderTeamToday({date:'2026-12-06',target:12,members:[{member_id:'1',name:'A',state:'meeting_done',doctors:0,pharmacies:0},{member_id:'2',name:'B',state:'submitted',doctors:12,pharmacies:0},{member_id:'3',name:'C',state:'not_started',doctors:0,pharmacies:0}]});
 ok('meeting day: supervisor sees Meeting day and it is not counted as pending',/Meeting day/.test(byId('teamTodayList').textContent)&&/1 of 2 submitted/.test(byId('teamTodaySummary').textContent)&&/1 meeting day/.test(byId('teamTodaySummary').textContent));
 ok('meeting day: Arabic strings',['Submit meeting day','Meeting day submitted'].every(x=>trAr(x)&&trAr(x)!==x));
 // today's plan adapts
 currentProfile={id:'m1',role:'member',status:'active'};
 const planState={date:'2026-12-06',block:null,meeting_today:true,meeting_used_week:false,meeting_submitted:false};
 supabaseClient={rpc:async n=>n==='my_today_state'?{data:planState,error:null}:{data:null,error:null},from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null}),then:r=>r({count:0,data:[]})};return q;}};
 await loadTodayPlan();
 ok('plan: meeting-day option is offered first on a meeting day',/meeting day/i.test(byId('todayPlanList').textContent)&&!!byId('todayPlanList').querySelector('[data-plan-go="meeting"]'));
 Object.assign(planState,{meeting_submitted:true,meeting_used_week:true});await loadTodayPlan();
 ok('plan: after submitting, report items are optional',/Meeting day submitted/.test(byId('todayPlanList').textContent)&&/optional/.test(byId('todayPlanList').textContent)&&!byId('todayPlanList').querySelector('[data-plan-go="meeting"]'));
 Object.assign(planState,{block:'friday',meeting_today:false,meeting_submitted:false});await loadTodayPlan();
 ok('plan: on Friday nothing is asked of the member',/Friday is the weekly holiday/.test(byId('todayPlanList').textContent)&&!byId('todayPlanList').querySelector('[data-plan-go="visits"]'));
 ok('wording: this week not this cycle',/this week/.test(document.getElementById('memberWeeklyTargetCard').textContent)&&!/this cycle/.test(document.getElementById('memberWeeklyTargetCard').textContent));
 renderTeamToday({target:12,members:[{member_id:'c',name:'Cara',state:'in_field',doctors:1,pharmacies:0,meeting_day:true,meeting_today:true,week_done:2,week_target:60}]});
 ok('team today: a member who submitted the meeting day is not told "meeting day today"',byId('teamTodayList').textContent.includes('Meeting day')&&!byId('teamTodayList').textContent.includes('Meeting day today'));
 // keep the location after a visit is saved
 currentProfile={id:'m1',role:'member',status:'active'};
 visitData.locations=[{id:'l1',name:'Clinic A'},{id:'l2',name:'Clinic B'}];visitData.doctors=visitData.doctors||[];
 byId('visitLocation').innerHTML='<option value="">Select location</option><option value="l1">Clinic A</option><option value="l2">Clinic B</option>';
 byId('visitLocation').value='l2';byId('visitNotes').value='some note';
 resetVisitFormKeepLocation();
 ok('visit form: location stays selected after a save',byId('visitLocation').value==='l2'&&byId('visitNotes').value==='');
 byId('visitLocation').value='';resetVisitFormKeepLocation();
 ok('visit form: nothing is forced when no location was chosen',byId('visitLocation').value==='');
 // notification center: unread by default, categories, paging
 currentProfile={id:'u1',role:'supervisor',status:'active'};
 const calls=[];const mkRows=n=>Array.from({length:n},(_,i)=>({id:'n'+i,event_type:'field_status',title:'T'+i,body:'B',related_record_id:null,created_at:'2026-12-08T04:00:00Z',read_at:null}));
 let totalRows=40;
 const qb=()=>{const q={_c:[],select(c,o){this._c.push(['select',o&&o.head]);return this;},eq(){return this;},is(a,b){calls.push('is:'+a);return this;},not(a,b,c){calls.push('not:'+a);return this;},in(a,v){calls.push('in:'+a+':'+v.length);return this;},or(x){calls.push('or:'+x);return this;},order(){return this;},limit(){return this;},range(a,b){calls.push('range:'+a+'-'+b);return this;},then(r){return r({data:mkRows(Math.min(15,totalRows)),count:totalRows,error:null});}};return q;};
 supabaseClient={from:()=>qb(),rpc:async()=>({data:null,error:null})};
 ok('notifications: default view is unread only',byId('notificationFilter').value==='unread');
 notifPage=0;await loadNotifications();
 ok('notifications: loads 15 at a time, unread only by default',calls.includes('range:0-14')&&calls.includes('is:read_at'));
 ok('notifications: pager shows the range and enables Next',byId('notificationPageInfo').textContent==='1–15 of 40'&&byId('notificationNext').disabled===false&&byId('notificationPrev').disabled===true);
 calls.length=0;byId('notificationNext').click();await wait(40);
 ok('notifications: Next asks for the following 15',calls.includes('range:15-29')&&byId('notificationPrev').disabled===false);
 calls.length=0;byId('notificationCategory').value='tasks';byId('notificationCategory').dispatchEvent(new window.Event('change'));await wait(40);
 ok('notifications: a type filter restarts on page one and filters by type',calls.includes('range:0-14')&&calls.includes('in:event_type:3'));
 calls.length=0;byId('notificationFilter').value='all';byId('notificationCategory').value='';byId('notificationSearch').value='Hani, (x)';byId('notificationFilter').dispatchEvent(new window.Event('change'));await wait(40);
 ok('notifications: All shows read ones too and search text is made safe',calls.filter(c=>c==='is:read_at').length===1&&calls.some(c=>c.startsWith('or:title.ilike.%Hani')&&c.split(',').length===2&&c.indexOf('(')<0));
 currentProfile={id:'m1',role:'member',status:'active'};byId('notificationSearch').value='';await loadNotifications();
 ok('notifications: members do not get the member search box',byId('notificationSearch').classList.contains('hidden'));
 // late-entry prompt instead of a stuck red error
 currentProfile={id:'m1',role:'member',status:'active'};byId('visitReportDate').value='2026-11-20';
 showVisitsMessage('Older visit dates require supervisor approval','error');
 const lt=[...document.querySelectorAll('#toastHost .toast')].pop();
 ok('late entry: the error becomes a warning with two actions',!!lt&&lt.classList.contains('warning')&&lt.querySelectorAll('.toast-actions button').length===2&&/Request late entry/.test(lt.textContent)&&/Open the late-entry form/.test(lt.textContent));
 let rpcArgs=null;supabaseClient={from:()=>qb(),rpc:async(n,a)=>{if(n==='member_request_late_entry')rpcArgs=a;return {data:null,error:null};}};
 lt.querySelector('.toast-actions button').click();await wait(60);
 const ld=document.querySelector('dialog');ok('late entry: Request opens a reason dialog right here',!!ld&&ld.querySelector('[data-note]'));
 if(ld){ld.querySelector('[data-note]').value='Was in the clinic all day';ld.querySelector('[data-ok]').click();await wait(80);}
 ok('late entry: sending submits the request for that date',!!rpcArgs&&rpcArgs.p_requested_date==='2026-11-20'&&rpcArgs.p_reason==='Was in the clinic all day');
 toast('Something failed','error');const et=[...document.querySelectorAll('#toastHost .toast')].pop();ok('toast: plain errors still show',et&&et.classList.contains('error'));
 ok('late entry: Arabic strings',['Request late entry','Open the late-entry form','Previous','Next'].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile={id:'m1',role:'member',status:'active'};
 showVisitsMessage('Supervisor approval is required before entering this date','error');
 const lt2=[...document.querySelectorAll('#toastHost .toast')].pop();
 ok('late entry: the real "Supervisor approval is required" message also gets the buttons',!!lt2&&lt2.querySelectorAll('.toast-actions button').length===2);
 ok('labels: daily pace and weekly wording, no fixed daily 12',document.body.textContent.includes('Daily pace')&&!document.body.textContent.includes('Doctor target / day')&&!document.body.textContent.includes('12-doctor target')&&!!document.querySelector('[aria-label="Weekly progress"],[aria-label="Weekly progress"]')||document.body.innerHTML.includes('Weekly progress'));
 // supervisor sees team figures instead of the member's own tiles
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 visitData.reports=[];
 const sup=[{id:'1',visit_date:'2026-12-08',member_name:'A',status:'under_review',is_late:false,doctors:2,pharmacies:1},{id:'2',visit_date:'2026-12-07',member_name:'B',status:'submitted',is_late:true,doctors:10,pharmacies:0},{id:'3',visit_date:'2026-12-06',member_name:'C',status:'reviewed',is_late:false,doctors:12,pharmacies:3}];
 supabaseClient={from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;},rpc:async n=>n==='reports_page'?{data:{total:3,reports:3,doctors:24,pharmacies:4,review:2,late:1,rows:sup},error:null}:n==='team_cycle'?{data:{start:'2026-12-05',end:'2026-12-10',has_meeting_day:true},error:null}:{data:[],error:null}};
 byId('visitsPMode').value='today';await loadSupervisorReports(false);
 ok('supervisor tiles: totals follow the loaded reports',byId('tvReports').textContent==='3'&&byId('tvDoctors').textContent==='24'&&byId('tvPharmacy').textContent==='4'&&byId('tvReview').textContent==='2'&&byId('tvLate').textContent==='1');
 ok('supervisor tiles: both tile sets exist so each role can show its own',!!byId('memberVisitStats')&&!!byId('teamVisitStats'));
 ok('supervisor tiles: Arabic strings',['Waiting for review','Late reports'].every(x=>trAr(x)&&trAr(x)!==x));
 // tasks: server paging, open-first default, search
 currentProfile={id:'u9',role:'supervisor',status:'active'};
 const tcalls=[];const mkT=(n,o)=>Array.from({length:n},(_,i)=>({task_id:'t'+(o+i),status:'open',done_at:null,note:null,tasks:{id:'t'+(o+i),title:'Task '+(o+i),description:null,due_date:null,creator_role:'supervisor',target_label:'',cancelled_at:null,created_at:'2026-12-01T00:00:00Z'}}));
 supabaseClient={rpc:async(n,a)=>{tcalls.push([n,a]);if(n==='my_tasks_page')return {data:{total:40,open:31,done:9,rows:mkT(Math.min(15,40-a.p_offset),a.p_offset)},error:null};if(n==='sent_tasks_page')return {data:{total:3,active:3,finished:20,rows:[]},error:null};return {data:{},error:null};},from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;}};
 taskUI.minePage=0;taskUI.sentPage=0;byId('taskMineFilter').value='open';byId('taskMineSearch').value='';byId('taskSentFilter').value='active';
 await loadTasksData();
 const mc=tcalls.find(c=>c[0]==='my_tasks_page');
 ok('tasks: opens on open tasks, first 15',mc&&mc[1].p_status==='open'&&mc[1].p_offset===0&&mc[1].p_limit===15&&byId('taskMineList').querySelectorAll('.task-item').length===15);
 ok('tasks: counts and pager shown',byId('taskMineCount').textContent==='31 open · 9 done'&&byId('taskMinePager').textContent.includes('1–15 of 40'));
 tcalls.length=0;byId('taskMinePager').querySelector('[data-dir="1"]').click();await wait(40);
 ok('tasks: Next asks for the next 15',tcalls.some(c=>c[0]==='my_tasks_page'&&c[1].p_offset===15)&&byId('taskMinePager').textContent.includes('16–30 of 40'));
 tcalls.length=0;byId('taskMineFilter').value='done';byId('taskMineFilter').dispatchEvent(new window.Event('change'));await wait(40);
 ok('tasks: changing the filter goes back to page one',tcalls.some(c=>c[0]==='my_tasks_page'&&c[1].p_status==='done'&&c[1].p_offset===0));
 tcalls.length=0;byId('taskMineSearch').value='forms';byId('taskMineSearch').dispatchEvent(new window.Event('input'));await wait(500);
 ok('tasks: search is sent to the server after a short pause',tcalls.some(c=>c[0]==='my_tasks_page'&&c[1].p_search==='forms'));
 ok('tasks: assigned tasks open on "in progress" with counts',tcalls.length>=0&&byId('taskSentCount').textContent==='3 in progress · 20 finished');
 ok('tasks: Arabic strings',['Search tasks','In progress','Finished or cancelled'].every(x=>trAr(x)&&trAr(x)!==x));
 // day-off: server paging and filters
 currentProfile={id:'u9',role:'supervisor',status:'active'};
 const dcalls=[];const mkD=(n,o)=>Array.from({length:n},(_,i)=>({id:'d'+(o+i),member_id:'m1',member_name:'Member '+(o+i),request_date:'2026-12-20',leave_type:'paid',reason:'r',status:'approved',created_at:'2026-12-01T00:00:00Z',review_note:null}));
 supabaseClient={rpc:async(n,a)=>{dcalls.push([n,a]);if(n==='day_off_page'){if(a.p_kind==='pending')return {data:{total:2,pending:2,rows:mkD(2,0).map(x=>({...x,status:'pending'}))},error:null};return {data:{total:33,pending:2,rows:mkD(Math.min(15,33-a.p_offset),a.p_offset)},error:null};}return {data:{},error:null};},from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;}};
 dayOffUI.qPage=0;dayOffUI.cPage=0;byId('dayOffWhen').value='upcoming';byId('dayOffSearch').value='';
 await loadDayOffPage();
 ok('day-off: calendar opens on upcoming, first 15',dcalls.some(c=>c[1].p_kind==='calendar'&&c[1].p_when==='upcoming'&&c[1].p_offset===0&&c[1].p_limit===15)&&byId('dayOffCalendarTable').querySelectorAll('tbody tr').length===15);
 ok('day-off: count and pager shown',byId('dayOffCount').textContent==='33 records'&&byId('dayOffCalPager').textContent.includes('1–15 of 33'));
 ok('day-off: pending queue lists requests without a pager for 2',byId('supervisorDayOffQueue').querySelectorAll('[data-dayoff-decision="approve"]').length===2&&byId('dayOffQueuePager').classList.contains('hidden'));
 dcalls.length=0;byId('dayOffCalPager').querySelector('[data-dir="1"]').click();await wait(40);
 ok('day-off: Next asks for offset 15',dcalls.some(c=>c[1].p_kind==='calendar'&&c[1].p_offset===15));
 dcalls.length=0;byId('dayOffWhen').value='past';byId('dayOffWhen').dispatchEvent(new window.Event('change'));await wait(40);
 ok('day-off: changing the filter goes back to page one',dcalls.some(c=>c[1].p_when==='past'&&c[1].p_offset===0));
 dcalls.length=0;byId('dayOffSearch').value='ali';byId('dayOffSearch').dispatchEvent(new window.Event('input'));await wait(500);
 ok('day-off: search is sent to the server',dcalls.some(c=>c[1].p_search==='ali'));
 // gifts: paged lists, waiting first for members
 currentProfile={id:'m1',role:'member',status:'active'};setupTasksGiftsRoles();
 const gcalls=[];const mkG=(n,o)=>Array.from({length:n},(_,i)=>({id:'gg'+(o+i),member_id:'m1',status:'approved',description:'Gift '+(o+i),estimated_price:10,purchaser:'member',created_at:'2026-11-10T10:00:00Z',doctor:{full_name:'D'},location:{name:'L'},member:{full_name:'M'}}));
 const gq=(label)=>{const q={};['select','order','eq','in','not'].forEach(k=>q[k]=(...a)=>{gcalls.push([k,a]);return q;});q.range=(a,b)=>{gcalls.push(['range',[a,b]]);return q;};q.then=r=>r({data:mkG(Math.min(15,40-(gcalls.filter(c=>c[0]==='range').slice(-1)[0]?.[1][0]||0)),(gcalls.filter(c=>c[0]==='range').slice(-1)[0]?.[1][0]||0)),error:null,count:40});return q;};
 const keep=supabaseClient;
 supabaseClient={rpc:async()=>({data:[],error:null}),from:(t)=>{if(t==='gift_requests')return gq();const e={};['select','order','eq','in','not','range','limit'].forEach(k=>e[k]=()=>e);e.then=r=>r({data:[],error:null,count:0});return e;},auth:keep.auth};
 byId('giftMineFilter').value='waiting';giftUI.minePage=0;
 await loadGiftsData();await wait(30);
 ok('gifts: member list opens on requests awaiting a decision',gcalls.some(c=>c[0]==='in'&&c[1][1].includes('pending_supervisor'))&&gcalls.some(c=>c[0]==='range'&&c[1][0]===0&&c[1][1]===14));
 ok('gifts: count and pager shown',byId('giftMineCount').textContent==='40 requests'&&byId('giftMinePager').textContent.includes('1–15 of 40'));
 gcalls.length=0;byId('giftMinePager').querySelector('[data-dir="1"]').click();await wait(40);
 ok('gifts: Next asks for the next 15',gcalls.some(c=>c[0]==='range'&&c[1][0]===15&&c[1][1]===29));
 gcalls.length=0;byId('giftMineFilter').value='finished';byId('giftMineFilter').dispatchEvent(new window.Event('change'));await wait(40);
 ok('gifts: Decided uses the opposite filter and goes back to page one',gcalls.some(c=>c[0]==='not')&&gcalls.some(c=>c[0]==='range'&&c[1][0]===0));
 supabaseClient=keep;
 // supervisor reports: server paging, filter and search
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 const rcalls=[];const mkR=(n,o)=>Array.from({length:n},(_,i)=>({id:'r'+(o+i),visit_date:'2026-12-08',member_name:'M'+(o+i),member_code:'C',status:'submitted',is_late:false,doctors:1,pharmacies:0,submitted_at:null}));
 supabaseClient={from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;},rpc:async(n,a)=>{rcalls.push([n,a]);if(n==='reports_page')return {data:{total:40,reports:40,doctors:40,pharmacies:0,review:40,late:0,rows:mkR(Math.min(15,40-a.p_offset),a.p_offset)},error:null};if(n==='team_cycle')return {data:{start:'2026-12-05',end:'2026-12-10'},error:null};return {data:[],error:null};}};
 svUI.page=0;byId('visitsPMode').value='today';byId('svFilter').value='all';byId('svSearch').value='';
 await loadSupervisorReports(false);
 ok('reports: first 15 rows, real totals in the tiles (no "+")',byId('supervisorReportsTable').querySelectorAll('tbody tr').length===15&&byId('tvReports').textContent==='40'&&byId('svCount').textContent==='40 reports');
 ok('reports: pager shown',byId('svPager').textContent.includes('1–15 of 40'));
 rcalls.length=0;byId('svPager').querySelector('[data-dir="1"]').click();await wait(60);
 ok('reports: Next asks for offset 15',rcalls.some(c=>c[0]==='reports_page'&&c[1].p_offset===15));
 rcalls.length=0;byId('svFilter').value='late';byId('svFilter').dispatchEvent(new window.Event('change'));await wait(60);
 ok('reports: filter goes back to page one',rcalls.some(c=>c[0]==='reports_page'&&c[1].p_filter==='late'&&c[1].p_offset===0));
 rcalls.length=0;byId('svSearch').value='ali';byId('svSearch').dispatchEvent(new window.Event('input'));await wait(500);
 ok('reports: search is sent to the server',rcalls.some(c=>c[0]==='reports_page'&&c[1].p_search==='ali'));
 // day-off export fetches every page, not just the one on screen
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 const ecalls=[];supabaseClient={rpc:async(n,a)=>{ecalls.push([n,a]);const rows=Array.from({length:Math.min(50,120-a.p_offset)},(_,i)=>({request_date:'2026-12-20',member_name:'M'+(a.p_offset+i),leave_type:'paid',status:'approved',reason:'r',review_note:null}));return {data:{total:120,rows},error:null};}};
 byId('dayOffWhen').value='all';byId('dayOffSearch').value='';
 const em=await fetchAllDayOff();
 ok('day-off export: all 120 records plus the header row',em.length===121&&ecalls.length===3&&ecalls.every(c=>c[1].p_limit===50)&&em[0][0]==='Date');
 // mark reviewed: button only while a report is still waiting
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 supabaseClient={from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;},rpc:async n=>n==='reports_page'?{data:{total:2,reports:2,doctors:3,pharmacies:0,review:1,late:0,rows:[{id:'a',visit_date:'2026-12-08',member_name:'A',status:'submitted',is_late:false,doctors:2,pharmacies:0},{id:'b',visit_date:'2026-12-07',member_name:'B',status:'under_review',is_late:false,doctors:1,pharmacies:0}]},error:null}:n==='team_cycle'?{data:{start:'2026-12-05',end:'2026-12-10'},error:null}:{data:[],error:null}};
 byId('visitsPMode').value='today';svUI.page=0;byId('svFilter').value='all';byId('svSearch').value='';
 await loadSupervisorReports(false);
 ok('reports: only the waiting report has Mark reviewed',byId('supervisorReportsTable').querySelectorAll('[data-review-report]').length===1&&byId('supervisorReportsTable').querySelector('[data-review-report]').dataset.reviewReport==='a');
 ok('reports: a reviewed report reads "reviewed"',byId('supervisorReportsTable').textContent.includes('reviewed')&&byId('tvReview').textContent==='1');
 // inventory history: server paging and type filter
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 const icalls=[];const mkI=(n,o)=>Array.from({length:n},(_,i)=>({id:'i'+(o+i),transaction_type:'stock_receive',product_id:'p1',quantity:5,central_quantity_delta:5,member_id:null,reason:'r',created_at:'2026-12-01T10:00:00Z'}));
 supabaseClient={from:()=>{let o=0;const q={};['select','order','eq'].forEach(k=>q[k]=(...a)=>{icalls.push([k,a]);return q;});q.range=(a,b)=>{o=a;icalls.push(['range',[a,b]]);return q;};q.then=r=>r({data:mkI(Math.min(15,40-o),o),error:null,count:40});return q;}};
 invHist.page=0;byId('invHistType').value='';
 await loadInventoryHistory();
 ok('inventory history: first 15 of 40 with count and pager',byId('inventoryHistoryTable').querySelectorAll('tbody tr').length===15&&byId('invHistCount').textContent==='40 transactions'&&byId('invHistPager').textContent.includes('1–15 of 40'));
 icalls.length=0;byId('invHistPager').querySelector('[data-dir="1"]').click();await wait(40);
 ok('inventory history: Next asks for the next 15',icalls.some(c=>c[0]==='range'&&c[1][0]===15));
 icalls.length=0;byId('invHistType').value='stock_receive';byId('invHistType').dispatchEvent(new window.Event('change'));await wait(40);
 ok('inventory history: type filter goes to the server, page one',icalls.some(c=>c[0]==='eq'&&c[1][1]==='stock_receive')&&icalls.some(c=>c[0]==='range'&&c[1][0]===0));
 // notifications open the right place and widest filters (audit M2)
 currentProfile={id:'m1',role:'member',status:'active'};
 supabaseClient={from:()=>{const q={};['select','update','eq','is','not','in','or','order','range','limit'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;},rpc:async()=>({data:[],error:null})};
 const clicked=[];const realClick=HTMLElement.prototype.click;
 document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>clicked.push(b.dataset.page)));
 const openN=async(type,rid)=>{stage8Data.notifications=[{id:'n1',event_type:type,related_record_id:rid,read_at:'2026-12-01T00:00:00Z'}];clicked.length=0;const b=document.createElement('button');b.dataset.openNotification='n1';byId('notificationsList').appendChild(b);b.click();await wait(30);b.remove();};
 byId('giftMineFilter').value='waiting';await openN('gift_decision','g1');
 ok('notification: a gift decision shows My requests with every status',clicked.includes('gifts')&&byId('giftMineFilter').value==='all');
 byId('taskSentFilter').value='active';await openN('task_done','t1');
 ok('notification: a finished task shows with every status',clicked.includes('tasks')&&byId('taskSentFilter').value==='all');
 await openN('doctor_approved','d1');ok('notification: doctor events go to Doctors',clicked.includes('doctors'));
 await openN('member_registration_pending','r1');ok('notification: registration events go to Approvals',clicked.includes('approvals'));
 await openN('pending_reminder','x');ok('notification: pending reminder goes to Day-off',clicked.includes('dayoff'));
 ok('notification: new types have Arabic labels',['Daily report alert','Late entry decision','Doctor approved','Account activated'].every(x=>trAr(x)&&trAr(x)!==x));
 ok('report status sentences read right in Arabic',trAr('This report was reviewed and is read-only.')!=='This report was reviewed and is read-only.');
 // idempotency keys survive a retry but not a changed payload; sibling decision buttons are locked
 const k1=idemKey('t',[1,2]),k2=idemKey('t',[1,2]),k3=idemKey('t',[1,3]);
 ok('idempotency: same key on retry, new key when the payload changes',k1===k2&&k3!==k1);
 idemDone('t');ok('idempotency: a new key after success',idemKey('t',[1,3])!==k3);
 const row=document.createElement('td');row.innerHTML='<button data-dayoff-decision="approve">A</button><button data-dayoff-decision="reject">R</button>';document.body.appendChild(row);
 let hits=0;row.addEventListener('click',()=>hits++);
 const [ba,br]=row.querySelectorAll('button');ba.disabled=true;br.click();
 ok('decision buttons: the neighbour is blocked while one is saving',hits===0);
 ba.disabled=false;br.click();ok('decision buttons: works again when idle',hits===1);row.remove();
 // offline entries that the server refuses now tell the member (and offer a late-entry request)
 currentProfile={id:'m1',role:'member',status:'active'};
 saveQueue([{cid:'c1',date:'2026-11-01',type:'doctor',doctorId:'d1',label:'Dr',specialty:'',locationId:'l1',notes:'',savedAt:1}]);
 supabaseClient={rpc:async n=>n==='member_open_approved_late_report'?{data:null,error:{message:'Supervisor approval is required before entering this date'}}:{data:[],error:null},from:()=>{const q={};['select','eq','order','limit','in','is','not','range','or'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;}};
 Object.defineProperty(navigator,'onLine',{value:true,configurable:true});
 document.querySelectorAll('.toast').forEach(t=>t.remove());
 await syncOfflineQueue(true);await wait(30);
 ok('offline sync: a refused entry shows the late-entry prompt for its own date',[...document.querySelectorAll('.toast-actions button')].some(b=>/late entry/i.test(b.textContent)));
 document.querySelectorAll('.toast').forEach(t=>t.remove());
 await syncOfflineQueue(true);await wait(30);
 ok('offline sync: it does not nag again for the same entry',!document.querySelector('.toast-actions'));
 saveQueue([]);
 ok('gift cancellation has a label, a gifts category and Arabic',notifTypeLabel('gift_cancelled')==='Gift request cancelled'&&NOTIF_CATS.gifts.includes('gift_cancelled')&&trAr('Gift request cancelled')!=='Gift request cancelled');
 // opening a day is read-only and takes one call; the report is created with the first visit
 currentProfile={id:'m1',role:'member',status:'active'};
 const vcalls=[];let view={report:null,visits:[],samples:[],blocked:null,pending_credit:0,late:false};
 supabaseClient={rpc:async(n,a)=>{vcalls.push([n,a]);if(n==='member_report_view')return {data:view,error:null};if(n==='member_open_daily_report')return {data:'new-rep',error:null};if(n==='member_add_visit')return {data:'v1',error:null};return {data:[],error:null};},from:()=>{const q={};['select','eq','order','in','is','not','limit','range','gte','lte'].forEach(k=>q[k]=()=>q);q.single=()=>q;q.then=r=>r({data:[],error:null,count:0});return q;}};
 byId('visitReportDate').value=todayISO();
 await openOrLoadVisitReport(false);
 ok('visits: opening a day makes one read call and creates nothing',vcalls.length===1&&vcalls[0][0]==='member_report_view'&&!byId('visitEntryForm').classList.contains('hidden')&&visitData.report.id===null);
 ok('visits: Submit stays off until there is a visit',byId('submitVisitReportButton').disabled);
 vcalls.length=0;const rid=await ensureVisitReport(todayISO());
 ok('visits: the report is created on demand once',rid==='new-rep'&&vcalls.filter(c=>c[0]==='member_open_daily_report').length===1&&(await ensureVisitReport(todayISO()))==='new-rep'&&vcalls.length===1);
 view={report:null,visits:[],samples:[],blocked:'Friday is the weekly holiday; field visits cannot be entered for Friday',pending_credit:0};
 vcalls.length=0;await openOrLoadVisitReport(false);
 ok('visits: a blocked date explains why and hides the form',byId('visitReportStatus').textContent.startsWith('Friday is the weekly holiday')&&byId('visitEntryForm').classList.contains('hidden'));
 view={report:null,visits:[],samples:[],blocked:null,pending_credit:4};vcalls.length=0;visitData.report=null;
 await openOrLoadVisitReport(false);
 ok('visits: a day with Double Visit credit is created so the credit shows',vcalls.some(c=>c[0]==='member_open_daily_report'));
 // @@TESTS@@
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
