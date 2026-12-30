import {Github,Linkedin} from "lucide-react";
export function AuthorCredit({className=""}:{className?:string}){
 return <footer className={"author-credit "+className}>
  <small>© {new Date().getFullYear()} Recurivo · by Sara Camacho</small>
  <div className="author-links">
   <a href="https://github.com/SaraCA77" target="_blank" rel="noopener noreferrer" aria-label="Sara Camacho · GitHub"><Github size={15} aria-hidden="true"/>GitHub</a>
   <a href="https://www.linkedin.com/in/sara-camacho-albarracin-b267b915a/" target="_blank" rel="noopener noreferrer" aria-label="Sara Camacho · LinkedIn"><Linkedin size={15} aria-hidden="true"/>LinkedIn</a>
  </div>
 </footer>
}
