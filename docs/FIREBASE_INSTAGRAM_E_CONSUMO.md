# Validar Instagram com Firebase Functions e consumo por empresa

**Revisado em 08/12/2026 para a branch `dev` (versão 0.26.8).** A branch `dev` contém o código em desenvolvimento; ela não é, por si só, um ambiente Firebase isolado. Use os emuladores ou um projeto Firebase de teste separado. Não aponte os testes para o projeto de produção. Consulte [o estado atual do Órbita](ESTADO_ATUAL_2026-12-08.md) e [autenticação e segurança](AUTENTICACAO_E_SEGURANCA.md).

## Escopo atual no adaptador Firebase

- React/Vite estático no Render; Firebase Auth por e-mail/senha; dados empresariais em `tenants/{tenantId}`.
- Instagram via Functions de segunda geração, Node 22, região `southamerica-east1`, configuração de **Unified Login** da Meta. Não usa VPS, senha do Instagram nem a troca antiga de token de Página.
- Estado OAuth de uso único com validade de dez minutos, cookie HttpOnly/Secure/SameSite=Lax, usuário, empresa e geração de conexão. Pendências e locks no Firestore sobrevivem a reinicializações e múltiplas instâncias.
- Descoberta `me/assigned_instagram_accounts` (até quatro páginas de 25) e seleção explícita de conta profissional. Token SUAT recebido da troca do código, sem `fb_exchange_token`; `me?fields=client_business_id` identifica o portfólio.
- Credenciais cifradas AES-256-GCM, com chave no Secret Manager e contexto vinculado à empresa. Regras impedem acesso do navegador, inclusive do dono, aos tokens e pendências.
- Consulta até 25 posts e 25 Stories; exibição opt-in de até 12 de cada, seleção manual ou inclusão automática; Stories expiram após 24 horas. A concessão pode ser revogada mesmo quando o token é configurado sem expiração.
- Site público usa uma projeção por lista permitida, sem documentos operacionais. Endereços personalizados são únicos e registrados transacionalmente. Publicar/despublicar controla a disponibilidade.
- Consumo instrumentado mensal por empresa e UID, com acessos públicos separados, no menu **Consumo**. Operador da plataforma pode escolher outra empresa.

Este adaptador não equivale à migração automática de todos os dados locais. O código atual já usa Cloud Functions para comandos de negócio e Firebase Storage para logos, cardápios, arquivos e anexos que os respectivos módulos suportam. Site público, cardápios e conexão Instagram têm projeções e regras próprias; a importação legada Firebase descrita adiante também está disponível para tenant vazio. Backup/restauração completa, servidor local compartilhado, dados de demonstração e alguns fluxos locais continuam com comportamento/limites próprios. Confira os módulos e restrições de `ESTADO_ATUAL_2026-12-08.md` e teste em emuladores ou projeto isolado antes de tratar a nuvem como ambiente validado. Dados locais não são copiados automaticamente.

A autenticação Firebase continua sendo do Órbita; a autorização Meta só conecta uma conta social à loja. Não usar projetos ou credenciais corporativos da Macro Ambiental.

## 1. Atualizar o repositório no Git Bash local do Windows

Com a árvore de trabalho limpa (confira `git status`; preserve alterações locais antes de trocar de branch):

```bash
git fetch origin
git switch --track origin/dev
npm ci
npm --prefix functions ci
npm test
npm --prefix functions test
npm --prefix functions run check
```

Se a branch já existir localmente:

```bash
git switch dev
git pull --ff-only origin dev
```

## 2. Preparar o projeto no Console Firebase

1. Criar/selecionar o projeto Firebase de teste do Órbita e habilitar Blaze e Firestore. Escolher conscientemente a região do banco, pois não pode ser alterada depois da criação.
2. Authentication → Sign-in method → habilitar **E-mail/senha**. Criar a conta de teste pela interface do Órbita.
3. Registrar um app Web e copiar a configuração pública para `.env.local` e, depois, para as variáveis de build do Render.
4. Authentication → Settings → Authorized domains: cadastrar o hostname do Render. Para teste local, adicionar `localhost` se estiver ausente.
5. Não abrir o Firestore com regras públicas. A branch inclui regras de isolamento e acesso somente pelo backend aos dados privados. O deploy dessas regras deve ser feito no projeto novo de teste, depois de revisar o conteúdo.
6. Secret Manager/Functions: preparar os dois segredos abaixo; as definições precisam ser vinculadas às funções. O código faz essa vinculação automaticamente no deploy.

