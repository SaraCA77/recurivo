import {useEffect,useRef,useState} from "react";
type Props={clientId?:string;lang:"es"|"en";enabled?:boolean;nonce?:string;redirectOnIOS?:boolean;onCredential:(credential:string)=>void};
const productionOrigin="https://recurivo.vercel.app";
const isIOS=()=>/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
export function GoogleButton({clientId,lang,enabled=true,nonce,redirectOnIOS=false,onCredential}:Props){
 const ref=useRef<HTMLDivElement>(null),cb=useRef(onCredential),allowed=useRef(enabled);cb.current=onCredential;allowed.current=enabled;
 const [state,setState]=useState<"loading"|"ready"|"error">("loading");
 const [retry,setRetry]=useState(0),[waiting,setWaiting]=useState(false),[delayed,setDelayed]=useState(false);
 const canRedirect=redirectOnIOS&&!nonce&&window.location.origin===productionOrigin;
 const [redirect,setRedirect]=useState(()=>canRedirect&&isIOS());
 useEffect(()=>{
  if(!clientId)return;let live=true,lastWidth=0;let observer:ResizeObserver|undefined;let script:HTMLScriptElement|undefined;let waitTimer:number|undefined;
  setState("loading");setWaiting(false);setDelayed(false);
  const loadTimer=window.setTimeout(()=>{if(live)setState(s=>s==="loading"?"error":s)},15000);
  const init=()=>{const g=(window as any).google?.accounts?.id;const el=ref.current;if(!live||!g||!el){if(live)setState("error");return;}
   try{
    g.initialize({client_id:clientId,...(redirect?{ux_mode:"redirect",login_uri:productionOrigin+"/api/auth/google/callback"}:{ux_mode:"popup",callback:(r:{credential:string})=>{if(live&&allowed.current){window.clearTimeout(waitTimer);setWaiting(false);setDelayed(false);cb.current(r.credential)}}}),...(nonce?{nonce}:{})});
    const render=()=>{if(!live||!el)return;const width=Math.min(400,Math.floor(el.clientWidth));if(!width||width===lastWidth)return;lastWidth=width;el.replaceChildren();g.renderButton(el,{theme:"outline",size:"large",width,text:"continue_with",locale:lang,click_listener:()=>{if(!allowed.current)return;setWaiting(true);setDelayed(false);window.clearTimeout(waitTimer);waitTimer=window.setTimeout(()=>{if(live){setWaiting(false);setDelayed(true)}},20000)}});setState("ready");window.clearTimeout(loadTimer);};
    render();if(typeof ResizeObserver!=="undefined"){observer=new ResizeObserver(render);observer.observe(el);}
   }catch{if(live)setState("error")}
  };
  if((window as any).google?.accounts?.id)init();else{script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.onload=init;script.onerror=()=>{if(live)setState("error")};document.head.append(script);}
  return()=>{live=false;observer?.disconnect();script?.remove();window.clearTimeout(loadTimer);window.clearTimeout(waitTimer)};
 },[clientId,nonce,lang,redirect,retry]);
 if(!clientId)return <p className="muted">{lang==="es"?"Google no está configurado.":"Google is not configured."}</p>;
 const es=lang==="es";
 return <div className="google-button-region"><div className={enabled?"google-auth-button":"google-auth-button google-disabled"} inert={!enabled} aria-disabled={!enabled} ref={ref}/>
 {state!=="ready"&&<small role="status">{state==="loading"?(es?"Cargando Google…":"Loading Google…"):(es?"No se pudo cargar Google.":"Could not load Google.")}</small>}
 {waiting&&<small role="status">{es?"Esperando confirmación de Google…":"Waiting for Google confirmation…"}</small>}
 {delayed&&<small role="status">{es?"Google aún no responde. Puedes intentar nuevamente.":"Google has not responded yet. You can try again."}</small>}
 {state==="error"&&<button type="button" className="ghost" onClick={()=>setRetry(r=>r+1)}>{es?"Reintentar Google":"Retry Google"}</button>}
 {enabled&&canRedirect&&!redirect&&delayed&&<button type="button" className="secondary" onClick={()=>setRedirect(true)}>{es?"Continuar en esta pestaña":"Continue in this tab"}</button>}
 </div>
}
