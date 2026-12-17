import {firebaseConfig as cfg} from './firebase-config.js';

const box=document.getElementById('cuenta');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

if(!cfg.apiKey||cfg.apiKey.startsWith('PEGA')){
  box.innerHTML='<div>☁️ Falta configurar Firebase (firebase-config.js)</div>';
}else{
  start().catch(()=>{box.innerHTML='<div>☁️ Sin conexión con Firebase</div>'});
}

async function start(){
  const V='https://www.gstatic.com/firebasejs/10.14.1/';
  const [{initializeApp},A,F]=await Promise.all([
    import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]);
  const app=initializeApp(cfg),auth=A.getAuth(app),fs=F.getFirestore(app);
  let ref=null,unsub=null,timer=null,first=true;

  function ui(u,msg){
    if(!u){
      box.innerHTML='<div>Guarda tus datos en la nube</div><button class="login" id="b-in">Entrar con Google</button>';
      document.getElementById('b-in').onclick=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider())
        .catch(e=>{if(e.code!='auth/popup-closed-by-user'&&e.code!='auth/cancelled-popup-request')alert('No se pudo iniciar sesión: '+e.code)});
      return;
    }
    box.innerHTML=`<div>${msg||''}</div><div><b>${esc(u.email||'')}</b></div><button class="out" id="b-out">Cerrar sesión</button>`;
    document.getElementById('b-out').onclick=()=>A.signOut(auth);
  }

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

  function push(d){
    if(!ref)return Promise.resolve();
    return F.setDoc(ref,{json:JSON.stringify(d),updated:Date.now()});
  }

  // La app llama a esto cada vez que guarda
  window.cloudSave=d=>{
    if(!ref)return;
    clearTimeout(timer);
    timer=setTimeout(()=>push(d).catch(()=>{}),600);
  };

  A.onAuthStateChanged(auth,u=>{
    if(unsub){unsub();unsub=null}
    ref=null;first=true;
    if(!u){ui(null);return}
    ref=F.doc(fs,'usuarios',u.uid,'datos','deportes');
    ui(u,'Conectando…');
    unsub=F.onSnapshot(ref,s=>{
      if(s.metadata.hasPendingWrites)return;
      const local=window.getDb();
      if(!s.exists()){
        if(first)push(local).catch(()=>{});
      }else{
        const raw=s.data().json,remote=JSON.parse(raw);
        if(first){
          // Primer inicio de sesión: junta lo que haya en la nube y en este dispositivo
          const m=merge(remote,local);
          window.setDb(m);
          if(JSON.stringify(m)!==raw)push(m).catch(()=>{});
        }else{
          window.setDb(remote);
        }
      }
      first=false;
      ui(u,'☁️ Sincronizado');
    },()=>ui(u,'⚠️ Error de sincronización'));
  });
}