`.env.local` na raiz (não versionado):

```dotenv
VITE_DATA_ADAPTER=firebase
VITE_LOCAL_SERVER=false
VITE_FIREBASE_API_KEY=CONFIGURACAO_WEB
VITE_FIREBASE_AUTH_DOMAIN=ID_PROJETO.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=ID_PROJETO
VITE_FIREBASE_STORAGE_BUCKET=BUCKET_DO_PROJETO
VITE_FIREBASE_MESSAGING_SENDER_ID=CONFIGURACAO_WEB
VITE_FIREBASE_APP_ID=CONFIGURACAO_WEB
VITE_FUNCTIONS_REGION=southamerica-east1
VITE_USE_EMULATORS=false
```

Essas configurações Web não são a chave administrativa. **Nunca colocar segredo da Meta, tokens ou chave de criptografia em `VITE_*`, Render estático ou commits.**

## 3. Configurar Functions sem expor segredos

Na raiz do projeto, usando Node 22 e Firebase CLI atualizado:

```bash
firebase login
firebase use --add
```

Selecione o projeto **do Órbita** e confira o ID. Os comandos abaixo usam `--project ID_PROJETO` para não depender do projeto padrão.

Copiar `functions/.env.example` para `functions/.env.ID_PROJETO` e preencher:

```dotenv
META_APP_ID=2385280268673513
META_CONFIG_ID=1122944176782222
META_GRAPH_VERSION=VERSAO_HABILITADA_NA_META
META_REDIRECT_URI=https://southamerica-east1-ID_PROJETO.cloudfunctions.net/instagramOAuth/callback
ORBITA_APP_URL=https://SEU_SITE.onrender.com/
```

A versão deve ser `vN.0` suportada pelo app; não usar o texto do exemplo literalmente. `META_REDIRECT_URI` tem de corresponder ao endereço HTTPS publicado de `instagramOAuth`, seguido de `/callback`. `ORBITA_APP_URL` é a origem HTTPS do frontend, sem query/hash. Para desenvolvimento, permite origem HTTP localhost mesmo com backend publicado; o retorno Meta continua HTTPS. As variáveis `META_*` na `.env.local` da raiz são exclusivas do antigo servidor local e não configuram Functions.

Criar os segredos em prompts privados:

```bash
firebase functions:secrets:set META_APP_SECRET --project ID_PROJETO
```

Gerar uma chave aleatória de 32 bytes codificada em base64, localmente:

```bash
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64"))'
firebase functions:secrets:set INSTAGRAM_ENCRYPTION_KEY --project ID_PROJETO
```

Cole a chave gerada apenas no prompt do comando de segredo e guarde-a com segurança. Não a envie no chat. Não gere uma chave nova em cada deploy: ela precisa permanecer igual para decifrar os tokens já salvos. Uma rotação futura exige recifrar os tokens ou desconectar/reconectar as lojas; não há rotação automática nesta entrega.

Após atualizar a branch `dev` e preparar os emuladores ou o projeto Firebase isolado de teste:

```bash
firebase deploy --only functions:orbita,firestore --project ID_PROJETO
```

O comando de deploy não foi executado por esta entrega. Ele publica todas as Functions da codebase `orbita`, as regras e índices/TTL declarados. Não executar contra um projeto corporativo ou com regras de outros aplicativos sem revisão.

O CLI imprime a URL de `instagramOAuth`. Para HTTP de segunda geração pode haver mais de um formato de URL: **use o endereço HTTPS aceito pela função e cadastre exatamente o mesmo valor com `/callback` tanto na Meta quanto em `META_REDIRECT_URI`**, redeployando as Functions se alterar essa variável. O frontend usa o SDK Firebase e a região acima para as chamadas callable.

TTL: conferir em Firestore → Time-to-live a política `instagramOAuthStates.expireAt` (incluída em `firestore.indexes.json`). A limpeza é eventual; a verificação de validade em cada requisição é imediata e independente do TTL. A exclusão TTL pode gerar cobrança. Credenciais de seleção pendentes também vencem em dez minutos, embora seu registro cifrado só seja substituído/removido na próxima conexão ou desconexão.

