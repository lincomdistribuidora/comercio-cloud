// The guard is scoped to the mounted editor. Call it before changing routes,
// marking notifications as read or signing out.
let active=null;
export function requestStudioNavigation(action){
  if(active?.blocked()){active.prompt(action);return false;}
  action();return true;
}
export function registerStudioNavigation(guard){
  active=guard;
  let accepted=window.location.href,allowed="";
  function route(event){
    const next=window.location.href;
    if(next===accepted)return;
    if(next===allowed||!guard.blocked()){accepted=next;allowed="";return;}
    // Hash/history events are not cancelable. Restore the previous URL before
    // any router listener can unmount the Studio, then replay on confirmation.
    event.stopImmediatePropagation();
    window.history.replaceState(window.history.state,"",accepted);
    guard.prompt(()=>{allowed=next;window.location.assign(next);});
  }
  function beforeUnload(event){if(guard.blocked()){event.preventDefault();event.returnValue="";}}
  window.addEventListener("hashchange",route,true);window.addEventListener("popstate",route,true);
  window.addEventListener("beforeunload",beforeUnload);
  return ()=>{if(active===guard)active=null;window.removeEventListener("hashchange",route,true);window.removeEventListener("popstate",route,true);window.removeEventListener("beforeunload",beforeUnload);};
}
