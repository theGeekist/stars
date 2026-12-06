import type { Database } from "bun:sqlite";

type Candidate = {
  repoId: string; nameWithOwner: string; url: string; owner: string;
  sourceUrl: string; observedAt: string;
};

function validate(value: unknown): Candidate {
  if(!value || typeof value!=="object") throw new Error("Invalid candidate");
  const v=value as Candidate;
  if(typeof v.repoId!=="string"||!v.repoId||v.repoId.length>200||
    typeof v.nameWithOwner!=="string"||!/^[-a-z0-9]{1,39}\/[-a-z0-9_.]{1,100}$/i.test(v.nameWithOwner)||
    typeof v.owner!=="string"||!/^[-a-z0-9]{1,39}$/i.test(v.owner)||
    v.nameWithOwner.split("/")[0].toLowerCase()!==v.owner.toLowerCase()||
    typeof v.url!=="string"||typeof v.sourceUrl!=="string"||typeof v.observedAt!=="string"||
    !Number.isFinite(Date.parse(v.observedAt))) throw new Error("Invalid repository candidate identity");
  const url=new URL(v.url), source=new URL(v.sourceUrl);
  if(url.origin!=="https://github.com"||url.search||url.hash||url.pathname.replace(/\/$/,"").toLowerCase()!=="/"+v.nameWithOwner.toLowerCase()||
     source.origin!=="https://api.github.com"||source.pathname.toLowerCase()!=="/users/"+v.owner.toLowerCase()+"/repos"||
     url.username||url.password||source.username||source.password) throw new Error("Invalid source or repository URL");
  return {repoId:v.repoId,nameWithOwner:v.nameWithOwner,url:url.href,owner:v.owner,sourceUrl:source.href,observedAt:v.observedAt};
}

/** Research-only candidate intake. No catalogue ingestion or GitHub mutation. */
export function acceptLumosCandidates(db:Database, input:unknown) {
  if(!Array.isArray(input)||input.length<1||input.length>100)throw new Error("Expected 1–100 candidates");
  const candidates=input.map(validate);
  return db.transaction(()=>{
    let added=0;
    for(const candidate of candidates){
      const key="github:"+candidate.repoId;
      const source="lumos:github-account:"+candidate.owner.toLowerCase();
      const observation=JSON.stringify({target:candidate.url,target_key:key,kind:"repository_candidate",role:"account_repository",source_url:candidate.sourceUrl,observed_at:candidate.observedAt,repo_id:candidate.repoId});
      // Existing collection observations and catalogue metadata remain untouched.
      db.query("INSERT OR IGNORE INTO discovery_target(key,url,repo_node_id,status) VALUES(?,?,?,'pending')").run(key,candidate.url,candidate.repoId);
      const result=db.query("INSERT OR IGNORE INTO discovery_edge(source,target_key,observation_json) VALUES(?,?,?)").run(source,key,observation);
      if(result.changes){
        added++;
        db.query("UPDATE discovery_target SET status='pending',error=NULL WHERE key=? AND status IN ('done','retry')").run(key);
      }
    }
    return {accepted:candidates.length,added};
  }).immediate();
}
