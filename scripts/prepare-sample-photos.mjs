// Explicit asset preparation only: not part of build or customer runtime.
// Run with Node 20+ from the repo root, then review and commit the JPEG files.
import { readFile, mkdir, writeFile, rename, rm } from "node:fs/promises";
const root = new URL("../public/sample-content/",import.meta.url);
const { photos } = JSON.parse(await readFile(new URL("photo-sources.json",root),"utf8"));
await mkdir(root,{recursive:true});
const MAX = 1024 * 1024;
const staged=[];
try {
  for (const [name, photo] of Object.entries(photos)) {
    if (!/^[a-z-]+$/.test(name) || new URL(photo.download).origin !== "https://images.pexels.com") throw Error("Untrusted asset source");
    const response=await fetch(photo.download,{redirect:"error",signal:AbortSignal.timeout(20000)});
    if (!response.ok || !/^image\/jpeg(?:;|$)/i.test(response.headers.get("content-type")||"")) throw Error(name+": expected a JPEG response");
    if(Number(response.headers.get("content-length"))>MAX) throw Error(name+": image exceeds 1 MiB");
    const reader=response.body.getReader();let total=0;const chunks=[];
    try { for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX)throw Error(name+": image exceeds 1 MiB");chunks.push(Buffer.from(value));} } finally { await reader.cancel().catch(()=>{}); }
    const bytes=Buffer.concat(chunks);
    if(bytes.length<4 || bytes[0]!==255 || bytes[1]!==216 || bytes.at(-2)!==255 || bytes.at(-1)!==217)throw Error(name+": invalid JPEG markers");
    const tmp=new URL(name+".jpg.tmp",root);
    staged.push([tmp,new URL(name+".jpg",root)]);
    await writeFile(tmp,bytes);
    console.log(name+": "+bytes.length+" bytes");
  }
  for (const [tmp,dest] of staged) await rename(tmp,dest);
} finally {
  for(const [tmp] of staged) await rm(tmp,{force:true});
}
