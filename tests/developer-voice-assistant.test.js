import test from "node:test";
import assert from "node:assert/strict";
import { developerVoiceAllowed, developerVoiceTopic, developerVoiceDraft, developerVoiceHandoff, DEVELOPER_VOICE_TOPICS } from "../src/domain/developerVoiceAssistant.js";

const approved = {developer:true,code:"enrolled",status:"active",branch:"dev-orbita-yuridev"};
test("assistente DEV exige perfil específico, cadastro, aprovação e branch atribuída",()=>{
  assert.equal(developerVoiceAllowed(approved),true);
  for (const override of [{developer:false},{code:""},{status:"pending"},{status:"inactive"},{status:"unavailable"},{status:"rejected"},{branch:"main"},{branch:"dev"},{branch:"dev-orbita-;touch"}]) {
    assert.equal(developerVoiceAllowed({...approved,...override}),false);
  }
});
test("reconhece etapas sem executar a intenção da fala",()=>{
  for (const [phrase, expected] of [["Iniciar emulador","local"],["corrigir erro","fix"],["criar módulo","module"],["rodar testes","quality"],["abrir PR","pr"],["Functions pendentes","deploy"],["documentação de acesso","onboarding"],["テスト","quality"],["fix a bug","fix"]]) {
    assert.equal(developerVoiceTopic(phrase),expected);
  }
  assert.equal(developerVoiceTopic("informação não relacionada","quality"),"quality");
  assert.equal(DEVELOPER_VOICE_TOPICS.length,7);
});
test("pedido usa branch pessoal e evidências explícitas, nunca autoriza deploy ou merge",()=>{
  const data={branch:approved.branch,topic:"module",request:"Criar módulo",criteria:"Validação local",evidence:"Ainda não executei testes",simulation:false};
  const prompt=developerVoiceDraft(data);
  assert.match(prompt,/dev-orbita-yuridev/);
  assert.match(prompt,/Criar módulo/);
  assert.match(prompt,/Validação local/);
  assert.match(prompt,/não verificadas/);
  assert.match(prompt,/Não faça merge ou deploy/);
  assert.match(prompt,/Não altere dev\/main/);
  assert.equal(developerVoiceDraft({...data,branch:"main"}),"");
  assert.equal(developerVoiceDraft({...data,request:" "}),"");
  assert.match(developerVoiceDraft({...data,simulation:true}),/não abra PR/);
  assert.match(developerVoiceDraft({...data,topic:"quality"}),/ZIP da execução atual/);
});
test("resumo para revisão não inventa testes e não existe em modo simulado",()=>{
  const data={branch:approved.branch,request:"Corrigir módulo",criteria:"",evidence:"",simulation:false};
  assert.match(developerVoiceHandoff(data),/dev-orbita-yuridev → dev/);
  assert.match(developerVoiceHandoff(data),/Pendentes/);
  assert.match(developerVoiceHandoff(data),/Nenhum deploy automático/);
  assert.equal(developerVoiceHandoff({...data,simulation:true}),"");
  assert.equal(developerVoiceHandoff({...data,branch:"main"}),"");
});
