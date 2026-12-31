import test from "node:test";
import assert from "node:assert/strict";
import { collaborationProfiles, activateCollaborationProfile } from "../src/domain/collaborationProfiles.js";
import { validateDeveloperProject, publicDeveloperProject } from "../src/domain/developerProject.js";

const base = {title:"Controle de estoque",segment:"Comércio",description:"Template de exemplo",kind:"template",pricing:"monthly",priceCents:1234,model:"orbita_standard",developerPercent:35,repositoryUrl:"https://github.com/example/private",contactUrl:"https://example.com/contact",rightsConfirmed:true,published:true};
test("perfis antigos e novos preservam papéis e não concedem aprovação técnica",()=>{
  assert.deepEqual(collaborationProfiles(undefined),{commercial:true,developer:false});
  assert.deepEqual(collaborationProfiles({commercial:false,developer:true}),{commercial:false,developer:true});
  assert.deepEqual(collaborationProfiles({commercial:true,developer:false},{status:"active"}),{commercial:true,developer:true});
  assert.deepEqual(activateCollaborationProfile({commercial:false,developer:true},"commercial"),{commercial:true,developer:true});
  assert.throws(()=>activateCollaborationProfile({},"admin"));
});
test("preço e participação por projeto são validados; vitrine não expõe detalhes privados",()=>{
  const project=validateDeveloperProject(base);
  assert.equal(project.priceCents,1234);
  assert.equal(project.developerPercent+project.collaboratorPercent+project.bonusReservePercent+project.operationPercent,100);
  const independent=validateDeveloperProject({...base,model:"independent",developerPercent:70});
  assert.equal(independent.collaboratorPercent,30);
  assert.equal(independent.operationPercent,0);
  assert.equal(validateDeveloperProject({...base,pricing:"estimate"}).priceCents,null);
  for(const changes of [{priceCents:null},{priceCents:-1},{priceCents:1.5},{developerPercent:51},{rightsConfirmed:false},{contactUrl:"javascript:alert(1)"},{repositoryUrl:"https://github.com.evil.example/a/b"},{kind:"contribution"}])
    assert.throws(()=>validateDeveloperProject({...base,...changes}));
  const contribution=validateDeveloperProject({...base,kind:"contribution",published:false});
  assert.equal(contribution.published,false);
  assert.throws(()=>validateDeveloperProject({...contribution,repositoryUrl:""}));
  assert.deepEqual(Object.keys(publicDeveloperProject("id",{...project,ownerUid:"private"})).sort(),["id","title","segment","description","pricing","priceCents","model","contactUrl"].sort());
});
