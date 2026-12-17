import {firebaseConfig as cfg} from './firebase-config.js';

const box=document.getElementById('cuenta');
const st=m=>{box.innerHTML='<div>'+m+'</div>'};

if(!cfg.apiKey||cfg.apiKey.startsWith('PEGA')){
  st('☁️ Falta configurar Firebase');
}else{
  start().catch(()=>st('⚠️ Sin conexión con Firebase'));
}

async function start(){
  const V='https://www.gstatic.com/firebasejs/10.14.1/';
  const [{initializeApp},F]=await Promise.all([
    import(V+'firebase-app.js'),import(V+'firebase-firestore.js')]);
  const fs=F.getFirestore(initializeApp(cfg));
  const ref=F.doc(fs,'deportes','datos');
  let timer=null,ready=false;
  st('Conectando…');

  const push=d=>F.setDoc(ref,{json:JSON.stringify(d),updated:Date.now()});

  function merge(r,l){
    const o={...r};
    ['prox','dor','hec','dis'].forEach(k=>{
      const a=[...(r[k]||[])],ids=new Set(a.map(x=>x.id));
      (l[k]||[]).forEach(x=>{if(!ids.has(x.id))a.push(x)});
      o[k]=a;
    });
    o.rec={...(l.rec||{}),...(r.rec||{})};
    return o;
  }

  // La app llama a esto cada vez que guarda
  window.cloudSave=d=>{
    if(!ready)return;
    clearTimeout(timer);
    timer=setTimeout(()=>push(d).catch(()=>st('⚠️ No se pudo guardar')),600);
  };

  let first=true;
  F.onSnapshot(ref,s=>{
    if(s.metadata.hasPendingWrites)return;
    const local=window.getDb();
    if(!s.exists()){
      if(first)push(local).catch(()=>{});
    }else{
      const raw=s.data().json,remote=JSON.parse(raw);
      if(first){
        // Primera vez en este dispositivo: junta lo de la nube con lo que ya había aquí
        const m=merge(remote,local);
        window.setDb(m);
        if(JSON.stringify(m)!==raw)push(m).catch(()=>{});
      }else{
        window.setDb(remote);
      }
    }
    first=false;ready=true;
    st('☁️ Sincronizado');
  },()=>st('⚠️ Error de sincronización'));
}
