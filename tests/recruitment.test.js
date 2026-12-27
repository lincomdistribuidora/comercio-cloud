import test from "node:test";
import assert from "node:assert/strict";
import { defaultRecruitmentSettings,defaultRecruitmentJob,validateRecruitmentSettings,validateRecruitmentJob,
  publicRecruitmentProjection,validateRecruitmentApplication,jobIsOpen,filterPublicJobs,
  canManageRecruitment,publicRecruitmentEnabled } from "../src/domain/recruitment.js";

const config=validateRecruitmentSettings({...defaultRecruitmentSettings(),enabled:true,carousel:true,news:true,notice:true,email:"rh@example.com"});
const job=validateRecruitmentJob({...defaultRecruitmentJob(),title:"Assistente de RH",status:"open",location:"Cariacica",employment:"CLT",modality:"Presencial",requirements:["Experiência em seleção"],highlight:true,news:true,notice:true},config);
const application={name:"Pessoa candidata",email:"candidate@example.com",phone:"",experience:"",resumeText:"Experiência profissional.",confirmedRequirements:job.requirements,consent:true,privacyNotice:""};
test("somente vagas abertas, não expiradas e campos públicos são divulgados",()=>{
  const projected=publicRecruitmentProjection({settings:config,jobs:[
    {...job,id:"open",candidateEmail:"privado@example.com",secret:"secret"},
    {...job,id:"closed",status:"closed"},{...job,id:"draft",status:"draft"},{...job,id:"expired",deadline:"2026-12-25"}
  ]},Date.parse("2026-12-27T12:00:00Z"));
  assert.deepEqual(projected.jobs.map(j=>j.id),["open"]);
  assert.ok(projected.jobs[0].highlight&&projected.jobs[0].news&&projected.jobs[0].notice);
  assert.equal(projected.jobs[0].email,"");
  assert.doesNotMatch(JSON.stringify(projected),/privado@example|secret/);
  assert.equal(publicRecruitmentProjection({settings:{...config,enabled:false},jobs:[job]}),null);
  const email=publicRecruitmentProjection({settings:{...config,mode:"email"},jobs:[job]});
  assert.deepEqual(email.jobs,[]);assert.equal(email.email,"rh@example.com");
  assert.ok(jobIsOpen({...job,deadline:"2026-12-26"},Date.parse("2026-12-27T01:00:00Z"))); // Brasília ainda é dia 26.
});
test("candidatura exige critérios atuais, campos obrigatórios, currículo e consentimento",()=>{
  assert.equal(validateRecruitmentApplication(application,job,config).email,application.email);
  for (const invalid of [{...application,consent:false},{...application,confirmedRequirements:[]},
    {...application,resumeText:""},{...application,website:"bot"},{...application,privacyNotice:"old"}]) {
    assert.throws(()=>validateRecruitmentApplication(invalid,job,config));
  }
  assert.throws(()=>validateRecruitmentApplication(application,{...job, status:"closed"},config));
  assert.throws(()=>validateRecruitmentApplication(application,{...job,applicationMode:"email"},config));
  assert.throws(()=>validateRecruitmentApplication(application,{...job,requirePhone:true},config));
  assert.throws(()=>validateRecruitmentApplication(application,{...job,requireExperience:true},config));
  assert.ok(validateRecruitmentApplication({...application,resumeText:""},job,config,true));
});
test("filtros de vagas combinam palavras-chave, local, contrato e modalidade",()=>{
  const jobs=[job,{...job,title:"Analista comercial",location:"Vitória",employment:"PJ",modality:"Remoto"}];
  assert.deepEqual(filterPublicJobs(jobs,{query:"seleção RH",location:"Cariacica",employment:"CLT"}),[job]);
  assert.deepEqual(filterPublicJobs(jobs,{query:"analista",modality:"Presencial"}),[]);
});
test("acesso exige módulo ativo, vínculo e permissão; vendedor não acessa currículos",()=>{
  const tenant={enabledModules:["recruitment","website"],publicSite:{enabled:true}};
  assert.ok(canManageRecruitment(tenant,{role:"owner",active:true}));
  assert.ok(canManageRecruitment(tenant,{role:"staff",active:true,permissions:["recruitment.manage"]}));
  assert.equal(canManageRecruitment(tenant,{role:"seller",active:true,permissions:["recruitment.manage"]}),false);
  assert.equal(canManageRecruitment(tenant,{role:"owner",active:false}),false);
  assert.equal(canManageRecruitment({...tenant,enabledModules:["website"]},{role:"owner",active:true}),false);
  assert.equal(publicRecruitmentEnabled({...tenant,publicSite:{enabled:false}}),false);
  assert.equal(publicRecruitmentEnabled({...tenant,enabledModules:["recruitment"]}),false);
});
