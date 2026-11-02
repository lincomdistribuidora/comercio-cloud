# Órbita — plataforma de gestão comercial

Primeira versão executável, criada do zero em React JavaScript + Vite + Tailwind, Firebase Auth, Firestore e Cloud Functions. Sem dependência do sistema anterior. Interface em português, catálogo de tradução separado, valores monetários em centavos e estoque em unidades-base inteiras.

## 1. Testar agora, sem configurar Firebase

Requisito: Node.js 22 ou superior e npm. Na pasta extraída (onde está package.json):

```bash
npm install
npm run dev
```

Abra o endereço exibido pelo Vite. O modo inicial é **demonstração local**, identificado na tela. Não solicita chave e não cria conta real. Começa vazio: cadastre um produto, registre entrada e faça uma venda. Dados ficam no localStorage do navegador; não contém proteção real contra manipulação. Botão “Limpar demonstração” apaga apenas essa base local. Nunca use esse modo em produção.

Exemplo de embalagem:

1. Produtos: “Cerveja lata”, unidade “lata”, embalagem “Fardo”, fator 12, preço por lata R$ 5.
2. Estoque: entrada de 3 fardos = 36 latas.
3. Vendas: venda de 1 fardo = saída de 12 latas e total R$ 60.
4. Estoque restante = 24 latas.

Cada operação de venda contém um produto e uma quantidade nesta versão. Não há carrinho de vários produtos ainda.

## 2. Conectar ao Firebase real

Use um **projeto de desenvolvimento separado do sistema atual**. Este projeto novo usa coleção `tenants`; não contém migração nem acessa os dados antigos.

1. Crie ou selecione um projeto Firebase e registre um aplicativo Web.
2. Habilite Authentication → provedor E-mail/Senha.
3. Crie Firestore e escolha conscientemente sua localização. Ajuste a região das Functions em `functions/src/index.js` e em `.env.local` se necessário.
4. Copie `.env.example` para `.env.local`. Preencha as configurações do aplicativo e defina `VITE_DATA_ADAPTER=firebase`.
5. Instale e publique o backend e as regras antes de usar o frontend real:

```bash
npm install -g firebase-tools
firebase login
cd functions
npm install
cd ..
firebase deploy --only functions:orbita,firestore --project SEU_PROJECT_ID
```

A publicação de Cloud Functions pode exigir faturamento habilitado. Nenhuma publicação foi feita pelo autor deste ZIP. Confirme os requisitos e preços do seu projeto no console.

6. Reinicie `npm run dev`. Crie sua conta na tela inicial e cadastre o estabelecimento. O proprietário recebe todas as capacidades; o plano inicial é Free.
7. Para vincular um funcionário: ele cria uma conta na mesma aplicação, sem precisar cadastrar uma empresa. O administrador informa esse e-mail em Equipe e acessos. Após o vínculo, o funcionário sai e entra novamente, ou atualiza a página.
8. Para Netlify: build `npm run build`, pasta `dist`. Configure lá as mesmas variáveis VITE e autorize o domínio no Firebase Auth. Todas as variáveis VITE ficam públicas no bundle: nunca coloque conta de serviço, credenciais Admin ou segredos de faturamento nelas.

Regras inclusas negam escritas diretas do navegador. As Functions usam Admin SDK e validam autenticação, associação ativa, capacidades, tipos e escopo em cada comando. Alterar somente o botão na interface não concede acesso. O operador deve revisar e testar regras antes de publicar alterações próprias.

## 3. Perfis, permissões e aprovação de venda

