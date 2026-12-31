import {useEffect,useRef,useState,type FormEvent} from "react";
import {Mail,Users,CheckCircle2,Clock,RefreshCw} from "lucide-react";
import {GMAIL_BETA_CONTACT} from "./gmailBeta";
export type BetaApi=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Status={state:"approved"|"pending"|"sending"|"not_requested";email:string|null;lastSentAt:string|null;nextAllowedAt:string|null;sending:boolean;canManage:boolean};
type AdminRow={userId:string;email:string;lastSentAt:string|null;approvedAt:string|null};
export function GmailBetaPanel({lang,email,api}:{lang:"es"|"en";email:string;api:BetaApi}){
 const tr=(s:string,e:string)=>lang==="es"?s:e;
 const [status,setStatus]=useState<Status|null>(null),[open,setOpen]=useState(false),[target,setTarget]=useState(email),[busy,setBusy]=useState(false),[error,setError]=useState(""),[loadError,setLoadError]=useState(false),[now,setNow]=useState(Date.now());
 const apiRef=useRef(api);apiRef.current=api;
 const version=useRef(0);
 async function refresh(){
  const v=++version.current;
  try{const data=await apiRef.current<Status>("/auth/gmail-beta-status");if(v===version.current){setStatus(data);setLoadError(false);}}
  catch{if(v===version.current)setLoadError(true);}
 }
 useEffect(()=>{
  setStatus(null);setTarget(email);setOpen(false);setError("");void refresh();
  const visible=()=>{if(document.visibilityState==="visible"){setNow(Date.now());void refresh()}};
  window.addEventListener("focus",visible);document.addEventListener("visibilitychange",visible);
  const timer=window.setInterval(()=>{setNow(Date.now());if(document.visibilityState==="visible")void refresh()},60000);
  return()=>{++version.current;clearInterval(timer);window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible)};
 },[email]);
 const approved=status?.state==="approved",pending=status?.state==="pending";
 const canSend=!!status&&!approved&&!status.sending&&(!status.nextAllowedAt||Date.parse(status.nextAllowedAt)<=now)&&!busy&&!loadError;
 const date=(value:string)=>new Intl.DateTimeFormat(lang==="es"?"es-CO":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!canSend)return;setBusy(true);setError("");++version.current;
  try{
   const data=await apiRef.current<Status>("/auth/gmail-beta-request","POST",{email:target.trim()});
   ++version.current;setStatus(data);setNow(Date.now());setOpen(false);setLoadError(false);
  }catch(e){setError((e as {status?:number}).status===429?tr("Límite de solicitudes alcanzado. Intenta más tarde.","Request limit reached. Try again later."):tr("No se pudo enviar la solicitud. Intenta nuevamente o contáctanos.","Could not send the request. Try again or contact us."));await refresh();}
  finally{setBusy(false)}
 }
 return <div className="gmail-beta-notice">
  <div className="gmail-beta-copy"><div className="gmail-beta-title"><Users size={17}/><b>{tr("Beta privada de Gmail","Private Gmail beta")}</b></div>
   {approved?<><p>{tr("Tu cuenta de Google ya está incluida en el grupo de pruebas.","Your Google account is included in the test group.")} <strong>{status.email}</strong></p><small>{tr("Selecciona esa cuenta al conectar Gmail y concede el permiso de lectura en Google. No necesitas otra solicitud.","Choose that account when connecting Gmail and grant read access in Google. No further request is needed.")}</small></>:
    <><p>{tr("El escaneo requiere una cuenta de Google autorizada, incluso si ya iniciaste sesión con Google.","Scanning requires an authorized Google account, even if you signed in with Google.")}</p>
    {pending?<small>{tr("Tu solicitud está pendiente de revisión para","Your request is awaiting review for")} <strong>{status.email}</strong>. {status.lastSentAt&&tr("Enviada: ","Sent: ")+date(status.lastSentAt)}{status.nextAllowedAt&&!canSend&&!status.sending&&<> · {tr("Puedes reenviarla desde","You may resend starting")} {date(status.nextAllowedAt)}.</>}</small>:<small>{tr("Te agregaremos manualmente al grupo de pruebas. También puedes importar desde una imagen o añadir suscripciones manualmente.","We will manually add you to the test group. You can also import an image or add subscriptions manually.")}</small>}</>}
  </div>
  <div className="gmail-beta-cta">
   {approved?<div className="gmail-beta-success" role="status"><CheckCircle2 size={18}/>{tr("Acceso confirmado","Access confirmed")}</div>:loadError?<button type="button" className="secondary" onClick={()=>void refresh()}><RefreshCw size={16}/>{tr("Consultar estado","Check status")}</button>:!status?<small role="status">{tr("Consultando solicitud…","Checking request…")}</small>:<>
    {pending&&<div className="gmail-beta-success" role="status"><Clock size={17}/>{tr("Solicitud enviada · pendiente","Request sent · pending")}</div>}
    {status.sending&&<small role="status">{tr("Solicitud en proceso. Consulta el estado en unos minutos.","Request processing. Check back in a few minutes.")}</small>}
    <button type="button" className="secondary" disabled={!canSend} aria-expanded={open} onClick={()=>{setTarget(status.email||email);setOpen(v=>!v);setError("")}}><Mail size={16}/>{pending?tr("Reenviar solicitud","Resend request"):tr("Quiero hacer parte","I want to join")}</button>
   </>}
   {!approved&&<small>{tr("Contacto:","Contact:")} <a href={"mailto:"+GMAIL_BETA_CONTACT}>{GMAIL_BETA_CONTACT}</a></small>}
  </div>
  {loadError&&<div className="error gmail-beta-confirm" role="alert">{tr("No pudimos consultar tu solicitud. Vuelve a intentar antes de enviar otra.","We couldn't check your request. Try again before sending another.")}</div>}
  {open&&!approved&&canSend&&<form className="gmail-beta-form" onSubmit={send}>
    <label>{tr("Cuenta de Google que quieres autorizar","Google account you want to authorize")}<input type="email" maxLength={254} value={target} required onChange={e=>setTarget(e.target.value)}/></label>
    <small>{tr("Guardamos el correo solicitado y las fechas de envío y aprobación en tu cuenta para gestionar el acceso y evitar solicitudes duplicadas. Sara recibirá el correo solicitado mediante Brevo. No se concede acceso a Gmail automáticamente.","We store the requested email and submission and approval dates in your account to manage access and avoid duplicates. Sara receives the requested email through Brevo. Gmail access is not granted automatically.")}</small>
    <div className="gmail-beta-form-actions"><button className="secondary" type="button" onClick={()=>setOpen(false)}>{tr("Cancelar","Cancel")}</button><button className="primary" type="submit">{tr("Enviar solicitud","Send request")}</button></div>
  </form>}
  {busy&&<p className="gmail-beta-confirm" role="status">{tr("Enviando solicitud…","Sending request…")}</p>}
  {error&&<div className="error gmail-beta-confirm" role="alert">{error}</div>}
  {status?.canManage&&<Admin lang={lang} api={api} onApproved={()=>void refresh()}/>}
 </div>
}
function Admin({lang,api,onApproved}:{lang:"es"|"en";api:BetaApi;onApproved:()=>void}){
 const tr=(s:string,e:string)=>lang==="es"?s:e;
 const [open,setOpen]=useState(false),[rows,setRows]=useState<AdminRow[]>([]),[account,setAccount]=useState(""),[google,setGoogle]=useState(""),[confirm,setConfirm]=useState<{userId?:string;accountEmail?:string;email:string}|null>(null),[error,setError]=useState(""),[success,setSuccess]=useState(false),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);setError("");try{setRows(await api<AdminRow[]>("/auth/gmail-beta-admin"))}catch{setError(tr("No se pudieron cargar las solicitudes.","Could not load requests."))}finally{setBusy(false)}}
 async function approve(){if(!confirm)return;setBusy(true);setError("");setSuccess(false);try{await api("/auth/gmail-beta-approve","POST",confirm);setConfirm(null);setAccount("");setGoogle("");setSuccess(true);onApproved();await load()}catch(e){setError((e as {status?:number}).status===404?tr("No encontramos esa cuenta de Recurivo.","Recurivo account not found."):tr("No se pudo confirmar. Actualiza la lista e intenta de nuevo.","Could not confirm access. Refresh and retry."))}finally{setBusy(false)}}
 return <div className="gmail-beta-form"><button className="secondary" type="button" aria-expanded={open} onClick={()=>{setOpen(!open);if(!open)void load()}}><Users size={16}/>{tr("Administrar solicitudes de Gmail","Manage Gmail requests")}</button>
 {open&&<><p>{tr("Primero agrega el correo en Google Cloud y después confirma aquí. Esto no concede permisos en Google.","First add the email in Google Cloud, then confirm here. This does not grant Google permissions.")} <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener noreferrer">Google Cloud ↗</a></p>
 <div className="gmail-beta-admin-list">{rows.length===0&&!busy&&<small>{tr("No hay solicitudes registradas.","No registered requests.")}</small>}{rows.map(row=><div className="gmail-beta-admin-row" key={row.userId}><span><strong>{row.email}</strong><small>{row.approvedAt?tr("Confirmada","Confirmed"):tr("Pendiente","Pending")}</small></span>{!row.approvedAt&&<button type="button" className="secondary" disabled={busy} onClick={()=>setConfirm({userId:row.userId,email:row.email})}>{tr("Confirmar acceso","Confirm access")}</button>}</div>)}</div>
 <form onSubmit={e=>{e.preventDefault();setConfirm({accountEmail:account.trim(),email:(google||account).trim()});setSuccess(false)}} className="gmail-beta-form"><b>{tr("Confirmar a un usuario ya incluido","Confirm an existing tester")}</b><label>{tr("Correo de la cuenta de Recurivo","Recurivo account email")}<input type="email" required value={account} onChange={e=>setAccount(e.target.value)}/></label><label>{tr("Correo de Google (si es diferente)","Google email (if different)")}<input type="email" value={google} onChange={e=>setGoogle(e.target.value)}/></label><button type="submit" className="secondary" disabled={busy}>{tr("Revisar confirmación","Review confirmation")}</button></form>
 {confirm&&<div className="gmail-beta-form"><p>{tr("¿Confirmas que ya agregaste esta cuenta en Google Cloud?","Confirm that you already added this account in Google Cloud?")} <b>{confirm.email}</b></p><div className="gmail-beta-form-actions"><button className="secondary" type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("Cancelar","Cancel")}</button><button className="primary" type="button" disabled={busy} onClick={()=>void approve()}>{tr("Sí, confirmar acceso","Yes, confirm access")}</button></div></div>}
 {error&&<div className="error" role="alert">{error}</div>}{success&&<div className="gmail-beta-success" role="status">{tr("Acceso confirmado en Recurivo.","Access confirmed in Recurivo.")}</div>}
 <button className="secondary" type="button" disabled={busy} onClick={()=>void load()}><RefreshCw size={16}/>{tr("Actualizar solicitudes","Refresh requests")}</button>
 </>}
 </div>
}
