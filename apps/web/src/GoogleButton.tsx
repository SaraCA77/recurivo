import {useEffect,useRef,useState} from "react";
type Props={clientId?:string;lang:"es"|"en";enabled?:boolean;nonce?:string;onCredential:(credential:string)=>void};
export function GoogleButton({clientId,lang,enabled=true,nonce,onCredential}:Props){
 const ref=useRef<HTMLDivElement>(null),cb=useRef(onCredential),allowed=useRef(enabled);cb.current=onCredential;allowed.current=enabled;
 const [state,setState]=useState<"loading"|"ready"|"error">("loading");
 useEffect(()=>{
  if(!clientId)return;let live=true,lastWidth=0;let observer:ResizeObserver|undefined;let script:HTMLScriptElement|undefined;setState("loading");
  const init=()=>{const g=(window as any).google?.accounts?.id;const el=ref.current;if(!live||!g||!el){if(live)setState("error");return;}
   g.initialize({client_id:clientId,callback:(r:{credential:string})=>{if(live&&allowed.current)cb.current(r.credential)},...(nonce?{nonce}:{})});
   const render=()=>{if(!live||!el)return;const width=Math.min(400,Math.floor(el.clientWidth));if(!width||width===lastWidth)return;lastWidth=width;el.replaceChildren();g.renderButton(el,{theme:"outline",size:"large",width,text:"continue_with",locale:lang});setState("ready");};
   render();if(typeof ResizeObserver!=="undefined"){observer=new ResizeObserver(render);observer.observe(el);}
  };
  if((window as any).google?.accounts?.id)init();else{script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.onload=init;script.onerror=()=>{if(live)setState("error")};document.head.append(script);}
  return()=>{live=false;observer?.disconnect();script?.remove()};
 },[clientId,nonce,lang]);
 if(!clientId)return <p className="muted">{lang==="es"?"Google no está configurado.":"Google is not configured."}</p>;
 return <div className="google-button-region"><div className={enabled?"google-auth-button":"google-auth-button google-disabled"} inert={!enabled} aria-disabled={!enabled} ref={ref}/>{state!=="ready"&&<small role="status">{state==="loading"?(lang==="es"?"Cargando Google…":"Loading Google…"):(lang==="es"?"No se pudo cargar Google. Recarga la página.":"Could not load Google. Refresh the page.")}</small>}</div>
}