- Proprietário: acesso integral à empresa; o proprietário não pode ser alterado pelo cadastro de funcionários.
- Gerente: inicia com produtos/preços, venda, aprovação e entrada de estoque.
- Vendedor: inicia com lançamento de vendas e contatos.
- Cada capacidade é editável individualmente: o perfil é apenas uma predefinição.
- `employees.manage` permite gerenciar os funcionários e suas capacidades. Quem recebe isso pode conceder as demais capacidades comerciais. Dê apenas a quem deve administrar acessos.
- Dados de salário e pendências ficam em `employees`; capacidades ficam em `members`. Vendedores sem permissão de equipe não podem ler salários pelo Firestore.
- Funcionário inativo perde acesso no backend e nas regras; a associação é relida em cada comando.
- Em Configurações, “Automática” permite a baixa para qualquer usuário que pode vender.
- “Exigir capacidade de aprovação” faz vendedor gerar venda pendente. Quem tem `sales.approve` conclui e baixa; se já possui a capacidade ao vender, conclui diretamente.
- Venda pendente **não reserva estoque**, não entra como concluída e não gera entrada financeira. Aprovação revalida estoque. Se faltar, recusa sem baixa parcial.
- Venda, movimento e lançamento financeiro são gravados em transação única. Mudança de preços ou fator não reescreve vendas antigas. Aprovação usa preço e quantidade congelados na venda.
- Uma solicitação de venda tem ID para repetição idempotente da mesma requisição. Reenvio manual de uma nova venda cria nova operação; confira o histórico após falha de rede antes de lançar novamente.
- Esta versão não inclui exclusão, estorno, cancelamento nem ajuste negativo manual de estoque.

## 4. Financeiro inicial

Cadastro de entradas/saídas, custo fixo/variável, previsto/liquidado, liquidação e resumo mensal com projeção dos lançamentos previstos. Venda recebida gera entrada liquidada; venda a receber exige cliente e gera entrada prevista com vencimento inicial no dia da venda. Salário é referência administrativa, sem geração automática de despesas.

Saldo inicial considerado zero. Projeção não é previsão estatística. Nesta primeira versão não há folha de pagamento, recorrências automáticas, feriados, calendário local, sazonalidade, relatórios anuais consolidados, juros, crédito avulso do cliente, pagamento parcial, conciliação bancária, documentos fiscais ou conversão cambial. Não se deve interpretar este módulo como contabilidade completa.

## 5. Medição de uso e custo por cliente

A tela Uso da plataforma exibe contadores **cumulativos** de comandos e escritas de negócio instrumentadas no backend. Um campo de tarifa permite calcular estimativa parcial. Não há tarifa hardcoded nem promessa de medir a fatura real.

O contador de escritas inclui auditoria e exclui sua própria escrita. O cadastro inicial conta quatro documentos de negócio, excluindo métricas. Leituras diretas do frontend, leituras de validação, consultas de acesso, tentativas/retries, Auth, Functions (CPU/memória), Storage, rede, logs e outras operações não estão incluídos. Os contadores não têm fechamento mensal nem divisão de custos compartilhados. Logo, não bastam para afirmar lucro ou custo total de uma empresa.

Para apurar margem no futuro: integrar exportação de faturamento Google Cloud/BigQuery no servidor, consolidar métricas por mês e estabelecimento, manter preços e receita do plano, definir regra de rateio de custos compartilhados e oferecer comparação estimado/real. A fatura do projeto compartilhado não possui separação automática por caminho `tenants/{id}`.

Visão global restrita à claim `platformAdmin`. Para conceder, em ambiente administrativo com credenciais Application Default Credentials (fora do frontend), copie `scripts/set-platform-admin.mjs` para a pasta functions e execute lá:

```bash
node set-platform-admin.mjs UID_DO_OPERADOR
```

Credenciais Google devem ser configuradas com ferramentas administrativas próprias. Não as salve no ZIP, `.env` VITE ou repositório. Saia e entre para atualizar o token. A visão global retorna até 100 empresas e somente dados identificadores/métricas; não expõe salários.

## 6. Planos e internacionalização

Toda empresa nasce Free. Premium Básico e Premium aparecem como futuros, sem compra nem cobrança. Ainda não existe editor administrativo de pacotes, limites, checkout ou integração com pagamentos. O cliente não pode mudar seu plano por comando nem por escrita direta. A definição futura de limites deve ser validada também no servidor, não apenas escondida nas telas.

Traduções em `src/locales/pt-BR.json`, inicialização em `src/i18n.js`. Acrescente outros recursos e seletor quando houver outro idioma. Português é o único idioma publicado. Valores são inteiros em centavos; datas de evento são ISO UTC, vencimentos são datas civis `YYYY-MM-DD`. Nesta versão exibição de calendário usa pt-BR e não há timezone configurável, moedas com 0/3 casas decimais ou conversão de preços antigos. BRL/USD/EUR são moedas de duas casas. A moeda deve ser definida antes do primeiro produto/lançamento; backend bloqueia mudança depois disso.

