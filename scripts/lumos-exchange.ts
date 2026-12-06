import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";

type State={seedAfter:number;candidateAfter:number};
const statePath=resolve(Bun.env.DISCOVERY_EXCHANGE_STATE??".local/lumos-exchange.json");
const token=Bun.env.DISCOVERY_EXCHANGE_TOKEN;
if(!token||token.length<32)throw new Error("DISCOVERY_EXCHANGE_TOKEN is required");
const stars=Bun.env.STARS_API_URL??"http://127.0.0.1:8788";
const lumos=Bun.env.LUMOS_DISCOVERY_URL??"http://127.0.0.1:8789";
for(const origin of [stars,lumos]){
  const u=new URL(origin);
  if(u.protocol!=="http:"||u.hostname!=="127.0.0.1"||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw new Error("Exchange APIs must use loopback origins");
}
async function request(origin:string,path:string,body?:unknown){
  const response=await fetch(new URL(path,origin),{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+token,...(body===undefined?{}:{"content-type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000),redirect:"error"});
  if(!response.ok)throw new Error(path.split("?")[0]+": HTTP "+response.status);
  return await response.json();
}
let state:State={seedAfter:0,candidateAfter:0};
try{state=JSON.parse(await readFile(statePath,"utf8"));}catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;}
if(!Number.isSafeInteger(state.seedAfter)||state.seedAfter<0||!Number.isSafeInteger(state.candidateAfter)||state.candidateAfter<0)throw new Error("Invalid exchange checkpoint");
await mkdir(dirname(statePath),{recursive:true,mode:0o700});
const save=async()=>{const temp=statePath+"."+randomUUID()+".tmp";await writeFile(temp,JSON.stringify(state),{mode:0o600});await rename(temp,statePath);};
// Each direction commits independently, so a failure cannot suppress the other.
let failed=false;
try{
  const page=await request(stars,"/research/discovery-seeds?after="+state.seedAfter+"&limit=30");
  if(!Array.isArray(page.repositories)||!Number.isSafeInteger(page.nextAfter)||page.nextAfter<state.seedAfter)throw new Error("Invalid seed page");
  if(page.repositories.length){
    const result=await request(lumos,"/discovery/stars/seeds",{repositories:page.repositories});
    if(result.accepted!==page.repositories.length)throw new Error("Partial seed acknowledgement");
    console.log(JSON.stringify({direction:"stars-to-lumos",...result}));
  }
  state.seedAfter=page.hasMore?page.nextAfter:0;await save();
}catch(error){failed=true;console.error("Stars to Lumos:",(error as Error).message);}
try{
  const page=await request(lumos,"/discovery/repository-candidates?after="+state.candidateAfter+"&limit=30");
  if(!Array.isArray(page.candidates)||!Number.isSafeInteger(page.nextAfter)||page.nextAfter<state.candidateAfter)throw new Error("Invalid candidate page");
  if(page.candidates.length){
    const result=await request(stars,"/research/lumos-candidates",{candidates:page.candidates});
    if(result.accepted!==page.candidates.length)throw new Error("Partial candidate acknowledgement");
    state.candidateAfter=page.nextAfter;await save();
    console.log(JSON.stringify({direction:"lumos-to-stars",...result}));
  }
}catch(error){failed=true;console.error("Lumos to Stars:",(error as Error).message);}
if(failed)process.exitCode=1;
