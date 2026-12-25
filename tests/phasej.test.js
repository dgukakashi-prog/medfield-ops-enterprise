// Phase J: quick fixes, supervisor tracking, coverage priorities, weekly summary, push/telegram, 2FA.
const {JSDOM,VirtualConsole}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.env.ZYARA_HTML||"build/index.full.html","utf8").replace(/<script[^>]*src=[^>]*><\/script>/g,"").replace(/<script>[\s\S]*<\/script>/,"");
const app=fs.readFileSync("app.js","utf8");
const dom=new JSDOM(html,{runScripts:"outside-only",url:"https://x.test/",pretendToBeVisual:true,virtualConsole:new VirtualConsole()});const w=dom.window;
w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}}})};
const test=`
const out=[];const ok=(n,c)=>out.push((c?'PASS ':'FAIL ')+n);const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{try{
 await wait(30);
 const realSend=sendErrors;sendErrors=async()=>{};// error reports have their own tests
 const realConfirm=confirmPassword,realEnsure=finEnsure;confirmPassword=async()=>true;finEnsure=async()=>true; // the password check has its own tests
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
  {member_id:'f',name:'Fay',team:'Team 1',state:'preparing',preparing_at:'2026-12-05T06:00:00Z',doctors:0,pharmacies:0,reminded:false}].map(m=>({...m,planned:1,places:[{name:'Mezzeh',n:1}]}))});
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
 ok('team today: the row keeps the meeting-day hint and leaves weekly numbers to the member details',!byId('teamTodayList').textContent.includes('27 / 60')&&byId('teamTodayList').textContent.includes('Meeting day today'));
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
 const dcalls=[];const mkD=(n,o)=>Array.from({length:n},(_,i)=>({id:'d'+(o+i),member_id:'m1',member_name:'Member '+(o+i),person_id:'m1',person:'Member '+(o+i),type:'Annual leave',type_ar:'إجازة إدارية',from:'2026-12-20',to:'2026-12-22',days:3,reason:'r',status:'approved',created:'2026-12-01',review_note:null}));
 supabaseClient={rpc:async(n,a)=>{dcalls.push([n,a]);if(n==='leave_page'){if(a.p_kind==='decide')return {data:{total:2,pending:2,rows:mkD(2,0).map(x=>({...x,status:'pending_supervisor',can_decide:true}))},error:null};return {data:{total:33,pending:2,rows:mkD(Math.min(15,33-a.p_offset),a.p_offset)},error:null};}return {data:{},error:null};},from:()=>{const q={select:()=>q,eq:()=>q,order:()=>q,then:r=>r({data:[],error:null})};return q;}};
 dayOffUI.qPage=0;dayOffUI.cPage=0;byId('dayOffWhen').value='upcoming';byId('dayOffSearch').value='';
 await loadDayOffPage();
 ok('day-off: calendar opens on upcoming, first 15',dcalls.some(c=>c[1].p_kind==='all'&&c[1].p_when==='upcoming'&&c[1].p_offset===0&&c[1].p_limit===15)&&byId('dayOffCalendarTable').querySelectorAll('tbody tr').length===15);
 ok('day-off: count and pager shown',byId('dayOffCount').textContent==='33 records'&&byId('dayOffCalPager').textContent.includes('1–15 of 33'));
 ok('day-off: pending queue lists requests without a pager for 2',byId('supervisorDayOffQueue').querySelectorAll('[data-dayoff-decision="approve"]').length===2&&byId('dayOffQueuePager').classList.contains('hidden'));
 dcalls.length=0;byId('dayOffCalPager').querySelector('[data-dir="1"]').click();await wait(40);
 ok('day-off: Next asks for offset 15',dcalls.some(c=>c[1].p_kind==='all'&&c[1].p_offset===15));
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
 const ecalls=[];supabaseClient={rpc:async(n,a)=>{ecalls.push([n,a]);const rows=Array.from({length:Math.min(50,120-a.p_offset)},(_,i)=>({from:'2026-12-20',to:'2026-12-20',days:1,person:'M'+(a.p_offset+i),type:'Annual leave',status:'approved',reason:'r',review_note:null}));return {data:{total:120,rows},error:null};}};
 byId('dayOffWhen').value='all';byId('dayOffSearch').value='';
 const em=await fetchAllDayOff();
 ok('day-off export: all 120 records plus the header row',em.length===121&&ecalls.length===3&&ecalls.every(c=>c[1].p_limit===50)&&em[0][0]==='Person'&&em[1][0]==='M0');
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
 // doctors: admin filter, edit and remove
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 const dcalls2=[];let rmResult='deleted';
 supabaseClient={rpc:async(n,a)=>{dcalls2.push([n,a]);if(n==='admin_remove_doctor')return {data:{result:rmResult},error:null};return {data:null,error:null};},from:()=>{const q={};['select','eq','order','in','is','not','limit','range'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;}};
 doctorData.classifications=[{id:'cA',name:'A',is_active:true},{id:'cX',name:'X',is_active:true}];
 doctorData.locations=[{id:'l1',name:'مجتهد',is_active:true},{id:'l2',name:'ميدان',is_active:true}];
 doctorData.doctors=[{id:'d1',full_name:'سامر حسن',specialty:'داخلية',classification_id:'cA',status:'active',notes:'keep me'},{id:'d2',full_name:'قتيبة زيادة',specialty:null,classification_id:'cX',status:'active',notes:null}];
 doctorData.doctorLocations=[{doctor_id:'d1',location_id:'l1'},{doctor_id:'d2',location_id:'l1'}];doctorData.assignments=[];
 byId('doctorSearch').value='';byId('doctorFilter').value='nospec';renderDoctorDirectory();
 ok('doctors: "Missing specialty" shows only those doctors',byId('doctorDirectoryTable').textContent.includes('قتيبة زيادة')&&!byId('doctorDirectoryTable').textContent.includes('سامر حسن'));
 byId('doctorFilter').value='cls:A';renderDoctorDirectory();
 ok('doctors: class filter',byId('doctorDirectoryTable').textContent.includes('سامر حسن')&&!byId('doctorDirectoryTable').textContent.includes('قتيبة زيادة'));
 SPECIALTIES=[{name:'قلبية',sort_order:1,is_active:true},{name:'عينية',sort_order:2,is_active:true}];renderDoctorsData();await wait(20);ok('doctors: the specialty box offers the fixed list',byId('doctorSpecialty').tagName==='SELECT'&&byId('doctorSpecialty').textContent.includes('عينية'));
 byId('doctorFilter').value='';renderDoctorDirectory();
 byId('doctorDirectoryTable').querySelector('[data-doctor-edit="d1"]').click();await wait(20);
 const dlg=document.querySelector('dialog');
 ok('doctors: edit form opens filled, notes kept',dlg&&dlg.querySelector('#edDocName').value==='سامر حسن'&&dlg.querySelector('#edDocNotes').value==='keep me'&&dlg.querySelector('#edDocClass').value==='cA');
 dlg.querySelector('#edDocSpec').value='قلبية';dlg.querySelector('[data-form]').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(40);
 const up=dcalls2.find(c=>c[0]==='admin_update_doctor');
 ok('doctors: edit saves name, specialty, class, notes and locations',up&&up[1].p_specialty==='قلبية'&&up[1].p_notes==='keep me'&&up[1].p_classification_id==='cA'&&up[1].p_location_ids.join()==='l1');
 document.querySelectorAll('dialog').forEach(x=>x.remove());
 rmResult='deactivated';doctorData.doctors=[{id:'d2',full_name:'قتيبة زيادة',specialty:null,classification_id:'cX',status:'active',notes:null}];doctorData.doctorLocations=[{doctor_id:'d2',location_id:'l1'}];doctorData.classifications=[{id:'cX',name:'X',is_active:true}];doctorData.locations=[{id:'l1',name:'مجتهد',is_active:true}];doctorData.assignments=[];renderDoctorDirectory();byId('doctorDirectoryTable').querySelector('[data-doctor-remove="d2"]').click();await wait(20);
 document.querySelector('dialog [data-ok]').click();await wait(40);
 ok('doctors: remove calls the server and explains a deactivation',dcalls2.some(c=>c[0]==='admin_remove_doctor'&&c[1].p_doctor_id==='d2')&&/set to inactive/.test(byId('doctorMessage')?.textContent||document.body.textContent));
 // doctors: supervisor asks for a change, admin approves it
 const ecalls3=[];
 const mkSb=(dirRows)=>({rpc:async(n,a)=>{ecalls3.push([n,a]);if(n==='doctor_directory')return {data:{total:dirRows.length,rows:dirRows},error:null};if(n==='doctor_scope_locations')return {data:[{id:'l1',name:'زاهرة جديدة',doctors:1}],error:null};return {data:null,error:null};},from:()=>{const q={};['select','eq','order','in','is','not','limit','range'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;}});
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 supabaseClient=mkSb([{id:'d1',full_name:'أسامة المحمد',specialty:'بولية',classification:'C',locations:[{id:'l1',name:'زاهرة جديدة'}]}]);
 doctorData={doctors:[{id:'d1',full_name:'أسامة المحمد',specialty:'بولية',classification_id:'cC',status:'active',notes:null}],locations:[{id:'l1',name:'زاهرة جديدة',is_active:true},{id:'l2',name:'مجتهد',is_active:true}],classifications:[{id:'cC',name:'C',is_active:true},{id:'cB',name:'B',is_active:true}],doctorLocations:[{doctor_id:'d1',location_id:'l1'}],assignments:[],members:[],supLocs:[{supervisor_id:'s1',location_id:'l1'}],supervisors:[{id:'s1',full_name:'Hani'}],mta:[],teams:[],editRequests:[]};
 await runBrowse();
 ok('doctors: supervisors get an Edit button in their doctor list',!!byId('browseTable').querySelector('[data-doctor-request-edit="d1"]'));
 const d1=doctorData.doctors[0];const pr=editDoctorDialog(d1,true);await wait(10);
 const sdlg=document.querySelector('dialog');
 ok('doctors: the request form says it needs approval and offers only the supervisor locations',/approve/i.test(sdlg.textContent)&&[...sdlg.querySelectorAll('#edDocLocs option')].map(o=>o.value).join()==='l1');
 sdlg.querySelector('#edDocClass').value='cB';sdlg.querySelector('[data-form]').dispatchEvent(new window.Event('submit',{cancelable:true}));await pr;
 ok('doctors: a supervisor edit is sent as a request, not applied',ecalls3.some(c=>c[0]==='supervisor_request_doctor_edit'&&c[1].p_classification_id==='cB')&&!ecalls3.some(c=>c[0]==='admin_update_doctor'));
 currentProfile={id:'a1',role:'platform_admin',status:'active'};
 doctorData.editRequests=[{id:'r1',doctor_id:'d1',requested_by:'s1',full_name:'أسامة المحمد',specialty:'بولية وتناسلية',classification_id:'cB',notes:null,location_ids:['l1'],created_at:'2026-12-09T10:00:00Z'}];
 renderDoctorEditRequests();
 const qt=byId('doctorEditRequestsTable');
 ok('doctors: admin sees old and new values side by side',qt.querySelectorAll('del').length===2&&qt.textContent.includes('بولية وتناسلية')&&qt.textContent.includes('Hani'));
 ecalls3.length=0;qt.querySelector('[data-doctor-edit-decision="approve"]').click();await wait(40);
 ok('doctors: approving applies the change',ecalls3.some(c=>c[0]==='admin_decide_doctor_edit'&&c[1].p_request_id==='r1'&&c[1].p_approve===true));
 // visit plan: week view, rules shown in the page, copy, picker with last-visit chips
 currentProfile={id:'m1',role:'member',status:'active'};
 const pcalls=[];const T=todayISO(),WS0=weekStartISO(T),WS=[0,1,2,3,4,5].some(i=>shiftISO(WS0,i)>=T&&new Date(shiftISO(WS0,i)+'T12:00:00Z').getUTCDay()!==5)?WS0:shiftISO(WS0,7);
 const mkDay=(i,extra)=>Object.assign({date:shiftISO(WS,i),editable:shiftISO(WS,i)>=T,past:shiftISO(WS,i)<T,today:shiftISO(WS,i)===T,blocked:null,meeting:false,visited_total:0,off_plan:0,items:[]},extra||{});
 const futureIdx=[0,1,2,3,4,5].find(i=>shiftISO(WS,i)>=T&&new Date(shiftISO(WS,i)+'T12:00:00Z').getUTCDay()!==5);
 const days=[0,1,2,3,4,5].map(i=>mkDay(i));
 days[futureIdx]=mkDay(futureIdx,{items:[
   {id:'i1',doctor_id:'d1',name:'سامر حسن',specialty:'داخلية',class:'A',location_id:'L1',location:'زاهرة جديدة',staff:true,added_by:'Hani',status:'planned',last_visit:shiftISO(T,-40)},
   {id:'i2',doctor_id:'d2',name:'لمى محاسنة',specialty:'نسائية',class:'B',location_id:'L1',location:'زاهرة جديدة',staff:false,status:'planned',last_visit:null},
   {id:'i3',doctor_id:'d3',name:'نزار بكري',specialty:'جلدية',class:'C',location_id:'L1',location:'زاهرة جديدة',staff:false,status:'visited',last_visit:shiftISO(T,-3)}]});
 const weekData={member_id:'m1',week_start:WS,week_end:shiftISO(WS,5),current_week:WS,today:T,can_plan_week:true,target:60,areas:[{id:'L1',name:'زاهرة جديدة'},{id:'L2',name:'شارع خالد'},{id:'L3',name:'دف الشوك'}],days};
 const cands=[{id:'d2',name:'لمى محاسنة',specialty:'نسائية',class:'B',last_visit:null,visits_90:0,last_sample:null,in_day:true,other_days:null},
   {id:'d4',name:'أيسر الفرج',specialty:'داخلية',class:'A',last_visit:shiftISO(T,-40),visits_90:2,last_sample:{product:'Amidon',qty:4,date:shiftISO(T,-40)},in_day:false,other_days:null},
   {id:'d5',name:'بشار خباز',specialty:'داخلية',class:'B',last_visit:null,visits_90:0,last_sample:null,in_day:false,other_days:[shiftISO(WS,5)]}];
 supabaseClient={rpc:async(n,a)=>{pcalls.push([n,a]);if(n==='plan_week')return {data:weekData,error:null};if(n==='plan_candidates')return {data:cands,error:null};if(n==='plan_add')return {data:{added:a.p_doctor_ids.length,skipped:0},error:null};if(n==='plan_copy_week')return {data:{copied:4,skipped:1},error:null};return {data:null,error:null};},
   from:()=>{const q={};['select','eq','order','in','is','not','limit','range'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;}};
 planUI.cache={};await loadPlanWeek('planMine',null,null);
 const pm=byId('planMine');
 ok('plan: week shows six working days',pm.querySelectorAll('.plan-day').length===6);
 ok('plan: a supervisor-added doctor cannot be removed by the member',!pm.querySelector('[data-plan-remove="i1"]')&&!!pm.querySelector('[data-plan-remove="i2"]')&&pm.textContent.includes('Added by supervisor'));
 ok('plan: a visited doctor shows as visited and cannot be removed',!pm.querySelector('[data-plan-remove="i3"]')&&pm.textContent.includes('Visited'));
 ok('plan: last visit shown as a coloured chip',!!pm.querySelector('.rec-old')&&!!pm.querySelector('.rec-never'));
 ok('plan: totals',pm.querySelector('.plan-stats').textContent.includes('3')&&pm.querySelector('.plan-stats').textContent.includes('1'));
 const copyBtns=[...pm.querySelectorAll('[data-plan-copy]')];
 ok('plan: copy from the week before or two weeks before',copyBtns.length===2&&copyBtns[0].dataset.planCopy===shiftISO(WS,-7)&&copyBtns[1].dataset.planCopy===shiftISO(WS,-14));
 copyBtns[0].click();await wait(20);document.querySelector('dialog [data-ok]').click();await wait(40);
 ok('plan: copy sends the source and target weeks',pcalls.some(c=>c[0]==='plan_copy_week'&&c[1].p_from_week===shiftISO(WS,-7)&&c[1].p_to_week===WS));
 const addDate=days[futureIdx].date;const pick=openPlanPicker('planMine',addDate);await wait(40);
 const pd=document.querySelector('dialog');
 ok('picker: doctors already in the day are ticked and locked',pd.querySelector('input[value="d2"]').checked&&pd.querySelector('input[value="d2"]').disabled);
 ok('picker: last visit, last sample and other planned days are shown',/Visited \\d+ days ago/.test(pd.textContent)&&pd.textContent.includes('Amidon')&&pd.textContent.includes('Also planned'));
 ok('picker: default sort puts never-visited doctors first',[...pd.querySelectorAll('.pick-row input')].map(x=>x.value).slice(0,2).sort().join()==='d2,d5');
 const cb=pd.querySelector('input[value="d4"]');cb.checked=true;cb.dispatchEvent(new window.Event('change',{bubbles:true}));
 ok('picker: running totals',pd.querySelector('[data-count]').textContent.startsWith('1 selected · day total 4'));
 pd.querySelector('[data-ok]').click();const added=await pick;
 ok('picker: adds the chosen doctors to the chosen area',added===1&&pcalls.some(c=>c[0]==='plan_add'&&c[1].p_location_id==='L1'&&c[1].p_doctor_ids.join()==='d4'&&c[1].p_date===addDate));
 // two areas already: only those are offered
 weekData.days[futureIdx].items.push({id:'i9',doctor_id:'d9',name:'x',specialty:'',class:'A',location_id:'L2',location:'شارع خالد',staff:false,status:'planned',last_visit:null});
 const pick2=openPlanPicker('planMine',addDate);await wait(30);const pd2=document.querySelector('dialog');
 ok('picker: with two areas only those two are offered',[...pd2.querySelectorAll('[data-area] option')].map(o=>o.value).join()==='L1,L2');
 pd2.querySelector('[data-cancel]').click();await pick2;
 // staff: team overview opens a member plan
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 const prevRpc=supabaseClient.rpc;supabaseClient.rpc=async(n,a)=>{pcalls.push([n,a]);if(n==='plan_team_overview')return {data:[{member_id:'m1',name:'test',code:'MO001',blocked:null,planned:0,visited:0,week_planned:3,week_visited:1,reminded:false}],error:null};if(n==='plan_remind_missing')return {data:1,error:null};return prevRpc(n,a);};
 await loadPlanTeam();
 ok('team plans: member without a plan is flagged',byId('planTeamTable').textContent.includes('No plan'));
 pcalls.length=0;byId('planTeamTable').querySelector('[data-plan-open="m1"]').click();await wait(40);
 ok('team plans: Open plan loads that member and shows their name',pcalls.some(c=>c[0]==='plan_week'&&c[1].p_member_id==='m1')&&byId('planTeamEditor').textContent.includes('test'));
 ok('team plans: the supervisor can remove a supervisor-added doctor',!!byId('planTeamEditor').querySelector('[data-plan-remove="i1"]'));
 byId('planRemindBtn').click();await wait(40);
 ok('team plans: remind members with no plan',pcalls.some(c=>c[0]==='plan_remind_missing'));
 ok('plan: Arabic labels',['Visit plan','Add doctors','Never visited','Added by supervisor'].every(x=>trAr(x)&&trAr(x)!==x));
 // visit form: today's plan first, off-plan visits tagged
 currentProfile={id:'m1',role:'member',status:'active'};
 visitData.doctors=[{id:'d1',full_name:'سامر حسن',specialty:'داخلية',location_ids:['L1']},{id:'d2',full_name:'لمى محاسنة',specialty:'نسائية',location_ids:['L1']},{id:'d3',full_name:'نزار بكري',specialty:'جلدية',location_ids:['L1']}];
 byId('visitLocation').innerHTML='<option value=""></option><option value="L1">L1</option>';byId('visitLocation').value='L1';
 byId('visitReportDate').value=todayISO();visitData.planDate=todayISO();visitData.plan=[{doctor_id:'d2',location_id:'L1'}];visitData.visits=[];
 fillVisitDoctors();
 const og=byId('visitDoctor').querySelector('optgroup');
 ok('visit form: planned doctors are listed first',og&&og.label==="Today's plan"&&og.querySelector('option').value==='d2');
 visitData.report={id:'r1',visit_date:todayISO(),status:'open',credited_doctor_visits:0};
 visitData.visits=[{id:'v1',visit_type:'doctor',doctor_id:'d3',doctor_name_snapshot:'نزار بكري',created_at:new Date().toISOString()},{id:'v2',visit_type:'doctor',doctor_id:'d2',doctor_name_snapshot:'لمى محاسنة',created_at:new Date().toISOString()}];visitData.visitSamples=[];
 renderVisitRows();
 ok('visit form: a visit outside the plan is tagged',byId('dailyVisitRows').querySelectorAll('tbody tr')[0].textContent.includes('Not planned')&&!byId('dailyVisitRows').querySelectorAll('tbody tr')[1].textContent.includes('Not planned'));
 fillVisitDoctors();
 ok('visit form: a planned doctor already visited is ticked',byId('visitDoctor').querySelector('optgroup option').textContent.startsWith('✓'));
 // admin: create member accounts in one step
 const parsed=parseMemberLines(['Kamal Alnoaimi, Kamal@medfield.org','Mohammad Haidar,MohammadH@medfield.org ','','Firas Bakr'+String.fromCharCode(9)+'Firas@medfield.org'+String.fromCharCode(9)+'MO050'].join(String.fromCharCode(10)));
 ok('accounts: lines are read as name, email and optional code',parsed.length===3&&parsed[0].full_name==='Kamal Alnoaimi'&&parsed[1].email==='MohammadH@medfield.org'&&parsed[2].member_code==='MO050');
 currentProfile={id:'a1',role:'platform_admin',status:'active'};orgData.teams=[{id:'t1',name:'Team 1',is_active:true}];
 byId('bulkMemberTeam').innerHTML='<option value="t1">Team 1</option>';byId('bulkMemberTeam').value='t1';
 byId('bulkMemberLines').value=['Kamal Alnoaimi, Kamal@medfield.org','Mariam Haider, Mariam@medfield.org'].join(String.fromCharCode(10));
 let invoked=null;supabaseClient={functions:{invoke:async(n,o)=>{invoked=[n,o];return {data:{results:[{full_name:'Kamal Alnoaimi',email:'kamal@medfield.org',member_code:'MO001',ok:true,password:'AbCd-EfGh-JkLm'},{full_name:'Mariam Haider',email:'mariam@medfield.org',ok:false,error:'A user with this email address has already been registered'}]},error:null};}},rpc:async()=>({data:[],error:null}),from:()=>{const q={};['select','eq','order','in','is','not','limit','range'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:[],error:null,count:0});return q;}};
 byId('bulkMemberForm').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(20);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('accounts: sends the team and members to the account service',invoked&&invoked[0]==='admin-create-members'&&invoked[1].body.team_id==='t1'&&invoked[1].body.members.length===2);
 ok('accounts: shows the temporary password and the failure reason',byId('bulkMemberResult').textContent.includes('AbCd-EfGh-JkLm')&&byId('bulkMemberResult').textContent.includes('already been registered'));
 ok('accounts: only failed lines stay in the box to retry',byId('bulkMemberLines').value==='Mariam Haider, mariam@medfield.org');
 // accounts: supervisors too; people list team filter
 byId('bulkMemberRole').value='supervisor';byId('bulkMemberRole').dispatchEvent(new window.Event('change'));
 ok('accounts: supervisor role makes the team optional',byId('bulkMemberTeamLabel').textContent==='Team (optional)');
 byId('bulkMemberTeam').innerHTML='<option value="">Select active team</option>';byId('bulkMemberTeam').value='';
 byId('bulkMemberLines').value='New Supervisor, sup2@medfield.org';invoked=null;
 byId('bulkMemberForm').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(20);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('accounts: a supervisor is created without a team',invoked&&invoked[1].body.role==='supervisor'&&invoked[1].body.team_id===null);
 byId('bulkMemberRole').value='member';byId('bulkMemberRole').dispatchEvent(new window.Event('change'));
 orgData.teams=[{id:'t1',name:'Team 1',is_active:true},{id:'t2',name:'Team 2',is_active:true}];
 orgData.profiles=[{id:'p1',full_name:'Kamal',email:'k@x',role:'member',status:'active'},{id:'p2',full_name:'Hani',email:'h@x',role:'supervisor',status:'active'},{id:'p3',full_name:'Admin',email:'a@x',role:'platform_admin',status:'active'},{id:'p4',full_name:'Sara',email:'s@x',role:'member',status:'active'}];
 orgData.memberAssignments=[{member_id:'p1',team_id:'t1'},{member_id:'p4',team_id:'t2'}];orgData.supervisorAssignments=[{supervisor_id:'p2',team_id:'t1',is_active:true}];
 byId('peopleTeamFilter').innerHTML='<option value="">All teams</option><option value="t1">Team 1</option><option value="t2">Team 2</option><option value="none">No team</option>';
 byId('peopleSearch').value='';byId('peopleTeamFilter').value='t1';renderPeopleTable();
 const ptxt=()=>byId('peopleTable').textContent;
 ok('people: Team 1 shows its members and supervisor only',ptxt().includes('Kamal')&&ptxt().includes('Hani')&&!ptxt().includes('Sara')&&!ptxt().includes('Admin'));
 byId('peopleTeamFilter').value='none';renderPeopleTable();
 ok('people: No team shows people without a team',ptxt().includes('Admin')&&!ptxt().includes('Kamal'));
 byId('peopleTeamFilter').value='';renderPeopleTable();
 ok('people: All teams shows everyone',['Kamal','Hani','Admin','Sara'].every(n=>ptxt().includes(n)));
 // admin: reset passwords (one person, or everyone in the filtered list)
 let resetCall=null;supabaseClient.functions={invoke:async(n,o)=>{resetCall=[n,o];return {data:{results:o.body.user_ids.map(id=>({full_name:id,email:id+'@x',ok:true,password:'Zz99-Yy88-Xx77'}))},error:null};}};
 currentProfile={id:'p3',role:'platform_admin',status:'active'};
 byId('peopleTeamFilter').value='t1';renderPeopleTable();
 ok('people: reset buttons for members and supervisors, not the admin',!!byId('peopleTable').querySelector('[data-reset-password="p1"]')&&!!byId('peopleTable').querySelector('[data-reset-password="p2"]')&&!byId('peopleTable').querySelector('[data-reset-password="p3"]'));
 byId('peopleResetAllBtn').click();await wait(20);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('people: reset for everyone shown uses the team filter',resetCall&&resetCall[0]==='admin-reset-passwords'&&resetCall[1].body.user_ids.slice().sort().join()==='p1,p2');
 ok('people: new passwords shown with download and copy',byId('peopleResetResult').textContent.includes('Zz99-Yy88-Xx77')&&!!byId('peopleResetResult').querySelector('[data-pw-download]')&&!!byId('peopleResetResult').querySelector('[data-pw-copy]'));
 resetCall=null;byId('peopleTable').querySelector('[data-reset-password="p1"]').click();await wait(20);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('people: reset one person',resetCall&&resetCall[1].body.user_ids.join()==='p1');
 byId('peopleTeamFilter').value='';
 // phase U: password status next to Reset, hide button, class/specialty filters with counts
 orgData.pwStatus={p1:{user_id:'p1',temp_issued_at:'2026-12-09T16:54:00Z',changed_at:null},p2:{user_id:'p2',temp_issued_at:'2026-12-10T04:23:00Z',changed_at:'2026-12-10T04:26:00Z'}};
 byId('peopleTeamFilter').value='';renderPeopleTable();
 const rowOf=id=>byId('peopleTable').querySelector('[data-reset-password="'+id+'"]').closest('td').textContent;
 ok('pw status: temporary shown before the person changes it',rowOf('p1').includes('Temporary password')&&!rowOf('p1').includes('Changed by user'));
 ok('pw status: changed by user shown after the change, never a password',rowOf('p2').includes('Changed by user')&&!/[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-/.test(rowOf('p2')));
 ok('pw status: none for people without a record',!rowOf('p4').includes('Temporary')&&!rowOf('p4').includes('Changed'));
 supabaseClient.functions={invoke:async(n,o)=>({data:{results:o.body.user_ids.map(id=>({id,full_name:id,email:id+'@x',ok:true,password:'Qq11-Ww22-Ee33'}))},error:null})};
 byId('peopleTable').querySelector('[data-reset-password="p2"]').click();await wait(20);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('pw status: a new reset switches back to temporary',rowOf('p2').includes('Temporary password'));
 const hideB=byId('peopleResetResult').querySelector('[data-pw-hide]');
 ok('pw results: hide button present',!!hideB);
 hideB.click();
 ok('pw results: hide clears the passwords',!byId('peopleResetResult').textContent.includes('Qq11-Ww22-Ee33')&&byId('peopleResetResult').classList.contains('hidden'));
 const realRpc=supabaseClient.rpc;let ddArgs=null;
 supabaseClient.rpc=async(n,a)=>{if(n==='doctor_directory'){ddArgs=a;return {data:{total:3,rows:[{id:'d1',full_name:'Dr A',specialty:'Cardio',classification:'A',locations:[]}],classes:[{name:'A',n:2},{name:'B',n:1}],specialties:[{name:'Cardio',n:2},{name:'',n:1}]},error:null};}return realRpc.call(supabaseClient,n,a);};
 await runBrowse();
 ok('browse: class options show counts',byId('browseClass').textContent.includes('A (2)')&&byId('browseClass').textContent.includes('All classes (3)'));
 ok('browse: specialty options show counts and No specialty',byId('browseSpec').textContent.includes('Cardio (2)')&&byId('browseSpec').textContent.includes('No specialty (1)'));
 byId('browseFacets').querySelector('[data-facet-cls="A"]').click();await wait(20);
 ok('browse: clicking a class chip filters by class',ddArgs&&ddArgs.p_class==='A'&&byId('browseClass').value==='A');
 byId('browseSpec').value='Cardio';byId('browseSpec').dispatchEvent(new window.Event('change'));await wait(20);
 ok('browse: specialty select sends the specialty',ddArgs.p_specialty==='Cardio'&&ddArgs.p_class==='A');
 byId('browseClass').value='';byId('browseSpec').value='';supabaseClient.rpc=realRpc;
 // phase V: report pack, coaching notes, talking points, phone cards
 {const realFrom=supabaseClient.from,realRpc2=supabaseClient.rpc;
 byId('packPeriod').value='this_month';const pr=packRange();
 ok('pack: this month runs from the 1st to the last day',/-01$/.test(pr[0])&&pr[1]>=pr[0]&&shiftISO(pr[1],1).slice(8)==='01');
 byId('packPeriod').value='last_week';const lw=packRange();
 ok('pack: last week is 7 days starting Saturday',shiftISO(lw[0],6)===lw[1]&&new Date(lw[0]+'T12:00:00Z').getUTCDay()===6);
 byId('packPeriod').value='custom';showPackRange();
 ok('pack: custom shows date fields',!byId('packFromField').classList.contains('hidden'));
 byId('packPeriod').value='this_month';showPackRange();
 const fakePack={from:'2026-12-01',to:'2026-12-31',scope:{team:'Team 1'},summary:{doctor_visits:20,pharmacy_visits:3,doctors_in_scope:10,doctors_covered:4,sample_units:7,gifts_approved:1,days_off:1,admin_days:0,reports_submitted:2},
   members:[{name:'Kamal',code:'MO001',team:'Team 1',reports:2,doctor_visits:20}],coverage:[{class:'A',total:6,covered:3},{class:'B',total:4,covered:1}],samples:[{product:'Prod X',units:7,doctors:3}],
   gifts:[{date:'2026-12-03',member:'Kamal',doctor:'Dr A',description:'Pen set',price:10,purchaser:'office',status:'pending_admin'}],days_off:[{date:'2026-12-04',member:'Kamal',kind:'Paid day off',status:'approved'}],visits:[{date:'2026-12-02',member:'Kamal',type:'doctor',name:'Dr A',samples:'Prod X ×2'}]};
 const secs=packSections(fakePack),sec=k=>secs.find(x=>x.key===k);
 ok('pack: all seven sections',['Summary','Members','Coverage','Samples','Gifts','Days off','Visits'].every(k=>!!sec(k)));
 ok('pack: coverage has a total row',JSON.stringify(sec('Coverage').rows.at(-1))===JSON.stringify(['Total',10,4,6,'40%']));
 ok('pack: gift status is readable',sec('Gifts').rows[1].includes('Waiting for admin'));
 ok('pack: summary shows scope',sec('Summary').rows.some(r=>r[0]==='Scope'&&r[1]==='Team 1'));
 let packArgs=null;supabaseClient.rpc=async(n,a)=>{if(n==='report_pack'){packArgs=a;return {data:fakePack,error:null};}return realRpc2.call(supabaseClient,n,a);};
 byId('packMember').innerHTML='<option value="">All</option><option value="m9">M9</option>';byId('packMember').value='m9';
 byId('packTeam').innerHTML='<option value="">All teams</option><option value="t1">T1</option>';byId('packTeam').value='t1';
 await packPdf();
 ok('pack: member choice wins over team',packArgs&&packArgs.p_member_id==='m9'&&packArgs.p_team_id===null);
 ok('pack: PDF page has the sections and data',(window.__lastPackHtml||'').includes('Prod X')&&window.__lastPackHtml.includes('Pen set')&&window.__lastPackHtml.includes('40%'));
 byId('packMember').value='';
 currentProfile={id:'m1',role:'member',status:'active'};await setupPack();
 ok('pack: hidden for members',byId('packCard').classList.contains('hidden'));
 // coaching
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 scopeData.uid='s1';scopeData.members=[{id:'m1',full_name:'Kamal',member_code:'MO001'},{id:'m2',full_name:'Fatima',member_code:'MO007'}];scopeData.mta=[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t1'}];scopeData.teams=[{id:'t1',name:'Team 1'}];
 const today=todayISO();
 coach.notes=[{id:'n1',member_id:'m2',author_id:'s1',note_date:today,kind:'joint_visit',body:'Joint visit Tuesday',follow_up_date:shiftISO(today,-1),done:false},{id:'n2',member_id:'m2',author_id:'a1',note_date:shiftISO(today,-3),kind:'goal',body:'Admin goal',follow_up_date:null,done:false}];
 coach.authors={a1:'Admin'};byId('coachTeam').innerHTML='<option value="">All teams</option>';byId('coachSearch').value='';
 renderCoachList();
 ok('coaching: follow-ups due lists my overdue note',byId('coachDue').textContent.includes('Joint visit Tuesday')&&byId('coachDue').textContent.includes('Overdue'));
 ok('coaching: member list shows counts',byId('coachMembers').textContent.includes('Fatima')&&byId('coachMembers').textContent.includes('Kamal'));
 supabaseClient.rpc=async(n,a)=>n==='report_pack'?{data:{summary:{doctor_visits:5,doctors_in_scope:10,doctors_covered:5}},error:null}:realRpc2.call(supabaseClient,n,a);
 await openCoachMember('m2');await wait(10);
 ok('coaching: detail opens with notes and 30-day stats',!byId('coachDetail').classList.contains('hidden')&&byId('coachNotes').textContent.includes('Joint visit Tuesday')&&byId('coachStats').textContent.includes('50%'));
 ok('coaching: only my notes get edit buttons',!!byId('coachNotes').querySelector('[data-coach-edit="n1"]')&&!byId('coachNotes').querySelector('[data-coach-edit="n2"]')&&byId('coachNotes').textContent.includes('Admin'));
 let ins=null,upd=null;
 const qb=(tbl)=>{const q={_t:tbl,insert(r){ins=r;return q;},update(r){upd=r;return q;},delete(){return q;},eq(){return q;},select(){return q;},single(){return Promise.resolve({data:Object.assign({id:'n3',done:false,created_at:'x'},ins||{}),error:null});},then(res,rej){return Promise.resolve({data:null,error:null}).then(res,rej);}};return q;};
 supabaseClient.from=t=>t==='coaching_notes'?qb(t):realFrom.call(supabaseClient,t);
 byId('coachBody').value='Improve product messaging';byId('coachKind').value='feedback';byId('coachFollow').value=shiftISO(today,-5);
 byId('coachForm').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(20);
 ok('coaching: follow-up before the note date is refused',ins===null);
 byId('coachFollow').value=shiftISO(today,7);byId('coachForm').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(30);
 ok('coaching: a note is saved for the open member',ins&&ins.member_id==='m2'&&ins.kind==='feedback'&&ins.author_id==='s1'&&byId('coachNotes').textContent.includes('Improve product messaging'));
 byId('coachNotes').querySelector('[data-coach-done="n1"]').click();await wait(20);
 ok('coaching: mark done updates the note',upd&&upd.done===true&&coach.notes.find(x=>x.id==='n1').done===true);
 byId('coachBack').click();
 ok('coaching: back returns to the list',!byId('coachListCard').classList.contains('hidden')&&byId('coachDetail').classList.contains('hidden'));
 // product information, distributors, factory offers
 currentProfile={id:'m1',role:'member',status:'active'};
 const td=todayISO();
 tp.rows=[{id:'p1',name:'Prod X',composition:'Paracetamol 500 mg',net_price:1200,public_price:1500,normal_offer:'10+1',talking_points:'For mild pain.',target_specialties:['أطفال'],points_updated_at:'2026-12-01T00:00:00Z'},{id:'p2',name:'Prod Y',talking_points:null,target_specialties:[]},{id:'p3',name:'Argifull Syr',target_specialties:[]},{id:'p4',name:'Argifull Fort',target_specialties:[]},{id:'p5',name:'أموكسيل شراب',target_specialties:[]}];
 tp.dists=[{id:'d1',name:'Agent A',list_uploaded_at:new Date().toISOString(),list_unmatched:[]},{id:'d2',name:'Agent B',list_uploaded_at:null,list_unmatched:[]}];
 tp.avail=new Map([['d1',new Set(['p1'])]]);tp.lines=new Map([['d1|p1',{line:'Prod X | 10+1 / 10+3',edited:false}]]);tp.page=0;
 fillTpFilter();byId('tpSearch').value='';byId('tpFilter').value='';renderTalkingPoints();
 const card=n=>[...byId('tpList').querySelectorAll('.tp-card')].find(c=>c.textContent.includes(n));
 ok('product info: everyone sees every product',!!card('Prod X')&&!!card('Prod Y')&&!byId('tpList').querySelector('[data-tp-edit]'));
 ok('product info: composition, prices and normal offer',card('Prod X').textContent.includes('Paracetamol 500 mg')&&card('Prod X').textContent.includes('1,200')&&card('Prod X').textContent.includes('1,500')&&card('Prod X').textContent.includes('10+1'));
 ok('product info: the distributor offer shows, with only the better-than-normal deal marked',[...card('Prod X').querySelectorAll('.dist-offers .deal')].map(x=>x.textContent+(x.classList.contains('exc')?'!':'')).slice(0,2).join()==='10+1,10+3!'&&!!card('Prod X').querySelector('.status-tag.pending'));
 ok('product info: availability per distributor, Unknown before a list',card('Prod X').querySelector('.avail.yes')&&card('Prod Y').querySelector('.avail.no')&&card('Prod X').querySelector('.avail.unk')&&card('Prod X').querySelector('.avail.unk').textContent.includes('Agent B'));
 ok('product info: note about the distributor without a list',byId('tpNote').textContent.includes('Agent B')&&!byId('tpNote').classList.contains('hidden'));
 byId('tpFilter').value='offer';renderTalkingPoints();
 ok('product info: filter by exceptional offer',!!card('Prod X')&&!card('Prod Y'));
 byId('tpFilter').value='d:d1';renderTalkingPoints();
 ok('product info: filter by distributor availability',!!card('Prod X')&&!card('Prod Y'));
 byId('tpFilter').value='';renderTalkingPoints();
 // matching lists
 const mm=matchListLines(['Product | Qty | Price','ARGIFULL SYR 120ml | 10 | 5000','Argifull fort','PROD-X 500','امـوكسيل شراب','argifu syr x','random header text','12 | 13'],[]);
 ok('lists: exact names match regardless of case and extra words',mm.found.get('p3')&&mm.found.get('p3').sure&&mm.found.get('p4')&&mm.found.get('p4').sure);
 ok('lists: Arabic spelling differences still match',mm.found.get('p5')&&mm.found.get('p5').sure);
 ok('lists: number-only lines are skipped and others listed as not matched',mm.unmatched.some(u=>u.line==='random header text')&&!mm.unmatched.some(u=>u.line==='12 | 13'));
 const mm2=matchListLines(['Prodd X special'],[{alias:aliasKey('Prodd X special'),product_id:'p1'}]);
 ok('lists: a remembered match is used next time',mm2.found.get('p1')&&mm2.found.get('p1').sure);
 // review and save a list
 currentProfile={id:'a1',role:'platform_admin',status:'active'};tp.aliases=[];
 let listArgs=null;supabaseClient.rpc=async(n,a)=>{if(n==='admin_set_distributor_list'){listArgs=a;return {data:2,error:null};}if(n==='admin_set_product_info'){supabaseClient.__last=[n,a];return {data:'x',error:null};}return realRpc2.call(supabaseClient,n,a);};
 const rv=reviewDistributorList(tp.dists[1],{lines:['Argifull Syr','mystery line'],source:'excel'});await wait(10);
 const dlg=document.querySelector('dialog');
 ok('lists: unlikely lines are folded away',!!dlg.querySelector('[data-um-all]'));dlg.querySelector('[data-um-all]').click();await wait(5);
 ok('lists: review shows found products and lines not matched',dlg.textContent.includes('Argifull Syr')&&dlg.textContent.includes('mystery line'));
 const umi=dlg.querySelector('[data-umi="0"]');umi.value='Prod Y';umi.dispatchEvent(new window.Event('change',{bubbles:true}));await wait(5);
 dlg.querySelector('[data-ok]').click();const saved=await rv;
 ok('lists: single upload has the notify box, ticked by default, and sends it',!!dlg.querySelector('[data-notify]')&&listArgs&&listArgs.p_notify===true);
 ok('lists: save sends ticked products, matched line and remembers it',listArgs&&listArgs.p_distributor_id==='d2'&&listArgs.p_product_ids.slice().sort().join()==='p2,p3'&&listArgs.p_aliases.some(a=>a.product_id==='p2'&&a.alias==='mystery line')&&listArgs.p_unmatched.length===0&&saved===2);
 // admin edits product info
 tp.specs=['أطفال','نسائية'];fillTpFilter();byId('tpFilter').value='missing';renderTalkingPoints();
 ok('product info: admin filter for missing information',!!card('Prod Y')&&!card('Prod X'));
 byId('tpFilter').value='';renderTalkingPoints();
 card('Prod Y').querySelector('[data-tp-edit]').click();await wait(20);
 const ed=document.querySelector('dialog');ed.querySelector('#piComp').value='Ibuprofen 400 mg';ed.querySelector('#piNet').value='900';ed.querySelector('#piPoints').value='Fast relief';
 ed.querySelector('#piSpecIn').value='نسائية';ed.querySelector('[data-spec-add]').click();
 ed.querySelector('[data-ok]').click();await wait(20);
 const la=supabaseClient.__last;
 ok('product info: admin saves all fields',la&&la[0]==='admin_set_product_info'&&la[1].p_product_id==='p2'&&la[1].p_info.composition==='Ibuprofen 400 mg'&&la[1].p_info.net_price===900&&la[1].p_info.target_specialties.join()==='نسائية'&&card('Prod Y').textContent.includes('Fast relief'));
 const tpSnap=tp.rows;
 // offers: the rule, the editor and what an upload replaces
 {const dl=(n,t)=>offerDeals(t).filter(x=>beatsNormal({normal_offer:n},x)).map(x=>x.t).join();
 ok('offers: same deal written differently is not exceptional, a better one is',dl('10+5','2+1')===''&&dl('10+5','10+5 / 2+1 / 10+6')==='10+6'&&dl('10+2','5+2')==='5+2'&&dl('10+3','5+1')==='');
 ok('offers: without a normal offer any offer is exceptional',dl(null,'10+3')==='10+3'&&dl('special price','10+3')==='');
 ok('offers: read smallest first, Arabic digits and joined text included',dealText('x 500 | 15+18/50+65 /1+1')==='1+1 / 15+18 / 50+65'&&dealText('x | ١٠+٥')==='10+5'&&dealText('نوفولجين 12')==='');
 const keep=[supabaseClient.rpc,tp.avail,tp.lines],sentO=[];supabaseClient.rpc=async(n,a)=>{sentO.push([n,a]);return {data:1,error:null};};
 tp.avail=new Map([['d1',new Set(['p1','p3'])]]);tp.lines=new Map([['d1|p1',{line:'Prod X | 10+3 جديد',edited:true}],['d1|p3',{line:'Argi | 5+1',edited:false}]]);
 ok('offers: the note beside an offer is kept',distOffer(tp.dists[0],tp.rows[0]).note==='جديد');
 const ch=listOfferChanges(tp.dists[0],new Map([['p1','Prod X | 10+2'],['p3','Argi | 10+3']]));
 ok('offers: an upload lists replaced edits apart from other changes',ch.edits.length===1&&ch.edits[0].x.old==='10+3'&&ch.edits[0].x.new==='10+2'&&ch.changed.length===1&&ch.changed[0].n==='Argifull Syr');
 const rvh=reviewDistributorList(tp.dists[0],{lines:null,source:'manual'});await wait(10);document.querySelector('dialog [data-ok]').click();await rvh;
 ok('offers: editing a list by hand keeps its offers',sentO[0][0]==='admin_set_distributor_list'&&sentO[0][1].p_lines.p3==='Argi | 5+1');
 const eo=editOffers(tp.rows.find(x=>x.id==='p1'));await wait(10);const od=document.querySelector('dialog');
 ok('offers: the editor shows the normal offer and distributors that have the product, notify off',od.querySelectorAll('[data-eo]').length===1&&od.querySelector('[data-eo]').value==='10+3 جديد'&&!od.querySelector('[data-notify]').checked);
 od.querySelector('[data-eo]').value='10+6';od.querySelector('[data-ok]').click();await wait(20);
 const so=sentO.find(x=>x[0]==='admin_set_product_offers')[1];ok('offers: saving sends only what changed',so.p_product_id==='p1'&&so.p_offers.d1==='10+6'&&so.p_notify===false);
 await wait(20);[supabaseClient.rpc,tp.avail,tp.lines]=keep;tp.rows=tpSnap;}
 // visit form: chosen product first, specialty match suggested
 await wait(30);tp.rows=tpSnap;tp.dists=[];tp.avail=new Map();
 currentProfile={id:'m1',role:'member',status:'active'};
 byId('visitSampleProduct').innerHTML='<option value="">No samples</option><option value="p2">Prod Y</option>';byId('visitSampleProduct').value='p2';byId('visitSpecialty').value='اطفال';
 byId('visitTpBtn').click();await wait(20);
 const dl=document.querySelector('dialog [data-list]'),cards=dl?[...dl.querySelectorAll('.tp-card')]:[];
 ok('visit form: chosen product first, then products for the doctor specialty',cards[0]&&cards[0].classList.contains('focus')&&cards[0].textContent.includes('Prod Y')&&cards[1]&&cards[1].textContent.includes('Prod X')&&cards[1].textContent.includes('Suggested for this doctor'));
 document.querySelector('dialog [data-cancel]').click();await wait(5);byId('visitSpecialty').value='';
 supabaseClient.from=realFrom;supabaseClient.rpc=realRpc2;currentProfile={id:'p3',role:'platform_admin',status:'active'};}
 // phase X: Arabic + English product names, sample flag
 {const snap=tp.rows;currentProfile={id:'m1',role:'member',status:'active'};
 tp.rows=[{id:'q1',name:'Paramax 120 mg Suspension',name_ar:'باراماكس 120 ملغ معلق',is_sample:true,composition:'باراسيتامول 120 ملغ / 5 مل',target_specialties:[]},{id:'q2',name:'Azmatalin Syrup',name_ar:'ازماتالين شراب',is_sample:false,target_specialties:[]},{id:'q3',name:'Vita Zinc Drops',name_ar:'فيتا زنك نقط',is_sample:true,target_specialties:[]}];
 const mx=matchListLines(['باراماكس 120 ملغ معلق | 10800','ازماتالين شراب','VITA ZINC DROPS 50ml'],[]);
 ok('lists: Arabic and English lines both match',mx.found.get('q1')&&mx.found.get('q1').sure&&mx.found.get('q2')&&mx.found.get('q2').sure&&mx.found.get('q3')&&mx.found.get('q3').sure);
 tp.dists=[];tp.page=0;fillTpFilter();byId('tpSearch').value='ازماتالين';byId('tpFilter').value='';renderTalkingPoints();
 ok('product info: search by Arabic name',byId('tpList').textContent.includes('Azmatalin Syrup')&&!byId('tpList').textContent.includes('Paramax'));
 byId('tpSearch').value='';byId('tpFilter').value='';tp.rows[0].category='medicines';tp.rows[1].category='supplements';renderTalkingPoints();byId('tpCat').value='medicines';renderTalkingPoints();
 ok('product info: no samples-only option; group filter',![...byId('tpFilter').options].some(o=>o.value==='samples')&&byId('tpCat').options.length===3);
 byId('tpCat').value='medicines';renderTalkingPoints();
 ok('product info: group filter, Arabic name and indication on card',!byId('tpList').textContent.includes('Azmatalin')&&byId('tpList').textContent.includes('باراماكس 120 ملغ معلق')&&byId('tpList').textContent.includes('باراسيتامول 120 ملغ'));
 byId('tpFilter').value='';byId('tpCat').value='';tp.rows=snap;currentProfile={id:'p3',role:'platform_admin',status:'active'};}
 // phase Y: "not available" marks and PDF letter loss
 {const snap=tp.rows;
 tp.rows=[{id:'r1',name:'Optimysin',name_ar:'اوبتيمايسين',pack_form:'قطرة عينية (محلول) · 5 مل'},{id:'r2',name:'Optafresh',name_ar:'اوبتافريش'},{id:'r3',name:'Vitaroxin 500',name_ar:'فيتا روكسين 500'},{id:'r4',name:'Vitaroxin 1000',name_ar:'فيتا روكسين 1000'},
  {id:'r5',name:'Enfalyte Plain',name_ar:'انفالايت سادة'},{id:'r6',name:'Vita Total',name_ar:'فيتا توتال'},{id:'r7',name:'Caraway Vita',name_ar:'كراوية فيتا'},{id:'r8',name:'Laxivit 100 ml',name_ar:'لاكسيفيت 100 مل',pack_form:'شراب · 100 مل'},{id:'r9',name:'Laxivit 200 ml',name_ar:'لاكسيفيت 200 مل',pack_form:'شراب · 200 مل'},{id:'r10',name:'Amidon',name_ar:'أميدون'}];
 const my=matchListLines(['150 125 ملغ 3 مل يحتوي توبرامايسي 1 كل غي متوفر ) مل 5 ( أوبتيمايسي','165 136 الجفاف 12+3 ) مل 5 ( أوبتافريش','115 92 صاد حيوي غي متوفر ) فيالة واحدة ( 500 فيتاروكسي','150 121 صاد حيوي ) فيالة واحدة ( 1000 فيتاروكسي','125 102 غي متوفر مل 250 انفااليت سادة','مضغوطة ملبسة 30 ( فيتا توتال','مجموعة فيتامينات','ي','350 280 وصحة والجهاز العصب ر غي متوفر','ي','ومعادن أساسية ) بالفيلم','الجسم بالكامل','عرس الهضم واالنتفاخ','300 240 ملغ 500 مسحوق بذور الكراوية 5 + 10 جديد ) كبسول عشب 30 ( كراوية فيتا','398 480 لاكسيفيت200مل غ يمتوفر','245 295 لاكسيفيت 100 مل 12+8','K2 فيتامي , د . و 1000 د فيتامي'],[]);
 const st=id=>{const f=my.found.get(id);return !f?'missing':!f.sure?'unsure':f.na?'na':'av';};
 ok('lists: names with lost letters still match',st('r1')!=='missing'&&st('r3')!=='missing'&&st('r5')!=='missing');
 ok('lists: "not available" on the same line marks it not available',st('r1')==='na'&&st('r3')==='na'&&st('r5')==='na');
 ok('lists: available rows stay available',st('r2')==='av'&&st('r4')==='av'&&st('r7')==='av');
 ok('lists: a "not available" mark on a nearby line belongs to that product',st('r6')==='na'&&st('r7')==='av');
 ok('lists: pack size picks the right variant',st('r9')==='na'&&st('r8')==='av');
 ok('lists: no false match from words inside other words',st('r10')==='missing');
 tp.rows=snap;}
 // coverage: long lists are paged
 {const rowsCv=Array.from({length:40},(_,i)=>({id:'c'+i,name:'Doc '+String(i).padStart(2,'0'),classification:'A',visits:0,locations:'L',last_any:null}));
 coverageData=[{t:{label:''},d:{from:'2026-12-01',to:'2026-12-31',total:40,covered:0,missed:40,rows:rowsCv}}];byId('cvShow').value='missed';
 Object.keys(cvPages).forEach(k=>delete cvPages[k]);renderCoverage();
 ok('coverage: first page shows 15 doctors',byId('cvResults').querySelectorAll('tbody tr').length===15&&!byId('cvPager0').classList.contains('hidden'));
 byId('cvPager0').querySelector('[data-dir="1"]').click();await wait(5);
 ok('coverage: next page',byId('cvResults').querySelectorAll('tbody tr').length===15&&byId('cvPager0').textContent.includes('16'));
 byId('cvShow').value='all';byId('cvShow').dispatchEvent(new window.Event('change'));
 ok('coverage: changing the filter goes back to page 1',byId('cvPager0').textContent.includes('1–15')||byId('cvPager0').classList.contains('hidden'));}
 // product info compact list + coverage unassigned areas
 {const snap=tp.rows;currentProfile={id:'m1',role:'member',status:'active'};tp.open=new Set();
 tp.rows=[{id:'s1',name:'Zed 125 Syrup',name_ar:'زيد 125 شراب',pack_form:'شراب · 60 مل',net_price:22300,public_price:27000,normal_offer:'3+10',composition:'سيفوروكسيم 125 ملغ',target_specialties:[]},{id:'s2',name:'Zed 500 Tablets',name_ar:'زيد 500 مضغوطات',pack_form:'مضغوطات · 10 مضغوطات',target_specialties:[]}];
 tp.dists=[{id:'d1',name:'Agent A',list_uploaded_at:new Date().toISOString()}];tp.avail=new Map([['d1',new Set(['s1'])]]);tp.page=0;
 byId('tpSearch').value='';byId('tpFilter').value='';byId('tpForm').value='';renderTalkingPoints();
 const c1=byId('tpList').querySelector('[data-tp-id="s1"]');
 ok('product info: one compact row per product, details folded',!!c1&&!c1.classList.contains('open')&&c1.querySelector('.tp-sub').textContent.includes('22,300')&&c1.querySelector('.avail-dot.yes'));
 c1.querySelector('[data-tp-toggle]').click();
 ok('product info: tapping a row opens its details',c1.classList.contains('open')&&tp.open.has('s1'));
 renderTalkingPoints();
 ok('product info: an opened row stays open after a refresh',byId('tpList').querySelector('[data-tp-id="s1"]').classList.contains('open'));
 byId('tpForm').value='مضغوطات';byId('tpForm').dispatchEvent(new window.Event('change'));
 ok('product info: filter by form',!byId('tpList').querySelector('[data-tp-id="s1"]')&&!!byId('tpList').querySelector('[data-tp-id="s2"]'));
 byId('tpForm').value='';tp.rows=snap;
 coverageData=[{t:{label:''},d:{from:'2026-12-01',to:'2026-12-31',total:3,covered:0,missed:3,unassigned:2,unassigned_areas:[{name:'مجتهد',doctors:2}],rows:[{id:'x1',name:'Doc A',visits:0,unassigned:true,locations:'مجتهد'},{id:'x2',name:'Doc B',visits:0,unassigned:true,locations:'مجتهد'},{id:'x3',name:'Doc C',visits:0,unassigned:false,locations:'دوما'}]}}];
 byId('cvShow').value='missed';Object.keys(cvPages).forEach(k=>delete cvPages[k]);renderCoverage();
 ok('coverage: note about areas with no member and a tag on those doctors',byId('cvResults').textContent.includes('2 doctors are in areas no member is assigned to')&&byId('cvResults').textContent.includes('مجتهد')&&byId('cvResults').querySelectorAll('tbody .status-tag.pending').length===2);
 currentProfile={id:'p3',role:'platform_admin',status:'active'};}
 // inventory subnav: admin-only subs appear on first open
 {buildSubnav();currentProfile={id:'p3',role:'platform_admin',status:'active'};delete subState.inventory;
 byId('distCard').classList.add('hidden');applySub('inventory');
 const bar=document.querySelector('.subnav[data-for="inventory"]');const distBtn=bar&&bar.querySelector('[data-sub-key="dist"]');
 const hiddenBefore=!!distBtn&&distBtn.classList.contains('hidden');
 try{renderInventoryData();}catch(e){}
 ok('inventory: Distributors tab shows on first open for admin, and Factory offers is gone',hiddenBefore&&!distBtn.classList.contains('hidden')&&!bar.querySelector('[data-sub-key="offers"]'));}
 // all products samples, availability sort, doctor personal info
 {const snap=tp.rows,sd=tp.dists,sa=tp.avail;currentProfile={id:'m1',role:'member',status:'active'};tp.open=new Set();
 tp.rows=[{id:'a',name:'Alpha',target_specialties:[]},{id:'b',name:'Beta',target_specialties:[]},{id:'c',name:'Gamma',target_specialties:[]},{id:'d',name:'Delta',target_specialties:[]}];
 const now=new Date().toISOString();tp.dists=[{id:'d1',name:'A',list_uploaded_at:now},{id:'d2',name:'B',list_uploaded_at:now},{id:'d3',name:'C',list_uploaded_at:now}];
 tp.avail=new Map([['d1',new Set(['c','b'])],['d2',new Set(['c','b'])],['d3',new Set(['c','d'])]]);tp.page=0;
 byId('tpSearch').value='';byId('tpFilter').value='';byId('tpForm').value='';renderTalkingPoints();
 const order=[...byId('tpList').querySelectorAll('[data-tp-id]')].map(x=>x.dataset.tpId).join('');
 ok('product info: products at the most distributors first, then A to Z',order==='cbda');
 tp.rows=snap;tp.dists=sd;tp.avail=sa;}
 {ok('birthdays: days away counts across the year end',dpDaysAway(18,12,new Date(2026,11,11))===7&&dpDaysAway(2,1,new Date(2026,11,30))===3&&dpDaysAway(11,12,new Date(2026,11,11))===0);
 ok('birthdays: Feb 29 counts as Feb 28 in other years',dpDaysAway(29,2,new Date(2027,1,20))===8);
 currentProfile={id:'s1',role:'supervisor',status:'active'};bd.month=12;
 bd.rows=[{doctor_id:'x1',doctor_name:'Dr One',specialty:'Cardio',kind:'birthday',day:18,month:12,year:1980},{doctor_id:'x1',doctor_name:'Dr One',kind:'kid',person:'Sami',gender:'boy',day:25,month:12,year:2015},{doctor_id:'x2',doctor_name:'Dr Two',kind:'anniversary',person:'Rana',day:3,month:12}];
 renderBirthdays(new Date(2026,11,11));const t=byId('bdList');
 ok('birthdays: list shows doctor, child and anniversary with ages',t.querySelectorAll('tbody tr').length===3&&t.textContent.includes('turns 46')&&t.textContent.includes('Sami')&&t.textContent.includes('Son')&&t.textContent.includes('turns 11')&&t.textContent.includes('Anniversary'));
 ok('birthdays: coming within 7 days is highlighted, past is marked',t.querySelectorAll('tr.bd-soon').length===1&&t.textContent.includes('In 7 days')&&t.textContent.includes('Passed'));
 let saved=null;const realRpc3=supabaseClient.rpc,realFrom3=supabaseClient.from;
 supabaseClient.from=tb=>tb==='doctor_personal'?{select(){return this;},eq(){return this;},async maybeSingle(){return {data:{doctor_id:'x1',birth_day:18,birth_month:12,kids:[{name:'Sami',gender:'boy',day:25,month:12,year:2015}],facebook_url:'javascript:alert(1)',instagram_url:'https://instagram.com/a',whatsapp:'+963 944 000'},error:null};}}:realFrom3.call(supabaseClient,tb);
 supabaseClient.rpc=async(n,a)=>{if(n==='save_doctor_personal'){saved=a;return {data:{ok:true},error:null};}return realRpc3.call(supabaseClient,n,a);};
 const pr=openDoctorPersonal('x1','Dr One');await wait(20);const dlg=document.querySelector('dialog');
 ok('personal info: card opens with saved birthday and child',!!dlg&&dlg.querySelector('[data-f="birth_day"]').value==='18'&&dlg.querySelectorAll('.dp-kid').length===1&&dlg.querySelector('[data-k="name"]').value==='Sami');
 ok('personal info: unsafe links are not clickable, safe ones are',![...dlg.querySelectorAll('a')].some(a=>/javascript/i.test(a.getAttribute('href')))&&!!dlg.querySelector('a[href="https://instagram.com/a"]')&&!!dlg.querySelector('a[href="https://wa.me/963944000"]'));
 dlg.querySelector('[data-kid-add]').click();const kr=dlg.querySelectorAll('.dp-kid')[1];kr.querySelector('[data-k="name"]').value='Lina';kr.querySelector('[data-k="day"]').value='5';
 dlg.querySelector('[data-ok]').click();await wait(10);
 ok('personal info: half a date is refused before saving',!saved&&!dlg.querySelector('[data-err]').classList.contains('hidden'));
 kr.querySelector('[data-k="month"]').value='3';dlg.querySelector('#dp_marital_status').value='married';dlg.querySelector('[data-ok]').click();await wait(20);
 ok('personal info: saves the card with children through the server',!!saved&&saved.p_doctor==='x1'&&saved.p_info.kids.length===2&&saved.p_info.kids[1].name==='Lina'&&saved.p_info.marital_status==='married'&&saved.p_info.birth_month==='12');
 supabaseClient.rpc=realRpc3;supabaseClient.from=realFrom3;
 currentProfile={id:'m1',role:'member',status:'active'};let opened=false;const o2=supabaseClient.from;supabaseClient.from=tb=>{if(tb==='doctor_personal')opened=true;return o2.call(supabaseClient,tb);};
 await openDoctorPersonal('x1','Dr One');supabaseClient.from=o2;
 ok('personal info: members cannot open the card',!opened&&!document.querySelector('dialog'));
 currentProfile={id:'p3',role:'platform_admin',status:'active'};}
 // analytics: no toast when the page loads in the background
 {const seen=[];const rt=window.toast;const realT=toast;
 toast=(m,t)=>{seen.push(String(m));};
 try{await loadAnalytics();}catch(_){}
 const quiet=!seen.some(m=>m.startsWith('Analytics updated'));
 try{await loadAnalytics({announce:true});}catch(_){}
 toast=realT;
 ok('analytics: no "updated" message on hover/background load, only after Run',quiet&&(seen.some(m=>m.startsWith('Analytics updated'))||seen.length>0));}
 // phase AB: team plans filter, assessments, scorecard, missing products, announcements
 {currentProfile={id:'p3',role:'platform_admin',status:'active',full_name:'Admin'};await wait(300);
 const SD={uid:'p3',members:[{id:'m1',full_name:'Kamal',member_code:'MO001'},{id:'m2',full_name:'Fatima',member_code:'MO007'},{id:'m3',full_name:'Omar'}],mta:[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t1'},{member_id:'m3',team_id:'t2'}],teams:[{id:'t1',name:'Team 1'},{id:'t2',name:'Team 2'}],supervisors:[{id:'s1',full_name:'Hani'}]};
 Object.assign(scopeData,{uid:'p3',members:[{id:'m1',full_name:'Kamal',member_code:'MO001'},{id:'m2',full_name:'Fatima',member_code:'MO007'},{id:'m3',full_name:'Omar'}],mta:[{member_id:'m1',team_id:'t1'},{member_id:'m2',team_id:'t1'},{member_id:'m3',team_id:'t2'}],teams:[{id:'t1',name:'Team 1'},{id:'t2',name:'Team 2'}],supervisors:[{id:'s1',full_name:'Hani'}]});
 const realRpc=supabaseClient.rpc,realFrom=supabaseClient.from;
 supabaseClient.rpc=async(n,a)=>n==='plan_team_overview'?{data:[{member_id:'m1',name:'Kamal',planned:3,visited:1,week_planned:5,week_visited:2},{member_id:'m3',name:'Omar',planned:0,visited:0,week_planned:0,week_visited:0}],error:null}:realRpc.call(supabaseClient,n,a);
 await loadPlanTeam(true);const tsel=byId('planTeamTeam');
 ok('team plans: admin sees a team filter with member counts',!tsel.classList.contains('hidden')&&tsel.options.length===3&&tsel.options[1].textContent==='Team 1 (1)');
 tsel.value='t2';await loadPlanTeam(true);
 ok('team plans: picking a team shows only its members',byId('planTeamTable').textContent.includes('Omar')&&!byId('planTeamTable').textContent.includes('Kamal'));
 tsel.value='';
 // assessments
 as.loaded=true;as.crit=[{id:'c1',kind:'double_visit',label:'Punctuality (on time)',sort:1},{id:'c2',kind:'double_visit',label:'Product knowledge',sort:2},{id:'c3',kind:'quiz',label:'Prices and offers',sort:1}];
 as.names={s1:'Hani',p3:'Admin'};
 as.rows=[{id:'a1',member_id:'m1',assessor_id:'s1',kind:'double_visit',assessed_on:todayISO(),avg_score:6,items_scored:2,scores:[{c:'c1',label:'Punctuality (on time)',score:9},{c:'c2',label:'Product knowledge',score:3}],improvements:'Learn the product cards'},
  {id:'a2',member_id:'m1',assessor_id:'s1',kind:'quiz',assessed_on:shiftISO(todayISO(),-10),avg_score:8,items_scored:1,scores:[{c:'c3',label:'Prices and offers',score:8}]},
  {id:'a3',member_id:'m3',assessor_id:'p3',kind:'quiz',assessed_on:shiftISO(todayISO(),-200),avg_score:5,items_scored:1,scores:[]}];
 byId('asTeam').innerHTML='<option value="">All</option><option value="t1">Team 1</option>';fillAsMembers();byId('asPeriod').value='3m';renderAssess();
 ok('assessments: list shows those in the chosen period',byId('asList').querySelectorAll('tbody tr').length===2&&byId('asList').textContent.includes('60%'));
 byId('asMember').value='m1';renderAssess();const pf=byId('asPortfolio');
 ok('assessments: a member portfolio shows overall average and weakest item first',!pf.classList.contains('hidden')&&pf.textContent.includes('70%')&&pf.querySelector('.as-item').textContent.includes('Product knowledge')&&pf.textContent.includes('Focus')&&pf.textContent.includes('Learn the product cards'));
 let saved=null;supabaseClient.rpc=async(n,a)=>{if(n==='save_assessment'){saved=a;return {data:'new',error:null};}return realRpc.call(supabaseClient,n,a);};
 supabaseClient.from=t=>t==='assessment_criteria'||t==='member_assessments'?{select(){return this;},eq(){return this;},order(){return this;},range(){return Promise.resolve({data:t==='assessment_criteria'?as.crit:as.rows,error:null});},then(r){return Promise.resolve({data:t==='assessment_criteria'?as.crit:as.rows,error:null}).then(r);}}:realFrom.call(supabaseClient,t);
 const pr=openAssessment(null,'m2');await wait(20);let dlg=document.querySelector('dialog');
 ok('assessments: new form lists the items of the chosen type',!!dlg&&dlg.querySelectorAll('.as-row').length===2&&dlg.querySelector('#asfMember').value==='m2');
 dlg.querySelector('[data-ok]').click();await wait(10);
 ok('assessments: refuses to save with no scores',!saved&&!dlg.querySelector('[data-err]').classList.contains('hidden'));
 const sels=dlg.querySelectorAll('[data-score]');sels[0].value='10';sels[0].dispatchEvent(new Event('change',{bubbles:true}));
 ok('assessments: shows the live average',dlg.querySelector('[data-avg]').textContent.includes('10 / 10'));
 dlg.querySelector('#asfKind').value='quiz';dlg.querySelector('#asfKind').dispatchEvent(new Event('change'));
 ok('assessments: switching type loads that type items',dlg.querySelectorAll('.as-row').length===1&&dlg.querySelector('.as-row').dataset.label==='Prices and offers');
 dlg.querySelector('[data-score]').value='7';dlg.querySelector('[data-ok]').click();await wait(30);
 ok('assessments: saves member, type, date and scores',!!saved&&saved.p_member==='m2'&&saved.p_kind==='quiz'&&saved.p_scores.length===1&&saved.p_scores[0].score==='7'&&saved.p_date===todayISO());
 await wait(30);document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch(_){};d.remove();});
 currentProfile={id:'s2',role:'supervisor',status:'active'};openAssessment(as.rows[0]);await wait(20);dlg=document.querySelector('dialog');
 ok('assessments: an assessment by another supervisor opens read-only',!!dlg&&!dlg.querySelector('[data-ok]')&&dlg.querySelector('#asfMember').disabled&&dlg.querySelector('[data-score]').disabled);
 dlg.querySelector('[data-cancel]').click();await wait(10);
 currentProfile={id:'p3',role:'platform_admin',status:'active'};supabaseClient.rpc=realRpc;supabaseClient.from=realFrom;
 // scorecard
 sc.data={from:'2026-12-01',to:'2026-12-31',through:'2026-12-11',members:[{id:'m1',name:'Kamal',code:'MO001',team:'Team 1',working_days:9,days_off:1,reports:8,reports_late:1,doctor_visits:64,pharmacy_visits:5,doctors:100,covered:45,a_doctors:20,a_covered:18,planned:50,plan_done:40,sample_units:30,sample_value:150000,gifts:1,gift_value:20000,assessments:1,assessment_avg:7.5,missing_reported:3}]};
 sc.prev={members:[{doctor_visits:50,doctors:100,covered:40,a_doctors:20,a_covered:10,working_days:20,days_off:0}]};renderScorecard();
 ok('scorecard: tiles show totals and change vs last month',byId('scTiles').textContent.includes('64')&&byId('scTiles').textContent.includes('45%')&&byId('scTiles').querySelector('.sc-delta.up')&&byId('scTiles').textContent.includes('90%'));
 ok('scorecard: member row shows per-day visits, coverage and assessment',byId('scTable').textContent.includes('8')&&byId('scTable').textContent.includes('45%')&&byId('scTable').textContent.includes('75%'));
 ok('scorecard: month range helpers',monthRange('2026-02').join()==='2026-02-01,2026-02-28'&&prevMonth('2026-01')==='2025-12');
 // missing products
 mp.products=[{id:'p1',name:'Amidon',name_ar:'أميدون'},{id:'p2',name:'Beta'}];mp.picked=['p1','p2'];renderMissingChips();
 ok('missing: chosen products show as chips',byId('visitMissingChips').querySelectorAll('.chip').length===2);
 byId('visitMissingChips').querySelector('[data-mp-x="p2"]').click();
 ok('missing: a chip can be removed',mp.picked.length===1&&mp.picked[0]==='p1');
 byId('visitType').value='pharmacy';byId('visitType').dispatchEvent(new Event('change'));
 ok('missing: the field only shows for pharmacy visits',!byId('visitMissingField').classList.contains('hidden'));
 byId('visitType').value='doctor';byId('visitType').dispatchEvent(new Event('change'));
 ok('missing: hidden for doctor visits',byId('visitMissingField').classList.contains('hidden'));
 let setCall=null;supabaseClient.rpc=async(n,a)=>{if(n==='member_set_missing_products'){setCall=a;return {data:1,error:null};}return realRpc.call(supabaseClient,n,a);};
 await saveMissingFor('v1',['p1']);supabaseClient.rpc=realRpc;
 ok('missing: saves the products for the visit',setCall&&setCall.p_visit_id==='v1'&&setCall.p_product_ids[0]==='p1');
 mp.report={from:'2026-12-06',to:'2026-12-11',reports:4,pharmacies:3,products:[{product_id:'p1',name:'Amidon',name_ar:'أميدون',times:3,pharmacies:2,members:2,last:'2026-12-10',details:[{date:'2026-12-10',pharmacy:'Al Shifa',member:'Kamal'}]}]};
 mp.open=new Set();renderMissingReport();
 ok('missing: report lists products with counts',byId('mpTable').textContent.includes('Amidon')&&byId('mpSummary').textContent.includes('1 product(s)'));
 byId('mpTable').querySelector('[data-mp-open]').click();
 ok('missing: "Where" shows the pharmacies',byId('mpTable').textContent.includes('Al Shifa'));
 byId('mpFrom').value='';byId('mpTo').value='';const rg=mpRange();
 ok('missing: default period is the current week',rg[0]===weekStartISO(todayISO())&&rg[1]===todayISO());
 // announcements
 Object.assign(scopeData,SD);annFormReady=false;await setupAnnForm();
 ok('announcements: admin sees everyone / all supervisors / all members options',!byId('annAudAdmin').classList.contains('hidden')&&byId('annTeams').querySelectorAll('input').length===2&&byId('annPeople').querySelectorAll('input').length===4);
 byId('annTeams').querySelector('input[value="t1"]').checked=true;byId('annPeople').querySelector('input[value="m3"]').checked=true;
 let aud=annAudience();
 ok('announcements: audience collects teams and people',aud.team_ids[0]==='t1'&&aud.person_ids[0]==='m3'&&aud.include_supervisors===true&&aud.label.includes('Team 1')&&!aud.everyone);
 currentProfile={id:'s1',role:'supervisor',status:'active'};Object.assign(scopeData,SD,{uid:'s1'});byId('annEveryone').checked=true;await setupAnnForm();aud=annAudience();
 ok('announcements: supervisors cannot send to everyone',byId('annAudAdmin').classList.contains('hidden')&&!aud.everyone&&byId('annPeople').querySelectorAll('input').length===3);
 byId('annEveryone').checked=false;
 ann.rows=[{announcement_id:'x1',read_at:null,announcements:{id:'x1',title:'Meeting',body:'Sunday 9am',author_id:'p3',created_at:'2026-12-11T10:00:00Z'}},{announcement_id:'x2',read_at:'2026-12-10',announcements:{id:'x2',title:'Old',body:'b',author_id:'p3',created_at:'2026-12-01T10:00:00Z'}}];ann.sent=[{id:'x1',title:'Meeting',audience_label:'Team 1',created_at:'2026-12-11T10:00:00Z',announcement_recipients:[{read_at:null},{read_at:'x'}]}];
 renderAnnouncements();
 ok('announcements: unread ones show a confirm button, sent ones show read count',byId('annInbox').querySelectorAll('[data-ann-ack]').length===1&&byId('annSent').textContent.includes('1 / 2'));
 currentProfile={id:'p3',role:'platform_admin',status:'active'};}
 // assessments with points per item (coaching form) + announcement picker
 {currentProfile={id:'p3',role:'platform_admin',status:'active'};await wait(50);
 Object.assign(scopeData,{uid:'p3',members:[{id:'m1',full_name:'Kamal'}],mta:[{member_id:'m1',team_id:'t1'}],teams:[{id:'t1',name:'Team 1'}],supervisors:[]});
 as.loaded=true;as.crit=[{id:'k1',kind:'double_visit',label:'Appearance',sort:1,max_points:5},{id:'k2',kind:'double_visit',label:'Real objection',sort:2,max_points:10}];as.rows=[];
 let saved=null;const rr=supabaseClient.rpc;supabaseClient.rpc=async(n,a)=>{if(n==='save_assessment'){saved=a;return {data:'x',error:null};}return rr.call(supabaseClient,n,a);};
 openAssessment(null,'m1');await wait(20);const dlg=document.querySelector('dialog');const sels=dlg.querySelectorAll('[data-score]');
 ok('coaching form: each item offers scores up to its own maximum',sels[0].options.length===7&&sels[1].options.length===12&&dlg.textContent.includes('/ 5'));
 ok('coaching form: double visit asks for doctor and area',!dlg.querySelector('[data-dv]').classList.contains('hidden'));
 sels[0].value='4';sels[1].value='8';sels[1].dispatchEvent(new Event('change',{bubbles:true}));
 ok('coaching form: total shows points and percent',dlg.querySelector('[data-avg]').textContent.includes('12 / 15')&&dlg.querySelector('[data-avg]').textContent.includes('80%'));
 dlg.querySelector('#asfDoctor').value='Dr Sami';dlg.querySelector('#asfArea').value='Mezzeh';dlg.querySelector('[data-ok]').click();await wait(40);
 ok('coaching form: saves points with maximums, doctor and area',saved&&saved.p_scores[0].max===5&&saved.p_scores[1].score==='8'&&saved.p_doctor==='Dr Sami'&&saved.p_area==='Mezzeh');
 supabaseClient.rpc=rr;document.querySelectorAll('dialog').forEach(d=>{try{d.close();}catch(_){};d.remove();});
 annFormReady=false;await setupAnnForm();
 ok('announcements: teams and people are aligned pick rows, not chips',byId('annTeams').querySelectorAll('.pick').length===1&&!byId('annTeams').querySelector('.chip')&&byId('annTeams').textContent.includes('1 member(s)'));
 byId('annTeams').querySelector('input').checked=true;byId('annTeams').querySelector('input').dispatchEvent(new Event('change',{bubbles:true}));
 ok('announcements: summary shows who will receive it',byId('annSummary').textContent.includes('Team 1')&&byId('annSummary').classList.contains('ready'));
 byId('annTeams').querySelector('input').checked=false;}
 // announcements inbox wording per role
 {const keep=currentProfile;ann.sent=[];
 currentProfile={id:'p3',role:'platform_admin',status:'active'};ann.rows=[];renderAnnouncements();
 ok('announcements: admin with nothing received does not see the member inbox text',byId('annInboxCard').classList.contains('hidden'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};renderAnnouncements();
 ok('announcements: supervisor inbox says from the administrator and sits below the send form',!byId('annInboxCard').classList.contains('hidden')&&byId('annInboxHint').textContent.startsWith('Messages from the administrator.')&&byId('annSentCard').nextElementSibling===byId('annInboxCard'));
 currentProfile={id:'m1',role:'member',status:'active'};renderAnnouncements();
 ok('announcements: member sees the inbox first with the supervisor wording',byId('annInboxHint').textContent.includes('your supervisor')&&byId('annInboxCard').nextElementSibling===byId('annSendCard'));
 currentProfile=keep;}
 // archive: tasks and announcements
 {const keep=currentProfile;currentProfile={id:'m1',role:'member',status:'active'};
 taskData.mine=[{task_id:'t1',status:'done',tasks:{id:'t1',title:'Done one',creator_role:'supervisor',created_at:'2026-12-01'}},{task_id:'t2',status:'open',tasks:{id:'t2',title:'Open one',creator_role:'supervisor',created_at:'2026-12-01'}}];
 taskData.mineCounts={open:1,done:1,archived:2};taskData.mineTotal=2;byId('taskMineFilter').value='all';renderTaskMine();
 ok('archive: only finished tasks can be archived by the member',byId('taskMineList').querySelectorAll('[data-task-archive]').length===1&&byId('taskMineList').querySelector('[data-task-archive]').dataset.taskArchive==='t1'&&byId('taskMineCount').textContent.includes('2 archived'));
 let call=null;const rr=supabaseClient.rpc;supabaseClient.rpc=async(n,a)=>{if(/^archive_/.test(n)){call=[n,a];return {data:null,error:null};}return {data:{rows:[],total:0},error:null};};
 byId('taskMineList').querySelector('[data-task-archive]').click();await wait(20);
 ok('archive: member archive calls archive_my_task',call&&call[0]==='archive_my_task'&&call[1].p_task_id==='t1'&&call[1].p_archive===true);
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 taskData.sent=[{id:'a',title:'Fin',finished:true,task_assignees:[{user_id:'m1',status:'done'}],created_at:'2026-12-01'},{id:'b',title:'Running',finished:false,task_assignees:[{user_id:'m1',status:'open'}],created_at:'2026-12-01'},{id:'c',title:'Old',finished:true,archived_at:'2026-12-02',task_assignees:[],created_at:'2026-12-01'}];
 taskData.sentCounts={active:1,finished:1,archived:1};byId('taskSentFilter').value='all';renderTaskSent();
 ok('archive: assigner archives finished tasks, cancels running ones, restores archived',byId('taskSentList').querySelector('[data-task-archive="a"]')&&byId('taskSentList').querySelector('[data-task-cancel="b"]')&&byId('taskSentList').querySelector('[data-task-unarchive="c"]'));
 call=null;byId('taskSentList').querySelector('[data-task-archive="a"]').click();await wait(20);
 ok('archive: assigner archive calls archive_task',call&&call[0]==='archive_task'&&call[1].p_task_id==='a');
 supabaseClient.rpc=rr;
 currentProfile={id:'m1',role:'member',status:'active'};ann.sent=[];
 ann.rows=[{announcement_id:'x1',read_at:'2026-12-10',hidden_at:null,announcements:{id:'x1',title:'Read one',body:'b',author_id:'p3',created_at:'2026-12-10'}},{announcement_id:'x2',read_at:null,announcements:{id:'x2',title:'New one',body:'b',author_id:'p3',created_at:'2026-12-11'}},{announcement_id:'x3',read_at:'2026-12-01',hidden_at:'2026-12-02',announcements:{id:'x3',title:'Hidden one',body:'b',author_id:'p3',created_at:'2026-12-01'}}];
 byId('annInboxFilter').value='current';renderAnnouncements();
 ok('archive: read announcements can be archived, unread must be confirmed first',byId('annInbox').querySelector('[data-ann-hide="x1"]')&&byId('annInbox').querySelector('[data-ann-ack="x2"]')&&!byId('annInbox').textContent.includes('Hidden one'));
 byId('annInboxFilter').value='archived';renderAnnouncements();
 ok('archive: archived view shows hidden announcements with Restore',byId('annInbox').textContent.includes('Hidden one')&&byId('annInbox').querySelector('[data-ann-unhide="x3"]'));
 byId('annInboxFilter').value='current';
 currentProfile={id:'s1',role:'supervisor',status:'active'};ann.rows=[];ann.sent=[{id:'y1',title:'Live',created_at:'2026-12-11',announcement_recipients:[]},{id:'y2',title:'Gone',archived_at:'2026-12-11',created_at:'2026-12-01',announcement_recipients:[]}];
 byId('annSentFilter').value='current';renderAnnouncements();
 ok('archive: sent list hides archived and offers Archive',byId('annSent').textContent.includes('Live')&&!byId('annSent').textContent.includes('Gone')&&byId('annSent').querySelector('[data-ann-arch="y1"]'));
 byId('annSentFilter').value='current';currentProfile=keep;}
 // finance: payroll month, unpaid leave notes, lock, changes, edit line, Excel model
 {currentProfile={id:'p3',role:'platform_admin',status:'active'};
 Object.assign(fin,{setup:true,titles:[{id:'tR',name:'Representative',is_active:true,defaults:{cB:600000,cT:100000,cU:30000}}],
  heads:[{id:'hE',name:'Employees',kind:'people',is_active:true,sort:1},{id:'hG',name:'Gifts',kind:'items',is_active:true,sort:2}],
  comps:[{id:'cB',name:'Basic salary',kind:'earning',sort:1,is_active:true},{id:'cT',name:'Transport allowance',kind:'earning',sort:2,is_active:true,default_amount:80000},{id:'cU',name:'Unpaid leave',kind:'deduction',sort:3,is_active:true,is_unpaid_leave:true,default_amount:25000},{id:'cA',name:'Advance',kind:'deduction',sort:4,is_active:true}],
  people:[{id:'pK',full_name:'Kamal',title_id:'tR',heading_id:'hE',profile_id:'m1',is_active:true},{id:'pF',full_name:'Fatima',title_id:'tR',heading_id:'hE',is_active:true}],profiles:[]});
 byId('finMonth').value='2026-12';fin.period=null;fin.prev={id:'old',month:'2026-11-01'};renderFinance();
 ok('finance: empty month offers to prepare it from fixed pay',!!byId('finBody').querySelector('[data-fin-create]')&&byId('finPayBody').textContent.includes('fixed pay')&&!byId('finBody').textContent.includes('copy of'));
 fin.period={id:'P',month:'2026-12-01',status:'draft',created_at:'2026-12-01'};
 fin.lines=[{id:'L1',heading_id:'hE',person_id:'pK',label:'Kamal',title_name:'Representative',values:{cB:600000,cT:100000},unpaid_days:0},{id:'L2',heading_id:'hG',label:'Doctor gifts',amount:250000,values:{}}];
 fin.prevLines=[{id:'O1',heading_id:'hE',person_id:'pK',label:'Kamal',values:{cB:550000,cT:100000}},{id:'O2',heading_id:'hG',label:'Doctor gifts',amount:250000,values:{}}];
 fin.unpaid=[{person_id:'pK',days:2,dates:['2026-12-03','2026-12-09']}];renderFinance();const B=byId('finPayBody'),BM=byId('finBody');
 ok('finance: totals per heading and the grand total',BM.querySelector('.fin-total').textContent.includes('950,000')&&B.textContent.includes('700,000'));
 ok('finance: unpaid days off show a note with the title default rate',B.querySelector('.fin-note')&&B.querySelector('.fin-note').textContent.includes('2')&&B.querySelector('[data-fin-unpaid]').dataset.amt==='60000');
 ok('finance: cells that changed from last month are marked',B.querySelectorAll('.fin-ch').length===1&&B.querySelector('.fin-ch').title.includes('550,000'));
 ok('finance: people from the list not yet in this month can be added',B.querySelector('[data-fin-addsel="hE"]')&&B.querySelector('[data-fin-addsel="hE"]').textContent.includes('Fatima'));
 let upd=null;const rf=supabaseClient.from;supabaseClient.from=t=>t==='fin_lines'?{update(v){upd=v;return {eq:async()=>({error:null})};},delete(){return {eq:async()=>({error:null})};}}:rf.call(supabaseClient,t);
 const lf=loadFinance;
 B.querySelector('[data-fin-unpaid]').click();await wait(20);
 ok('finance: applying the note deducts days × rate',upd&&upd.values.cU===60000&&upd.unpaid_days===2);
 upd=null;finEditLine(fin.lines[0]);await wait(20);let dlg=document.querySelector('dialog');
 ok('finance: edit shows every column with its default as a hint',dlg.querySelector('#fl_cA')&&dlg.querySelector('#fl_cT').placeholder==='100,000');
 const d=dlg.querySelector('#flDays');d.value='3';d.dispatchEvent(new Event('input',{bubbles:true}));
 ok('finance: unpaid days fill the deduction at the rate',dlg.querySelector('#fl_cU').value==='90,000'&&dlg.querySelector('[data-sum]').textContent.includes('610,000'));
 const a=dlg.querySelector('#fl_cA');a.value='50000';a.dispatchEvent(new Event('input',{bubbles:true}));
 ok('finance: money boxes format with thousands separators',a.value==='50,000');
 dlg.querySelector('[data-ok]').click();await wait(30);
 ok('finance: saving stores amounts as numbers',upd&&upd.values.cA===50000&&upd.values.cU===90000&&upd.unpaid_days===3&&upd.values.cB===600000);
 supabaseClient.from=rf;document.querySelectorAll('dialog').forEach(x=>{try{x.close();}catch(_){};x.remove();});
 fin.lines[0].values={cB:600000,cT:100000,cU:60000};fin.lines[0].unpaid_days=2;
 fin.period.status='approved';fin.period.approved_at='2026-12-12';renderFinance();
 ok('finance: an approved month is locked (no edit buttons, reopen offered)',!B.querySelector('[data-fin-edit]')&&BM.querySelector('[data-fin-reopen]')&&B.textContent.includes('locked')&&!B.querySelector('.fin-note'));
 const M=finExcelModel();
 ok('finance: Excel model has earnings then deductions, sections and totals',M.earn.map(c=>c.id).join()==='cB,cT'&&M.ded.map(c=>c.id).join()==='cU'&&M.people[0].lines[0].days===2&&M.items[0].lines[0].amount===250000&&M.grand.net===890000);
 ok('finance: Excel model lists changes from last month',M.changes.some(x=>x.col==='Basic salary'&&x.was===550000&&x.now===600000)&&M.changes.some(x=>x.col==='Unpaid leave'));
 fin.period=null;fin.lines=[];fin.unpaid=[];}
 // product cards: tabs, dosage, competitor list
 {currentProfile={id:'p3',role:'platform_admin',status:'active'};tp.dists=[];
 const cl=Array.from({length:9},(_,i)=>({name:'Comp '+i,company:'Co',detail:'B1 100 mg',price:String(10000+i),pack:'20 Tab'}));
 const P={id:'zz',name:'Vita Nerve',composition:'B1 200 mg',dosage:'Once daily',talking_points:'Strong',target_specialties:[],competitor_list:cl,public_price:30000};
 const box=document.createElement('div');box.innerHTML=tpCard(P,{open:true});document.body.appendChild(box);const c=box.firstElementChild;
 ok('product card: Overview, Selling and Competitors tabs with count',[...c.querySelectorAll('.tp-tab')].map(t=>t.textContent).join('|')==='Overview|Selling|Competitors (9)');
 ok('product card: overview shows dosage and composition first',c.querySelector('.tp-pane.on').textContent.includes('Once daily')&&!c.querySelector('[data-pane="cmp"]').classList.contains('on'));
 c.querySelector('[data-tp-tab="cmp"]').click();
 ok('product card: switching to Competitors shows the list',c.querySelector('[data-pane="cmp"]').classList.contains('on')&&!c.querySelector('[data-pane="ov"]').classList.contains('on'));
 ok('product card: long competitor lists show 6 then Show all',c.querySelector('.cmp-list').classList.contains('cmp-cut')&&c.querySelectorAll('.cmp-extra').length===3&&c.querySelector('[data-tp-cmpall]'));
 c.querySelector('[data-tp-cmpall]').click();
 ok('product card: Show all reveals every competitor',!c.querySelector('.cmp-list').classList.contains('cmp-cut')&&!c.querySelector('[data-tp-cmpall]'));
 ok('product card: competitor prices are formatted',c.querySelector('.cmp-side b').textContent==='10,000');
 const Q={id:'zq',name:'Plain',composition:'X 5 mg',competitor_list:[]};box.innerHTML=tpCard(Q,{open:true});
 ok('product card: no tabs when there is only an overview',!box.querySelector('.tp-tabs')&&box.querySelector('.tp-pane.on'));
 box.remove();
 let sent=null;const rr=supabaseClient.rpc;supabaseClient.rpc=async(n,a)=>{if(n==='admin_set_product_info'){sent=a;return {error:null};}return rr.call(supabaseClient,n,a);};
 tp.specs=[];editTalkingPoints(P);await wait(30);const dlg=document.querySelector('dialog');
 ok('product editor: competitor list shows one line per competitor',dlg.querySelector('#piCmpList').value.split(String.fromCharCode(10)).length===9&&dlg.querySelector('#piCmpList').value.startsWith('Comp 0 | Co | B1 100 mg | 10000 | 20 Tab'));
 dlg.querySelector('#piCmpList').value=['New one | NewCo | Zinc 5 mg | 9000','','| no name'].join(String.fromCharCode(10));dlg.querySelector('#piDose').value='Twice daily';
 dlg.querySelector('[data-ok]').click();await wait(40);
 ok('product editor: saves dosage and parses competitor lines',sent&&sent.p_info.dosage==='Twice daily'&&sent.p_info.competitor_list.length===1&&sent.p_info.competitor_list[0].company==='NewCo'&&sent.p_info.competitor_list[0].price==='9000');
 supabaseClient.rpc=rr;document.querySelectorAll('dialog').forEach(x=>{try{x.close();}catch(_){};x.remove();});}
 // bulk distributor lists: sheet matching and parsing
 {const sd=tp.dists,sr=tp.rows;tp.dists=[{id:'d1',name:'Samman'},{id:'d2',name:'Dam'},{id:'d3',name:'Hiba'}];
 ok('bulk lists: sheet names find their distributor',distSheetMatch('Al Samman 12-2026').id==='d1'&&distSheetMatch('Dama Pharma').id==='d2'&&distSheetMatch('New Hiba').id==='d3'&&distSheetMatch('Other')===null);
 tp.rows=[{id:'b1',name:'Paramax 120 mg Suspension',name_ar:'باراماكس 120 ملغ معلق',target_specialties:[]},{id:'b2',name:'Azmatalin Syrup',name_ar:'ازماتالين شراب',target_specialties:[]},{id:'b3',name:'Vita Zinc Drops',name_ar:'فيتا زنك نقط',target_specialties:[]}];
 const ps=distParseSheet([['اسم المادة','العرض'],['باراماكس 120 ملغ معلق','10+3'],['ازماتالين شراب','غير متوفر'],['فيتا زنك نقط',''],['صنف غريب','5+1']]);
 ok('bulk lists: header skipped, offers, not available and unmatched rows',ps.rows===4&&ps.avail.length===2&&ps.avail[0].line==='باراماكس 120 ملغ معلق | 10+3'&&ps.na.length===1&&ps.na[0].id==='b2'&&ps.unmatched.length===1);
 tp.dists=sd;tp.rows=sr;}
 // product search ranks by how well the name matches
 {const sr=tp.rows,sd=tp.dists;tp.dists=[{id:'dd',name:'D',list_uploaded_at:new Date().toISOString()}];tp.avail=new Map([['dd',new Set(['s2'])]]);
 tp.rows=[{id:'s1',name:'Paramax 120 mg Suspension',name_ar:'باراماكس 120',target_specialties:[]},{id:'s2',name:'Vita Gesic',name_ar:'فيتا جيزيك',composition:'Paracetamol 500 mg',target_specialties:[]},{id:'s3',name:'Amidon',name_ar:'أميدون',talking_points:'not paramax',target_specialties:[]}];
 tp.page=0;byId('tpFilter').value='';byId('tpForm').value='';byId('tpCat').value='';byId('tpSearch').value='para';renderTalkingPoints();
 const t=[...byId('tpList').querySelectorAll('.tp-card,[data-tp-id]')].map(x=>x.textContent);
 ok('product search: name that starts with the typing comes first, even if less available',byId('tpList').textContent.indexOf('Paramax 120')<byId('tpList').textContent.indexOf('Vita Gesic'));
 byId('tpSearch').value='';tp.rows=sr;tp.dists=sd;}
 // report punctuality view
 {rp.data={from:'2026-12-01',to:'2026-12-31',members:[{id:'m1',name:'Kamal',code:'MO001',team:'Team 1',expected:10,on_time:6,late:3,missed:1,pending:0,late_dates:['2026-12-02','2026-12-03','2026-12-05'],missed_dates:['2026-12-06']}]};renderPunctuality();
 ok('reporting: counts and review flag per member',byId('rpTable').textContent.includes('Kamal')&&byId('rpTable').querySelector('.status-tag.suspended')&&byId('rpTiles').textContent.includes('10'));
 byId('rpTable').querySelector('[data-rp-open]').click();
 ok('reporting: dates open on demand',byId('rpTable').textContent.includes('12-06')&&byId('rpTable').textContent.includes('12-03'));
 ok('reporting: Coaching has a Reporting tab',SUBNAV.coaching.subs.some(x=>x[0]==='reporting'));}
 // finance: report penalty suggestion
 {const sc0=fin.comps;fin.comps=[{id:'cr',name:'Report penalty',kind:'deduction',is_active:true,is_report_penalty:true,default_amount:5000,late3_amount:2000}];
 ok('finance: report penalty = missed × rate + each 3 late × rate',finRepAmount({missed:2,late:7})===14000&&finRepAmount({missed:0,late:2})===null);
 ok('finance: report penalty is never filled as a default',finDefaultFor({person_id:null},fin.comps[0])===null);
 fin.comps=sc0;}
 // bell in the top bar
 {setUnreadBadge(5);
 ok('bell: unread count shows on the top bar',byId('bellCount').textContent==='5'&&!byId('bellCount').classList.contains('hidden'));
 setUnreadBadge(0);ok('bell: count hidden at zero',byId('bellCount').classList.contains('hidden'));
 bell.items=[{id:'n1',event_type:'task_assigned',title:'New task',body:'Visit Dr X',created_at:new Date(Date.now()-300000).toISOString(),read_at:null},{id:'n2',event_type:'announcement',title:'Hello',body:'',created_at:new Date().toISOString(),read_at:'2026-01-01'}];renderBell();
 ok('bell: latest items with unread marked',byId('bellList').querySelectorAll('.bell-item').length===2&&byId('bellList').querySelector('.bell-item.unread').textContent.includes('New task')&&!byId('bellMarkAll').classList.contains('hidden'));
 bell.items=[];renderBell();ok('bell: empty state',byId('bellList').textContent.length>3&&byId('bellMarkAll').classList.contains('hidden'));
 ok('bell: opening notifications shares one routing function',typeof openNotificationItem==='function');}
 // home: needs-your-attention strip and account menu
 {const cp=currentProfile,rr=supabaseClient.rpc;currentProfile={id:'s',role:'supervisor',status:'active'};
 supabaseClient.rpc=async(n)=>n==='dashboard_attention'?{data:{missing:2,missing_day:'2026-12-12',approvals:3,gifts:0,tasks_sent_overdue:0,ann_unread:0,tasks_open:0,tasks_overdue:0,registrations:0}}:rr.call(supabaseClient,n);
 await loadAttention();
 ok('attention: supervisor sees missing reports and requests to decide',!byId('attnStrip').classList.contains('hidden')&&byId('attnStrip').querySelectorAll('[data-attn]').length===2&&byId('attnStrip').textContent.includes('2026-12-12'));
 supabaseClient.rpc=async(n)=>n==='dashboard_attention'?{data:{report_today:'submitted',tasks_open:0,tasks_overdue:0,ann_unread:0,my_requests_pending:0}}:rr.call(supabaseClient,n);currentProfile={id:'m',role:'member',status:'active'};
 await loadAttention();
 ok('attention: member with nothing pending sees the submitted report only',byId('attnStrip').querySelectorAll('.attn-item').length===1&&byId('attnStrip').querySelector('.attn-item.ok'));
 supabaseClient.rpc=rr;currentProfile=cp;
 setAcct(true);ok('account menu opens with profile, language, theme and sign out',!byId('acctMenu').classList.contains('hidden')&&byId('acctMenu').querySelectorAll('[data-acct]').length===4);setAcct(false);}
 // filter bars: one row, "More filters", chips
 {const bar=byId('tpBar');
 ok('filter bar: search and Show stay on the bar, group and form go under More filters',!!bar&&bar.querySelector('.fbar-row').contains(byId('tpSearch'))&&bar.querySelector('.fbar-row').contains(byId('tpFilter'))&&byId('tpBarPanel').contains(byId('tpCat'))&&byId('tpBarPanel').contains(byId('tpForm')));
 byId('tpCat').innerHTML='<option value="">All groups</option><option value="drops">Drops</option>';byId('tpCat').value='drops';refreshFilterBars();
 ok('filter bar: active extra filter shows as a chip and a count',bar.querySelector('.fb-n').textContent==='1'&&bar.querySelector('.fb-chip').textContent.includes('Drops'));
 bar.querySelector('.fb-chip').click();await wait(10);ok('filter bar: tapping the chip clears that filter',byId('tpCat').value===''&&bar.querySelector('.fb-n').textContent==='');
 ok('filter bar: coverage, reports, scorecard and reporting have bars',['cvBar','svBar','scBar','rpBar'].every(id=>byId(id))&&byId('cvBarPanel').contains(byId('cvClass'))&&byId('cvBar').contains(byId('cvSearch')));}
 // periods, remembered team, reporting breakdown, coverage filters
 {ok('period: last week and month comparisons',previousPeriod({mode:'cycle',from:'2026-12-13',to:'2026-12-19'}).from==='2026-12-06'&&previousPeriod({mode:'this_month',from:'2026-12-01',to:'2026-12-31'}).from==='2026-11-01'&&previousPeriod({mode:'range',from:'2026-12-10',to:'2026-12-12'}).to==='2026-12-09');
 ok('period: calendar week starts on Saturday',calendarWeek('2026-12-14').from==='2026-12-12'&&calendarWeek('2026-12-12').from==='2026-12-12');
 const sel=document.createElement('select');sel.id='zzTeam';sel.innerHTML='<option value="">All teams</option><option value="t1">A</option><option value="t2">B</option>';document.body.appendChild(sel);
 try{localStorage.removeItem('zy.team.zzTeam');}catch(_){}
 const cp=currentProfile;currentProfile={id:'a',role:'platform_admin',status:'active'};applyTeamDefault(sel,[{id:'t1'},{id:'t2'}]);
 ok('team filter: opens on the first team, not all teams',sel.value==='t1');
 sel.value='';sel.dispatchEvent(new Event('change'));const s2=sel.cloneNode(true);s2.id='zzTeam';delete s2.dataset.tdInit;applyTeamDefault(s2,[{id:'t1'},{id:'t2'}]);
 ok('team filter: remembers "All teams"',s2.value==='');sel.remove();currentProfile=cp;
 rp.data={from:'2026-12-13',to:'2026-12-19',members:[{id:'m1',name:'Kamal',working:5,days_off:1,admin_days:1,other_exceptions:0,meeting_days:1,expected:2,submitted:2,on_time:1,late:1,missed:0,pending:0,late_dates:['2026-12-14'],missed_dates:[]}]};renderPunctuality();
 const th=[...byId('rpTable').querySelectorAll('th')].map(x=>x.textContent);
 ok('reporting: working days, days off, admin days, meeting days, expected and submitted columns',['Working days','Days off','Admin days','Meeting days','Expected','Submitted'].every(h=>th.includes(h))&&!th.includes('Double visits'));
 ok('reporting: late number opens the reports',!!byId('rpTable').querySelector('[data-rp-go][data-kind="late"]'));
 coverageData=[{t:{label:''},d:{from:'2026-12-13',to:'2026-12-19',total:3,covered:1,missed:2,rows:[{id:'1',name:'Dr A',specialty:'Cardio',classification:'A',locations:'Mezzeh',visits:2,visited_by:'Kamal, Fatima',last_any:'2026-12-14'},{id:'2',name:'Dr B',specialty:'Derma',classification:'B',locations:'Malki',visits:0},{id:'3',name:'Dr C',specialty:'Cardio',classification:'A',locations:'Malki',visits:0}]}}];
 byId('cvShow').innerHTML='<option value="missed">m</option><option value="visited">v</option><option value="all">a</option>';fillCoverageFilters();byId('cvShow').value='all';byId('cvSpec').value='Cardio';renderCoverage();
 ok('coverage details: specialty filter and visited-by column',byId('cvResults').querySelectorAll('tbody tr').length===2&&byId('cvResults').textContent.includes('Kamal, Fatima'));
 byId('cvSpec').value='';byId('cvBy').value='Fatima';renderCoverage();ok('coverage details: filter by who visited',byId('cvResults').querySelectorAll('tbody tr').length===1);
 byId('cvBy').value='';byId('cvShow').value='missed';renderCoverage();}
 // coverage details: doctor search, everyone in "visited by", visits per doctor
 {byId('cvShow').value='all';byId('cvSearch').value='dr c';renderCoverage();
 ok('coverage details: search by doctor name',byId('cvResults').querySelectorAll('tbody tr').length===1&&byId('cvResults').textContent.includes('Dr C'));
 byId('cvSearch').value='';renderCoverage();
 const cp=currentProfile,sdm=scopeData.members,sdt=scopeData.mta;currentProfile={id:'s',role:'supervisor',status:'active'};scopeData.members=[{id:'x1',full_name:'Mariam'},{id:'x2',full_name:'Kamal'}];scopeData.mta=[];
 fillCoverageFilters();ok('coverage details: "visited by" lists every member in scope',[...byId('cvBy').options].map(o=>o.value).includes('Mariam'));
 const rr=supabaseClient.rpc;supabaseClient.rpc=async(n,a)=>n==='doctor_visit_history'?{data:{full:true,visits:[{id:'v1',date:'2026-12-14',time:'10:30',member:'Kamal',location:'Mezzeh',notes:'Asked for leaflets',samples:[{product:'Vita Nerve',quantity:2}]},{id:'v2',date:'2026-12-13',member:'Fatima',samples:[]}]}}:rr.call(supabaseClient,n,a);
 byId('cvResults').querySelector('[data-cv-doc]').click();await wait(40);const dlg=[...document.querySelectorAll('dialog')].pop();
 ok('coverage details: tapping a doctor lists each visit with who and when',dlg&&dlg.querySelectorAll('.dv-item').length===2&&dlg.textContent.includes('Kamal')&&dlg.textContent.includes('2026-12-14'));
 ok('coverage details: supervisors see samples and notes for a visit',dlg.querySelector('details .dv-body').textContent.includes('Vita Nerve')&&dlg.textContent.includes('Asked for leaflets'));
 dlg.querySelector('[data-cancel]').click();supabaseClient.rpc=rr;currentProfile=cp;scopeData.members=sdm;scopeData.mta=sdt;}
 // today's team: collapsed by team with supervisor name
 {const sm=scopeData.mta,stt=scopeData.teams;scopeData.mta=[{member_id:'a',team_id:'t1'},{member_id:'b',team_id:'t2'}];scopeData.teams=[{id:'t1',name:'Team 1'},{id:'t2',name:'Team 2'}];tt.supByTeam={t1:'Hani Khader'};
 renderTeamToday({members:[{member_id:'a',name:'Kamal',status:'not_started'},{member_id:'b',name:'Fatima',status:'not_started'}]});
 const g=byId('teamTodayList').querySelectorAll('details.tt-team');
 ok("today's team: one collapsed row per team with its supervisor",g.length===2&&!g[0].open&&g[0].textContent.includes('Team 1')&&g[0].textContent.includes('Hani Khader')&&g[0].querySelector('table'));
 scopeData.mta=[{member_id:'a',team_id:'t1'},{member_id:'b',team_id:'t1'}];renderTeamToday({members:[{member_id:'a',name:'Kamal',status:'not_started'},{member_id:'b',name:'Fatima',status:'not_started'}]});
 ok("today's team: the admin's Overview starts closed, even with one team",byId('teamTodayList').querySelectorAll('details.tt-team').length===1&&!byId('teamTodayList').querySelector('details.tt-team').open&&byId('teamTodayList').querySelector('table'));
 scopeData.mta=sm;scopeData.teams=stt;tt.supByTeam=null;}
 // speed: team week remembered, saved copies shown at once, cleared on sign-out
 {const rr=supabaseClient.rpc;let n=0;supabaseClient.rpc=(f,a)=>{if(f==='team_cycle'){n++;return Promise.resolve({data:{start:'2026-12-13',end:'2026-12-19'},error:null});}return rr(f,a);};
 swrClear();cycleMem.clear();await teamCycleCached('tq');await teamCycleCached('tq');
 ok('speed: the team week is asked for once per day',n===1);
 cycleMem.clear();await teamCycleCached('tq');ok('speed: the team week survives a page refresh in the same tab',n===1);
 supabaseClient.rpc=rr;
 const cp=currentProfile;currentProfile={id:'u9',role:'member',status:'active'};
 swrSet('demo',{a:1});ok('speed: a saved copy is read back for the same user',swrGet('demo').a===1);
 currentProfile={id:'u8',role:'member',status:'active'};ok('speed: another user never sees that copy',swrGet('demo')===null);
 currentProfile={id:'u9',role:'member',status:'active'};swrClear();ok('speed: sign-out clears saved copies',swrGet('demo')===null&&!Object.keys(sessionStorage).some(k=>k.startsWith('zy.cyc.')));
 currentProfile=cp;}
 // distributor lists: notify can be turned off; offer changes shown and translated
 {const realRpc3=supabaseClient.rpc;currentProfile={id:'a1',role:'platform_admin',status:'active'};tp.aliases=[];
 let la=null;supabaseClient.rpc=async(n,a)=>{if(n==='admin_set_distributor_list'){la=a;return {data:1,error:null};}return realRpc3.call(supabaseClient,n,a);};
 const pr=reviewDistributorList(tp.dists[0]||{id:'dz',name:'Dist Z'},{lines:['Argifull Syr'],source:'excel'});await wait(10);
 const dz=document.querySelector('dialog');dz.querySelector('[data-notify]').checked=false;dz.querySelector('[data-ok]').click();await pr;
 ok('lists: unticking notify sends p_notify false',la&&la.p_notify===false);
 supabaseClient.rpc=realRpc3;
 ok('lists: Arabic for a notification with offer changes',trAr('Offer changed (2): A، B · Available now (1): C · Not available now (1): D')==='تغيّر العرض (2): A، B · أصبح متوفراً (1): C · لم يعد متوفراً (1): D'&&trAr('Offer changed (1): A')==='تغيّر العرض (1): A'&&trAr('Offer changed (1): A · Not available now (2): B')==='تغيّر العرض (1): A · لم يعد متوفراً (2): B'&&trAr('Available now (1): C')==='أصبح متوفراً (1): C');}
 {const snapR=tp.rows,snapD=tp.dists,snapA=tp.avail;currentProfile={id:'a1',role:'platform_admin',status:'active'};
 tp.rows=[{id:'z1',name:'Zeta Syrup',target_specialties:[]},{id:'z2',name:'Omega Drops',target_specialties:[]}];
 tp.dists=[{id:'dd1',name:'Dist One',list_uploaded_at:'2026-12-14',list_changes:{at:'2026-12-14',first:false,gained:[],lost:[],offers:['z1'],offer_text:{z1:{old:'10+8',new:'10+5'}}}}];tp.avail=new Map([['dd1',new Set(['z1'])]]);
 tp.page=0;fillTpFilter();byId('tpSearch').value='';byId('tpFilter').value='d:dd1';renderTalkingPoints();
 ok('products page: latest list shows offer changes',byId('tpNote').textContent.includes('Offer changed')&&byId('tpNote').textContent.includes('Zeta Syrup: 10+5 (was 10+8)'));
 byId('tpFilter').value='';tp.rows=snapR;tp.dists=snapD;tp.avail=snapA;renderTalkingPoints();}
 {const snapD=tp.dists;tp.dists=[{id:'x1',name:'Hiba'},{id:'x2',name:'Samman'},{id:'x3',name:'Sham'},{id:'x4',name:'داما'}];
 ok('products page: distributor circles show a letter, two letters when names share one',distInitial(tp.dists[0])==='H'&&distInitial(tp.dists[1])==='Sa'&&distInitial(tp.dists[2])==='Sh'&&distInitial(tp.dists[3])==='د');
 tp.dists=snapD;}
 // questions on pending requests
 {const realRpc4=supabaseClient.rpc,calls=[];currentProfile={id:'s1',role:'supervisor',status:'active'};
 const sums={g1:{id:'g1',count:1,last:'reviewer',pending:true,can_ask:false,can_reply:true,notes:[]},g2:{id:'g2',count:0,last:null,pending:true,can_ask:true,can_reply:false,notes:[{t:'gift_given',d:'2026-09-14'},{t:'gift_pending',n:2}]}};
 let thread={id:'g2',count:0,last:null,pending:true,can_ask:true,can_reply:false,label:'Gift request',notes:[{t:'gift_given',d:'2026-09-14'}],messages:[]};
 supabaseClient.rpc=async(n,a)=>{calls.push([n,a]);if(n==='request_summaries')return {data:a.p_ids.filter(i=>sums[i]).map(i=>sums[i]),error:null};
   if(n==='request_thread')return {data:thread,error:null};
   if(n==='request_ask'){thread={...thread,count:1,last:'reviewer',can_ask:true,messages:[{role:'reviewer',name:'Sup',body:a.p_text,at:'2026-12-14T10:00:00Z'}]};return {data:thread,error:null};}
   return realRpc4.call(supabaseClient,n,a);};
 const host=document.createElement('div');host.innerHTML=rqSlot('gift','g1')+rqSlot('gift','g2')+rqSlot('gift','g3');document.body.appendChild(host);await wait(150);
 const [s1,s2,s3]=host.querySelectorAll('.rq-slot');
 ok('requests: requester sees Reply and Waiting for reply',s1.textContent.includes('Reply')&&s1.textContent.includes('Waiting for reply'));
 ok('requests: person deciding sees Ask a question and the gift note with its date',s2.textContent.includes('Ask a question')&&s2.textContent.includes('This doctor was given a gift on 2026-09-14.')&&s2.textContent.includes('2 other gift request(s) for this doctor are waiting.'));
 ok('requests: a request the caller cannot see stays empty',s3.innerHTML==='');
 ok('requests: one call per kind for all slots',calls.filter(c=>c[0]==='request_summaries').length===1&&calls[0][1].p_kind==='gift'&&calls[0][1].p_ids.length===3);
 s2.querySelector('[data-rq-open]').click();await wait(30);
 const dq=[...document.querySelectorAll('dialog')].pop();
 ok('requests: question dialog shows the note and an empty thread',dq&&dq.textContent.includes('This doctor was given a gift on 2026-09-14.')&&dq.textContent.includes('No questions yet.'));
 dq.querySelector('[data-rq-text]').value='Did we not gift him 3 months ago?';dq.querySelector('[data-rq-send]').click();await wait(30);
 const ask=calls.find(c=>c[0]==='request_ask');
 ok('requests: sending a question calls the database with kind, id and text',ask&&ask[1].p_kind==='gift'&&ask[1].p_id==='g2'&&ask[1].p_text==='Did we not gift him 3 months ago?'&&dq.textContent.includes('Did we not gift him 3 months ago?'));
 dq.querySelector('[data-cancel]').click();await wait(10);host.remove();
 ok('requests: pending gift cards carry a question slot, decided ones do not',giftCard({id:'x1',status:'pending_supervisor',description:'d',estimated_price:1},true,'').includes('rq-slot')&&!giftCard({id:'x2',status:'approved',description:'d',estimated_price:1},true,'').includes('rq-slot'));
 ok('requests: Arabic for notes and notifications',trAr('This doctor was given a gift on 2026-09-14.')==='تم تقديم هدية لهذا الطبيب بتاريخ '+String.fromCharCode(0x2066)+'2026-09-14'+String.fromCharCode(0x2069)+'.'&&trAr('Gift request: Do you need it?')==='طلب هدية: Do you need it?'&&trAr('Questions (2)')==='الأسئلة (2)'&&trAr('Already 2 approved day(s) off this month (last: 2026-12-02).')==='2 يوم إجازة موافق عليه هذا الشهر مسبقاً (آخرها: '+String.fromCharCode(0x2066)+'2026-12-02'+String.fromCharCode(0x2069)+').');
 supabaseClient.rpc=realRpc4;}
 // speed: sub-tabs load on hover
 {const keepP=currentProfile,keepL=SUB_LOADERS.inventory,keepC=SUB_LOADERS.coaching;currentProfile={role:'supervisor',status:'active',id:'x'};endingSession=false;
 let calls=[];SUB_LOADERS.inventory={cards:async()=>{calls.push('cards');},dist:async()=>{calls.push('dist');},missing:async()=>{calls.push('missing');}};
 const sb=k=>document.querySelector('.subitem[data-sub-page="inventory"][data-sub-key="'+k+'"]'),fire=(k,t)=>sb(k).dispatchEvent(new window.Event(t,{bubbles:true}));
 byId('inventoryManagementPage').classList.add('hidden');subState.inventory='products';subWarm={};
 fire('missing','pointerover');await wait(40);fire('missing','pointerout');await wait(160);
 ok('sub-tab hover: sweeping past loads nothing',calls.length===0);
 fire('missing','pointerover');await wait(200);fire('missing','pointerover');await wait(200);
 ok('sub-tab hover: resting on it loads once',calls.join()==='missing');
 ok('sub-tab hover: a press uses the hover load once, the next press refreshes',(()=>{subTap=true;const a=takeWarmSub('inventory','missing'),b=takeWarmSub('inventory','missing');subTap=false;return a===true&&b===false;})());
 subWarm={};calls=[];fire('dist','touchstart');ok('sub-tab: touching it starts the load',calls.join()==='dist');
 ok('sub-tab: links from elsewhere always load fresh',takeWarmSub('inventory','dist')===false);
 subWarm={};calls=[];byId('inventoryManagementPage').classList.remove('hidden');subState.inventory='missing';
 ok('sub-tab hover: the open sub-tab is never reloaded',warmSub('inventory','missing')===false&&calls.length===0);
 SUB_LOADERS.coaching={score:async()=>false};subState.coaching='notes';subWarm={};warmSub('coaching','score');await wait(10);
 ok('sub-tab hover: a failed load is tried again on press',!subWarm['coaching/score']);
 ok('sub-tab hover: Finance waits for the press',warmSub('finance','payroll')===false);
 SUB_LOADERS.inventory=keepL;SUB_LOADERS.coaching=keepC;byId('inventoryManagementPage').classList.add('hidden');subWarm={};currentProfile=keepP;}
 // offer changes say the new and the previous offer, in both languages
 ok('lists: Arabic keeps old and new offers the right way round',trAr('Offer changed (1): Suprafix 200 mg: 10+5 (was 10+8)')==='تغيّر العرض (1): Suprafix 200 mg: \u206610+5\u2069 (كان \u206610+8\u2069)'&&trAr('Samman: 10+6 (was no offer)')==='Samman: \u206610+6\u2069 (كان بلا عرض)');
 // overview: quick product search
 {const K=[tp.rows,tp.dists,tp.lines,tp.avail,currentProfile];currentProfile={id:'m1',role:'member',status:'active'};pq.at=Date.now();
 tp.rows=[{id:'q1',name:'Pronto Vita',name_ar:'برونتو فيتا',normal_offer:'5+5',composition:'x',target_specialties:[]},{id:'q2',name:'Pronto Vita Plus',name_ar:'برونتو فيتا بلس',target_specialties:[]},{id:'q3',name:'Zed 125',name_ar:'زيد 125',target_specialties:[]}];
 tp.dists=[{id:'d1',name:'Hiba',list_uploaded_at:new Date().toISOString()},{id:'d2',name:'Dam',list_uploaded_at:new Date().toISOString()}];tp.avail=new Map([['d1',new Set(['q1'])]]);
 tp.lines=new Map([['d1|q1',{line:'x | 5+5 / 15+18 / 50+65',edited:false}]]);
 const type=async v=>{byId('pqSearch').value=v;byId('pqSearch').dispatchEvent(new window.Event('input',{bubbles:true}));await wait(180);},names=()=>[...byId('pqList').querySelectorAll('.tp-name bdi')].map(x=>x.textContent);
 renderPq();ok('overview search: nothing shows until something is typed',byId('pqOut').classList.contains('hidden')&&byId('overviewPage').firstElementChild.id==='pqCard');
 await type('برون');ok('overview search: Arabic letters find the product, available ones first',names().join()==='Pronto Vita,Pronto Vita Plus');
 const c1=byId('pqList').querySelector('.tp-card');
 ok('overview search: offer and distributors show without opening',!c1.classList.contains('open')&&c1.querySelector('.tp-facts').textContent.includes('5+5 / 15+18 / 50+65')&&c1.querySelectorAll('.tp-facts .deal.exc').length===2&&!!c1.querySelector('.tp-facts .avail.yes')&&!!c1.querySelector('.tp-facts .avail.no')&&c1.querySelector('.tp-sub').textContent.includes('5+5'));
 c1.querySelector('[data-tp-toggle]').click();renderPq();ok('overview search: a quiet refresh keeps the open card open',byId('pqList').querySelector('.tp-card')===c1&&c1.classList.contains('open'));
 await type('pronto plus');ok('overview search: separate words match',names().join()==='Pronto Vita Plus');
 await type('');byId('pqOffers').click();ok('overview: Exceptional offers lists only products with one',names().join()==='Pronto Vita'&&byId('pqOffers').getAttribute('aria-pressed')==='true');
 byId('pqClose').click();ok('overview search: Close clears everything',byId('pqOut').classList.contains('hidden')&&byId('pqOffers').getAttribute('aria-pressed')==='false');
 tp.rows=Array.from({length:12},(_,i)=>({id:'n'+i,name:'Many '+i,target_specialties:[]}));await type('many');
 ok('overview search: long results link to Product info',names().length===8&&byId('pqList').querySelector('[data-pq-all]').textContent.includes('12'));
 ok('overview search: members get no edit button',!byId('pqList').querySelector('[data-tp-edit]'));
 byId('pqClose').click();[tp.rows,tp.dists,tp.lines,tp.avail,currentProfile]=K;}
 // reporting statuses: submitted after deadline is separate from not submitted
 {const srp=rp.data;rp.open.clear();rp.data={from:'2026-12-13',to:'2026-12-19',members:[{id:'m1',name:'Kamal',expected:4,submitted:2,on_time:1,late:0,after:1,missed:1,pending:1,late_dates:[],after_dates:['2026-12-13'],missed_dates:['2026-12-14']}]};renderPunctuality();
 const th=[...byId('rpTable').querySelectorAll('th')].map(x=>x.textContent),row=byId('rpTable').querySelector('tbody tr');
 ok('reporting: the two statuses have their own columns and "Missed" is gone',th.includes('Submitted after deadline')&&th.includes('Not submitted')&&!th.includes('Missed')&&th.length===row.children.length);
 ok('reporting: each count opens its own dates',row.querySelector('[data-kind="after"]').textContent==='1'&&row.querySelector('[data-kind="missed"]').textContent==='1');
 byId('rpTable').querySelector('[data-rp-open]').click();const dt=byId('rpTable').querySelector('td.fine').textContent;
 ok('reporting: dates are listed under the right status',dt.includes('Submitted after deadline: 12-13')&&dt.includes('Not submitted: 12-14'));
 rp.open.clear();rp.data=srp;}
 // payroll: reports after the deadline are shown, never priced
 {const keep=Object.assign({},fin),mv=byId('finMonth').value;byId('finMonth').value='2026-12';
 Object.assign(fin,{titles:[],heads:[{id:'h1',name:'Team',kind:'people',is_active:true}],comps:[{id:'cr',name:'Report penalty',kind:'deduction',sort:1,is_active:true,is_report_penalty:true,default_amount:5000,late3_amount:2000}],people:[],period:{id:'p',month:'2026-12-01',status:'draft'},prev:null,prevLines:[],unpaid:[],
  lines:[{id:'l1',person_id:'a',heading_id:'h1',label:'Kamal',values:{},decided:{z:1}},{id:'l2',person_id:'b',heading_id:'h1',label:'Fatima',values:{},decided:{z:1}}],
  reports:[{person_id:'a',missed:0,late:0,after:2,missed_dates:[],late_dates:[],after_dates:['2026-12-13','2026-12-14']},{person_id:'b',missed:1,late:0,after:1,missed_dates:['2026-12-15'],late_dates:[],after_dates:['2026-12-13']}]});
 renderFinance();let ns=[...byId('finPayBody').querySelectorAll('.fin-note')];
 ok('payroll: shows how many reports came after the deadline, with dates',ns.length===2&&ns[0].textContent.includes('2 report(s) submitted after deadline (12-13, 12-14)'));
 ok('payroll: no suggested amount for them, only the choice',!ns[0].querySelector('[data-fin-rep]')&&ns[0].querySelector('[data-fin-rep-set]').dataset.after==='2');
 ok('payroll: suggestion covers only the report not submitted',ns[1].querySelector('[data-fin-rep]').dataset.amt==='5000'&&ns[1].textContent.includes('does not include'));
 Object.assign(fin.lines[0],{report_missed:0,report_late:0,report_after:2});renderFinance();ns=[...byId('finPayBody').querySelectorAll('.fin-note')];
 ok('payroll: the notice goes away once decided',ns.length===1&&ns[0].textContent.includes('Fatima'));
 Object.assign(fin,keep);byId('finMonth').value=mv;byId('finPayBody').innerHTML='';}
 // finance: pay files, part months, advances, payments, comparison
 {const keep=Object.assign({},fin),mv=byId('finMonth').value;byId('finMonth').value='2026-12';
 const base=()=>({titles:[{id:'t',name:'Representative',is_active:true,defaults:{s:3100000,r:310000,b:99}}],heads:[{id:'h',name:'Employees',kind:'people',is_active:true},{id:'g',name:'Gifts',kind:'items',is_active:true}],
  comps:[{id:'s',name:'Basic salary',kind:'earning',sort:1,is_active:true,is_recurring:true},{id:'r',name:'Transport allowance',kind:'earning',sort:2,is_active:true,is_recurring:true},{id:'b',name:'Special bonus',kind:'earning',sort:3,is_active:true},{id:'a',name:'Advance',kind:'deduction',sort:4,is_active:true,is_advance:true}],
  people:[{id:'p1',full_name:'Kamal',title_id:'t',heading_id:'h',is_active:true},{id:'p2',full_name:'Fatima',title_id:'t',heading_id:'h',is_active:true,start_date:'2026-12-22'}],profiles:[],setup:true,unpaid:[],reports:[],
  pay:[{person_id:'p1',component_id:'s',amount:3500000,from_month:'2026-11-01'},{person_id:'p1',component_id:'s',amount:4000000,from_month:'2027-01-01'},{person_id:'p1',component_id:'r',amount:null,from_month:'2026-12-01'}],
  advances:[{person_id:'p1',left:700000,instalment:250000}],period:{id:'P',month:'2026-12-01',status:'draft',pay_mode:'handout'},prev:{id:'O',month:'2026-11-01'},
  prevLines:[{id:'o1',person_id:'p1',heading_id:'h',label:'Kamal',values:{s:3500000,b:200000}}],
  lines:[{id:'l1',person_id:'p1',heading_id:'h',label:'Kamal',values:{s:3500000}},{id:'l2',person_id:'p2',heading_id:'h',label:'Fatima',values:{s:3100000,r:310000}},{id:'l3',heading_id:'g',label:'New Year gifts',amount:500000,values:{}}]});
 Object.assign(fin,base());
 ok('pay file: the amount in force that month is used, then the title default',JSON.stringify(finFixed('p1','2026-12-01'))==='{"s":3500000}'&&finFixed('p1','2026-10-01').s===3100000&&finFixed('p1','2027-02-01').s===4000000&&!('b' in finFixed('p2','2026-12-01')));
 const pm=finPartMonth('p2','2026-12-01');ok('part month: counts the days worked',pm.n===10&&pm.days===31&&finPartMonth('p1','2026-12-01')===null&&finPartMonth('p2','2027-01-01')===null);
 renderFinance();const pay=byId('finPayBody'),mon=byId('finBody');
 ok('payroll: suggests part-month pay and the advance instalment',pay.querySelector('[data-fin-pro="l2"]')&&pay.textContent.includes('1,100,000')&&pay.querySelector('[data-fin-adv="l1"]').dataset.amt==='250000');
 ok('payroll: expenses are kept apart from people',!pay.textContent.includes('New Year gifts')&&byId('finExpBody').textContent.includes('New Year gifts')&&byId('finExpBody').querySelector('.status-tag'));
 ok('payroll: net pay comes right after the name',pay.querySelector('thead th:nth-child(2)').textContent==='Net pay'&&pay.querySelector('tbody td:nth-child(2)').textContent.trim()==='3,500,000');
 ok('month: compares with last month and counts open suggestions',mon.querySelector('.fin-cmp')&&mon.querySelector('.fin-total .fin-diff').textContent==='+3,710,000'&&mon.querySelector('.fin-note b').textContent==='2');
 let upd=null,rpcs=[];const rf=supabaseClient.from,rr=supabaseClient.rpc;supabaseClient.from=t=>t==='fin_lines'?{update(v){upd=v;return {eq:async()=>({error:null})};}}:rf.call(supabaseClient,t);supabaseClient.rpc=async(n,a)=>{rpcs.push([n,a]);return {data:null,error:null};};
 pay.querySelector('[data-fin-pro="l2"]').click();await wait(20);ok('part month: applies to fixed pay only and is remembered',upd&&upd.values.s===1000000&&upd.values.r===100000&&upd.prorated_days===10);
 Object.assign(fin,base());renderFinance();const sel=byId('finPayMode');sel.value='direct';sel.dispatchEvent(new Event('change',{bubbles:true}));await wait(20);
 ok('payment method: saved and the steps follow it',rpcs.some(x=>x[0]==='fin_set_pay_mode'&&x[1].p_mode==='direct')&&!byId('finBody').textContent.includes('Money received'));
 Object.assign(fin,base());Object.assign(fin.period,{status:'received',received_amount:7000000});fin.lines[0].paid_at='2026-12-30';renderFinance();
 ok('hand-out: paid, left to pay and a short amount are shown',mon.textContent.includes('1 / 2')&&mon.textContent.includes('3,410,000')&&mon.textContent.includes('Less than requested by')&&mon.textContent.includes('410,000'));
 pay.querySelector('[data-fin-pay="l2"]').click();await wait(20);ok('hand-out: one person can be marked as paid',rpcs.some(x=>x[0]==='fin_mark_paid'&&x[1].p_lines[0]==='l2'&&x[1].p_paid===true));
 ok('Excel: payroll only leaves the expenses out',finExcelModel('payroll').items.length===0&&finExcelModel('payroll').grand.net===6910000&&finExcelModel('expenses').people.length===0&&finExcelModel('all').grand.net===7410000);
 ok('payslip: shows gross and net for one person',finSlipHtml(fin.lines[1],fin.period).includes('3,410,000')&&finSlipHtml(fin.lines[1],fin.period).includes('Fatima'));
 supabaseClient.from=rf;supabaseClient.rpc=rr;Object.assign(fin,keep);byId('finMonth').value=mv;['finBody','finPayBody','finExpBody'].forEach(b=>{byId(b).innerHTML='';});}
 // finance: late facts, remembered decisions, leaving with an advance, no pay
 {const keep=Object.assign({},fin),mv=byId('finMonth').value;byId('finMonth').value='2027-01';
 const L=finLateFacts({unpaid:[{person_id:'p1',dates:['2026-12-20']}],reports:[{person_id:'p1',missed_dates:['2026-12-14','2026-12-15'],after_dates:[],late:2}]},[{person_id:'p1',dates:['2026-12-20','2026-12-30']}],[{person_id:'p1',missed_dates:['2026-12-14','2026-12-31'],after_dates:['2026-12-15','2026-12-29'],late:3}]);
 ok('late facts: only what was not known at review',JSON.stringify(L)===JSON.stringify([{person_id:'p1',days:['2026-12-30'],missed:['2026-12-31'],after:['2026-12-29'],late3:1}]));
 const base=()=>({titles:[],heads:[{id:'h',name:'Employees',kind:'people',is_active:true}],comps:[{id:'s',name:'Basic salary',kind:'earning',sort:1,is_active:true,is_recurring:true},{id:'a',name:'Advance',kind:'deduction',sort:2,is_active:true,is_advance:true},{id:'r',name:'Report penalty',kind:'deduction',sort:3,is_active:true,is_report_penalty:true,default_amount:50},{id:'u',name:'Unpaid leave',kind:'deduction',sort:4,is_active:true,is_unpaid_leave:true,default_amount:10}],
  people:[{id:'p1',full_name:'Kamal',heading_id:'h',is_active:true,profile_id:'x1'},{id:'p2',full_name:'Fatima',heading_id:'h',is_active:true,end_date:'2027-01-31'},{id:'p3',full_name:'Nour',heading_id:'h',is_active:true}],profiles:[{id:'x1',full_name:'Kamal',status:'active'}],pay:[],unpaid:[{person_id:'p1',days:2,dates:['2027-01-05','2027-01-06']}],reports:[],advances:[{person_id:'p2',left:400,instalment:200}],late:L,period:{id:'P',month:'2027-01-01',status:'draft'},prev:{id:'O',month:'2026-12-01'},prevLines:[],setup:true,
  lines:[{id:'l1',person_id:'p1',heading_id:'h',label:'Kamal',values:{s:1000},decided:{}},{id:'l2',person_id:'p2',heading_id:'h',label:'Fatima',values:{s:300},decided:{}},{id:'l3',person_id:'p3',heading_id:'h',label:'Nour',values:{},decided:{}}]});
 Object.assign(fin,base());renderFinance();const P=byId('finPayBody');
 ok('leaving: the whole advance is suggested, up to the net pay',P.querySelector('[data-fin-adv="l2"]').dataset.amt==='300'&&P.textContent.includes('does not cover it all'));
 ok('late facts: offered in the next month',P.querySelector('[data-fin-carry][data-c="u"]').dataset.amt==='10'&&P.querySelector('[data-fin-carry][data-c="r"]').dataset.amt==='50');
 ok('no pay: pointed out',[...P.querySelectorAll('.fin-note')].some(x=>x.textContent.includes('Nour')&&x.textContent.includes('no pay')));
 const rf=supabaseClient.from;let upd=null;supabaseClient.from=t=>t==='fin_lines'?{update(v){upd=v;return {eq:async()=>({error:null})};}}:rf.call(supabaseClient,t);
 P.querySelector('[data-fin-carry][data-c="u"]').click();await wait(20);ok('late facts: the deduction is added, explained and remembered',upd.values.u===10&&upd.decided.cu===10&&upd.decided.cuk==='2026-12-30'&&upd.note.includes('12-30'));
 Object.assign(fin,base());Object.assign(fin.lines[0],{values:{s:1000,u:10},decided:{cu:10,cuk:'2026-12-30'}});renderFinance();P.querySelector('[data-fin-unpaid="l1"]').click();await wait(20);ok('late facts: this month deduction keeps the late one',upd.values.u===30);
 Object.assign(fin,base());renderFinance();P.querySelector('[data-fin-skip="l1"][data-k="u"]').click();await wait(20);ok('ignore: stored on the line',upd.decided.u==='2');
 Object.assign(fin,base());fin.lines[0].decided={u:'2'};renderFinance();const gone=!P.querySelector('[data-fin-unpaid="l1"]');fin.unpaid[0].days=3;renderFinance();ok('ignore: stays away until the fact changes',gone&&!!P.querySelector('[data-fin-unpaid="l1"]'));
 Object.assign(fin,base());upd=null;finEditLine(fin.lines[1]);await wait(20);let g=document.querySelector('dialog');g.querySelector('#fl_a').value='900';g.querySelector('[data-ok]').click();await wait(20);const ds=[...document.querySelectorAll('dialog')],w=ds[ds.length-1];
 ok('advance: asks before deducting more than is owed',ds.length===2&&w.textContent.includes('Deduct more than is owed?')&&upd===null);document.querySelectorAll('dialog').forEach(x=>{try{x.close();}catch(_){};x.remove();});
 finPersonDialog(null,'h');await wait(20);g=document.querySelector('dialog');g.querySelector('#fpName').value='Copy';g.querySelector('#fpProf').value='x1';g.querySelector('[data-ok]').click();await wait(20);ok('people: one app account cannot be linked twice',g.querySelector('[data-err]').textContent.includes('already linked to Kamal'));g.remove();
 supabaseClient.from=rf;Object.assign(fin,keep);byId('finMonth').value=mv;['finBody','finPayBody','finExpBody'].forEach(b=>{byId(b).innerHTML='';});}
 // staying signed in, password check, finance lock
 {const keepP=currentProfile,keepC=supabaseClient,keepR=reloadApp,keepW=window.supabase;document.querySelectorAll('dialog').forEach(x=>x.remove());confirmPassword=realConfirm;finEnsure=realEnsure;
 currentProfile={id:'p9',role:'platform_admin',status:'active',email:'admin@x.y'};let reloads=0;reloadApp=()=>{reloads++;};let outs=[],keep=false,rpcs=[],getErr=null;
 const jwt='x.'+btoa(JSON.stringify({session_id:'sess-1'}))+'.y';
 supabaseClient={auth:{signOut:async o=>{outs.push(o&&o.scope);return {error:null};},getSession:async()=>({data:{session:{access_token:jwt,user:{id:'p9',email:'admin@x.y'}}}}),getUser:async()=>({error:getErr})},rpc:async(n,a)=>{rpcs.push([n,a]);return {data:n==='identity_keep'?keep:1,error:null};},from:()=>({})};
 const day=24*60*60*1000;localStorage.setItem('zy.last.p9',String(Date.now()-6*day));ok('signed in: 6 days without use is fine',!idleTooLong('p9'));
 localStorage.setItem('zy.last.p9',String(Date.now()-8*day));ok('signed in: 8 days is too long, also while closed',idleTooLong('p9')&&!idleTooLong('nobody'));
 endingSession=false;noteActivity();await wait(20);ok('signed in: the first touch after 8 days signs out this device only',outs.join()==='local'&&reloads===1&&localStorage.getItem('zy.last.p9')===null);
 endingSession=false;currentProfile={id:'p9',role:'platform_admin',status:'active',email:'admin@x.y'};lastSessionCheck=0;getErr={message:'Failed to fetch'};await checkSession();ok('device check: no internet never signs out',reloads===1);
 lastSessionCheck=0;getErr={code:'session_not_found'};await checkSession();ok('device check: signed out from elsewhere is noticed',reloads===2);
 endingSession=false;currentProfile={id:'p9',role:'platform_admin',status:'active',email:'admin@x.y'};
 const temp=[];window.supabase={createClient:(u,k,o)=>{temp.push(o);return {auth:{signInWithPassword:async c=>c.password==='right'?{error:null}:{error:{code:'invalid_credentials',status:400}},signOut:async()=>{}},rpc:async(n,a)=>{temp.push([n,a]);return {error:null};}};}};
 const pr=confirmPassword('Why'),pr2=confirmPassword('Again');await wait(60);let g=document.querySelector('dialog');ok('password check: one question even when asked twice',document.querySelectorAll('dialog').length===1&&g.querySelector('#cfPass').autocomplete==='current-password');
 g.querySelector('#cfPass').value='wrong';g.querySelector('form').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(30);ok('password check: a wrong password is refused',g.querySelector('#cfErr').textContent.includes('not correct')&&!!document.querySelector('dialog'));
 g.querySelector('#cfPass').value='right';g.querySelector('form').dispatchEvent(new window.Event('submit',{cancelable:true}));await wait(30);
 ok('password check: confirms this device and keeps its session',await pr===true&&await pr2===true&&temp.some(x=>x[0]==='confirm_identity'&&x[1].p_session==='sess-1')&&temp[0].auth.persistSession===false&&outs.length===2);
 keep=true;ok('password check: not asked again while open',await confirmPassword('x')===true&&!document.querySelector('dialog'));
 const page=byId('financeManagementPage');page.classList.remove('hidden');ok('finance: opens without asking when already confirmed',await finEnsure()===true&&!page.classList.contains('fin-locked'));
 fin.lines=[{id:'z'}];byId('finPayBody').textContent='secret';finUsed=Date.now()-31*60*1000;finActivity();ok('finance: locks and clears after 30 minutes without use',page.classList.contains('fin-locked')&&fin.lines.length===0&&byId('finPayBody').textContent==='');
 keep=false;const fe=finEnsure();await wait(60);document.querySelector('dialog [data-cancel]').click();ok('finance: stays locked when the password is not given',await fe===false&&page.classList.contains('fin-locked')&&!!byId('finUnlock'));
 ok('finance: never loads ahead of the click',!('finance' in PAGE_LOADERS));
 page.classList.remove('fin-locked');page.classList.add('hidden');finOpen=false;window.supabase=keepW;reloadApp=keepR;supabaseClient=keepC;currentProfile=keepP;endingSession=false;confirmPassword=async()=>true;finEnsure=async()=>true;}
 // Back button
 {const keepP=currentProfile;document.querySelectorAll('dialog').forEach(x=>x.remove());currentProfile={id:'b1',role:'supervisor',status:'active'};
 const shownTeams=document.querySelector('#navigation [data-page="finance"]').classList.contains('hidden');document.querySelector('#navigation [data-page="finance"]').classList.add('hidden');
 const go=async p=>{document.querySelector('#navigation [data-page="'+p+'"]').click();await wait(20);},back=async()=>{history.back();await wait(60);},on=()=>backNow().page;
 history.replaceState({zy:0},'');document.querySelector('#navigation .navitem.active')?.classList.remove('active');document.querySelector('#navigation [data-page="overview"]').classList.add('active');
 backArm();ok('back: the first touch puts the first page above the guard',history.state.zy===1&&history.state.page==='overview');
 await go('doctors');await go('tasks');await go('tasks');ok('back: every page is recorded once',history.state.zy===3&&history.state.page==='tasks');
 const dp=openDialog('<h2>Q</h2>',()=>{});await back();ok('back: closes an open window and stays on the page',await dp===null&&!document.querySelector('dialog')&&on()==='tasks'&&history.state.zy===3);
 setBell(true);await back();ok('back: closes the bell panel',byId('bellPanel').classList.contains('hidden')&&on()==='tasks'&&history.state.zy===3);
 await back();ok('back: returns to the previous page',on()==='doctors'&&history.state.zy===2&&!byId('doctorsManagementPage').classList.contains('hidden'));
 await go('coverage');const c0=history.state.sub;const sb=[...document.querySelectorAll('.subnav[data-for="coverage"] .subitem')].find(b=>b.dataset.subKey!==c0&&!b.classList.contains('hidden'));
 sb.click();await wait(20);ok('back: sub-tabs are recorded',history.state.sub===sb.dataset.subKey&&history.state.zy===4);
 await back();ok('back: returns to the previous sub-tab',on()==='coverage'&&activeSub('coverage')===c0);
 history.pushState({zy:4,page:'finance',sub:null},'');history.pushState({zy:5,page:'coverage',sub:c0},'');await back();await wait(60);ok('back: skips a page this person cannot open',on()==='coverage'&&history.state.zy===3);
 await back();await back();byId('toastHost').innerHTML='';await back();ok('back: asks before leaving on the first page',history.state.zy===0&&on()==='overview'&&byId('toastHost').textContent.includes('Press back again to exit'));
 document.body.dispatchEvent(new window.Event('pointerup',{bubbles:true}));ok('back: carrying on puts the protection back',history.state.zy===1&&history.state.page==='overview');
 await go('doctors');currentProfile=null;await back();await wait(40);ok('back: signed out, old pages are not reopened',history.state.zy===0);
 ok('back: the message has Arabic',I18N_AR['press back again to exit.']==='اضغط رجوع مرة أخرى للخروج.');
 if(!shownTeams)document.querySelector('#navigation [data-page="finance"]').classList.remove('hidden');currentProfile=keepP;}
 // late report: the member writes a reason, the supervisor accepts it or not
 {const dlg=()=>document.querySelector('dialog');const kP=currentProfile,kC=supabaseClient,kV=visitData.report,kR=rp.data;document.querySelectorAll('dialog').forEach(x=>x.remove());
 currentProfile={id:'m1',role:'member',status:'active'};const calls=[];let first=true;
 const fq=()=>{const q={};['select','eq','order','in','is','not','limit','range','gte','lte'].forEach(k=>q[k]=()=>q);q.single=()=>q;q.then=r=>r({data:[],error:null,count:0});return q;};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);if(n==='member_submit_daily_report'){if(!a.p_late_reason)return {data:null,error:{message:'Please write why this report is late.',hint:'late_reason'}};return {data:{alerts:[],late_review:'pending'},error:null};}if(n==='member_report_view')return {data:{report:{id:'r9',visit_date:'2026-12-14',status:'submitted'},visits:[],samples:[]},error:null};return {data:null,error:null};},from:fq};
 visitData.report={id:'r9',visit_date:'2026-12-14',status:'open'};const sb=byId('submitVisitReportButton');sb.disabled=false;sb.click();await wait(30);
 dlg().querySelector('[data-ok]').click();await wait(40);
 ok('late report: asks why when the deadline has passed',!!dlg()&&dlg().textContent.includes('Why is this report late?'));
 dlg().querySelector('[data-ok]').click();await wait(20);ok('late report: a reason is required',!!dlg()&&!dlg().querySelector('[data-err]').classList.contains('hidden'));
 dlg().querySelector('[data-note]').value='No internet';dlg().querySelector('[data-ok]').click();await wait(60);
 const subs=calls.filter(c=>c[0]==='member_submit_daily_report');
 ok('late report: sent again with the reason',subs.length===2&&subs[1][1].p_late_reason==='No internet'&&!dlg());
 calls.length=0;currentProfile={id:'s1',role:'supervisor',status:'active'};
 rvCurrent={report:{id:'r9',visit_date:'2026-12-14',status:'submitted',is_late:true,late_reason:'No internet',late_review:'pending',late_can_decide:true},member:{name:'Kamal'},visits:[]};byId('reportViewer').classList.remove('hidden');renderReportViewer();
 const rv=byId('rvBody');ok('late report: the viewer shows the reason and the choice',rv.textContent.includes('No internet')&&rv.textContent.includes('Late reason waiting')&&!!rv.querySelector('[data-rv-late="1"]')&&!!rv.querySelector('.rq-slot[data-rq-kind="late_report"]'));
 rv.querySelector('[data-rv-late="1"]').click();await wait(30);ok('late report: accepting asks first',!!dlg()&&dlg().textContent.includes('will not count as late at payroll'));
 dlg().querySelector('[data-ok]').click();await wait(60);
 ok('late report: accepting calls the decision',calls.some(c=>c[0]==='supervisor_decide_late_report'&&c[1].p_report_id==='r9'&&c[1].p_approve===true));
 rvCurrent={report:{id:'r9',visit_date:'2026-12-14',status:'submitted',late_reason:'No internet',late_review:'rejected',late_can_decide:false,late_review_note:'Not a reason'},member:{name:'Kamal'},visits:[]};renderReportViewer();
 ok('late report: a decided reason shows the result without buttons',rv.textContent.includes('Late reason not accepted')&&rv.textContent.includes('Not a reason')&&!rv.querySelector('[data-rv-late]'));
 closeReportViewer();
 rp.open.clear();rp.data={from:'2026-12-13',to:'2026-12-19',members:[{id:'m1',name:'Kamal',expected:4,submitted:3,on_time:1,late:0,after:1,waiting:1,after_ok:1,after_ok_dates:['2026-12-15'],missed:0,pending:0,late_dates:[],after_dates:['2026-12-14'],missed_dates:[]}]};renderPunctuality();
 const th=[...byId('rpTable').querySelectorAll('th')].map(x=>x.textContent),row=byId('rpTable').querySelector('tbody tr');
 ok('late report: reporting has an accepted column',th.includes('Accepted after deadline')&&th.length===row.children.length&&byId('rpTiles').textContent.includes('Accepted after deadline'));
 byId('rpTable').querySelector('[data-rp-open]').click();ok('late report: accepted dates and waiting are listed',byId('rpTable').querySelector('td.fine').textContent.includes('Accepted after deadline: 12-15')&&byId('rpTable').querySelector('td.fine').textContent.includes('Waiting for a decision'));
 ok('late report: notifications open the report',NOTIF_CATS.reports.includes('daily_report_late')&&NOTIF_CATS.reports.includes('daily_report_late_decision')&&RQ_LABEL.late_report==='Late report');
 ok('late report: Arabic is there',['why is this report late?','accept reason','accepted after deadline','late reason waiting'].every(k=>I18N_AR[k]));
 rp.open.clear();rp.data=kR;visitData.report=kV;supabaseClient=kC;currentProfile=kP;document.querySelectorAll('dialog').forEach(x=>x.remove());}
 {const kP=currentProfile,kC=supabaseClient;currentProfile={id:'s1',role:'supervisor',status:'active'};const calls=[];
 const rows={daily_reports:[{id:'r7',member_id:'m1',visit_date:'2026-12-14',late_reason:'Car broke down',submitted_at:'2026-12-17T08:00:00Z'}],late_entry_requests:[],member_day_exceptions:[]};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);return {data:[{id:'m1',full_name:'Kamal'}],error:null};},from:t=>{const q={};['select','eq','order','in','is','not','limit','range','gte','lte'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:rows[t]||[{id:'m1',full_name:'Kamal',role:'member'}],error:null,count:0});return q;}};
 await loadSupervisorExceptionQueue();const qb=byId('supervisorExceptionQueue');
 ok('late report: waits in the approvals list with its reason',qb.textContent.includes('late report')&&qb.textContent.includes('Car broke down')&&!!qb.querySelector('[data-open-report="r7"]')&&!!qb.querySelector('[data-request-kind="latereport"]'));
 qb.querySelector('[data-request-kind="latereport"][data-approve="false"]').click();await wait(30);document.querySelector('dialog [data-ok]').click();await wait(60);
 ok('late report: deciding from the list uses the late report decision',calls.some(c=>c[0]==='supervisor_decide_late_report'&&c[1].p_report_id==='r7'&&c[1].p_approve===false));
 supabaseClient=kC;currentProfile=kP;document.querySelectorAll('dialog').forEach(x=>x.remove());}
 // overview: teams collapsed, plan places, no-plan mark, notes
 {const cp=currentProfile,sc=supabaseClient,sm=scopeData.mta,stt=scopeData.teams;tt.supByTeam={t1:'Hani'};tt.open.clear();tt.closed.clear();scopeData.teams=[{id:'t1',name:'Team 1'},{id:'t2',name:'Team 2'}];scopeData.mta=[];
 currentProfile={id:'adm',role:'platform_admin',status:'active'};
 const mem=[{member_id:'a',name:'Amal',team_id:'t1',state:'in_field',planned:3,places:[{name:'Mezzeh',n:2},{name:'Malki',n:1}],doctors:2,pharmacies:1,week_done:20,week_target:60},
  {member_id:'b',name:'Bassam',team_id:'t1',state:'not_started',planned:0,places:[],doctors:0,pharmacies:0},
  {member_id:'c',name:'Carla',team_id:'t1',state:'day_off',planned:0,places:[]},
  {member_id:'d',name:'Dana',team_id:'t2',state:'not_started',planned:0,places:[],meeting_today:true},
  {member_id:'e',name:'Eli',team_id:'t2',state:'not_started',planned:0,places:[],flagged:true}];
 renderTeamToday({members:mem});
 const gs=byId('teamTodayList').querySelectorAll('details.tt-team');
 ok('overview: admin sees every team collapsed with members active today',gs.length===2&&!gs[0].open&&!gs[1].open&&/2 active today/.test(gs[0].querySelector('summary').textContent)&&/2 active today/.test(gs[1].querySelector('summary').textContent));
 ok('overview: the team line counts members without a plan, ignoring days off and meeting days',/1 without a plan/.test(gs[0].querySelector('summary').textContent)&&/1 without a plan/.test(gs[1].querySelector('summary').textContent));
 ok("overview: today's areas come from the plans",gs[0].querySelector('.tt-areas').textContent.includes('Mezzeh')&&gs[0].querySelector('.tt-areas').textContent.includes('Malki')&&gs[0].querySelector('tr[data-record="a"] .tt-where').textContent.includes('Mezzeh'));
 ok('overview: a member with no plan gets the ! mark and No plan',!!gs[0].querySelector('tr[data-record="b"] .tt-bang')&&gs[0].querySelector('tr[data-record="b"]').textContent.includes('No plan')&&!gs[0].querySelector('tr[data-record="c"] .tt-bang')&&!gs[1].querySelector('tr[data-record="d"] .tt-bang'));
 ok('overview: admin can only note the supervisor, never remind members',!!gs[0].querySelector('[data-tt-flag="b"]')&&!byId('teamTodayList').querySelector('[data-remind-member],[data-tt-plan]')&&!gs[0].querySelector('tr[data-record="a"] button')&&!gs[1].querySelector('[data-tt-flag="e"]')&&gs[1].textContent.includes('Supervisor noted'));
 ok('overview: the row does not show weekly or pharmacy numbers',!byId('teamTodayList').textContent.includes('20 / 60'));
 const calls=[];supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);if(n==='overview_send_note')return {data:{sent:true,count:1},error:null};if(n==='team_today_status')return {data:{members:mem},error:null};if(n==='overview_member_day')return {data:{date:'2026-12-19',prev_date:'2026-12-17',prev_status:'submitted',prev_report_id:'r1',plan:[{doctor:'Dr Omar',specialty:'Skin',location:'Mezzeh',visited:true},{doctor:'Dr Lina',location:'Malki',visited:false}]},error:null};return {data:null,error:null};},from:()=>({select:()=>({eq:async()=>({data:[],error:null})})})};
 gs[0].querySelector('[data-tt-flag="b"]').click();await wait(30);
 const fc=calls.find(c=>c[0]==='overview_send_note');
 ok('overview: Note supervisor sends the no-plan note to the supervisor',fc&&fc[1].p_member_id==='b'&&fc[1].p_to==='supervisor'&&fc[1].p_kind==='no_plan');
 renderTeamToday({members:mem});
 byId('teamTodayList').querySelector('tr[data-record="a"] td').click();await wait(40);
 let dlg=document.querySelector('dialog');
 ok('overview: tapping a member opens the details with numbers and the plan by area',!!dlg&&dlg.textContent.includes('20 / 60')&&dlg.textContent.includes('Dr Omar')&&dlg.textContent.includes('Malki')&&!!dlg.querySelector('.tt-done')&&dlg.textContent.includes('2026-12-17'));
 ok('overview: admin details offer a note to the supervisor and to the member',!!dlg.querySelector('[data-tt-send="supervisor"]')&&!!dlg.querySelector('[data-tt-send="member"]')&&dlg.textContent.includes('also goes to their supervisor'));
 calls.length=0;dlg.querySelector('[data-tt-send="member"]').click();await wait(20);
 ok('overview: an empty note is not sent',!calls.some(c=>c[0]==='overview_send_note')&&!!document.querySelector('dialog'));
 dlg.querySelector('#ttNoteText').value='Please call me';dlg.querySelector('[data-tt-send="member"]').click();await wait(30);
 const nc=calls.find(c=>c[0]==='overview_send_note');
 ok('overview: Note to member sends the text and closes',nc&&nc[1].p_to==='member'&&nc[1].p_kind==='note'&&nc[1].p_body==='Please call me'&&!document.querySelector('dialog'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};tt.open.clear();tt.closed.clear();
 renderTeamToday({members:mem.filter(m=>m.team_id==='t1')});
 const g1=byId('teamTodayList').querySelector('details.tt-team');
 ok('overview: a supervisor with one team sees it open and can remind a member to plan',g1.open&&!!g1.querySelector('[data-tt-plan="b"]')&&!g1.querySelector('[data-tt-flag]'));
 calls.length=0;g1.querySelector('[data-tt-plan="b"]').click();await wait(30);
 const pc=calls.find(c=>c[0]==='overview_send_note');
 ok('overview: Remind to plan goes to the member',pc&&pc[1].p_to==='member'&&pc[1].p_kind==='no_plan');
 renderTeamToday({members:mem.filter(m=>m.team_id==='t1')});byId('teamTodayList').querySelector('tr[data-record="a"] td').click();await wait(40);dlg=document.querySelector('dialog');
 ok('overview: supervisor details have no note-to-supervisor button',!!dlg&&!dlg.querySelector('[data-tt-send="supervisor"]')&&!!dlg.querySelector('[data-tt-send="member"]'));
 dlg.querySelector('[data-tt-close]').click();
 ok('overview: notes and plan reminders open the right page',openNotificationItem.toString().includes("plan_(reminder|changed)")&&openNotificationItem.toString().includes("plan_missing|staff_note"));
 ok('Arabic: overview team strings',["Teams today","Note supervisor","Remind to plan","without a plan","active today","Today's areas:","Note to member","Note to supervisor","Numbers for the period"].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile=cp;supabaseClient=sc;scopeData.mta=sm;scopeData.teams=stt;tt.supByTeam=null;tt.open.clear();tt.closed.clear();}
 // meeting minutes: supervisor only, carried points, @ mentions, objective card
 {const cp=currentProfile,sc=supabaseClient;const calls=[];
 const page={teams:[{id:'t1',name:'Team 1'},{id:'t2',name:'Team 2'}],team_id:'t1',date:'2026-12-19',today:'2026-12-19',is_meeting_day:true,last_meeting:'2026-12-12',next_meeting:'2026-12-26',due_default:'2026-12-26',notes:'Old notes',saved_at:'2026-12-19T06:00:00Z',
  objective:{text:'Cover all class A doctors'},me:{id:'s1',name:'Hani'},members:[{id:'m1',name:'Amal Youssef'},{id:'m2',name:'Bassam Ali'}],
  points:[{id:'p3',text:'Call the office',due_date:'2026-12-26',done:false,raised:'2026-12-19',people:[]}],
  carried:[{id:'p1',text:'@Amal Youssef visit Dr Omar',due_date:'2026-12-18',done:false,raised:'2026-11-28',people:[{id:'m1',name:'Amal Youssef',done:false}]},
   {id:'p2',text:'@me ask for samples',done:true,raised:'2026-12-12',people:[{id:'s1',name:'Hani',me:true,done:true,note:'Asked Rami'}]}],
  history:[{date:'2026-12-12',open:1}]};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);if(n==='minutes_page')return {data:page,error:null};if(n==='minutes_add_point')return {data:{id:'p9',task_id:'k9'},error:null};return {data:{saved:true},error:null};}};
 currentProfile={id:'adm',role:'platform_admin',status:'active'};await loadMinutes();
 ok('minutes: hidden for the administrator',byId('minutesCard').classList.contains('hidden')&&!calls.length);
 currentProfile={id:'m1',role:'member',status:'active'};await loadMinutes();
 ok('minutes: hidden for members',byId('minutesCard').classList.contains('hidden')&&!calls.length);
 ok('minutes: a sub-tab under Team schedule',SUBNAV.schedule.subs.some(x=>x[0]==='minutes'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};await loadMinutes();
 const b=byId('mnBody');
 ok('minutes: shown for the supervisor with the objective and notes',!byId('minutesCard').classList.contains('hidden')&&byId('mnObjective').value==='Cover all class A doctors'&&byId('mnNotes').value==='Old notes');
 ok('minutes: open points from earlier meetings with how long they have been open',b.textContent.includes('Open from earlier meetings')&&b.querySelector('[data-mn-pt="p1"]')&&b.textContent.includes('Open for 3 weeks')&&!!b.querySelector('.mn-old'));
 ok('minutes: points done since the last meeting are folded away with the note',!!b.querySelector('.mn-donesince [data-mn-pt="p2"]')&&b.querySelector('.mn-donesince').textContent.includes('Asked Rami'));
 ok('minutes: two teams give a team picker; dates include next and last meeting',!byId('mnTeam').classList.contains('hidden')&&byId('mnDate').textContent.includes('Last meeting')&&byId('mnDate').textContent.includes('Next meeting')&&byId('mnDue').value==='2026-12-26');
 const inp=byId('mnPoint');inp.value='Visit @Am';inp.setSelectionRange(9,9);inp.dispatchEvent(new Event('input',{bubbles:true}));
 const sg=byId('mnSuggest');
 ok('minutes: typing @ suggests matching names',!sg.classList.contains('hidden')&&sg.textContent.includes('Amal Youssef')&&!sg.textContent.includes('Bassam'));
 sg.querySelector('[data-mn-opt]').click();
 ok('minutes: choosing a name puts it in the point',inp.value==='Visit @Amal Youssef '&&sg.classList.contains('hidden'));
 inp.value=inp.value+'and @';inp.setSelectionRange(inp.value.length,inp.value.length);inp.dispatchEvent(new Event('input',{bubbles:true}));
 ok('minutes: the supervisor is offered first as Me',sg.querySelector('[data-mn-opt="0"]').textContent.includes('Me'));
 sg.querySelector('[data-mn-opt="0"]').click();
 ok('minutes: @me is written for yourself',inp.value==='Visit @Amal Youssef and @me ');
 calls.length=0;byId('mnAdd').click();await wait(40);
 const ac=calls.find(c=>c[0]==='minutes_add_point');
 ok('minutes: Add point sends the mentioned member and the supervisor with the due date',ac&&ac[1].p_mentions.includes('m1')&&ac[1].p_mentions.includes('s1')&&ac[1].p_mentions.length===2&&ac[1].p_due==='2026-12-26'&&ac[1].p_team==='t1'&&ac[1].p_date==='2026-12-19');
 ok('minutes: names typed by hand still count',mnMentions('ask @bassam ali please').includes('m2')&&mnMentions('just a team point').length===0);
 calls.length=0;byId('mnBody').querySelector('[data-mn-done="p1"]').click();await wait(30);
 ok('minutes: ticking a point marks it done',calls.some(c=>c[0]==='minutes_set_point_done'&&c[1].p_point==='p1'&&c[1].p_done===true));
 calls.length=0;byId('mnObjective').value='New goal';byId('mnObjSave').click();await wait(30);
 ok('minutes: the objective can be changed any time',calls.some(c=>c[0]==='set_team_objective'&&c[1].p_text==='New goal'&&c[1].p_team==='t1'));
 calls.length=0;byId('mnNotes').value='Fresh notes';byId('mnNotesSave').click();await wait(30);
 ok('minutes: notes are saved',calls.some(c=>c[0]==='minutes_save_notes'&&c[1].p_notes==='Fresh notes'));
 renderObjectiveCard([{team:'Team 1',text:'Cover all class A doctors'}]);
 ok('objective: members see the team objective card',!byId('objCard').classList.contains('hidden')&&byId('objCard').textContent.includes('Cover all class A doctors'));
 byId('objCard').querySelector('.obj-item').click();
 ok('objective: tapping shows it in full',byId('objCard').querySelector('.obj-item').classList.contains('open'));
 renderObjectiveCard([]);ok('objective: no card when there is no objective',byId('objCard').classList.contains('hidden'));
 currentProfile={id:'adm',role:'platform_admin',status:'active'};calls.length=0;await loadObjectiveCard();
 ok('objective: the administrator does not load it',byId('objCard').classList.contains('hidden')&&!calls.length);
 ok('Arabic: meeting minutes strings',["Meeting minutes","Team objective","Open from earlier meetings","Action points","Add point","Save objective","Done since the last meeting","Open for 3 weeks"].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile=cp;supabaseClient=sc;}
 // doctors: several locations at once, counts beside locations, doctor-change notifications open the approval queue
 {const cp=currentProfile,sc=supabaseClient,dd=doctorData;const calls=[];
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);if(n==='doctor_scope_locations')return {data:[{id:'L1',name:'Mezzeh',doctors:120},{id:'L2',name:'Malki',doctors:77},{id:'L3',name:'Jaramana',doctors:30}],error:null};
   if(n==='doctor_directory')return {data:{total:(a.p_location_ids||[]).length===2?197:120,rows:[],classes:[],specialties:[]},error:null};return {data:null,error:null};}};
 browse.locSel=[];await refreshBrowse(true);
 ok('doctors: the location list shows how many doctors each has',byId('browseLocation').textContent.includes('Mezzeh (120)')&&byId('browseLocation').textContent.includes('All locations'));
 byId('browseLocation').value='L1';byId('browseLocation').dispatchEvent(new Event('change',{bubbles:true}));await wait(30);
 byId('browseLocation').value='L2';byId('browseLocation').dispatchEvent(new Event('change',{bubbles:true}));await wait(30);
 const dc=calls.filter(c=>c[0]==='doctor_directory').pop();
 ok('doctors: two locations can be picked together',dc&&dc[1].p_location_ids.join()==='L1,L2'&&byId('browseLocChips').querySelectorAll('[data-loc-rm]').length===3);
 ok('doctors: picked locations leave the list and it offers to add another',!byId('browseLocation').innerHTML.includes('value="L1"')&&byId('browseLocation').textContent.includes('Add another location'));
 ok('doctors: the total for the picked locations is shown',byId('browseLocSum')&&byId('browseLocSum').textContent.includes('197 doctors'));
 byId('browseLocChips').querySelector('[data-loc-rm="L1"]').click();await wait(30);
 const dc2=calls.filter(c=>c[0]==='doctor_directory').pop();
 ok('doctors: a location chip can be removed',dc2[1].p_location_ids.join()==='L2'&&byId('browseLocation').innerHTML.includes('value="L1"'));
 byId('browseLocChips').querySelector('[data-loc-rm="L2"]').click();await wait(30);
 ok('doctors: with no location picked all locations are searched',calls.filter(c=>c[0]==='doctor_directory').pop()[1].p_location_ids===null);
 doctorData={...dd,doctors:[{id:'d1',status:'active'},{id:'d2',status:'active'},{id:'d3',status:'inactive'}],doctorLocations:[{doctor_id:'d1',location_id:'L1'},{doctor_id:'d2',location_id:'L1'},{doctor_id:'d3',location_id:'L1'},{doctor_id:'d2',location_id:'L2'}]};
 const box=document.createElement('div');locBoxes(box,[{id:'L1',name:'Mezzeh'},{id:'L2',name:'Malki'}],new Set());
 document.body.appendChild(box);
 ok('locations: checkboxes show the number of active doctors',[...box.querySelectorAll('.loc-n')].map(x=>x.textContent).join()==='2,1');
 box.querySelectorAll('input')[0].checked=true;box.querySelectorAll('input')[1].checked=true;locSum(box);
 ok('locations: ticking several shows how many doctors they hold together, counted once',box.nextElementSibling.textContent.includes('2 location(s) ticked')&&box.nextElementSibling.textContent.includes('2 doctors together'));
 box.querySelectorAll('input')[1].checked=false;locSum(box);
 ok('locations: the total follows the ticks',box.nextElementSibling.textContent.includes('1 location(s) ticked · 2 doctors'));
 ok('Arabic: location totals',trAr('2 location(s) ticked · 5 doctors together')!=='2 location(s) ticked · 5 doctors together'&&trAr('7 doctors in total')!=='7 doctors in total');
 box.nextElementSibling.remove();box.remove();
 ok('locations: a count given by the server is used as it is',locLabel({id:'Lx',name:'Kafr Souseh',doctors:9})==='Kafr Souseh (9)');
 doctorData=dd;
 currentProfile={id:'adm',role:'platform_admin',status:'active'};subState.doctors='browse';
 const nav=document.querySelector('[data-page="doctors"]'),oc=nav.click;nav.click=()=>{};
 await openNotificationItem({event_type:'doctor_edit_request',related_record_id:'r1'});
 ok('notifications: a doctor change request opens the approval queue for the administrator',subState.doctors==='pending');
 await openNotificationItem({event_type:'doctor_approved',related_record_id:'d1'});
 ok('notifications: a decided doctor opens the doctors list',subState.doctors==='browse');
 nav.click=oc;
 ok('Arabic: location filter strings',["Add another location","Clear locations","197 doctors in these locations"].every(x=>trAr(x)&&trAr(x)!==x));
 currentProfile=cp;supabaseClient=sc;browse.locSel=[];}
 // daily report: the attention items open the right day; a past day is clearly marked
 {const cp=currentProfile,sc=supabaseClient,ovl=openOrLoadVisitReport;const seen=[];
 currentProfile={id:'m1',role:'member',status:'active'};
 supabaseClient={rpc:async n=>n==='dashboard_attention'?{data:{report_last_open:'2026-12-19',report_today:'open'},error:null}:{data:null,error:null}};
 const nav=document.querySelector('#navigation [data-page="visits"]'),oc=nav.click;nav.click=()=>{seen.push(byId('visitReportDate').value);};
 await loadAttention();
 const items=[...byId('attnStrip').querySelectorAll('[data-attn]')];
 items.find(b=>b.textContent.includes('Report not submitted for')).click();
 ok("attention: yesterday's report opens yesterday's date",seen.pop()==='2026-12-19'&&window.__keepVisitDate===true&&subState.visits==='report');
 items.find(b=>b.textContent.includes("Today's report")).click();
 ok("attention: today's report opens today",seen.pop()===todayISO());
 nav.click=oc;
 byId('visitReportDate').value='2026-12-19';window.__keepVisitDate=false;
 ok('daily report: a normal visit to the page goes back to today',loadVisitsData.toString().includes('!window.__keepVisitDate'));
 byId('visitReportDate').value='2026-12-01';try{await openOrLoadVisitReport(false);}catch(_){}
 ok('daily report: a past day shows a clear warning with its date',!byId('visitPastNote').classList.contains('hidden')&&byId('visitPastNote').textContent.includes('2026-12-01'));
 byId('visitReportDate').value=todayISO();try{await openOrLoadVisitReport(false);}catch(_){}
 ok('daily report: no warning on today',byId('visitPastNote').classList.contains('hidden'));
 ok('Arabic: past-day warning',trAr("Go to today's report")!=="Go to today's report");
 currentProfile=cp;supabaseClient=sc;window.__keepVisitDate=false;}
 // doctor classes: A+ and Z, shown in order everywhere
 {ok('classes: the order is A+, A, B, C, Z, X',DOCTOR_CLASSES.join()==='A+,A,B,C,Z,X');
 ok('classes: lists from the database are sorted the same way',sortClasses([{name:'X'},{name:'B'},{name:'Z'},{name:'A'},{name:'A+'},{name:'C'}]).map(c=>c.name).join()==='A+,A,B,C,Z,X');
 ok('classes: the doctor filter offers A+ and Z',[...byId('browseClass').options].some(o=>o.value==='A+')&&[...byId('browseClass').options].some(o=>o.value==='Z'));
 ok('classes: each class has its meaning',CLASS_MEANING['A+'].includes('most')&&CLASS_MEANING.Z.includes('almost no patients')&&trAr(CLASS_MEANING.Z)!==CLASS_MEANING.Z);
 ok('coverage: A+ ranks first and X after Z',classRank('A+')<classRank('A')&&classRank('Z')<classRank('X'));}
 // specialties: one fixed list, chosen not typed
 {const sc=supabaseClient;
 supabaseClient={from:()=>({select:()=>({order:()=>({order:async()=>({data:[{name:'نسائية',sort_order:1,is_active:true},{name:'أذن أنف حنجرة',sort_order:7,is_active:true},{name:'قديم',sort_order:99,is_active:false}],error:null})})})})};
 await loadSpecialties(true);
 ok('specialties: the add-doctor box is a list, not free text',byId('doctorSpecialty').tagName==='SELECT'&&!byId('specialtyList'));
 const o=specOptions('');
 ok('specialties: only active specialties are offered',o.includes('أذن أنف حنجرة')&&!o.includes('قديم')&&o.includes('No specialty'));
 ok("specialties: a doctor's current specialty stays selected even if it was switched off",specOptions('قديم').includes('value="قديم" selected'));
 const box=document.createElement('select');box.innerHTML=specOptions('نسائية');
 ok('specialties: the edit form shows the doctor specialty selected',box.value==='نسائية');
 ok('specialties: the admin can add one',!!byId('specialtyCreateForm')&&!!byId('newSpecialtyName'));
 ok('Arabic: specialties strings',trAr('Add specialty')!=='Add specialty'&&trAr('Choose a specialty from the list (قلب is not on it)')!=='Choose a specialty from the list (قلب is not on it)');
 supabaseClient=sc;SPECIALTIES=[];}
 // shortcuts on the Overview
 {const cp=currentProfile,sc=supabaseClient;const gq={};
 const gifts=n=>({select:()=>({eq:(k,v)=>{gq.member=v;return {in:async(k2,st)=>{gq.st=st;return {count:n,error:null};}};}})});
 supabaseClient={rpc:async()=>({data:{days:[{date:'2026-12-20',items:[]},{date:'2026-12-21',today:true,items:[{status:'visited'},{status:null},{status:null}]}]},error:null}),from:()=>gifts(1)};
 currentProfile={id:'m1',role:'member',status:'active'};
 renderShortcuts({tasks_open:2,tasks_overdue:1});await wait(20);
 const keys=[...byId('scBar').querySelectorAll('[data-sc]')].map(b=>b.dataset.sc).join();
 ok('shortcuts: members get plan, gift, tasks and collect samples',keys==='plan,gift,tasks,collect'&&!byId('scBar').classList.contains('hidden'));
 const lab=k=>byId('scBar').querySelector('[data-sc="'+k+'"] .sc-s');
 ok("shortcuts: plan shows today's number of doctors",lab('plan').textContent==='3 doctors today');
 ok('shortcuts: overdue tasks show in red',lab('tasks').textContent==='1 overdue'&&lab('tasks').classList.contains('bad'));
 ok("shortcuts: the gift shows the member's own requests still waiting",lab('gift').textContent==='1 waiting'&&gq.member==='m1'&&gq.st.join()==='pending_supervisor,pending_admin');
 ok('shortcuts: collect samples has no label',lab('collect').textContent==='');
 supabaseClient={rpc:async()=>({data:{days:[{date:'2026-12-21',today:true,items:[{status:'visited'}]}]},error:null}),from:()=>gifts(0)};
 renderShortcuts({tasks_open:3});await wait(20);
 ok('shortcuts: open tasks, a fully visited plan and no waiting gift',lab('tasks').textContent==='3 open'&&lab('plan').textContent==='✓ All visited'&&lab('gift').textContent==='');
 supabaseClient={rpc:async()=>({data:{days:[{date:'2026-12-21',today:true,blocked:'Friday',items:[]}]},error:null}),from:()=>gifts(0)};
 renderShortcuts({});await wait(20);
 ok('shortcuts: no tasks and a day off say so',lab('tasks').textContent==='No open tasks'&&lab('tasks').classList.contains('ok')&&lab('plan').textContent==='Nothing planned today');
 currentProfile={id:'s1',role:'supervisor',status:'active'};
 renderShortcuts({approvals:2,missing:1});
 ok('shortcuts: supervisors get requests, team, minutes and reporting',[...byId('scBar').querySelectorAll('[data-sc]')].map(b=>b.dataset.sc).join()==='approvals,team,minutes,reporting');
 ok('shortcuts: supervisor labels count what is waiting',lab('approvals').textContent==='2 waiting'&&lab('reporting').textContent==='1 not submitted'&&lab('reporting').classList.contains('bad'));
 renderShortcuts({});
 ok('shortcuts: nothing waiting is shown as fine',lab('approvals').textContent==='Nothing waiting'&&lab('reporting').textContent==='');
 currentProfile={id:'p1',role:'platform_admin',status:'active'};renderShortcuts({});
 ok('shortcuts: the admin has none',byId('scBar').classList.contains('hidden')&&!byId('scBar').children.length);
 currentProfile={id:'m1',role:'member',status:'suspended'};renderShortcuts({});
 ok('shortcuts: a suspended member has none',byId('scBar').classList.contains('hidden'));
 currentProfile={id:'m1',role:'member',status:'active'};let hit=0;const g=SC.plan.go;SC.plan.go=()=>hit++;scPending='plan';
 renderShortcuts({});await wait(80);
 ok('shortcuts: opening the app from the icon shortcut goes straight there, once',hit===1&&scPending===null);
 byId('scBar').querySelector('[data-sc="plan"]').click();
 ok('shortcuts: tapping a button opens its screen',hit===2);SC.plan.go=g;
 scPending='approvals';renderShortcuts({});await wait(60);
 ok('shortcuts: an icon shortcut a member cannot use does nothing',scPending==='approvals');scPending=null;
 ok('Arabic: shortcuts',trAr('1 overdue')==='1 متأخرة'&&trAr('3 open')==='3 مفتوحة'&&trAr('1 waiting')==='1 بالانتظار'&&trAr('Collect samples')!=='Collect samples'&&trAr('3 doctors today')==='3 طبيب اليوم'&&trAr('2 of 5 submitted')!=='2 of 5 submitted'&&trAr('Requests to decide')!=='Requests to decide');
 currentProfile=cp;supabaseClient=sc;byId('scBar').classList.add('hidden');}
 // members see only samples the office has in stock
 {const cp=currentProfile,sc=supabaseClient,iv=inventoryData;let stock=['a'],asked=[];
 const tb={sample_products:[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}],central_stock:[{product_id:'a',quantity:3,minimum_quantity:0},{product_id:'b',quantity:0,minimum_quantity:0}],member_inventory_ledger:[{member_id:'m1',product_id:'b',quantity_delta:4}]};
 supabaseClient={rpc:async n=>{asked.push(n);return {data:n==='member_samples_in_stock'?stock:null,error:null};},from:t=>{const q=new Proxy({},{get:(_,k)=>k==='then'?r=>r({data:tb[t]||[],error:null,count:0}):k==='range'?a=>({then:r=>r({data:a?[]:(tb[t]||[]),error:null,count:0})}):()=>q});return q;}};
 const opts=id=>[...byId(id).options].map(o=>o.value).filter(Boolean).join();
 currentProfile={id:'m1',role:'member',status:'active'};await loadInventoryData();
 ok('samples: a member can pick only products in stock',opts('collectProduct')==='a'&&!byId('memberCollectionForm').classList.contains('hidden')&&byId('collectEmpty').classList.contains('hidden'));
 ok('samples: the member catalogue lists only products in stock',byId('sampleCatalogueTable').textContent.includes('Alpha')&&!byId('sampleCatalogueTable').textContent.includes('Beta')&&byId('invStatProducts').textContent==='1');
 ok('samples: a member still sees what they hold when the office has run out',byId('memberInventoryTable').textContent.includes('Beta'));
 stock=[];await loadInventoryData();
 ok('samples: with nothing in stock the form gives way to a message',opts('collectProduct')===''&&byId('memberCollectionForm').classList.contains('hidden')&&!byId('collectEmpty').classList.contains('hidden')&&byId('sampleCatalogueTable').textContent.includes('No samples in stock'));
 asked=[];currentProfile={id:'p1',role:'platform_admin',status:'active'};await loadInventoryData();
 ok('samples: the admin still sees and receives every product',opts('receiveProduct')==='a,b'&&byId('sampleCatalogueTable').textContent.includes('Beta')&&!asked.includes('member_samples_in_stock'));
 ok('Arabic: samples in stock',trAr('No samples in stock at the office right now.')!=='No samples in stock at the office right now.'&&trAr('Products in stock')!=='Products in stock');
 currentProfile=cp;supabaseClient=sc;inventoryData=iv;}
 // ---- release: requests page, several samples, fix/delete, targets, alerts, setup, next report ----
 {const cp=currentProfile,sc=supabaseClient,vd={...visitData},od={...orgData};const calls=[];let rpc={};
 const mk=rows=>{const q={};['select','eq','neq','order','in','is','not','limit','range','gte','lte','or','maybeSingle','single'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:rows||[],error:null,count:0});return q;};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);return {data:typeof rpc[n]==='function'?rpc[n](a):rpc[n]===undefined?null:rpc[n],error:null};},from:()=>mk([])};
 ok('requests: the late and attendance list is on the days-off page',!!byId('dayOffManagementPage').querySelector('#supervisorExceptionQueue')&&!byId('visitsManagementPage').querySelector('#supervisorExceptionQueue'));
 ok('requests: the shared review note box is gone',!byId('supervisorReviewNote'));
 currentProfile={id:'m1',role:'member',status:'active'};
 visitData.products=[{id:'p1',name:'Alpha',available:5},{id:'p2',name:'Beta',available:4}];visitData.visitSamples=[{visit_id:'v1',product_id:'p1',quantity:2}];
 visitData.report={id:'r1',status:'open',visit_date:'2026-12-14'};visitData.locations=[{id:'l1',name:'Mezzeh'}];visitData.doctors=[{id:'d1',full_name:'Dr A',location_id:'l1'}];
 visitData.visits=[{id:'v1',visit_type:'pharmacy',pharmacy_name:'City',created_at:'2026-12-14T08:00:00Z',notes:'x'}];
 vsPicked=[];fillSampleOptions();byId('visitSampleProduct').value='p1';byId('visitSampleQuantity').value='2';byId('visitSampleAdd').click();
 ok('samples: added one waits as a chip and the form is free again',vsPicked.length===1&&byId('visitSampleChips').textContent.includes('Alpha')&&byId('visitSampleProduct').value===''&&sampleAvailable('p1')===3);
 byId('visitSampleProduct').value='p2';byId('visitSampleQuantity').value='1';
 ok('samples: the chip and the form are sent together',JSON.stringify(collectVisitSamples())===JSON.stringify([{product_id:'p1',quantity:2},{product_id:'p2',quantity:1}]));
 byId('visitSampleProduct').value='p1';byId('visitSampleQuantity').value='4';let em='';try{collectVisitSamples();}catch(e){em=e.message;}
 ok('samples: chips count against what is available',em.includes('Only 3 available'));
 byId('visitSampleProduct').value='';byId('visitSampleQuantity').value='';byId('visitSampleChips').querySelector('[data-vs-x]').click();ok('samples: a chip can be removed',!vsPicked.length&&byId('visitSampleChips').classList.contains('hidden'));
 ok('offline: old queued visits with one sample still sync',queuedSamples({sample:{product_id:'p1',quantity:1}}).length===1&&queuedSamples({samples:[{},{}]}).length===2&&queuedSamples({sample:null}).length===0);
 renderVisitRows();ok('visits: old visit in an open report can be corrected and deleted',!!byId('dailyVisitRows').querySelector('[data-correct-visit]')&&!!byId('dailyVisitRows').querySelector('[data-delete-visit]'));
 byId('dailyVisitRows').querySelector('[data-correct-visit]').click();await wait(30);let dl=[...document.querySelectorAll('dialog')].pop();
 ok('correct: shows the samples of the visit',dl.querySelector('[data-cv-p]').value==='p1'&&dl.querySelector('[data-cv-q]').value==='2');
 dl.querySelector('[data-cv-q]').value='6';dl.returnValue='ok';dl.dispatchEvent(new Event('close'));await wait(60);
 const cc=calls.find(c=>c[0]==='member_correct_visit');ok('correct: the new sample quantity is sent',cc&&JSON.stringify(cc[1].p_samples)===JSON.stringify([{product_id:'p1',quantity:6}]));
 visitData.report={id:'r1',status:'open',visit_date:'2026-12-14'};visitData.visits=[{id:'v1',visit_type:'pharmacy',pharmacy_name:'City',created_at:'2026-12-14T08:00:00Z'}];renderVisitRows();
 byId('dailyVisitRows').querySelector('[data-delete-visit]').click();await wait(30);ok('delete: asks first',!calls.some(c=>c[0]==='member_delete_visit'));
 document.querySelector('dialog [data-ok]').click();await wait(60);ok('delete: then deletes that visit',calls.some(c=>c[0]==='member_delete_visit'&&c[1].p_visit_id==='v1'));
 visitData.report={id:'r1',status:'submitted',visit_date:'2026-12-14'};visitData.visits=[{id:'v1',visit_type:'pharmacy',pharmacy_name:'City',created_at:'2026-12-14T08:00:00Z'}];renderVisitRows();
 ok('visits: after submitting, an old visit is locked',!byId('dailyVisitRows').querySelector('[data-correct-visit],[data-delete-visit]'));
 visitData.report={id:'r1',status:'open',visit_date:'2026-12-14'};byId('visitReportDate').value='2026-12-14';byId('visitLocation').innerHTML='<option value=""></option><option value="l1">Mezzeh</option>';visitData.doctorLocations=[{doctor_id:'d1',location_id:'l1'}];
 pendingPick={doc:'zz',loc:'l1',date:'2026-12-13',at:Date.now()};byId('visitLocation').value='';applyPendingPick();ok('record visit: another date is left alone',byId('visitLocation').value==='');
 pendingPick={doc:'d1',loc:'l1',date:'2026-12-14',at:Date.now()};applyPendingPick();ok('record visit: the area is chosen',byId('visitLocation').value==='l1');pendingPick=null;
 rpc={dashboard_attention:{role:'member',reports_unsent:[{date:'2026-12-10',visits:3}]}};await loadAttention();
 ok('unsent: an old saved report is shown',byId('attnStrip').textContent.includes('2026-12-10')&&byId('attnStrip').textContent.includes('Never submitted'));
 rpc={telegram_status:{linked:false,bot:'zzbot'}};localStorage.removeItem(alertsKey());await loadAlertsCard();
 ok('alerts: the card asks when nothing is on',!byId('alertsCard').classList.contains('hidden')&&!!byId('alertsCard').querySelector('[data-al="tg"]'));
 byId('alertsCard').querySelector('[data-al="later"]').click();await loadAlertsCard();ok('alerts: Not now hides it for a while',byId('alertsCard').classList.contains('hidden'));localStorage.removeItem(alertsKey());
 rpc={telegram_status:{linked:true,bot:'zzbot'}};await loadAlertsCard();ok('alerts: no card when Telegram is linked',byId('alertsCard').classList.contains('hidden'));
 currentProfile={id:'adm',role:'platform_admin',status:'active'};localStorage.removeItem(setupKey());
 rpc={admin_setup_status:{never_signed_in:['<b>Zed</b>','Amal'],no_team:[],no_stock:true,no_selling_points:0}};await loadSetupCard();
 ok('setup: lists only what is missing, names escaped',byId('setupCard').querySelectorAll('li').length===2&&byId('setupCard').textContent.includes('<b>Zed</b>'));
 byId('setupCard').querySelector('[data-setup-hide="no_stock"]').click();await wait(30);ok('setup: Not needed hides a line',byId('setupCard').querySelectorAll('li').length===1);localStorage.removeItem(setupKey());
 currentProfile={id:'m1',role:'member',status:'active'};await loadSetupCard();ok('setup: only the admin sees it',byId('setupCard').classList.contains('hidden'));
 currentProfile={id:'adm',role:'platform_admin',status:'active'};orgData.profiles=[{id:'m1',full_name:'Kamal',role:'member',status:'active',email:'a'}];orgData.targets={m1:{weekly:30,part_time:true}};
 ok('target: label shows part-time',targetLabel('m1')==='Visit target: 30 (part-time)'&&targetLabel('zz')==='Visit target: 60');
 editMemberTarget('m1');await wait(20);dl=[...document.querySelectorAll('dialog')].pop();ok('target: a field day is a fifth',dl.querySelector('#mtDay').textContent==='6');
 dl.querySelector('#mtWeekly').value='2';dl.querySelector('[data-ok]').click();ok('target: too small is refused',!dl.querySelector('[data-err]').classList.contains('hidden'));
 dl.querySelector('#mtWeekly').value='40';dl.querySelector('[data-ok]').click();await wait(40);ok('target: saved for that member',calls.some(c=>c[0]==='admin_set_member_target'&&c[1].p_member_id==='m1'&&c[1].p_weekly===40&&c[1].p_part_time===true));
 calls.length=0;rpc={reports_page:{rows:[{id:'r1',status:'submitted'},{id:'r2',status:'submitted'}]}};await openNextReview('r1').catch(()=>null);
 ok('review: goes on to the next waiting report',calls.some(c=>c[0]==='report_detail'&&JSON.stringify(c[1]).includes('r2')));
 calls.length=0;rpc={reports_page:{rows:[]}};await openNextReview('r2');ok('review: stops when none are left',!calls.some(c=>c[0]==='report_detail'));
 ok('Arabic: new texts',['Record visit','Setup checklist','Turn on alerts','Not now','Reviewed, next report','Days off & requests','Teams without members: 3','Visit target: 30 (part-time)','Never submitted:'].every(k=>trAr(k)&&trAr(k)!==k));
 closeReportViewer();document.querySelectorAll('dialog').forEach(x=>x.remove());Object.assign(visitData,vd);Object.assign(orgData,od);vsPicked=[];supabaseClient=sc;currentProfile=cp;}
 // ---- employee files ----
 {const cp=currentProfile,sc=supabaseClient,calls=[];const D=n=>shiftISO(todayISO(),n);
 const rows=[{id:'e1',full_name:'<b>Amal</b>',role:'member',status:'active',teams:'T1',start_date:null,weekly:60,documents:0},{id:'e2',full_name:'Bassam',role:'supervisor',status:'active',start_date:'2020-01-01',contract_end:D(10),documents:1},{id:'e3',full_name:'Carla',role:'member',status:'inactive',start_date:'2020-01-01',end_date:D(-3),documents:0}];
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);if(n==='admin_employees')return {data:rows,error:null};if(n==='admin_employee')return {data:{...rows[0],docs:[{id:'d1',title:'Contract',path:'e1/x.pdf',expires_on:D(5),added:'2026-01-01'}],history:[{date:'2026-01-01',kind:'work_type',old:'full',new:'part'},{id:'n1',date:'2025-01-01',kind:'note',note:'<i>Raise</i>'}]},error:null};return {data:null,error:null};},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})})})};
 currentProfile={id:'adm',role:'platform_admin',status:'active'};byId('hrShow').value='active';byId('hrQ').value='';await loadEmployees();
 ok('employees: active people are listed, names escaped',byId('hrList').querySelectorAll('tbody tr').length===2&&byId('hrList').textContent.includes('<b>Amal</b>'));
 ok('employees: a contract that ends soon is marked',[...byId('hrList').querySelectorAll('tbody tr')][1].textContent.includes('Soon')&&byId('hrList').textContent.includes('Not set'));
 byId('hrShow').value='nostart';renderEmployees();ok('employees: filter without a start date',byId('hrList').querySelectorAll('tbody tr').length===1);
 byId('hrShow').value='left';renderEmployees();ok('employees: people who left',byId('hrList').textContent.includes('Carla')&&!byId('hrList').textContent.includes('Bassam'));byId('hrShow').value='active';renderEmployees();
 byId('hrList').querySelector('[data-hr-open]').click();await wait(40);let d=[...document.querySelectorAll('dialog')].pop();
 ok('employees: the file shows documents and history',d.textContent.includes('Contract')&&d.textContent.includes('<i>Raise</i>')&&d.querySelectorAll('.hr-hist li').length===2&&d.textContent.includes('No start date yet'));
 d.querySelector('[data-a="edit"]').click();await wait(30);d=[...document.querySelectorAll('dialog')].pop();
 d.querySelector('#heStart').value='2021-05-01';d.querySelector('#heEnd').value='2020-01-01';d.querySelector('[data-ok]').click();await wait(20);
 ok('employees: an end before the start is refused',!d.querySelector('[data-err]').classList.contains('hidden')&&!calls.some(c=>c[0]==='admin_save_employee'));
 d.querySelector('#heEnd').value='';d.querySelector('#heType').value='part';d.querySelector('#heType').dispatchEvent(new window.Event('change'));ok('employees: part-time suggests half the target',d.querySelector('#heWeekly').value==='30');
 d.querySelector('[data-ok]').click();await wait(50);const sv=calls.find(c=>c[0]==='admin_save_employee');
 ok('employees: the file is saved',sv&&sv[1].p_id==='e1'&&sv[1].p_data.start_date==='2021-05-01'&&sv[1].p_data.part_time===true&&sv[1].p_data.weekly==='30');
 d=[...document.querySelectorAll('dialog')].pop();d.querySelector('[data-a="close"]').click();await wait(20);
 let em='';try{await prepareDocFile({type:'text/plain',size:5});}catch(x){em=x.message;}ok('employees: only photos and PDFs are accepted',em==='Choose a photo or a PDF.');
 currentProfile={id:'m1',role:'member',status:'active'};const n0=calls.length;await loadEmployees();ok('employees: nothing is asked for a member',calls.length===n0);
 ok('employees: Arabic is there',['Employee files','Contract ends','No start date','Kamal: the contract ends on 2027-01-02.'].every(k=>trAr(k)&&trAr(k)!==k));
 document.querySelectorAll('dialog').forEach(x=>x.remove());supabaseClient=sc;currentProfile=cp;}
 // ---- leave: asking, deciding, balances, setup ----
 {const cp=currentProfile,sc=supabaseClient,calls=[];let rpc={};const D=n=>shiftISO(todayISO(),n);
 const mk=rows=>{const q={};['select','eq','neq','order','in','is','not','limit','range','gte','lte','or'].forEach(k=>q[k]=()=>q);q.then=r=>r({data:rows||[],error:null,count:0});return q;};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);const v=typeof rpc[n]==='function'?rpc[n](a):rpc[n];return v&&v.error?{data:null,error:v.error}:{data:v===undefined?null:v,error:null};},from:()=>mk([{id:'m1',full_name:'Kamal',role:'member',status:'active'}]),storage:{from:()=>({upload:async()=>({error:null}),remove:async()=>({}),createSignedUrl:async()=>({data:null,error:{message:'x'}})})}};
 const types=[{id:'t1',name:'Annual leave',name_ar:'إجازة إدارية',is_paid:true,uses_balance:true,monthly_cap:2,past_days:0,balance:{yearly:12,left:9,used:3,carried:2,pending:0,opening:null}},{id:'t2',name:'<b>Sick</b>',is_paid:true,note_after_days:2,past_days:3,balance:null}];
 const row={id:'q1',person_id:'m1',person:'<i>Kamal</i>',type:'Annual leave',type_ar:'إجازة إدارية',from:D(5),to:D(9),days:4,reason:'trip',status:'pending_supervisor',created:D(0),left:5,others:['Amal'],to_admin:true,can_decide:true,can_cancel:true};
 rpc={leave_home:{types},leave_page:a=>({total:1,rows:[a.p_kind==='decide'?row:{...row,status:'approved',can_change:true,can_dates:true,note_due:D(-1)}]}),request_leave:a=>a.p_dry?{ok:true,days:4,left:9,others:1,note_due:null}:{id:'q9',status:'pending_supervisor',days:4},decide_leave:{status:'approved'}};
 currentProfile={id:'m1',role:'member',status:'active'};leaveRoles();await loadLeaveHome();
 ok('leave: a member sees the balance and the form, not the staff parts',byId('leaveBalanceTiles').textContent.includes('9 days left')&&byId('leaveBalanceTiles').textContent.includes('2 from last year')&&byId('leaveSetupCard').classList.contains('hidden')&&byId('leaveBalancesCard').classList.contains('hidden')&&byId('leavePersonField').classList.contains('hidden'));
 ok('leave: type names are escaped',!byId('dayOffType').querySelector('b')&&byId('dayOffType').options.length===3);
 byId('dayOffType').value='t1';byId('dayOffDate').value=D(5);byId('dayOffDate').dispatchEvent(new window.Event('change'));ok('leave: the last day follows the first',byId('leaveTo').value===D(5));
 byId('leaveTo').value=D(9);await checkLeave();ok('leave: the check shows the days, what stays and teammates',byId('leaveCheck').textContent.includes('4 days')&&byId('leaveCheck').textContent.includes('5 left after this')&&byId('leaveCheck').textContent.includes('1 teammate')&&byId('leaveCheck').className.includes('ok'));
 const rl=rpc.request_leave;rpc.request_leave=()=>({ok:false,problem:'Only 2 day(s) of this leave are allowed in one month.',days:4});await checkLeave();ok('leave: a broken rule is shown before sending',byId('leaveCheck').className.includes('bad')&&byId('leaveCheck').textContent.includes('Only 2'));rpc.request_leave=rl;
 byId('dayOffReason').value='trip';calls.length=0;byId('dayOffRequestForm').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await wait(60);
 const rq=calls.find(c=>c[0]==='request_leave'&&!c[1].p_dry);ok('leave: the range is sent once',rq&&rq[1].p_from===D(5)&&rq[1].p_to===D(9)&&rq[1].p_person===null&&rq[1].p_force===false);
 currentProfile={id:'s1',role:'supervisor',status:'active'};leaveRoles();await loadDayOffQueue();const Q=byId('supervisorDayOffQueue');
 ok('leave: the supervisor sees the facts before deciding',Q.textContent.includes('Amal')&&Q.textContent.includes('5 left if approved')&&Q.textContent.includes('goes to the administrator')&&Q.textContent.includes('<i>Kamal</i>')&&byId('leaveSetupCard').classList.contains('hidden')&&!byId('leaveBalancesCard').classList.contains('hidden'));
 currentProfile={id:'adm',role:'platform_admin',status:'active'};leaveRoles();await loadDayOffCalendar();const C=byId('dayOffCalendarTable');
 ok('leave: the administrator can change a decision and the dates',!!C.querySelector('[data-lv="unapprove"]')&&!!C.querySelector('[data-lv="dates"]')&&C.textContent.includes('missing since'));
 calls.length=0;C.querySelector('[data-lv="unapprove"]').click();await wait(20);let d=document.querySelector('dialog');d.querySelector('[data-ok]').click();await wait(20);ok('leave: changing a decision needs a reason',!calls.some(c=>c[0]==='decide_leave'));
 d.querySelector('[data-note]').value='needed at the event';d.querySelector('[data-ok]').click();await wait(60);const dc=calls.find(c=>c[0]==='decide_leave');ok('leave: the change is sent with its reason',dc&&dc[1].p_approve===false&&dc[1].p_note==='needed at the event');
 let first=true;rpc.decide_leave=a=>{if(!a.p_force)return {error:{message:'The payroll of 2026-11 was already reviewed. This change can affect pay.',hint:'leave_force'}};return {status:'approved'};};calls.length=0;
 const lp=leaveCall('decide_leave',{p_id:'q1',p_approve:true,p_note:null,p_force:false},'Approve anyway');await wait(20);ok('leave: a payroll warning asks first',document.querySelector('dialog').textContent.includes('already reviewed')&&calls.length===1);document.querySelector('dialog [data-ok]').click();const lr=await lp;ok('leave: and goes on only after a yes',lr.status==='approved'&&calls[1][1].p_force===true);
 const lp2=leaveCall('decide_leave',{p_id:'q1',p_approve:true,p_force:false});await wait(20);document.querySelector('dialog [data-cancel]').click();ok('leave: a no changes nothing',await lp2===null&&!calls.slice(2).some(c=>c[1].p_force));
 rpc.leave_balances={types:[types[0]],people:[{id:'m1',name:'Kamal',role:'member',start_date:null,balances:{t1:{yearly:12,left:9,used:3,carried:0,pending:0,personal:true}}}]};await loadLeaveBalances();
 ok('leave: balances per person',byId('leaveBalTable').textContent.includes('9 days left')&&byId('leaveBalTable').textContent.includes('★')&&!!byId('leaveBalTable').querySelector('[data-lvb]'));
 currentProfile={id:'s1',role:'supervisor',status:'active'};renderLeaveBalances();ok('leave: a supervisor only looks at balances',!byId('leaveBalTable').querySelector('[data-lvb]'));currentProfile={id:'adm',role:'platform_admin',status:'active'};
 rpc.admin_leave_setup={settings:{same_day_until:'13:00'},types:[{...types[0],yearly_days:12,carry_over:true,seniority:[{years:5,days:21}],needs_approval:true,supervisor_max_days:3,min_months:3,is_active:true,used:0},{id:'t3',name:'Old',is_paid:false,is_active:false,used:2,seniority:[],needs_approval:true}]};await loadLeaveSetup();
 ok('leave setup: the rules are written out',byId('leaveTypeList').textContent.includes('the supervisor decides up to 3 day(s), then you')&&byId('leaveTypeList').textContent.includes('Switched off')&&byId('leaveCutoff').value==='13:00');
 byId('leaveTypeList').querySelector('[data-lt="t1"]').click();await wait(20);d=document.querySelector('dialog');ok('leave setup: the form opens with the values',d.querySelector('#lt_yearly_days').value==='12'&&d.querySelectorAll('[data-step]').length===1&&!!d.querySelector('[data-del]'));
 d.querySelector('#lt_yearly_days').value='';d.querySelector('[data-ok]').click();await wait(20);ok('leave setup: a balance needs a number of days',!d.querySelector('[data-err]').classList.contains('hidden')&&!calls.some(c=>c[0]==='admin_save_leave_type'));
 d.querySelector('#lt_yearly_days').value='14';d.querySelector('[data-ok]').click();await wait(60);const sv=calls.find(c=>c[0]==='admin_save_leave_type');ok('leave setup: saved with every rule',sv&&sv[1].p_id==='t1'&&sv[1].p_data.yearly_days==='14'&&sv[1].p_data.supervisor_max_days==='3'&&sv[1].p_data.carry_over===true&&sv[1].p_data.seniority[0].days==='21');
 ok('leave: Arabic is there',['Leave setup','9 days left','Not enough days: 5 needed, 2 left for 2027.','the supervisor decides up to 3 day(s), then you','Kamal: Annual leave / إجازة إدارية, 2027-01-02 to 2027-01-04 (3 day(s)).'].every(k=>trAr(k)&&trAr(k)!==k)&&trAr('Kamal: Annual leave / إجازة إدارية, 2027-01-02 to 2027-01-04 (3 day(s)).').includes('إجازة إدارية، من 2027-01-02'));
 document.querySelectorAll('dialog').forEach(x=>x.remove());byId('dayOffRequestForm').reset();supabaseClient=sc;currentProfile=cp;}
 // ---- leave calendar, blocked dates, yearly report, leaving checklist, Excel library ----
 {const cp=currentProfile,sc=supabaseClient,calls=[],sd={...scopeData};let rpc={};const mk=()=>{const q={};['select','eq','order','in','is','limit','range'].forEach(k=>q[k]=()=>q);q.maybeSingle=async()=>({data:null,error:null});q.then=r=>r({data:[],error:null,count:0});return q;};
 supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);const v=typeof rpc[n]==='function'?rpc[n](a):rpc[n];return {data:v===undefined?null:v,error:null};},from:()=>mk()};
 currentProfile={id:'adm',role:'platform_admin',status:'active'};Object.assign(scopeData,{uid:'adm',teams:[{id:'t1',name:'Team 1'}],members:[],mta:[],supervisors:[]});
 rpc.leave_calendar={off:['2027-02-05','2027-02-12','2027-02-19','2027-02-26'],holidays:[{name:'<b>Eid</b>',from:'2027-02-05',to:'2027-02-05'}],blocks:[{name:'Conference',from:'2027-02-10',to:'2027-02-11'}],leaves:['Amal A','Bassam B','Carla C'].map((p,i)=>({id:'l'+i,person:p,type:'Annual leave',type_ar:'إجازة إدارية',from:'2027-02-02',to:'2027-02-06',waiting:i===1}))};
 lc.month='2027-02-01';lc.day='2027-02-02';await loadLeaveCalendar();const G=byId('lcGrid');
 ok('calendar: the whole month, asked once',G.querySelectorAll('[data-lcd]').length===28&&calls[0][1].p_from==='2027-02-01'&&calls[0][1].p_to==='2027-02-28');
 ok('calendar: the first day sits under its weekday (Monday, week from Saturday)',G.querySelectorAll('.lc-pad').length===2);
 ok('calendar: a day shows two names and the rest as a number',G.querySelector('[data-lcd="2027-02-02"]').textContent.includes('Amal')&&G.querySelector('[data-lcd="2027-02-02"]').textContent.includes('+1')&&byId('lcDay').querySelectorAll('li').length===3);
 ok('calendar: Friday shows nobody, names are escaped',!G.querySelector('[data-lcd="2027-02-05"] .lc-n')&&!G.querySelector('.lc-hol b')&&G.querySelector('[data-lcd="2027-02-10"]').className.includes('blk'));
 G.querySelector('[data-lcd="2027-02-10"]').click();ok('calendar: pressing a day opens it',byId('lcDay').textContent.includes('Conference')&&byId('lcDay').textContent.includes('Nobody is off'));
 calls.length=0;byId('lcNext').click();await wait(40);ok('calendar: next month',calls.some(c=>c[0]==='leave_calendar'&&c[1].p_from==='2027-03-01'&&c[1].p_to==='2027-03-31'));lc.month='2026-12-01';byId('lcNext').click();await wait(40);ok('calendar: December goes to January',lc.month==='2027-01-01');
 rpc.admin_leave_blocks=[{id:'k1',name:'Conf',from:'2027-02-10',to:'2027-02-11',team:null}];rpc.admin_add_leave_block=2;await loadLeaveBlocks();ok('blocked dates: listed',byId('leaveBlockList').textContent.includes('Conf')&&byId('leaveBlockList').textContent.includes('All teams'));
 byId('lkName').value='X';byId('lkFrom').value='2027-02-10';byId('lkTo').value='2027-02-11';byId('leaveBlockForm').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await wait(40);ok('blocked dates: saved',calls.some(c=>c[0]==='admin_add_leave_block'&&c[1].p_name==='X'&&c[1].p_team===null));
 const rs=leaveReportSheets({types:[{id:'a',name:'Annual leave',uses_balance:true,is_paid:true},{id:'u',name:'Unpaid leave',is_paid:false}],people:[{name:'Amal',role:'member',days:{a:3,u:2},balances:{a:{granted:12,carried:1,adjusted:0,used:3,left:10}}}],leaves:[{person:'Amal',type:'Annual leave',from:'2027-01-01',to:'2027-01-03',days:3,paid:true}]});
 ok('report: one row a person, totals right',rs.people.length===2&&rs.people[0].length===rs.people[1].length&&rs.people[1].slice(4).join()==='12,1,0,3,10,2,5,2'&&rs.list.length===2);
 const kx=window.XLSX;window.XLSX={utils:{}};ok('Excel: the library itself is returned, not a yes',(await needXLSX())===window.XLSX&&(await ensureXLSX())===window.XLSX);window.XLSX=kx;
 rpc.admin_employee={id:'e1',full_name:'Amal',role:'member',status:'active',start_date:'2020-01-01',end_date:'2027-01-31',docs:[],history:[]};rpc.admin_leaving={status:'active',samples:4,reports:0,tasks:1,requests:0,later_leave:0,left:[{name:'Annual leave',days:6}],done:{last_pay:'2027-01-01'}};
 openEmployeeFile('e1');await wait(40);const d=[...document.querySelectorAll('dialog')].pop();ok('leaving: open points and ticks are shown',d.textContent.includes('Samples still with this person: 4')&&d.textContent.includes('No open reports')&&d.querySelector('[data-tick="last_pay"]').checked&&d.textContent.includes('still active'));
 const t=d.querySelector('[data-tick="handover"]');t.checked=true;t.dispatchEvent(new window.Event('change',{bubbles:true}));await wait(30);ok('leaving: a tick is saved and the file stays open',calls.some(c=>c[0]==='admin_leaving_tick'&&c[1].p_item==='handover'&&c[1].p_done===true)&&document.body.contains(d));
 d.querySelector('[data-a="close"]').click();await wait(20);
 ok('Arabic: calendar and leaving texts',['Leave calendar','Blocked dates','Leaving checklist','Samples still with this person: 4','Yearly report (Excel)'].every(k=>trAr(k)&&trAr(k)!==k));
 document.querySelectorAll('dialog').forEach(x=>x.remove());Object.assign(scopeData,sd);supabaseClient=sc;currentProfile=cp;}
 // ---- phone bars, swipe cards ----
 {const cp=currentProfile,sm=scopeData.mta,stt=scopeData.teams,opened=new Set(tt.open);tt.open.clear();tt.closed.clear();
 currentProfile={id:'adm9',role:'platform_admin',status:'active'};localStorage.removeItem(ttViewKey());
 scopeData.mta=[{member_id:'a',team_id:'t1'},{member_id:'b',team_id:'t1'}];scopeData.teams=[{id:'t1',name:'Team 1'}];const mem=[{member_id:'a',name:'Kamal',state:'in_field',planned:3},{member_id:'b',name:'Fatima',state:'not_started',planned:0}];
 renderTeamToday({members:mem});const L=byId('teamTodayList');
 ok('swipe: cards are the default and count the people',L.classList.contains('tt-cards')&&L.querySelector('.tt-i').textContent.endsWith('/ 2'));
 ok('swipe: the closed team still says who has no plan',!L.querySelector('details').open&&L.querySelector('summary').textContent.includes('without a plan'));
 L.querySelector('[data-tt-view="list"]').click();ok('swipe: the switch shows everyone in rows',!L.classList.contains('tt-cards')&&L.querySelector('[data-tt-view="list"]').getAttribute('aria-pressed')==='true');
 renderTeamToday({members:mem});ok('swipe: the choice is remembered',!L.classList.contains('tt-cards')&&ttView()==='list');
 currentProfile={id:'adm8',role:'platform_admin',status:'active'};ok('swipe: and kept per person',ttView()==='cards');
 currentProfile={id:'s9',role:'supervisor',status:'active'};renderTeamToday({members:mem});ok('swipe: a supervisor with one team still sees it open',L.querySelector('details').open);
 const keys=()=>[...byId('tabBar').querySelectorAll('[data-tab]')].map(b=>b.dataset.tab).join();
 currentProfile={id:'m9',role:'member',status:'active'};setupQuickAdd();ok('bottom bar: member buttons with the plus in the middle',keys()==='home,plan,add,samples,menu'&&document.body.classList.contains('has-tabs'));
 let plus=0;const f0=ev=>{plus++;ev.stopImmediatePropagation();};quickBtn.addEventListener('click',f0,true);byId('tabBar').querySelector('[data-tab="add"]').click();ok('bottom bar: the plus opens the visit form',plus===1);quickBtn.removeEventListener('click',f0,true);
 currentProfile={id:'s9',role:'supervisor',status:'active'};setupQuickAdd();ok('bottom bar: supervisor buttons',keys()==='home,requests,reports,schedule,menu');
 tabCount('requests',3);const n=byId('tabBar').querySelector('[data-tab="requests"] .tab-n');ok('bottom bar: waiting requests are counted',n.textContent==='3'&&!n.classList.contains('hidden'));tabCount('requests',0);ok('bottom bar: no count when nothing waits',n.classList.contains('hidden'));
 currentProfile={id:'adm9',role:'platform_admin',status:'active'};setupQuickAdd();ok('bottom bar: admin buttons',keys()==='home,requests,people,finance,menu');
 currentProfile={id:'m9',role:'member',status:'suspended'};setupQuickAdd();ok('bottom bar: none for a suspended account',byId('tabBar').classList.contains('hidden')&&!document.body.classList.contains('has-tabs'));
 ok('typing: text fields hide the bar, ticks do not',typesText(byId('visitNotes'))&&!typesText(Object.assign(document.createElement('input'),{type:'checkbox'})));
 ok('Arabic: bars and views',['Main buttons','Everyone in rows','One by one','Samples'].every(k=>trAr(k)&&trAr(k)!==k));
 localStorage.removeItem('zy.tt.view.adm9');tt.open.clear();opened.forEach(x=>tt.open.add(x));scopeData.mta=sm;scopeData.teams=stt;currentProfile=cp;}
 {const cp=currentProfile,sc=supabaseClient;localStorage.removeItem('zy.err');errSeen.clear();currentProfile={id:'e1',role:'member',status:'active'};const calls=[];supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);return {data:null,error:null};}};
 noteError(new TypeError('Failed to fetch'));noteError('ResizeObserver loop limit exceeded');ok('app errors: connection trouble is not an error',!errQueue().length);
 noteError(new TypeError("Cannot read properties of null (reading 'x')"));noteError(new TypeError("Cannot read properties of null (reading 'x')"));ok('app errors: kept once, with the kind of error',errQueue().length===1&&errQueue()[0].m.startsWith('TypeError: Cannot read'));
 toast('Please write a reason.','error');ok('app errors: ordinary messages are not reported',errQueue().length===1);toast('permission denied for table visits','error');ok('app errors: technical messages are',errQueue().length===2);
 console.warn('x failed:',new ReferenceError('abc is not defined'));ok('app errors: quietly handled ones are too',errQueue().length===3);
 await realSend();ok('app errors: sent and cleared',calls.length===3&&calls.every(c=>c[0]==='log_client_error'&&c[1].p_message)&&!errQueue().length);
 currentProfile=null;errSeen.clear();noteError(new Error('early problem'));await realSend();ok('app errors: kept until someone signs in',calls.length===3&&errQueue().length===1);localStorage.removeItem('zy.err');
 currentProfile={id:'adm',role:'platform_admin',status:'active'};supabaseClient={rpc:async(n,a)=>{calls.push([n,a]);return {data:n==='admin_client_errors'?[{id:'er1',message:'<b>x</b> is null',place:'app.js:1:2',page:'visits',version:'abc',device:'Chrome on Android',hits:4,last_at:'2026-12-23T10:00:00Z',people:['Amal','Bassam']}]:null,error:null};}};
 await loadAppErrors();const h=byId('appErrors');ok('app errors: the administrator sees what, where and who',h.textContent.includes('<b>x</b> is null')&&!h.querySelector('b')&&h.textContent.includes('Chrome on Android')&&h.textContent.includes('Amal')&&h.textContent.includes('4'));
 h.querySelector('[data-err-fixed]').click();await wait(30);ok('app errors: mark as solved',calls.some(c=>c[0]==='admin_client_error_fixed'&&c[1].p_id==='er1'));
 const d1=deviceId();ok('device name: random, kept on the device',d1.length>=32&&deviceId()===d1);
 ok('safety notifications: labels and type filter',notifTypeLabel('security_alert')==='Security alert'&&NOTIF_CATS.safety.length===3&&!!byId('notificationCategory').querySelector('option[value=safety]'));
 ok('Arabic: safety texts',['App errors','Mark as solved','Finance unlocked on a new device','There is no backup from the last 3 days','Amal is now Administrator (was Member). Changed by Bassam. If you did not do this, act now.','Chrome on Windows · Owner. If this was not you, change your password and sign out your other devices in My profile.'].every(k=>trAr(k)&&trAr(k)!==k));
 currentProfile=cp;supabaseClient=sc;}
 // double visit report and comparisons
 {const keep=currentProfile,rr=supabaseClient.rpc,rf=supabaseClient.from,cf=askConfirm;document.querySelectorAll('dialog').forEach(d=>d.remove());
 currentProfile={id:'m1',role:'member',status:'active'};
 const crit=[{id:'c1',kind:'double_visit',label:'Punctuality',section:'Before the visit',scale:['Early','On time','Late','Very late'],max_points:4},{id:'c2',kind:'double_visit',label:'Post-call notes written',section:'After the visit',scale:['Yes','','','No'],max_points:4}];
 let list=[{id:'x1',date:'2026-12-24',member_id:'m2',member_name:'Fatima',approved_doctors:3,due:'2026-12-26',state:'due',can_edit:true,report:null}],sent=null;
 supabaseClient.rpc=async(n,a)=>{if(n==='my_double_reports')return {data:list,error:null};if(n==='double_report_form')return {data:{criteria:crit,areas:[{id:'l1',name:'Mezzeh'},{id:'l2',name:'Malki'}],doctors:[{id:'d1',name:'Dr Sami',specialty:'x',areas:['l1']},{id:'d2',name:'Dr Rana',specialty:'y',areas:['l2']}],pharmacies:['Al Shifa']},error:null};if(n==='submit_double_report'){sent=a;return {data:'a1',error:null};}return {data:null,error:null};};
 await loadDoubleReports();
 ok('double visit: the approved visit shows with a write button',!byId('doubleReportsCard').classList.contains('hidden')&&byId('doubleReportsList').querySelector('[data-dv-open="x1"]').textContent==='Write report');
 const p=openDoubleReport('x1');await wait(30);let dlg=document.querySelector('dialog');
 ok('double visit: the form shows levels in words, and only the ones in use',dlg.querySelectorAll('.as-row.lv').length===2&&dlg.querySelector('[data-c="c1"]').querySelectorAll('[data-lv]').length===5&&dlg.querySelector('[data-c="c2"]').querySelectorAll('[data-lv]').length===3);
 dlg.querySelector('[data-area="l1"]').click();
 ok('double visit: choosing an area shows its doctors only',dlg.querySelectorAll('[data-docs] input').length===1&&dlg.querySelector('[data-docs]').textContent.includes('Dr Sami'));
 dlg.querySelector('[data-docs] input').click();dlg.querySelector('[data-ph]').value='New Pharmacy';dlg.querySelector('[data-phadd]').click();
 ok('double visit: picked doctors and pharmacies show as chips',dlg.querySelector('[data-docchips]').textContent.includes('Dr Sami')&&dlg.querySelector('[data-phchips]').textContent.includes('New Pharmacy'));
 dlg.querySelector('[data-c="c1"] [data-lv="3"]').click();dlg.querySelector('[data-ok]').click();await wait(10);
 ok('double visit: an unanswered item stops the sending and is marked',!sent&&dlg.querySelector('[data-c="c2"]').classList.contains('need')&&!dlg.querySelector('[data-err]').classList.contains('hidden'));
 dlg.querySelector('#dvImp').value='Closing';dlg.querySelector('#dvImp').dispatchEvent(new Event('input',{bubbles:true}));dlg.querySelector('[data-cancel]').click();await p;
 const p2=openDoubleReport('x1');await wait(30);dlg=document.querySelector('dialog');
 ok('double visit: what was written comes back after closing',dlg.querySelector('#dvImp').value==='Closing'&&dlg.querySelector('[data-c="c1"] [data-lv="3"]').getAttribute('aria-pressed')==='true'&&!dlg.querySelector('[data-c="c2"]').dataset.answered&&dlg.querySelector('[data-docchips]').textContent.includes('Dr Sami'));
 dlg.querySelector('[data-c="c2"] [data-lv=""]').click();dlg.querySelector('[data-obj="price"]').click();
 ok('double visit: not seen does not count in the total',dlg.querySelector('[data-avg]').textContent.includes('3 / 4'));
 askConfirm=async()=>true;dlg.querySelector('[data-ok]').click();await p2;
 ok('double visit: sends areas, doctors, pharmacies, every item and the objections',sent&&sent.p_area_ids[0]==='l1'&&sent.p_doctor_ids[0]==='d1'&&sent.p_pharmacies[0]==='New Pharmacy'&&sent.p_scores.length===2&&sent.p_scores.find(s=>s.c==='c2').score===''&&sent.p_objections[0]==='price'&&sent.p_improvements==='Closing');
 ok('double visit: the copy on the device is removed after sending',swrGet('dvr.x1')===null);
 const S=(c,l,s,w)=>({c,label:l,score:s,max:4,word:w,section:'Before the visit'});
 const rep={id:'r2',member_id:'m2',assessor_id:'m1',assessor_name:'Kamal',exception_id:'x1',kind:'double_visit',assessed_on:'2026-12-24',avg_score:8.8,total_points:7,max_points:8,scores:[S('c1','Punctuality',4,'Early'),S('c2','Closing',3,'Good')],visited:{areas:[{id:'l1',name:'Mezzeh'}],doctors:[{id:'d1',name:'Dr Sami'}],pharmacies:['Al Shifa'],approved_doctors:3},objections:['price'],improvements:'More probing'};
 currentProfile={id:'s1',role:'supervisor',status:'active'};Object.assign(scopeData,{uid:'s1',members:[{id:'m1',full_name:'Kamal'},{id:'m2',full_name:'Fatima'}],mta:[],teams:[]});
 as.loaded=true;as.crit=crit;as.rows=[rep,{id:'r1',member_id:'m2',assessor_id:'s1',assessor_name:'Hani',kind:'double_visit',assessed_on:'2026-12-01',avg_score:5,total_points:4,max_points:8,scores:[S('c1','Punctuality',2,'Late'),S('c2','Closing',2,'Needs work')]},{id:'r3',member_id:'m1',assessor_id:'s1',assessor_name:'Hani',kind:'double_visit',assessed_on:todayISO(),avg_score:10,total_points:4,max_points:4,scores:[S('c1','Punctuality',4,'Early')]}];
 rep.assessed_on=todayISO();
 openAssessmentRow(rep);await wait(10);dlg=document.querySelector('dialog');
 ok('double visit: the supervisor reads who scored, names, words and the approved count, with nothing to edit',['Kamal','Dr Sami','Al Shifa','Early','More probing','Doctors in the approved request'].every(t=>dlg.textContent.includes(t))&&!dlg.querySelector('[data-ok],textarea'));
 dlg.querySelector('[data-cancel]').click();
 byId('asTeam').value='';byId('asMember').innerHTML='<option value="m2">Fatima</option>';byId('asMember').value='m2';byId('asKind').value='';
 openCompare();await wait(10);dlg=document.querySelector('dialog');let tx=dlg.querySelector('[data-out]').textContent;
 ok('compare: then and now shows both dates, both scorers and the change',tx.includes('Hani')&&tx.includes('Kamal')&&tx.includes('Late')&&tx.includes('▲ 50')&&tx.includes('▲ 38'));
 dlg.querySelector('[data-mode="people"]').click();dlg.querySelector('#cmB').value='m1';dlg.querySelector('#cmB').dispatchEvent(new Event('change',{bubbles:true}));tx=dlg.querySelector('[data-out]').textContent;
 ok('compare: two people shows averages per item and who scored',tx.includes('75%')&&tx.includes('100%')&&tx.includes('Hani')&&tx.includes('Not scored')&&tx.includes('2 assessment(s)'));
 dlg.querySelector('[data-cancel]').click();
 let sv=null;supabaseClient.rpc=async(n,a)=>{if(n==='save_assessment')sv=a;return {data:'z',error:null};};loadAssess=(orig=>async f=>f?null:orig(f))(loadAssess);
 openAssessment(null,'m2');await wait(20);dlg=document.querySelector('dialog');dlg.querySelector('[data-c="c1"] [data-lv="1"]').click();dlg.querySelector('[data-obj="real"]').click();dlg.querySelector('[data-ok]').click();await wait(20);
 ok('double visit sheet: the supervisor fills the same levels',sv&&sv.p_scores.length===1&&sv.p_scores[0].score==='1'&&sv.p_objections[0]==='real');
 document.querySelectorAll('dialog').forEach(d=>d.remove());
 askConfirm=cf;currentProfile=keep;supabaseClient.rpc=rr;supabaseClient.from=rf;}
 // the Overview in one request, and the last one shown at once
 {const keep=currentProfile,rr=supabaseClient.rpc,rf=supabaseClient.from,kr=reloadApp;document.querySelectorAll('dialog').forEach(d=>d.remove());
 swrClear();home.shown=null;home.p=null;currentProfile={id:'hs1',role:'supervisor',status:'active',full_name:'Hani'};scopeData.uid=null;byId('dashPMode').value='today';const ovh=byId('overviewPage').classList.contains('hidden');byId('overviewPage').classList.remove('hidden');
 const mk=(docs,name)=>({v:1,attention:{approvals:2,tasks_open:1},analytics:{doctor_visits:docs,pharmacy_visits:1,reports_total:3,reports_submitted:2},recent:[],notes:[],unread:4,badge_tasks:1,badge_ann:0,pending:[1,0,1,0],members_count:7,
  team_today:{members:[{member_id:'a',name,team_id:'t1',state:'in_field',doctors:3,planned:1,places:[]}]},scope:{members:[{id:'a',full_name:name}],mta:[{member_id:'a',team_id:'t1'}],teams:[{id:'t1',name:'Team 1'},{id:'t9',name:'Other'}],sta:[{team_id:'t1'}],sups:[{id:'hs1',full_name:'Hani'}]},sup_assign:[{team_id:'t1',supervisor_id:'hs1'}],stock:[{product_id:'p',quantity:1,minimum_quantity:5}],badge_gifts:0,objective:[],meetings:[],telegram:{linked:true}});
 let asked=[],answer=async()=>({data:mk(11,'Amal'),error:null});
 supabaseClient.rpc=async(n,a)=>{asked.push(n);if(n==='home_bundle')return answer();return {data:n==='analytics_summary'?{doctor_visits:0,pharmacy_visits:0,reports_total:0,reports_submitted:0}:null,error:null};};
 supabaseClient.from=t=>{asked.push(t);const q=new Proxy({},{get:(_,k)=>k==='then'?res=>res({data:[],error:null,count:0}):()=>q});return q;};
 await loadDashboardData();await wait(20);
 ok('overview: one request fills every card',asked.join()==='home_bundle'&&byId('dashDoctorVisits').textContent==='11'&&byId('dashPending').textContent==='2'&&byId('dashMembers').textContent==='7'&&byId('dashLowStock').textContent==='1'&&byId('teamTodayList').textContent.includes('Amal')&&byId('attnStrip').textContent.includes('2'));
 ok('overview: a supervisor gets only their own teams',scopeData.teams.length===1&&scopeData.teams[0].id==='t1'&&scopeData.supervisors.length===0);
 await wait(320);ok('overview: later requests are not answered from the old data',home.p===null);
 // next opening: the kept copy first, then the fresh one
 home.shown=null;scopeData.uid=null;let go;answer=()=>new Promise(r=>{go=r;});const p=loadDashboardData();await wait(20);
 ok('overview: the last view shows at once and says it is updating',byId('dashDoctorVisits').textContent==='11'&&byId('teamTodayList').textContent.includes('Amal')&&!byId('homeFresh').classList.contains('hidden'));
 go({data:mk(12,'Basma'),error:null});await p;await wait(20);
 ok('overview: the fresh answer replaces it, names included',byId('dashDoctorVisits').textContent==='12'&&byId('teamTodayList').textContent.includes('Basma')&&scopeData.members[0].full_name==='Basma'&&byId('homeFresh').classList.contains('hidden'));
 // no connection: the last view stays
 home.shown=null;asked=[];answer=async()=>{throw new TypeError('Failed to fetch');};await loadDashboardData();await wait(20);
 ok('overview: with no connection the last view stays',byId('dashDoctorVisits').textContent==='12'&&byId('teamTodayList').textContent.includes('Basma')&&asked.join()==='home_bundle');
 // yesterday's copy is never shown
 const v=swrGet('home');swrSet('home',{...v,key:'2020-01-01|x'});home.shown=null;byId('dashDoctorVisits').textContent='—';answer=()=>new Promise(r=>{go=r;});const p2=loadDashboardData();await wait(20);
 ok('overview: a copy from another day is not shown',byId('dashDoctorVisits').textContent==='—');go({data:mk(13,'Amal'),error:null});await p2;
 // a missing part, or no bundle at all, is asked for the old way
 await wait(320);asked=[];answer=async()=>{const b=mk(14,'Amal');delete b.attention;return {data:b,error:null};};await loadDashboardData();await wait(20);
 ok('overview: only a missing part is asked for on its own',asked.join()==='home_bundle,dashboard_attention');
 await wait(320);asked=[];answer=async()=>({data:null,error:{message:'x'}});await loadDashboardData();await wait(20);
 ok('overview: without the bundle every card asks for itself',asked.includes('analytics_summary')&&asked.includes('team_today_status')&&asked.includes('notifications'));
 // opening with the kept profile
 let reloads=0;reloadApp=()=>{reloads++;};const sa=showApp;let shows=[];showApp=x=>{shows.push(x.role);currentProfile=x;};const au=supabaseClient.auth;let need='aal1',row={id:'hp1',role:'member',status:'active',full_name:'Kamal'};
 supabaseClient.auth={...(au||{}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:need},error:null})},signOut:async()=>({error:null})};
 supabaseClient.from=()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:row,error:null})};return q;};
 currentProfile=null;ok('open: a device that never saw this person waits for the server',(await openFromDevice({id:'nobody'}))===false&&shows.length===0);
 cacheProfile(row);need='aal2';ok('open: two-step sign-in is never skipped',(await openFromDevice({id:'hp1'}))===false&&shows.length===0);need='aal1';
 cacheProfile({...row,status:'suspended'});ok('open: only an active kept profile opens',(await openFromDevice({id:'hp1'}))===false);
 cacheProfile(row);await openFromDevice({id:'hp1'});row={...row,full_name:'Kamal Aldin'};await loadProfile({id:'hp1'});
 ok('open: the kept profile opens at once and is updated quietly',shows.join()==='member'&&currentProfile.full_name==='Kamal Aldin'&&reloads===0);
 cacheProfile({...row,role:'supervisor'});currentProfile=null;await openFromDevice({id:'hp1'});await loadProfile({id:'hp1'});
 ok('open: a changed role starts the app again',reloads===1&&readCachedProfile('hp1').role==='member');
 cacheProfile(row);currentProfile=null;await openFromDevice({id:'hp1'});row={...row,status:'suspended',role:'supervisor'};let threw='';try{await loadProfile({id:'hp1'});}catch(e){threw=e.message;}
 ok('open: an account that is no longer active is refused',threw.includes('not active'));
 byId('overviewPage').classList.toggle('hidden',ovh);shownFromDevice=false;showApp=sa;reloadApp=kr;supabaseClient.auth=au;swrClear();home.shown=null;home.p=null;scopeData.uid=null;currentProfile=keep;supabaseClient.rpc=rr;supabaseClient.from=rf;}
 // @@TESTS@@
}catch(e){out.push('ERROR '+e.message+' '+((e.stack||'').split('\\n')[1]||''));}
window.__out=out;})();`;
w.eval(app+"\n"+test);
const t0=Date.now();(function poll(){if(w.__out||Date.now()-t0>40000){console.log((w.__out||["ERROR no output"]).join("\n"));process.exit(0)}setTimeout(poll,100)})();