## 7. Dados locais ou banco do próprio cliente

O frontend usa uma porta de repositório, com adaptadores Firebase e demonstração local. Isso deixa a troca de persistência localizada na infraestrutura. **Não existe sincronização offline ou banco autogerenciado por cliente nesta entrega.**

- LocalStorage é só demonstração, não um banco corporativo seguro.
- Firebase Emulator permite desenvolvimento local com Auth/Firestore/Functions; não equivale a uma solução local de produção suportada.
- Para Firebase do cliente: é possível instalar uma instância separada do aplicativo/backend com configuração própria, usando o mesmo código. Não há roteamento automático por empresa para múltiplos projetos.
- Para um banco local real, será necessário outro adaptador e backend autenticado, com transações, backups, controle de acesso e política de conflitos. Não coloque uma chave administrativa do banco do cliente no frontend.
- Storage está negado por padrão; upload de arquivos e cardápio público ainda não foram implementados.

## 8. Desenvolvimento local com Emulator Suite

Instale a versão Java exigida pelo seu Firebase CLI. Em `.env.local`, use projeto de demonstração `demo-orbita`, `VITE_DATA_ADAPTER=firebase`, chaves de teste e `VITE_USE_EMULATORS=true`. Em um terminal:

```bash
cd functions
npm install
cd ..
firebase emulators:start --only auth,firestore,functions --project demo-orbita
```

Em outro terminal, `npm run dev`. Os emuladores usam 9099/8080/5001; navegador e Firebase CLI devem usar o mesmo projectId e região. Não misture projeto real com emulador.

## 9. Organização do código

```text
src/domain/           regras puras e capacidades
src/application/      porta de dados e orquestração de sessão
src/infrastructure/   adaptadores Firebase e demonstração
src/pages/            apresentação por área
src/components/       componentes visuais compartilhados
src/locales/          textos traduzíveis
functions/src/        comandos autenticados e transações
scripts/              operação administrativa fora do navegador
tests/                testes de regras de domínio
```

Um único CSS contém Tailwind e estilos-base dos elementos. Os componentes usam utilitários Tailwind. Funções centrais têm JSDoc em português; handlers de interface são curtos e delegam comandos. A autoridade de permissões/validação é o servidor; a política do frontend serve à interface. Validações de domínio equivalentes devem continuar consistentes nos dois lados ao evoluir o sistema.

As páginas estão separadas por módulo, com exportações em `WorkspacePages.jsx`. Os adaptadores e as regras de autorização ficam fora das telas.

## 10. Validação e limites da entrega

```bash
npm test
npm run build
cd functions
npm run check
```

Consultas do frontend trazem até 100 registros recentes por coleção e leitura manual, sem listeners contínuos. Indicadores e resumo financeiro refletem **somente essa janela**, não o histórico completo. Paginação, busca no servidor e agregados consolidados são necessários antes de grande volume. Métricas em um único documento por loja também precisarão de agregação distribuída para alto volume.

Verificados nesta entrega: build de produção, onze testes de domínio/fluxo local, renderização dos oito módulos principais e teste de navegador Chromium (tema persistente, idioma, cadastro do Gabriel, troca de sessão, bloqueios do vendedor, venda pendente/aprovação, estoque e login/logout demonstrativo). Emulator Suite ainda não foi executado neste ambiente (Java 17 disponível, Java 21 exigido pelo CLI instalado).

Sem credenciais de um projeto real, não se pode afirmar que cadastro/autenticação/deploy estão validados em produção. Faça testes em projeto separado: empresa A não lê B; vendedor não altera preço nem aprova; gerente aprova; inativo perde acesso; concorrência não deixa estoque negativo; repetição do mesmo ID de venda não duplica baixa.

Esta é uma primeira versão para teste e evolução. Próximas etapas: testes integrados de regras e Functions no Emulator, App Check/controle de abuso, verificação de e-mail, paginação e relatórios completos, onboarding e convites refinados, planos configuráveis, exportação/importação, calendário/projeções completas e integração de faturamento.


