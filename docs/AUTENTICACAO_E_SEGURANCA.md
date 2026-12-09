# Autenticação, autorização e credenciais

**Revisado em:** 08/12/2026 · branch `dev` · pacote `0.26.8`. Este guia descreve o comportamento observado no código. O modo local é para desenvolvimento; não oferece a mesma fronteira de segurança do Firebase/backend.

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| `src/pages/Auth.jsx` | Formulário Firebase de cliente/sócio: consulta inicial do e-mail, entrada/cadastro, Google, verificação de e-mail e recuperação de senha. |
| `src/pages/DemoAccess.jsx` | Entrada local por identificador e senha; a tela é usada quando Firebase não está selecionado. |
| `src/application/repository.js` | Seleciona `firebaseRepository`, `localServerRepository` ou `demoRepository`. |
| `src/infrastructure/firebaseRepository.js` | Usa Firebase Auth, carrega claims do ID token e chama Cloud Functions. |
| `src/infrastructure/localCredentials.js` | Deriva/verifica credenciais locais com PBKDF2/SHA-256 e sal por credencial. |
| `functions/src/domain/platformOperator.js` | Helper compartilhado para identificar operador da plataforma no frontend Firebase e nas Functions. |
| `firestore.rules`, `storage.rules` e Cloud Functions | Revalidam associação/permissões no backend; navegador não pode gravar diretamente nas coleções protegidas do Firestore. |

## Fluxo Firebase

1. `Auth.jsx` envia o e-mail para a callable `accountEntry`; a resposta indica se a conta existe e a interface abre entrada ou cadastro.
2. `firebaseRepository.login()` chama `signInWithEmailAndPassword` ou `createUserWithEmailAndPassword`. O fluxo Google usa `signInWithPopup`; se a conta já existe com senha, o app pede a senha atual antes de vincular o Google.
3. No cadastro por senha, o cliente recebe e-mail de verificação e a sessão é encerrada até a confirmação. O fluxo de sócio também chama `partnerEnrollment` para o perfil do portal.
4. `firebaseRepository.observe()` observa o estado de Firebase Auth, chama `getIdTokenResult()` e monta a identidade de interface. As páginas chamam Functions via `httpsCallable`; o backend recebe `request.auth` e valida identidade, associação, papel, permissão, ação e tenant conforme a função.
5. Firestore guarda cache persistente multi-aba quando disponível; se IndexedDB/cache persistente não estiver disponível, o código usa Firestore online sem essa cache. Tokens de Firebase são geridos pelo SDK; o app não cria credenciais de sessão próprias no `localStorage` para substituir Firebase Auth.

O projeto não oferece login Firebase por username/telefone e senha. O telefone local é apenas identificador; não envia SMS. O formulário Firebase da equipe continua baseado em e-mail.

## Fluxo local

Em `vite dev`, o repositório local compartilhado é selecionado por padrão, exceto quando `VITE_LOCAL_SERVER=false`. Dados ficam em `.orbita-local/` e a sessão do servidor é associada ao navegador via cookie HttpOnly. O adaptador demo do navegador é alternativa de desenvolvimento.

As credenciais locais não são persistidas em texto claro pelo código de credenciais: `localCredentials.js` usa PBKDF2 com SHA-256, sal aleatório de 16 bytes e 210.000 iterações. Isso protege o formato armazenado, mas não transforma o navegador/servidor de desenvolvimento em serviço de autenticação de produção; quem controla o computador ou processo local controla o ambiente. Não use dados reais/sensíveis nesse modo.

## Como tokens e dados são tratados

- Firebase Auth fornece o usuário e o ID token; o SDK gerencia ciclo de vida/renovação da sessão. `getIdTokenResult()` é usado para ler claims e construir contexto da interface.
- Cloud Functions recebem o contexto autenticado do Firebase e usam Admin SDK para operações autorizadas. As regras de Firestore bloqueiam escrita do cliente; leitura depende de membro ativo e capacidade. As regras de Storage separam paths públicos publicados e paths privados por tenant/capacidade.
- Credenciais administrativas de Google Cloud não devem ir para frontend nem `VITE_*`. Scripts administrativos usam credenciais externas do Google Application Default Credentials. Secrets GitHub/Meta/Mercado Pago são configuração de backend; não devem ser copiados para relatório, `.env` versionado ou chamado de cliente.
- O perfil administrativo GitHub e o papel de operador da plataforma são autorizações distintas. Um convite GitHub não equivale a privilégio de administrador Órbita.

## Divergência administrativa que permanece pendente

O README e comentários em `firebaseRepository.js` descrevem a custom claim `platformAdmin`, e `scripts/set-platform-admin.mjs` e `functions/scripts/platform-admin.mjs` gravam essa claim. Porém, `firebaseRepository.observe()` chama `isPlatformOperator(token.claims)`, e as Functions usam o mesmo helper sobre `request.auth.token`. O helper atual **não consulta `token.platformAdmin`**: exige `email_verified === true` e e-mail presente em uma lista fixa (`functions/src/domain/platformOperator.js`). Assim, a autorização real deriva do e-mail verificado permitido, e definir apenas a claim não parece conceder acesso. A claim também não é necessária para esse helper se o e-mail verificado já estiver na lista.

Isto precisa de correção no código, não somente em documentação: decidir entre custom claim gerenciada administrativamente ou política de operador verificado; atualizar helper frontend/backend, scripts, testes e instruções; testar entrada e chamadas administrativas com conta autorizada e não autorizada. Até essa decisão ser implementada, não trate a claim sozinha como garantia nem altere a lista fixa sem revisão.

## Pendências correlatas

- Migrar username/telefone para Firebase de forma segura, se esses métodos forem necessários na nuvem; SMS, recuperação e MFA não existem no modo local.
- Testar cadastro/verification, Google link, logout, troca de usuário, membership, regras e Functions em projeto de homologação isolado.
- Confirmar sessão/revogação após alteração de permissões e tratamento de token obsoleto para fluxos administrativos.
- Revisar a exposição de existência de e-mail em `accountEntry` e decidir a política apropriada para evitar enumeração de contas.

Nenhum segredo ou token deve ser incluído em issues, logs, arquivos de qualidade, capturas de tela ou exemplos deste guia.
