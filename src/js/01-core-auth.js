    // Add your Supabase Project URL and Publishable (anon) key below.
    const SUPABASE_URL = "https://kvetzehfntwznqisasiw.supabase.co";
    const SUPABASE_ANON_KEY = "sb_publishable_Jhras31Slm_cKXi4qFDWAw_aLJ6lzFz";
    // People stay signed in on their own devices; after 7 days without use they sign in again.
    const IDLE_SIGNOUT_MS = 7 * 24 * 60 * 60 * 1000;

    const loginPage = document.getElementById("loginPage");
    const appPage = document.getElementById("appPage");
    const loginForm = document.getElementById("loginForm");
    const loginError = document.getElementById("loginError");
    const loginButton = document.getElementById("loginButton");
    let supabaseClient = null;
    let lastActivityReset = 0;
    const throttledReset = () => { const n = Date.now(); if (n - lastActivityReset > 5000) { lastActivityReset = n; noteActivity(); } };
    let currentProfile = null;
    let orgData = { teams: [], profiles: [], supervisorAssignments: [], memberAssignments: [], permissionGrants: [] };

    function showError(message) {
      loginError.textContent = message;
      loginError.classList.remove("hidden");
    }
    function showLogin() {
      appPage.classList.add("hidden");
      loginPage.classList.remove("hidden");
    }
    function showApp(profile) {
      currentProfile = profile;
      setTimeout(()=>{try{schedulePreload();}catch(_){}} ,0);setTimeout(sendErrors,4000);
      setupTasksGiftsRoles();if(typeof setupQuickAdd==="function")setupQuickAdd();if(typeof restoreFilters==="function")restoreFilters();
      const suspendedReadOnly = profile.role === "member" && profile.status === "suspended";
      document.querySelector('[data-page="teams"]').classList.toggle("hidden", profile.role !== "platform_admin" || suspendedReadOnly);
      document.querySelector('[data-page="approvals"]').classList.toggle("hidden", profile.role === "member" || suspendedReadOnly);
      document.querySelector('[data-page="history"]').classList.toggle("hidden", profile.role !== "member");
      if (suspendedReadOnly) {
        document.querySelectorAll('#navigation .navitem').forEach(item => item.classList.toggle('hidden', item.dataset.page !== 'history'));
        document.querySelector('#navigation').previousElementSibling?.classList.add('hidden');
      } else {
        document.querySelectorAll('#navigation .navitem').forEach(item => item.classList.remove('hidden'));
        document.querySelector('[data-page="teams"]').classList.toggle("hidden", profile.role !== "platform_admin");
        document.querySelector('[data-page="audit"]').classList.toggle("hidden", profile.role !== "platform_admin");
        document.querySelector('[data-page="approvals"]').classList.toggle("hidden", profile.role === "member");
        document.querySelector('[data-page="coaching"]').classList.toggle("hidden", profile.role === "member");
        document.querySelector('[data-page="finance"]').classList.toggle("hidden", profile.role !== "platform_admin");
        document.querySelector('[data-page="history"]').classList.remove("hidden");
        document.querySelector('[data-page="history"]').lastChild.textContent = profile.role === "member" ? "My history" : "History";
        document.querySelector('#navigation').previousElementSibling?.classList.remove('hidden');
      }
      loginPage.classList.add("hidden");
      appPage.classList.remove("hidden");
      const name = profile.full_name || profile.email || "Medfield User";
      document.getElementById("userName").textContent = name;
      document.getElementById("userRole").textContent = (profile.role || "user").replaceAll("_", " ") + (suspendedReadOnly ? " · suspended · read only" : "");
      renderAvatar(profile);
      document.getElementById("roleMetric").textContent = (profile.role || "—").replaceAll("_", " ");
      document.getElementById("statusMetric").textContent = profile.status || "—";
      document.getElementById("pageTitle").textContent = suspendedReadOnly ? "Your historical records" : `Welcome, ${name.split(" ")[0]}`;
      if (suspendedReadOnly) {
        document.getElementById("overviewPage").classList.add("hidden");
        document.querySelectorAll('#appPage .content > div[id$="Page"], #appPage .content > div[id$="ManagementPage"]').forEach(el => el.classList.add('hidden'));
        document.getElementById("historyPage").classList.remove("hidden");
        document.getElementById("crumbPage").textContent = "My history";
        document.getElementById("pageTitle").textContent = "Your historical records";
        document.getElementById("pageSubtitle").textContent = "Read-only access to your own records while your account is suspended.";
        loadAccountHistory().catch(err => showHistoryError(err));
      } else if (supabaseClient) {
        loadDashboardData().catch(err => console.warn("Dashboard load failed:",err));
        updateOfflineBanner(); syncOfflineQueue(); startRealtime();
      }
    }
    async function loadProfile(user) {
      const { data, error } = await supabaseClient
        .from("profiles")
        .select("id, email, role, status, full_name, phone, address, date_of_birth, photo_path, member_code, joining_date")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      const suspendedMember = data?.role === "member" && data?.status === "suspended";
      if (!data || (data.status !== "active" && !suspendedMember)) {
        await supabaseClient.auth.signOut({scope:"local"});
        throw new Error("Your account is not active. Please contact the Platform Administrator.");
      }
      await mfaGate(data);
      cacheProfile(data);
      if (currentProfile && currentProfile.id === data.id && shownFromDevice) {
        // The app is already open with the copy kept on this device. A new role or status starts from a clean page.
        shownFromDevice = false;
        if (currentProfile.role !== data.role || currentProfile.status !== data.status) { try{swrClear();}catch(_){} reloadApp(); return; }
        Object.assign(currentProfile, data);document.getElementById("userName").textContent = data.full_name || data.email || "Medfield User";renderAvatar(currentProfile);return;
      }
      showApp(data);
    }
    let shownFromDevice = false;
    // Someone who used this device before: open with the kept profile and check it in the background. The server still decides what can be read.
    async function openFromDevice(user) {
      const p = readCachedProfile(user.id);if (!p || p.id !== user.id || p.status !== "active" || !p.role) return false;
      const a = await supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel();
      if (a.error || (a.data?.nextLevel === "aal2" && a.data?.currentLevel !== "aal2")) return false;
      shownFromDevice = true;showApp(p);return true;
    }
    // ---- Two-step sign-in (TOTP). Required at sign-in only once a person has turned it on. ----
    const mfaRole=r=>r==="platform_admin"||r==="supervisor";
    const cleanCode=v=>String(v||"").replace(/[^0-9]/g,"").slice(0,6);
    async function mfaVerifyCode(factorId,code){
      const ch=await supabaseClient.auth.mfa.challenge({factorId});if(ch.error)throw ch.error;
      const v=await supabaseClient.auth.mfa.verify({factorId,challengeId:ch.data.id,code});if(v.error)throw v.error;
    }
    async function mfaGate(profile){
      if(!mfaRole(profile.role))return;
      const a=await supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel();if(a.error)throw a.error;
      const d=a.data||{};
      if(d.nextLevel!=="aal2"||d.currentLevel==="aal2")return;
      const f=await supabaseClient.auth.mfa.listFactors();if(f.error)throw f.error;
      const factor=(f.data.totp||[]).find(x=>x.status==="verified");if(!factor)return;
      for(;;){
        const code=await openDialog(`<form class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Two-step sign-in</h2><p style="margin:0;color:var(--soft)">Enter the 6-digit code from your authenticator app.</p><div><label for="mfaCode">Code</label><input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div><p id="mfaErr" class="fine" role="alert" style="color:var(--danger,#b42318)"></p><div class="admin-actions"><button class="action-btn" type="submit">Verify</button><button class="action-btn secondary" type="button" data-cancel>Sign out</button></div></form>`,
          (dlg,fin)=>{const inp=dlg.querySelector("#mfaCode");setTimeout(()=>inp.focus(),30);dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(null));
            dlg.querySelector("form").addEventListener("submit",async e=>{e.preventDefault();const c=cleanCode(inp.value);if(c.length!==6){dlg.querySelector("#mfaErr").textContent="Enter the 6-digit code.";return;}
              const b=dlg.querySelector("button[type=submit]");b.disabled=true;
              try{await mfaVerifyCode(factor.id,c);fin(true);}catch(err){dlg.querySelector("#mfaErr").textContent=isNetworkError(err)?err.message:"That code is not correct. Try again.";b.disabled=false;inp.select();}});});
        if(code===true)return;
        await supabaseClient.auth.signOut({scope:"local"});throw new Error("Two-step sign-in was cancelled.");
      }
    }
    async function refreshMfaPanel(){
      const p=byId("mfaPanel");if(!p)return;
      const on=currentProfile&&mfaRole(currentProfile.role);p.classList.toggle("hidden",!on);if(!on)return;
      try{const f=await supabaseClient.auth.mfa.listFactors();if(f.error)throw f.error;
        const v=(f.data.totp||[]).find(x=>x.status==="verified");p.dataset.factor=v?v.id:"";
        byId("mfaState").textContent=v?"Two-step sign-in is on.":"Two-step sign-in is off. Turn it on to protect this account with a code from your phone.";
        byId("mfaSetupButton").classList.toggle("hidden",!!v);byId("mfaOffButton").classList.toggle("hidden",!v);
      }catch(err){byId("mfaState").textContent=err.message;}
    }
    document.getElementById("mfaSetupButton").addEventListener("click",async e=>{
      const b=e.currentTarget;setButtonBusy(b,true,"Working…");
      try{
        const old=await supabaseClient.auth.mfa.listFactors();
        for(const x of (old.data?.all||[]))if(x.status!=="verified")await supabaseClient.auth.mfa.unenroll({factorId:x.id});
        const en=await supabaseClient.auth.mfa.enroll({factorType:"totp",friendlyName:"Zyara"});if(en.error)throw en.error;
        const {id,totp}=en.data;
        const ok=await openDialog(`<form class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Set up two-step sign-in</h2><p style="margin:0;color:var(--soft)">Scan this code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), then enter the 6-digit code it shows.</p><img alt="QR code" src="${escapeHtml(totp.qr_code)}" style="width:180px;height:180px;background:#fff;justify-self:center"><p class="fine" style="margin:0;text-align:center">Or type this key: <bdi dir="ltr" style="user-select:all">${escapeHtml(totp.secret)}</bdi></p><div><label for="mfaSetCode">Code</label><input id="mfaSetCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div><p id="mfaSetErr" class="fine" role="alert" style="color:var(--danger,#b42318)"></p><div class="admin-actions"><button class="action-btn" type="submit">Turn on</button><button class="action-btn secondary" type="button" data-cancel>Cancel</button></div></form>`,
          (dlg,fin)=>{dlg.querySelector("[data-cancel]").addEventListener("click",()=>fin(false));
            dlg.querySelector("form").addEventListener("submit",async ev=>{ev.preventDefault();const c=cleanCode(dlg.querySelector("#mfaSetCode").value);if(c.length!==6){dlg.querySelector("#mfaSetErr").textContent="Enter the 6-digit code.";return;}
              const sb=dlg.querySelector("button[type=submit]");sb.disabled=true;try{await mfaVerifyCode(id,c);fin(true);}catch(err){dlg.querySelector("#mfaSetErr").textContent="That code is not correct. Try again.";sb.disabled=false;}});});
        if(ok)toast("Two-step sign-in is on.","success");else await supabaseClient.auth.mfa.unenroll({factorId:id});
      }catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);await refreshMfaPanel();}
    });
    document.getElementById("mfaOffButton").addEventListener("click",async e=>{
      const b=e.currentTarget,id=byId("mfaPanel").dataset.factor;if(!id||!await confirmPassword("Enter your password to turn off two-step sign-in."))return;if(!await askConfirm("Turn off two-step sign-in?","Your account will be protected by your password only.","Turn off",true))return;
      setButtonBusy(b,true,"Working…");try{const r=await supabaseClient.auth.mfa.unenroll({factorId:id});if(r.error)throw r.error;toast("Two-step sign-in is off.","info");}catch(err){toast(err.message,"error");}finally{setButtonBusy(b,false);await refreshMfaPanel();}
    });
    // Leaving an account always reloads the page, so nothing from one user is left for the next one.
    // The offline visit queue is stored per user on the device and is deliberately kept.
    let endingSession = false;
    let reloadApp = () => location.reload();
    function endSession(message) {
      endingSession = true;
      try { stopRealtime(); } catch (_) {}
      try{swrClear();}catch(_){}
      currentProfile = null;
      loginForm.reset();
      showLogin();
      try { if (message) sessionStorage.setItem("medfield_signin_message", message); } catch (_) {}
      reloadApp();
    }
    async function signOutAndReset(message) {
      if (endingSession) return;
      endingSession = true;
      showLogin();
      let failed = false;
      try { if (currentProfile) localStorage.removeItem(lastUseKey(currentProfile.id)); } catch (_) {}
      try{swrClear();}catch(_){}
      try { if (supabaseClient) failed = !!(await supabaseClient.auth.signOut({scope:"local"}))?.error; } catch (_) { failed = true; }
      // Offline, the library can keep the stored session; remove it so the reload cannot sign back in.
      if (failed) { try { localStorage.removeItem(`sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`); } catch (_) {} }
      endSession(message);
    }
    // ---- Staying signed in: the last use is kept on the device, so time counts while the app is closed too ----
    const lastUseKey = id => `zy.last.${id}`;
    const IDLE_MESSAGE = "You were signed out after 7 days without using Zyara. Please sign in again.";
    let lastUseSaved = 0, lastSessionCheck = 0;
    function saveLastUse(id) { lastUseSaved = Date.now(); lsSet(lastUseKey(id), String(lastUseSaved)); }
    function idleTooLong(id) { const t = Number(lsGet(lastUseKey(id))); return t > 0 && Date.now() - t > IDLE_SIGNOUT_MS; }
    function noteActivity() {
      if (!currentProfile || endingSession) return;
      if (idleTooLong(currentProfile.id)) { signOutAndReset(IDLE_MESSAGE); return; }
      if (Date.now() - lastUseSaved > 60000) saveLastUse(currentProfile.id);
      finActivity();
    }
    // Notice when this device was signed out from another one (lost phone, or "other devices" in the profile).
    async function checkSession() {
      if (!currentProfile || endingSession || navigator.onLine === false || Date.now() - lastSessionCheck < 5 * 60 * 1000) return;
      lastSessionCheck = Date.now();
      try {
        const { error } = await supabaseClient.auth.getUser();
        if (error && (["session_not_found","user_not_found"].includes(error.code) || error.name === "AuthSessionMissingError")) await signOutAndReset("You were signed out of this device. Please sign in again.");
      } catch (_) {}
    }
    function onReturn() { if (!currentProfile || endingSession) return; if (idleTooLong(currentProfile.id)) { signOutAndReset(IDLE_MESSAGE); return; } finIdleCheck(); checkSession(); }
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") onReturn(); });
    setInterval(() => { if (document.visibilityState === "visible") onReturn(); }, 60000);
    // ---- Password check before Finance and sensitive account actions. The database keeps the answer, per device, while the person is working. ----
    async function identityOpen() { const r = await supabaseClient.rpc("identity_keep"); if (r.error) throw r.error; return r.data === true; }
    const tokenSession = token => { try { return JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).session_id; } catch (_) { return null; } };
    // A random name for this device, so the administrator is told when Finance is unlocked on one not seen before.
    function deviceId() { let d = lsGet("zy.device"); if (!d) { d = crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); lsSet("zy.device", d); } return d; }
    async function verifyPassword(password) {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      // A separate short sign-in proves the password without touching the current one.
      const temp = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "zy-confirm" } });
      const r = await temp.auth.signInWithPassword({ email: session.user.email, password });
      if (r.error) throw r.error.code === "invalid_credentials" || r.error.status === 400 ? new Error("That password is not correct.") : r.error;
      try { const c = await temp.rpc("confirm_identity", { p_session: tokenSession(session.access_token), p_device: deviceId() }); if (c.error) throw c.error; }
      finally { try { await temp.auth.signOut({ scope: "local" }); } catch (_) {} }
      return true;
    }
    let confirmFlight = null;
    function confirmPassword(why) {
      if (confirmFlight) return confirmFlight;
      confirmFlight = (async () => {
        if (await identityOpen()) return true;
        return (await openDialog(`<form class="doctor-form" style="grid-template-columns:1fr"><h2 style="margin:0;font-size:17px">Confirm it is you</h2><p style="margin:0;color:var(--soft)">${escapeHtml(why)}</p><input type="email" autocomplete="username" value="${escapeHtml(currentProfile?.email || "")}" style="display:none" tabindex="-1" aria-hidden="true" readonly><div><label for="cfPass">Password</label><input id="cfPass" type="password" autocomplete="current-password" required></div><p id="cfErr" class="fine" role="alert" style="margin:0;color:var(--badfg)"></p><div class="admin-actions"><button type="submit" class="action-btn">Continue</button><button type="button" class="action-btn secondary" data-cancel>Cancel</button></div></form>`,
          (dlg, fin) => {
            const inp = dlg.querySelector("#cfPass"); setTimeout(() => inp.focus(), 30); dlg.querySelector("[data-cancel]").addEventListener("click", () => fin(false));
            dlg.querySelector("form").addEventListener("submit", async e => {
              e.preventDefault(); const b = dlg.querySelector("button[type=submit]"); setButtonBusy(b, true, "Checking…");
              try { await verifyPassword(inp.value); fin(true); } catch (err) { dlg.querySelector("#cfErr").textContent = err.message; setButtonBusy(b, false); inp.select(); }
            });
          })) === true;
      })().catch(err => { toast(err.message, "error"); return false; }).finally(() => { confirmFlight = null; });
      return confirmFlight;
    }
    ["click","keydown","mousemove","scroll","touchstart"].forEach(evt =>
      document.addEventListener(evt, throttledReset, {passive:true})
    );

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      loginError.classList.add("hidden");
      if (!window.supabase || SUPABASE_URL.includes("PASTE_") || SUPABASE_ANON_KEY.includes("PASTE_")) {
        showError("Setup is not complete yet. Add your Supabase Project URL and Publishable key in the configuration section of this file.");
        return;
      }
      loginButton.disabled = true;
      loginButton.textContent = "Signing in…";
      try {
        if (!supabaseClient) supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: document.getElementById("email").value.trim(),
          password: document.getElementById("password").value
        });
        if (error) throw error;
        await loadProfile(data.user);
        saveLastUse(data.user.id);
        // The password was typed a moment ago, so do not ask for it again straight away.
        if (currentProfile?.role === "platform_admin") { try { await supabaseClient.rpc("confirm_identity", { p_session: tokenSession((await supabaseClient.auth.getSession()).data.session.access_token), p_device: deviceId() }); } catch (_) {} }
      } catch (error) {
        showLogin();
        showError(error.message || "Sign-in failed. Please check your details and try again.");
      } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Sign in securely";
      }
    });

    document.getElementById("logoutButton").addEventListener("click", () => signOutAndReset());
