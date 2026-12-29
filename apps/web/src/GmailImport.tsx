import {useEffect,useRef,useState} from "react";
import {Mail,ShieldCheck} from "lucide-react";
import {GMAIL_SCOPE,scanGmail,type Candidate,type ScanProgress} from "./gmail";
type OAuthResponse={access_token?:string;scope?:string;error?:string};
type OAuth={initTokenClient:(config:{client_id:string;scope:string;hint:string;include_granted_scopes:boolean;callback:(r:OAuthResponse)=>void;error_callback:()=>void})=>{requestAccessToken:(x:{prompt:string})=>void}};
const oauth=()=> (window as unknown as {google?:{accounts?:{oauth2?:OAuth}}}).google?.accounts?.oauth2;
export function GmailImport({lang,email,clientId,existing,onSelect}:{lang:"es"|"en";email:string;clientId:string;existing:string[];onSelect:(c:Candidate)=>void}){
 const es=lang==="es",tr=(s:string,e:string)=>es?s:e;
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<Awaited<ReturnType<typeof scanGmail>>|null>(null);
 const [progress,setProgress]=useState<ScanProgress|null>(null),[limit,setLimit]=useState<50|200>(200);
 const abort=useRef<AbortController|null>(null),live=useRef(true);
 const errorText=(code:string)=>{
  const messages:Record<string,[string,string]>={
   CONSENT:["No se concedió el permiso de lectura. Selecciona tu cuenta de prueba y autoriza Gmail.","Read permission was not granted. Select your test account and authorize Gmail."],
   POPUP:["No se completó la autorización. Permite las ventanas emergentes y vuelve a intentar.","Authorization was not completed. Allow pop-ups and retry."],
   GMAIL_RATE:["Google limitó temporalmente las solicitudes. Ya reintentamos; espera unos minutos antes de volver a escanear.","Google temporarily limited requests. We already retried; wait a few minutes before scanning again."],
   GMAIL_QUOTA:["Google informó que se alcanzó una cuota. Revisa las cuotas de Gmail API en Google Cloud; no necesitas cambiar permisos por este error.","Google reported a quota limit. Check Gmail API quotas in Google Cloud; this error does not require changing permissions."],
   GMAIL_AUTH:["La autorización de Gmail expiró o fue revocada. Vuelve a conectar tu cuenta.","Gmail authorization expired or was revoked. Reconnect your account."],
   GMAIL_SCOPE:["Google no recibió el permiso de lectura de Gmail. Autoriza gmail.readonly al conectar.","Google did not receive Gmail read permission. Grant gmail.readonly when connecting."],
   GMAIL_API_DISABLED:["Google indica que Gmail API no está habilitada o está restringida en este proyecto. Verifica la API en Google Cloud.","Google reports Gmail API is disabled or restricted in this project. Check the API in Google Cloud."],
   GMAIL_POLICY:["La política de tu cuenta u organización impide el acceso a Gmail API.","Your account or organization policy prevents Gmail API access."],
   GMAIL_403:["Google rechazó la solicitud (403) sin un motivo reconocido. Verifica que elegiste el usuario de prueba correcto y comparte este código si continúa.","Google rejected the request (403) without a recognized reason. Check that you selected the correct test user and share this code if it persists."],
   GMAIL_REQUEST:["Google rechazó la búsqueda. Comparte este código para revisar el filtro.","Google rejected the search. Share this code to review the filter."],
   GMAIL_TEMPORARY:["Gmail no respondió correctamente. Espera unos minutos e intenta nuevamente.","Gmail did not respond correctly. Wait a few minutes and retry."],
   GMAIL_ERROR:["No se pudo completar la consulta a Gmail. Intenta de nuevo.","The Gmail query could not finish. Try again."],
  };
  const m=messages[code]||["No se pudo completar el escaneo. Intenta de nuevo.","Scan could not complete. Try again."];
  return tr(m[0],m[1]);
 };
 useEffect(()=>{live.current=true;const check=()=>{if(live.current)setReady(!!oauth())};check();let script:HTMLScriptElement|null=null;if(!oauth()){script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.onload=check;script.onerror=()=>{if(live.current)setError("SCRIPT")};document.head.append(script)}return()=>{live.current=false;abort.current?.abort();script?.remove()}},[]);
 function start(){
  const g=oauth();if(!g||busy)return;setBusy(true);setError("");setResult(null);setProgress(null);abort.current?.abort();const control=new AbortController();abort.current=control;
  const fail=(code:string)=>{if(live.current&&!control.signal.aborted){setError(code);setBusy(false)}};
  try{g.initTokenClient({client_id:clientId,scope:GMAIL_SCOPE,hint:email,include_granted_scopes:false,error_callback:()=>fail("POPUP"),callback:async r=>{
   if(!live.current||control.signal.aborted)return;
   if(r.error||!r.access_token||!r.scope?.split(" ").includes(GMAIL_SCOPE)){fail("CONSENT");return}
   try{const data=await scanGmail(r.access_token,control.signal,p=>{if(live.current&&!control.signal.aborted)setProgress(p)},limit);if(live.current&&!control.signal.aborted)setResult(data)}catch(e){fail((e as Error).message.startsWith("GMAIL_")?(e as Error).message:"NETWORK")}finally{if(live.current&&!control.signal.aborted)setBusy(false)}
  }}).requestAccessToken({prompt:"select_account consent"})}catch{fail("POPUP")}
 }
 return <section className="panel gmail-panel"><div className="gmail-heading"><span className="metric-icon"><Mail size={20}/></span><div><h2>{tr("Importar desde Gmail","Import from Gmail")} <span className="beta">BETA</span></h2><p>{tr("Encuentra suscripciones y facturas en los últimos 12 meses.","Find subscriptions and invoices in the last 12 months.")}</p></div></div><p className="gmail-privacy"><ShieldCheck size={16}/>{tr("Solo lectura. Hasta 200 correos por escaneo. Se procesan en tu navegador; no guardamos tus correos ni el token de Gmail. Tú confirmas cada suscripción.","Read-only. Up to 200 emails per scan. Processed in your browser; we do not store emails or the Gmail token. You confirm each subscription.")}</p><div className="gmail-actions"><select aria-label={tr("Alcance del escaneo","Scan depth")} value={limit} disabled={busy} onChange={e=>setLimit(e.target.value==="50"?50:200)}><option value={200}>{tr("Completo (200 correos)","Full (200 emails)")}</option><option value={50}>{tr("Rápido (50 correos)","Quick (50 emails)")}</option></select><button className="primary" onClick={start} disabled={!ready||busy||!clientId}><Mail size={16}/>{busy?tr("Esperando autorización o escaneando…","Waiting for consent or scanning…"):result?tr("Escanear de nuevo","Scan again"):tr("Conectar y escanear Gmail","Connect and scan Gmail")}</button>{busy&&<button className="secondary" onClick={()=>{abort.current?.abort();setBusy(false);setProgress(null)}}>{tr("Cancelar","Cancel")}</button>}</div>
 {!clientId&&<p className="muted">{tr("Google no está configurado.","Google is not configured.")}</p>}
 {busy&&progress&&<p className="muted" role="status">{progress.stage==="search"?tr("Buscando facturas en Gmail…","Searching Gmail invoices…"):tr("Correos revisados","Emails reviewed")+": "+progress.scanned+" / "+progress.total}</p>}
 {error&&<div className="error" role="alert">{errorText(error)} <small>({error})</small></div>}
 {result?.warning&&<div className="error" role="alert">{tr("Escaneo parcial. Se conservaron los resultados encontrados hasta ahora.","Partial scan. Results found so far were retained.")} {errorText(result.warning)} <small>({result.warning})</small></div>}
 {result&&result.skipped>0&&!result.warning&&<p className="muted">{tr("Algunos correos ya no estaban disponibles:","Some emails were no longer available:")} {result.skipped}</p>}
 {result&&<div className="gmail-results"><p>{tr("Correos revisados","Emails reviewed")}: {result.scanned} · {tr("Facturas y posibles suscripciones","Invoices and possible subscriptions")}: {result.candidates.length}{result.limited&&tr(" · Se alcanzó el límite; puede haber más."," · Limit reached; there may be more.")}</p>{!result.candidates.length&&<p className="muted">{tr("No encontramos coincidencias claras; puedes agregarlas manualmente.","No clear matches found; you can add them manually.")}</p>}{result.candidates.map(c=>{const duplicate=existing.some(n=>n.toLowerCase().trim()===c.name.toLowerCase().trim());return <div className="gmail-result" key={c.name+c.currency}><div><b>{c.name}</b><small>{c.amount?(c.currency?new Intl.NumberFormat(es?"es-CO":"en-US",{style:"currency",currency:c.currency,currencyDisplay:"code"}).format(Number(c.amount)):new Intl.NumberFormat(es?"es-CO":"en-US",{maximumFractionDigits:2}).format(Number(c.amount))+" · "+tr("Moneda por confirmar","Currency to confirm")):tr("Valor por verificar","Amount to verify")} · {c.date||tr("Fecha desconocida","Unknown date")}</small>{(c.provider||c.plan)&&<small>{[c.provider,c.plan].filter(Boolean).join(" · ")}</small>}{c.invoiceOnly&&<small>{tr("Factura · recurrencia por confirmar","Invoice · recurrence to confirm")}</small>}{c.invoiceTotal&&<small>{tr("Importe total de la factura · verifica el valor del servicio","Invoice total · verify the service amount")}</small>}</div><button className="secondary" disabled={duplicate} onClick={()=>onSelect(c)}>{duplicate?tr("Ya registrada","Already added"):tr("Revisar y agregar","Review and add")}</button></div>})}</div>}
 <small className="muted">{tr("Disponible para cuentas autorizadas como usuarios de prueba en Google. Puedes retirar el acceso desde tu cuenta de Google.","Available to authorized Google test users. You can revoke access in your Google account.")}</small></section>
}
