import worker from "./worker.ts";
const url="https://example.invalid/v1/assets/22222222-2222-4222-8222-222222222222/ast_example123";
const env={R2_UPLOAD_ENABLED:"false",SUPABASE_PUBLIC_KEY:"fixture-public",SUPABASE_SERVICE_KEY:"fixture-service",ASSETS:null};
function eq(a:unknown,b:unknown){if(a!==b)throw Error("Expected "+b+" received "+a);}
Deno.test("Worker disabled by default",async()=>{eq((await worker.fetch(new Request(url,{method:"PUT"}),env)).status,503);});
Deno.test("Worker rejects unsupported methods and routes",async()=>{eq((await worker.fetch(new Request(url),env)).status,503);eq((await worker.fetch(new Request("https://example.invalid/other",{method:"PUT"}),env)).status,404);});
Deno.test("Worker denies missing bearer token before storage access",async()=>{eq((await worker.fetch(new Request(url,{method:"PUT"}),{...env,R2_UPLOAD_ENABLED:"true"})).status,401);});
Deno.test("Worker denies malformed JWT before storage access",async()=>{eq((await worker.fetch(new Request(url,{method:"PUT",headers:{Authorization:"Bearer invalid"}}),{...env,R2_UPLOAD_ENABLED:"true"})).status,401);});
Deno.test("Public read is disabled before backend access",async()=>{eq((await worker.fetch(new Request(url.replace("/assets/","/public-assets/")),env)).status,503);});
