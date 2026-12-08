export function courseStorage(scope=document.querySelector('meta[name=fluxlab-session]')?.content) {
  try {
    if (!scope) return window.localStorage;
    const key = name => 'fluxlab-class-'+scope+'-'+name;
    return {
      getItem: name => name==='me2027-lang' ? localStorage.getItem(name) : sessionStorage.getItem(key(name)),
      setItem: (name,value) => name==='me2027-lang' ? localStorage.setItem(name,value) : sessionStorage.setItem(key(name),value),
      removeItem: name => sessionStorage.removeItem(key(name))
    };
  } catch { return null; }
}

const scope=document.querySelector('meta[name=fluxlab-session]')?.content;
if(scope) {
  const recheck=async()=>{
    if(document.visibilityState!=='visible')return;
    try{
      const r=await fetch('/api/classroom/session',{cache:'no-store',credentials:'same-origin'});
      if(!r.ok || (await r.json()).storageScope!==scope)location.replace('account.html');
    }catch{location.replace('account.html');}
  };
  document.addEventListener('visibilitychange',recheck);
  window.addEventListener('pageshow',e=>{if(e.persisted)recheck();});
  if(window.BroadcastChannel)new BroadcastChannel('fluxlab-classroom-session').onmessage=recheck;
}
