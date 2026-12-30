/** Lightweight, non-exhaustive guard: never prints secret values. Requires Git. */
import {execFileSync} from "node:child_process";
import {readFileSync,existsSync} from "node:fs";
const run=(args)=>execFileSync("git",args,{maxBuffer:32*1024*1024,stdio:["ignore","pipe","pipe"]});
const patterns=[
 ["Brevo API key",/xkeysib-[A-Za-z0-9_-]{35,}/],
 ["Google client secret",/GOCSPX-[A-Za-z0-9_-]{15,}/],
 ["Google API key",/AIza[A-Za-z0-9_-]{35}/],
 ["GitHub token",/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{25,})\b/],
 ["Private key",/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/],
 ["Neon password",/\bnpg_[A-Za-z0-9]{10,}\b/],
 ["Hosted PostgreSQL credential",/postgres(?:ql)?:\/\/[^\s"'<>]*neon\.tech[^\s"'<>]*/i],
 ["Compact JWT",/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
 ["AWS access key",/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
 ["Stripe live secret",/\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/],
 ["Slack token",/\bxox[baprs]-[A-Za-z0-9-]{15,}\b/],
 ["Vercel access token",/\b(?:vcp_|vct_)[A-Za-z0-9_-]{20,}\b/],
 ["URL password",/https?:\/\/[^\s/:"']+:[^\s/@"']+@[^\s/]+/i],
];
const prohibited=(p)=>{
 const name=p.split("/").at(-1);
 return (name===".env"||(/^\.env\./.test(name)&&name!==".env.example")||/\.(pem|key|p12|pfx|jks|dump|sqlite3?)$/i.test(name)||/^(?:credentials|service-account|client_secret).*\.json$/i.test(name));
};
const issues=[];let count=0;const checked=new Set();
function scan(path,bytes,where){
 count++;
 if(prohibited(path))issues.push({path,where,kind:"Private file name"});
 // Read raw text even for a binary; compressed content may require a separate audit.
 const value=bytes.toString("utf8");
 for(const [kind,re] of patterns)if(re.test(value))issues.push({path,where,kind});
}
try{
 for(const p of run(["ls-files","-z"]).toString().split("\0").filter(Boolean)){
  if(existsSync(p))scan(p,readFileSync(p),"working tree");
 }
 if(process.argv.includes("--history")){
  const commits=run(["rev-list","--all"]).toString().trim().split("\n").filter(Boolean);
  for(const c of commits){
   const items=run(["ls-tree","-r","-z",c]).toString().split("\0").filter(Boolean);
   for(const item of items){
    const m=/^\d+ blob ([0-9a-f]+)\t([\s\S]+)$/.exec(item);if(!m)continue;
    const [,sha,p]=m,key=sha+"\0"+p;if(checked.has(key))continue;checked.add(key);
    scan(p,run(["cat-file","blob",sha]),c.slice(0,12));
   }
  }
 }
 console.log(`Scanned ${count} files/blob versions. ${issues.length} findings.`);
 for(const f of issues)console.error(`${f.kind}: ${f.path} (${f.where})`);
 if(issues.length)process.exitCode=1;
}catch{console.error("Secret scan incomplete; Git or an input file could not be read.");process.exitCode=2}
