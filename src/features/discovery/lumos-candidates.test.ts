import {test,expect} from "bun:test";
import {Database} from "bun:sqlite";
import {acceptLumosCandidates} from "./lumos-candidates";
const candidate={repoId:"R_1",nameWithOwner:"org/project",url:"https://github.com/org/project",owner:"org",sourceUrl:"https://api.github.com/users/org/repos?per_page=30",observedAt:"2026-12-01T00:00:00.000Z"};
test("candidate intake replays safely and never changes collection or list membership",()=>{
 const db=new Database(":memory:");
 try{
  db.exec("CREATE TABLE discovery_target(key TEXT PRIMARY KEY,url TEXT,repo_node_id TEXT,status TEXT,error TEXT); CREATE TABLE discovery_edge(source TEXT,target_key TEXT,observation_json TEXT,PRIMARY KEY(source,target_key,observation_json));");
  expect(acceptLumosCandidates(db,[candidate])).toEqual({accepted:1,added:1});
  expect(acceptLumosCandidates(db,[candidate])).toEqual({accepted:1,added:0});
  expect(db.query("SELECT key,status FROM discovery_target").get()).toEqual({key:"github:R_1",status:"pending"});
  expect(db.query("SELECT source FROM discovery_edge").get()).toEqual({source:"lumos:github-account:org"});
  expect(()=>acceptLumosCandidates(db,[{...candidate,url:"https://example.org/evil"}])).toThrow();
 }finally{db.close();}
});
