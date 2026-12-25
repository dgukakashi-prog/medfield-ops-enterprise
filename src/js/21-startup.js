    // Find the record a notification points to, scroll to it and highlight it.
    function findRecordElement(id){
      const root=document.querySelector("main")||document.body;
      for(const el of root.querySelectorAll("*")){
        if(el.closest(".hidden,.subhide"))continue;
        for(const a of el.attributes){if(a.value===id&&a.name.startsWith("data-")&&!a.name.includes("notification"))return el;}
      }
      return null;
    }
    function focusRecord(id,tries=16){
      const el=findRecordElement(id);
      if(el){const card=el.closest("article,tr,li,.task-item,.task-card,.stage8-notice,.admin-card,.card")||el;card.classList.add("flashrec");card.setAttribute("tabindex","-1");card.scrollIntoView({block:"center",behavior:"smooth"});card.focus({preventScroll:true});setTimeout(()=>card.classList.remove("flashrec"),2600);return;}
      if(tries>0)setTimeout(()=>focusRecord(id,tries-1),250);else toast("That record is no longer in your list.","info");
    }

    async function restoreSession() {
      try { const note = sessionStorage.getItem("medfield_signin_message"); if (note) { sessionStorage.removeItem("medfield_signin_message"); showError(note); } } catch (_) {}
      if (!window.supabase || SUPABASE_URL.includes("PASTE_") || SUPABASE_ANON_KEY.includes("PASTE_")) return;
      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session && idleTooLong(session.user.id)) { try { localStorage.removeItem(lastUseKey(session.user.id)); } catch (_) {} await signOutAndReset(IDLE_MESSAGE); return; }
      if (session) {
        let opened = false;try { opened = await openFromDevice(session.user); } catch (_) {}
        try { await loadProfile(session.user); saveLastUse(session.user.id); checkSession(); }
        catch (error) { const cached = readCachedProfile(session.user.id); if (cached && isNetworkError(error)) { shownFromDevice = false; if (!opened) showApp(cached); saveLastUse(session.user.id); } else if (opened) { await signOutAndReset(error.message); } else { showLogin(); showError(error.message); } }
      }
      supabaseClient.auth.onAuthStateChange((event, session) => {
        // Signed out elsewhere, or another account signed in on this device: start from a clean page.
        if (currentProfile && (event === "SIGNED_OUT" || (session?.user && session.user.id !== currentProfile.id))) { if (!endingSession) endSession(); return; }
        if (!session) { showLogin(); }
      });
    }
    restoreSession();