## 4. Publicar frontend de teste no Render

Se houver um serviço de teste configurado, apontá-lo para a branch `dev` e confirmar as variáveis do projeto isolado; não alterar o deploy de produção. A branch Git não separa Auth, Firestore, Storage nem Functions:

- Build: `npm ci && npm run build`.
- Publish directory: `dist`.
- Node: 22.
- Variáveis `VITE_*` acima, com os valores reais Web do Firebase.
- Rewrite `/*` → `/index.html` (status 200), para abrir `/conta/loja/home` diretamente.

`render.yaml` fornece o modelo Blueprint equivalente, sem segredos. Não foi criado nenhum serviço no Render automaticamente. Depois de mudar uma variável `VITE_*`, refaça o build/deploy.

Para testar o frontend local com o backend publicado: `npm run dev`, mantendo `VITE_USE_EMULATORS=false` e definindo `ORBITA_APP_URL=http://localhost:5173/` nos parâmetros das Functions. O retorno OAuth é sempre o HTTPS da Function; ao concluir, volte à aba original do Órbita e clique em **Verificar conexão**.

## 5. Configurar e validar Meta

1. Na configuração **Orbita Instagram Leitura**, ID `1122944176782222`, manter o tipo SUAT e os ativos Instagram necessários. Não substituir por token de usuário comum nem por token de Página.
2. Registrar exatamente `META_REDIRECT_URI` como URL de redirecionamento HTTPS.
3. Usar conta profissional de teste com acesso ao portfólio correto e papéis de teste apropriados no app. Se a lista vier vazia, revisar ativos compartilhados e portfólio; não cadastrar ID/token manual no navegador.
4. Entrar no Órbita, criar empresa de teste, abrir **Site da loja** → **Conectar Instagram**, autorizar na Meta e voltar. **Verificar conexão** → escolher a conta. Nenhum conteúdo é publicado por padrão.
5. Habilitar posts/Stories, selecionar itens ou inclusão automática → **Salvar exibição do Instagram**. Habilitar **Publicar site da loja** → **Salvar site da loja**. Abrir o endereço público em janela anônima.
6. Criar segunda empresa/usuário e conferir que não recebe contas ou conteúdos da primeira. Vendedor sem `website.manage` não pode gerenciar a conexão.
7. Desconectar de uma loja e confirmar que o conteúdo some sem revogar as demais lojas. A revogação global do app continua disponível nas configurações da Meta.

A integração de leitura não publica posts na conta, não envia mensagens e não pede permissões de anúncios. App Review, acesso avançado, verificação empresarial quando exigida, política de privacidade, desautorização e exclusão de dados continuam sendo requisitos de produção para atender terceiros. Não há webhooks ou endpoints de exclusão/desautorização no fluxo local descrito nesta seção. Antes de abrir para clientes externos, implementar esses requisitos de acordo com a aprovação Meta. Os testes automatizados usam respostas Meta simuladas: autorização real depende do projeto/segredos que você configurar.

## 6. Atualização e controle de consumo

- Cache compartilhado por empresa de cinco minutos, inclusive para o botão de atualização manual. Lease transacional evita que visitas simultâneas consultem a Meta em paralelo; retentativas após falha também respeitam o intervalo.
- O site faz polling da projeção pública a cada 30 segundos. Cada polling pode gerar chamada e leituras de Firestore, mesmo com cache da Meta. Não há worker permanente, job agendado ou custo de instância mínima nesta integração.
- Conteúdo sem sincronização há mais de uma hora é ocultado. Revogação do token invalida as seções; falta de permissão de uma seção não é apresentada como sucesso completo.
- Uma desconexão vence respostas de sincronização ainda em trânsito. Atualizações de preferências preservam o isolamento da empresa.

### O que é medido

`tenants/{tid}/usageMonths/{AAAA-MM}` acumula totais; `actors/u_{uid}` registra usuários e `actors/public` agrupa visitantes. Mês em UTC, até 100 atores no relatório. Os contadores são escritos exclusivamente pelo servidor:

