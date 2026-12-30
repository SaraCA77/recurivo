import {useId,useRef,useState} from "react";
import {Search,ChevronDown,Check} from "lucide-react";
type Service={id:string;name:string;currency:string;plan?:string|null};
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function ServiceSelect({services,selected,onSelect,es}:{services:Service[];selected:string;onSelect:(s:Service)=>void;es:boolean}){
 const id=useId(),root=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false),[query,setQuery]=useState(""),[index,setIndex]=useState(0);
 const current=services.find(s=>s.id===selected);const matches=services.filter(s=>normalize(s.name+" "+(s.plan||"")+" "+s.currency).includes(normalize(query))).sort((a,b)=>a.name.localeCompare(b.name));
 const choose=(s:Service)=>{onSelect(s);setOpen(false);setQuery("");setIndex(0)};
 const show=()=>{setOpen(true);setQuery("");setIndex(0)};
 return <div className="service-select" ref={root} onBlur={e=>{if(!root.current?.contains(e.relatedTarget)){setOpen(false);setQuery("")}}}>
 <div className="service-select-field"><Search size={16}/><input role="combobox" aria-label={es?"Buscar servicio":"Search service"} aria-expanded={open} aria-controls={id} aria-autocomplete="list" aria-activedescendant={open&&matches[index]?id+"-"+index:undefined} value={open?query:current?.name||""} placeholder={es?"Buscar servicio…":"Search service…"} onFocus={show} onChange={e=>{setQuery(e.target.value);setOpen(true);setIndex(0)}} onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setOpen(true);setIndex(i=>Math.max(0,Math.min(matches.length-1,i+(e.key==="ArrowDown"?1:-1))))}else if(e.key==="Enter"&&open){e.preventDefault();if(matches[index])choose(matches[index])}else if(e.key==="Escape"){setOpen(false);setQuery("")}}}/><button type="button" className="icon" aria-label={es?"Mostrar servicios":"Show services"} onClick={()=>open?setOpen(false):show()}><ChevronDown size={16}/></button></div>
 {open&&<div className="service-options" role="listbox" id={id}>{matches.map((s,i)=><button type="button" role="option" aria-selected={s.id===selected} id={id+"-"+i} key={s.id} className={i===index?"highlighted":""} onMouseEnter={()=>setIndex(i)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(s)}><span><b>{s.name}</b><small>{s.plan?s.plan+" · ":""}{s.currency}</small></span>{s.id===selected&&<Check size={16}/>}</button>)}{!matches.length&&<p>{es?"No encontramos servicios.":"No matching services."}</p>}</div>}
 </div>
}