## Atualização 0.2 — aparência e teste de funcionários

O sidebar inclui botão de modo claro/escuro e “Português (Brasil) · pt-BR”. O tema é persistido neste navegador; não gera escritas no Firebase. Existe somente o idioma pt-BR, sem seletor fictício de outros idiomas.

### Testar o Gabriel sem Firebase ou Blaze

1. Entre como administrador, abra Equipe e acessos e cadastre Gabriel como Vendedor, com e-mail de teste, ativo e permissões padrão. Os funcionários já cadastrados na demonstração anterior também aparecem automaticamente.
2. No sidebar, em **Testar acesso como**, selecione Gabriel. A sessão passa a usar o perfil dele: não acessa salários, financeiro, configurações nem edição de produtos sem as capacidades necessárias.
3. Venda um produto. Se a loja estiver com baixa automática, vendedor conclui e baixa. Para testar autorização, volte ao administrador e configure “Exigir capacidade de aprovação” antes da venda.
4. Volte a Gabriel e registre a venda: fica pendente sem baixar. Volte ao administrador (ou gerente com capacidade) e aprove: a baixa ocorre uma única vez.
5. “Sair” abre uma tela que permite escolher a identidade demonstrativa e entrar de novo.

Não é autenticação real: não há senha, conta Firebase, isolamento de segurança corporativo ou convite enviado. É uma sessão simulada para validar permissões e telas. Todas as identidades de teste do navegador aparecem no seletor, inclusive o administrador. Não disponibilize esse adaptador a clientes reais.

Dados locais da versão anterior são preservados pela mesma chave `orbita-demo-v1`. Para manter os dados, use o mesmo navegador e endereço (incluindo porta). Não use “Limpar demonstração”.

### Autenticação real do funcionário

No modo Firebase, o Gabriel usa a tela **Criar conta** do próprio aplicativo. O administrador depois vincula esse e-mail em Equipe e acessos. Gabriel entra normalmente com e-mail e senha e atualiza o acesso. Não é necessário cadastrar o usuário manualmente no console Firebase. Nesta versão ainda não há convite automático nem criação de senha pelo administrador.

Para testar autenticação real sem publicar Functions, use a Firebase Emulator Suite (Auth + Firestore + Functions) conforme seção 8; não é necessário Blaze para emular. A simulação local não substitui esse teste integrado.

### Região São Paulo e Blaze

Backend: `setGlobalOptions({ region: 'southamerica-east1', minInstances: 0, maxInstances: 10 })`. Frontend: `.env.example` aponta para a mesma região. Isso configura Functions em São Paulo; escolha separadamente São Paulo ao criar Firestore e futuramente o bucket Storage. Configuração de Functions não move um banco existente. As funções são `command`, `memberships` e `platformUsage`.

- Teste com demonstração local: sem Firebase e sem Blaze.
- Emulator Suite local: sem publicação de recursos pagos.
- Auth por e-mail/senha e Firestore: disponíveis no Spark dentro das cotas aplicáveis; sozinhos não executam os comandos desta aplicação.
- Functions na nuvem: **Blaze necessário**, mesmo para teste com poucos usuários. O modo real depende delas para operações de cadastro e negócio.
- Cloud Storage for Firebase: exige Blaze, inclusive para manter acesso a buckets antigos desde fevereiro de 2026. Não é utilizado por esta versão: uploads continuam bloqueados.
- Blaze não é mensalidade fixa: uso, região, deploy e serviços auxiliares podem gerar cobrança. Há franquias, mas não promessa de custo zero. Considere orçamento e alertas; alertas não bloqueiam a cobrança automaticamente.

Referências oficiais consultadas em 02/11/2026:
- https://firebase.google.com/docs/functions/get-started
- https://firebase.google.com/docs/functions/locations
- https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- https://firebase.google.com/pricing

### Instalar a atualização

Extraia preservando a estrutura de pastas. Execute `npm install` e `npm run dev` na pasta que contém `vite.config.js` e o `package.json` com nome `comercio-cloud`. O `functions/package.json` é separado e não contém script `dev`. Preserve seu `.env.local` se já configurou um.