- Chamadas, falhas, duração observada e tamanho JSON das respostas dos handlers instrumentados.
- Leituras/escritas feitas pelos novos serviços e leituras/escritas comerciais do comando.
- Tentativas de consulta à Meta. Consultas concorrentes e retentativas de transações podem produzir leituras extras.
- Duas escritas de instrumentação por chamada, incluídas na própria medição. A instrumentação também tem custo; não se registra o mesmo evento recursivamente.

Cobertura: `command`, `workspace`, operações Instagram, lançamento/retorno OAuth atribuível e `publicStore` de site publicado. Consultas `memberships`, relatórios `tenantUsage`/`platformUsage`, negações sem empresa autorizada, estados inválidos, rotas inexistentes, verificações do Auth/Secret Manager, indexação, TTL, armazenamento, logs e overhead da plataforma **não têm rateio completo nesta versão**. Falha de gravação da telemetria não desfaz uma operação comercial já confirmada; por isso pode haver lacunas. A contagem é operacional, não auditoria financeira.

No menu **Consumo**, consultar o mês e informar tarifas em reais por milhão de leituras, escritas e chamadas e por GB de resposta para obter uma **estimativa parcial** por empresa/usuário. Não há tarifas embutidas nem promessa de gratuidade. `durationMs` não equivale a vCPU/GiB-segundo faturados; bytes JSON não incluem todo o tráfego faturado. Créditos/franquias/tributos e câmbio não são calculados. Conferir valores reais no Billing do Google Cloud; exportação de faturamento para BigQuery pode ser adicionada para conciliação dos custos comuns, que o Google não atribui ao UID de cada cliente do Órbita.

### Operador da plataforma

Ser proprietário de uma loja não concede acesso global. **Pendência de alinhamento:** scripts administrativos definem a custom claim `platformAdmin`, mas `functions/src/domain/platformOperator.js` (também usado pelo backend) atualmente autoriza por e-mail verificado em lista fixa e não lê essa claim. Logo, a claim isolada não concede acesso segundo o helper atual. Consulte `AUTENTICACAO_E_SEGURANCA.md`; não documentar nem tratar o fluxo abaixo como solução até o código e os testes serem alinhados. Com Application Default Credentials configuradas para seu projeto pessoal:

```bash
cd functions
node scripts/platform-admin.mjs ID_PROJETO UID_DO_SEU_USUARIO
```

Preserva outras claims. Sair e entrar novamente no Órbita para atualizar o token. Não colocar chave de service account no frontend ou no Git. Em **Consumo**, clicar **Carregar empresas da plataforma**, escolher empresa e consultar o mês. A lista é limitada a 100 empresas nesta etapa.

## 7. Verificações locais sem dados reais

```bash
npm test
npm --prefix functions test
npm --prefix functions run check
npm run build
```

Integração de Firestore e regras com emulador (JDK exigido pelo Firebase CLI instalado; versões atuais exigem Java 21+):

```bash
firebase emulators:exec --only firestore --project demo-orbita "node --test tests/firebase.emulator.test.js"
```

O projeto `demo-orbita` é deliberadamente fictício. Esse teste exercita onboarding, comandos, publicação, caminho único, snapshot, métricas, isolamento e negação de leitura/escrita de dados privados pelo SDK do navegador. Os testes unitários adicionais cobrem fluxo Unified Login, cifra, reinicialização, cookie/replay/expiração, opt-in, revogação e concorrência de desconexão. Não foi usado token Meta real nem feito deploy nesta entrega.

## Dependências das Functions

SDKs fixados em `firebase-admin@14.5.0` e `firebase-functions@7.4.0`, compatíveis com o runtime Node 22 do projeto. O lockfile elimina o `uuid` vulnerável apontado pelo advisory GHSA-w5hq-g745-h8pq.

Há overrides limitados a `rimraf@6.1.4` nas dependências de `google-gax` e `gaxios`: versões transitivas ainda solicitam rimraf 5 e trazem glob/minimatch vulneráveis. Não se sobrescreve uuid entre versões incompatíveis. `rimraf@6.1.4` suporta Node 22; o uso da aplicação passa pelo Admin SDK, sem chamar rotinas de remoção de arquivos desses pacotes. Rever/remover os overrides quando as dependências upstream abandonarem a cadeia antiga.

