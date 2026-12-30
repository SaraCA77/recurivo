import {AuthorCredit} from "./AuthorCredit";
import {useState,type FormEvent} from "react";
import {ArrowLeft,CheckCircle2,LockKeyhole,Mail,Globe} from "lucide-react";
type Lang="es"|"en";
type Props={lang:Lang;setLang:(lang:Lang)=>void;initialStep:"request"|"code";request:<T>(path:string,method?:string,body?:unknown)=>Promise<T>;onBack:()=>void;onComplete:()=>void};
export function PasswordRecovery({lang,setLang,initialStep,request,onBack,onComplete}:Props){
 const es=lang==="es",tr=(a:string,b:string)=>es?a:b;
 const [step,setStep]=useState(initialStep),[email,setEmail]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[sent,setSent]=useState(false),[done,setDone]=useState(false);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");
  try{await request("/auth/forgot-password","POST",{email,lang});setSent(true);setStep("code")}
  catch(e){const status=(e as {status?:number}).status;setError(status===503?tr("La recuperación todavía no está disponible. Intenta más tarde.","Password recovery is not available yet. Try again later."):status===429?tr("Demasiadas solicitudes. Espera unos minutos.","Too many requests. Wait a few minutes."):tr("No pudimos procesar la solicitud. Intenta de nuevo.","We could not process the request. Try again."))}
  finally{setBusy(false)}
 }
 async function reset(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const fields=new FormData(e.currentTarget);const password=String(fields.get("password")||""),code=String(fields.get("code")||"").replace(/[\s-]/g,"").toUpperCase();setError("");
  if(!/^[A-F0-9]{16}$/.test(code)){setError(tr("Introduce el código completo de 16 caracteres.","Enter the full 16-character code."));return}
  if(password!==fields.get("confirm")){setError(tr("Las contraseñas no coinciden.","The passwords do not match."));return}
  setBusy(true);
  try{await request("/auth/reset-password","POST",{email,code,password});setDone(true)}
  catch(e){const status=(e as {status?:number}).status;setError(status===401?tr("El código no es válido, ya se usó o expiró. Solicita uno nuevo.","The code is invalid, already used or expired. Request a new one."):status===429?tr("Demasiados intentos. Espera unos minutos.","Too many attempts. Wait a few minutes."):tr("No pudimos cambiar la contraseña. Intenta otra vez.","We could not reset your password. Try again."))}
  finally{setBusy(false)}
 }
 return <main className="session-restore recovery-page"><div className="logo"><img className="logo-mark" src="/recurivo-mark.svg" alt="" width={40} height={44}/><span>recurivo</span></div><section className="panel recovery-panel">
 <button className="ghost recovery-lang" type="button" onClick={()=>setLang(es?"en":"es")}><Globe size={16}/>{es?"English":"Español"}</button>
 <div className="recovery-icon">{done?<CheckCircle2 size={27}/>:step==="request"?<Mail size={27}/>:<LockKeyhole size={27}/>}</div>
 <h2>{done?tr("Contraseña actualizada","Password updated"):step==="request"?tr("Recupera tu contraseña","Recover your password"):tr("Crea una nueva contraseña","Create a new password")}</h2>
 {done?<><p>{tr("Tu contraseña cambió correctamente. Todas las sesiones anteriores se cerraron.","Your password was updated. All previous sessions were signed out.")}</p><button className="primary wide" onClick={onComplete}>{tr("Iniciar sesión","Sign in")}</button></>:<>
 <p>{step==="request"?tr("Introduce el correo con el que creaste tu cuenta. Si tiene contraseña, recibirás un código temporal.","Enter the email you registered with. If the account uses a password, you’ll receive a temporary code."):tr("Escribe tu correo, el código de seguridad que recibiste y tu nueva contraseña.","Enter your email, the security code you received, and your new password.")}</p>
 {sent&&<div className="profile-success" role="status"><CheckCircle2 size={19}/>{tr("Si existe una cuenta con contraseña, te enviamos un código. Revisa también tu carpeta de spam. El código dura 20 minutos.","If a password account exists, we sent a code. Check spam as well. The code lasts 20 minutes.")}</div>}
 <form onSubmit={step==="request"?send:reset} className="recovery-form"><label>{tr("Correo electrónico","Email")}<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254} autoComplete="email"/></label>
 {step==="code"&&<><label>{tr("Código de seguridad","Security code")}<input name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" required maxLength={64}/></label><label>{tr("Nueva contraseña","New password")}<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label><small>{tr("Mínimo 12 caracteres.","At least 12 characters.")}</small><label>{tr("Confirmar contraseña","Confirm password")}<input name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label></>}
 {error&&<div className="error" role="alert">{error}</div>}
 <button className="primary wide" disabled={busy}>{busy?tr("Procesando…","Processing…"):step==="request"?tr("Enviar código","Send code"):tr("Cambiar contraseña","Change password")}</button></form>
 <button type="button" className="ghost wide" disabled={busy} onClick={()=>{setStep(step==="request"?"code":"request");setError("");setSent(false)}}>{step==="request"?tr("Ya tengo un código","I already have a code"):tr("Solicitar otro código","Request another code")}</button>
 <p className="recovery-note">{tr("Si creaste la cuenta con Google, administra la contraseña desde tu cuenta de Google.","If you registered with Google, manage your password through your Google account.")}</p><button type="button" className="ghost wide" disabled={busy} onClick={onBack}><ArrowLeft size={16}/>{tr("Volver al inicio de sesión","Back to sign-in")}</button></>}
 </section><AuthorCredit/></main>
}
