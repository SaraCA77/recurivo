import {createWorker,OEM,PSM,type Worker} from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";

export async function recognizeImage(file:File,signal:AbortSignal,onProgress:(progress:number)=>void):Promise<string>{
 const image=await createImageBitmap(file);
 let worker:Worker|undefined;
 let stopped=false;
 const stop=()=>{stopped=true;void worker?.terminate()};
 signal.addEventListener("abort",stop,{once:true});
 try{
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  if(image.width*image.height>40_000_000)throw new Error("IMAGE_SIZE");
  const scale=Math.min(1,2600/Math.max(image.width,image.height));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("IMAGE_DECODE");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  worker=await createWorker("spa+eng",OEM.LSTM_ONLY,{workerPath,corePath,langPath:"/ocr",cachePath:"recurivo-ocr-v1",workerBlobURL:false,errorHandler:()=>{},logger:m=>{if(!stopped&&m.status==="recognizing text")onProgress(Math.round(m.progress*100))}});
  if(signal.aborted)throw new DOMException("Cancelled","AbortError");
  await worker.setParameters({tessedit_pageseg_mode:PSM.AUTO});
  const {data}=await worker.recognize(canvas);
  return data.text;
 }finally{image.close();signal.removeEventListener("abort",stop);if(worker)await worker.terminate().catch(()=>{});}
}