Ao atualizar a branch, executar `npm --prefix functions ci` para instalar exatamente o lockfile e `npm --prefix functions audit` para conferir avisos. Não é necessário `npm audit fix --force`. Testes unitários e integração no emulador são repetidos com os SDKs novos, sem implantar recursos reais.

## Referências

- https://firebase.google.com/docs/functions/http-events
- https://firebase.google.com/docs/functions/config-env
- https://firebase.google.com/docs/firestore/ttl
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started/
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication/

As páginas Meta responderam com limitação de acesso durante a preparação. O fluxo implementa configuração SUAT e ativos atribuídos; a homologação com a configuração real do seu app ainda é necessária.


## Migração do sistema antigo para o Firestore novo

O exportador continua exclusivo do Vite em localhost e agora também funciona com o adaptador Firebase. Usa uma aplicação Firebase nomeada e autenticação antiga em memória, separada da sessão do Órbita. O cliente antigo contém apenas operações de leitura; não modifica regras nem documentos da origem.

No `.env.local` da raiz, mantenha `VITE_DATA_ADAPTER=firebase` e as variáveis `VITE_LEGACY_FIREBASE_*` do projeto antigo. Habilite temporariamente:

```dotenv
VITE_ENABLE_LEGACY_EXPORT=true
VITE_SHOW_LEGACY_EXPORT_MENU=true
```

Reinicie o Vite. No estabelecimento novo, entre como proprietário → **Exportar sistema antigo** → autentique com a conta antiga → leia as três coleções → baixe o JSON. O arquivo contém dados pessoais/comerciais: preserve uma cópia fora do Git (`exports/` já é ignorado). Leituras do projeto antigo são cobradas nele e não entram na medição do projeto novo. Para um retrato consistente, não registre operações no sistema antigo durante a exportação; depois de migrar para valer, não mantenha vendas simultâneas nos dois sistemas.

No fluxo Firebase de importação do legado, selecione o JSON `orbita-legacy-v1`, confira prévia, empresa de destino, avisos e confirme apenas se o tenant estiver vazio e em BRL. O backend exige autorização de proprietário ativo ou operador de plataforma conforme a tela/ação utilizada. Para o fluxo completo, consulte `PRODUCAO_HOMOLOGACAO_MIGRACAO.md`, agora como inventário e checklist seguro de teste; não use operações individuais como substituto.

O servidor valida novamente o arquivo completo. Importa produtos e estoque atual, clientes e saldo atual em centavos, vendas como histórico sem repetir efeitos em caixa, estoque ou dívida. Preserva IDs de origem/aliases e liga itens/clientes quando o vínculo é único. Não transfere usuários, senhas, fotos, cardápios, anexos ou coleções além de produtos/clientes/vendas. Esses recursos não existem no arquivo exportado.

Até 20.000 registros por coleção, 8 MB de JSON compacto, 200 KB por documento convertido; cada transação confirma até 100 documentos e aproximadamente 500 KB junto com o cursor. Registros grandes/profundos são recusados antes do início. Há uma migração de arquivo único por estabelecimento: reenvio do mesmo arquivo é idempotente; arquivos diferentes são recusados após o início, inclusive após conclusão.

Se cair a conexão, **retome com o mesmo arquivo**, em Backup e restauração. Lotes já confirmados ficam persistidos; comandos comerciais ficam bloqueados enquanto a migração não terminar. Não há rollback/cancelamento automático nem migração incremental nesta versão. A loja deve permanecer em teste até conferir o resultado completo. O resumo no documento do estabelecimento e na tela mostra contagens por coleção e documentos processados; documentos incluem `migrationHash` para rastreabilidade.

A leitura do painel continua limitada a 100 registros recentes por coleção, embora todos os registros aceitos sejam importados. Saldos iniciais dos clientes retornados são incluídos mesmo fora dessa janela. Não use os relatórios limitados do painel como reconciliação contábil de toda a base. Operações e backups têm escopos diferentes conforme o módulo; antes de migrar fluxo local, consulte o estado atual e confirme suporte específico no adaptador Firebase.

Após concluir, desabilite as duas flags do exportador. Nunca publique o JSON exportado nem credenciais administrativas em variáveis VITE.
