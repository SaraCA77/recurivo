import {defineConfig,type Plugin} from "vite";
import react from "@vitejs/plugin-react";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
// Serve immutable language models from this same Vercel origin, never from a third-party CDN.
function ocrModels():Plugin{
 const files=new Map(["eng","spa"].map(code=>[code+".traineddata.gz",require.resolve("@tesseract.js-data/"+code+"/4.0.0_best_int/"+code+".traineddata.gz")]));
 return {name:"recurivo-ocr-models",configureServer(server){server.middlewares.use("/ocr",(req,res,next)=>{
  const name=(req.url||"").split("?")[0].replace(/^\//,"");
  const path=files.get(name);if(!path){next();return}res.setHeader("Content-Type","application/gzip");res.end(readFileSync(path));
 });},generateBundle(){for(const [name,path] of files)this.emitFile({type:"asset",fileName:"ocr/"+name,source:readFileSync(path)});}};
}
export default defineConfig({plugins:[react(),ocrModels()],server:{host:"0.0.0.0"}});
