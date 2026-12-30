import {useEffect,useRef,useState} from "react";
import {ImagePlus,ShieldCheck,X} from "lucide-react";
import {findImageDuplicates,parseImageText,type ImageCandidate} from "./imageImport";
type Existing={id:string;name:string;plan?:string|null};
export function ImageImport({lang,subs,onSelect,onClose}:{lang:"es"|"en";subs:Existing[];onSelect:(c:ImageCandidate,id?:string)=>void;onClose:()=>void}){
 const es=lang==="es",tr=(s:string,e:string)=>es?s:e;
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState<number|null>(null),[error,setError]=useState(""),[results,setResults]=useState<ImageCandidate[]|null>(null),[fileName,setFileName]=useState("");
 const control=useRef<AbortController|null>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>control.current?.abort(),[]);
 function cancel(){control.current?.abort();control.current=null;setBusy(false);setProgress(null);}
 async function scan(file:File){
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12*1024*1024){setError(tr("Elige una imagen PNG, JPG o WebP de hasta 12 MB.","Choose a PNG, JPG or WebP image up to 12 MB."));return;}
  cancel();const c=new AbortController();control.current=c;setError("");setBusy(true);setProgress(null);setResults(null);setFileName(file.name);
  const timer=window.setTimeout(()=>{if(control.current===c){c.abort();control.current=null;setBusy(false);setProgress(null);setError(tr("El escaneo tardó demasiado. Intenta con una captura más pequeña.","Scan took too long. Try a smaller screenshot."));}},90000);
  try{const {recognizeImage}=await import("./ocr");if(c.signal.aborted)return;const text=await recognizeImage(file,c.signal,p=>{if(!c.signal.aborted)setProgress(p)});if(!c.signal.aborted)setResults(parseImageText(text));}
  catch{if(!c.signal.aborted)setError(tr("No pudimos leer la imagen. Intenta con una captura más clara o agrega la suscripción manualmente.","We could not read this image. Try a clearer screenshot or add the subscription manually."));}
  finally{clearTimeout(timer);if(control.current===c){control.current=null;setBusy(false);setProgress(null);}}
 }
 return <section className="panel gmail-panel image-import" aria-label={tr("Importar imagen","Import image")}><div className="gmail-heading"><span className="metric-icon"><ImagePlus size={21}/></span><div className="grow"><h2>{tr("Importar desde imagen","Import from image")}</h2><p>{tr("Capturas de Apple, Google Play y facturas.","Apple, Google Play and invoice screenshots.")}</p></div><button className="icon" aria-label={tr("Cerrar importador","Close importer")} onClick={onClose}><X size={20}/></button></div>
 <p className="gmail-privacy"><ShieldCheck size={16}/>{tr("La imagen se procesa en tu dispositivo. No se sube ni se guarda. Solo se guardan los datos que confirmes.","The image is processed on your device. It is not uploaded or stored. Only the details you confirm are saved.")}</p>
 <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void scan(f);}}/>
 <button className="image-upload" type="button" disabled={busy} onClick={()=>input.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(!busy&&f)void scan(f)}}><ImagePlus size={25}/><b>{tr("Seleccionar o arrastrar una imagen","Select or drop an image")}</b><small>PNG, JPG, WebP · 12 MB</small></button>
 {busy&&<div className="image-progress" role="status"><span>{progress===null?tr("Preparando el lector de imágenes…","Preparing image reader…"):tr("Leyendo la imagen…","Reading image…")+" "+progress+"%"}</span><progress max={100} value={progress??undefined}/><button className="secondary" onClick={cancel}>{tr("Cancelar","Cancel")}</button></div>}
 {error&&<div className="error" role="alert">{error}</div>}
 {results&&<div className="gmail-results"><p>{fileName} · {results.length} {tr("posibles suscripciones","possible subscriptions")}</p>{!results.length&&<p>{tr("No encontramos coincidencias claras. Prueba otra captura o agrega el servicio manualmente.","No clear matches found. Try a different screenshot or add the service manually.")}</p>}{results.map((c,i)=>{const matches=findImageDuplicates(c,subs);return <div className="gmail-result image-result" key={i}><div><b>{c.name}</b><small>{[c.plan,c.amount?c.amount+" "+(c.currency||tr("moneda por confirmar","currency to confirm")):tr("Valor por confirmar","Amount to confirm"),c.frequency||tr("Frecuencia por confirmar","Frequency to confirm")].filter(Boolean).join(" · ")}</small>{c.renewalHint&&<small>{c.renewalHint}{!c.nextCharge&&tr(" · Fecha completa por confirmar"," · Full date to confirm")}</small>}{c.invoiceOnly&&<small>{tr("Factura: verifica si es recurrente.","Invoice: verify that it is recurring.")}</small>}{matches.length>0&&<small>{tr("Posible duplicado:","Possible duplicate:")} {matches.map(s=>s.name).join(", ")}</small>}</div><div className="image-result-actions">{matches.length?matches.map(s=><button key={s.id} className="secondary" onClick={()=>onSelect(c,s.id)}>{tr("Revisar y actualizar","Review and update")}{matches.length>1?" · "+s.name:""}</button>):<button className="secondary" onClick={()=>onSelect(c)}>{tr("Revisar y agregar","Review and add")}</button>}</div></div>})}</div>}
 </section>
}
