export const GMAIL_BETA_CONTACT="saritacamachoa77@gmail.com";
export function gmailBetaRequest(email:string,lang:"es"|"en"){
 const es=lang==="es";
 const subject=es?"Solicitud de acceso a la beta de Gmail — Recurivo":"Gmail beta access request — Recurivo";
 const body=es?["Hola, Sara:","","Quiero participar en la beta de sincronización de Gmail de Recurivo.","","Cuenta de Google que deseo autorizar: "+email,"(Si es otra cuenta, reemplaza el correo anterior).","","Gracias."].join("\n"):["Hi, Sara,","","I would like to join Recurivo's Gmail sync beta.","","Google account I want to authorize: "+email,"(If it is a different account, replace the email above).","","Thank you."].join("\n");
 return "mailto:"+GMAIL_BETA_CONTACT+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
}
