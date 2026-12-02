# Órbita — gestão comercial · v0.20.8

React JavaScript + Vite + Tailwind. Desenvolvimento local primeiro; integração Firebase existente permanece separada, sem deploy nesta entrega. Português (Brasil), modo claro/escuro e arquitetura em domínio, aplicação, infraestrutura e apresentação. Um único CSS com Tailwind.

## Começar localmente

Node.js 22+ e npm. Na pasta que contém `vite.config.js`:

```bash
npm install
npm run dev
```

Não precisa configurar Firebase, Blaze, Java ou emuladores para este modo. Sem `.env.local`, o adaptador inicial é local. Se já tiver configuração real, defina `VITE_DATA_ADAPTER=demo` e reinicie o Vite.

A página inicial agora é uma **Home pública** com benefícios, módulos, planos e botões **Entrar** e **Criar minha conta**. Clientes podem se cadastrar sem configurar a conta administrativa antes.

Para o operador, use **Primeiro acesso do administrador local**, no rodapé. Escolha e confirme uma **senha nova local** para `lincomdistribuidora@gmail.com` (mínimo 8 caracteres). Não existe senha padrão. Se já definiu a senha na versão anterior, use a mesma na tela Entrar. **Não use sua senha do Gmail.** O usuário local não cria conta no Firebase nem altera o e-mail ou a senha do Google.

## Atualizar da v0.2.0 sem perder os cadastros

A chave de dados continua `orbita-demo-v1`. A migração preserva produtos, funcionários, vendas e movimentos, encerra a antiga sessão sem senha e solicita a criação da senha do administrador. O UID local reservado `demo-owner` recebe o e-mail da Lincom e o papel geral; outros usuários não são promovidos por escreverem esse e-mail.

Use o mesmo navegador, origem e porta. Para funcionários antigos, abra Equipe e acessos e defina uma senha local antes do primeiro login. A lista indica **Senha local pendente**; ao editar, **Senha inicial local** é obrigatória até que exista credencial. Depois de salvar, a lista mostra **Acesso local configurado**. O UID, o salário e as permissões anteriores são preservados. “Limpar dados locais” remove também senhas e arquivos do IndexedDB.

## Home, conta do cliente, empresas e filiais

Rotas públicas por hash: `#/home`, `#/register`, `#/login` e `#/admin-setup`. Recarregar uma dessas URLs preserva a tela. Usuários com sessão ativa continuam no painel; “Sair” volta à Home.

1. Na Home, **Criar minha conta** pede nome, e-mail, senha + confirmação e nome da primeira empresa.
2. A conta recebe perfil de proprietário somente na empresa criada, sempre no plano Free. Não recebe `platformAdmin`. O e-mail do operador é reservado e não pode ser usado para cadastro público.
3. No painel, **Empresas e filiais** permite criar outra empresa ou uma filial vinculada a uma empresa/matriz própria. Uma filial não pode ser vinculada a empresa alheia.
4. Selecione a unidade no sidebar para operar nela. Produtos, estoque, funcionários, senhas e financeiro têm escopo de unidade. Não há compartilhamento automático nem transferência de estoque entre filiais nesta versão.
5. Na tela Entrar, escolha a unidade desejada. Um proprietário usa a mesma conta para suas empresas/filiais; funcionários são vinculados à unidade em que foram cadastrados.

O cadastro público está implementado no adaptador local. A integração equivalente com Firebase, verificação de e-mail, convites e políticas de grupos empresariais será uma etapa posterior.

## Equipe e identificadores de acesso

1. Em Equipe e acessos, informe nome, perfil, permissões e senha inicial.
2. E-mail, telefone e username são opcionais individualmente, mas deve existir pelo menos um identificador habilitado na loja.
3. Username: 3–32 caracteres; letras sem acento, números, ponto, hífen e sublinhado; sem distinção entre maiúsculas/minúsculas.
4. Telefone: formato internacional com `+` e código do país. Exemplo: `+5527999999999`. Espaços, parênteses, hífens e pontos são normalizados.
5. Identificadores não podem se repetir **dentro do mesmo estabelecimento**, inclusive em cadastros inativos. Outra loja pode ter o mesmo username/telefone/e-mail, com identidade e senha separadas.
6. Na edição de usuário com senha já configurada, senha vazia mantém a atual; nova senha substitui a anterior. Para cadastro antigo sem credencial, preencher a primeira senha é obrigatório. As credenciais ficam separadas do cadastro de funcionário.

Em **Configurações → Formas de acesso dos funcionários**, o proprietário habilita/desabilita e-mail, telefone e username. Pelo menos uma opção deve continuar disponível. O sistema recusa uma configuração que deixe funcionário ativo sem qualquer identificador permitido. O administrador geral mantém entrada pelo e-mail principal, independentemente da política da loja.

Na tela de entrada, o funcionário escolhe estabelecimento, tipo de identificador e informa identificador + senha. Telefone **não envia SMS**: aqui é identificador de teste com senha local. O nome de usuário não deve ser usado como credencial privilegiada por si só.

## Permissões e vendas

O perfil é uma predefinição; as capacidades são independentes. Proprietário tem todas; gerente inicia com produtos, vendas, aprovação e estoque; vendedor inicia com vendas e contatos.

- `products.write`: produtos e preços.
- `sales.create`: vendas e contatos.
- `sales.approve`: concluir venda pendente e baixar estoque.
- `stock.adjust`: entrada de mercadorias.
- `employees.manage`: salários, pendências, funcionários e permissões. Quem recebe essa capacidade pode conceder as capacidades comerciais disponíveis.
- `finance.manage`: lançamentos e caixa.
- `files.manage`: upload, listagem, download e exclusão de anexos do estabelecimento (local).

Para testar Gabriel: crie-o como vendedor e defina senha, configure aprovação na loja, saia, entre com username e registre uma venda. Ele não deve editar preço, ler salários/financeiro nem aprovar. Saia, entre como administrador e aprove a venda. Venda pendente não reserva estoque; aprovação revalida o saldo.

O seletor antigo de personas está desativado por padrão. `VITE_ENABLE_DEMO_SWITCHER=true` o reativa **somente para depuração**, permitindo trocar identidade sem senha. A função `switchDemoUser` permanece como auxiliar de testes. Isso não é um mecanismo de autenticação de produção.

## Administrador da plataforma

Menu próprio “Administração da plataforma”: lista todas as empresas locais, plano, funcionários e contadores parciais de uso. Permite criar estabelecimentos de teste. Acesso depende da identidade reservada do operador local, separado do perfil “proprietário”. Gerentes e vendedores não acessam a visão global. Toda empresa nova nasce Free.

No Firebase, o frontend usa a custom claim `platformAdmin` obtida do token do Firebase Auth. O backend já exige essa claim na visão global. **Nunca conceder o privilégio pela comparação de e-mail no navegador.** Quando integrarmos o projeto, deve-se verificar a conta `lincomdistribuidora@gmail.com`, obter seu UID e conceder a claim em ambiente administrativo confiável. O script `scripts/set-platform-admin.mjs` existente é administrativo, não é executado pelo frontend.

## Arquivos locais e futuro Storage

Menu Arquivos, com capacidade `files.manage`. Dados binários no **IndexedDB**, separados pelo par estabelecimento/ID. Dados comerciais e credenciais locais continuam no localStorage.

- PNG, JPEG, WebP, PDF e TXT.
- Até 5 MB por arquivo; até 100 arquivos e 50 MB por estabelecimento.
- Download não cria URL pública permanente; exclusão atua somente no escopo selecionado.
- Limites são da aplicação de teste; o navegador pode impor cotas menores.
- Sem sincronização entre dispositivos, backups automáticos, escaneamento antivírus ou persistência garantida após limpar o navegador.
- Não envie dados reais/sensíveis enquanto for ambiente local de demonstração.

A porta `fileService` autoriza a sessão antes de usar `localFileStore`. Firebase Storage **não é ativado nem publicado** nesta versão; regras `storage.rules` continuam negando acesso e a tela local não é oferecida no modo Firebase. A futura integração deve implementar adaptador, regras por associação/capacidade, validação de upload e ciclo de vida dos arquivos. Não basta mudar a variável de ambiente para migrar os blobs. Esta tela é de anexos genéricos; associação a produto/funcionário e galeria pública ficam para uma próxima etapa.

## Segurança e limites do desenvolvimento local

Senha nunca é salva em texto claro: Web Crypto PBKDF2/SHA-256, 210 mil iterações e sal aleatório por credencial. Requer `localhost` ou contexto HTTPS com Web Crypto. Não há servidor local autenticando requisições: o navegador armazena dados, código, sessão e credenciais. Alguém com controle do navegador pode alterá-los. É adequado para desenvolvimento e validação de fluxos, **não substitui Firebase Auth nem controles de servidor**.

Sem envio de e-mail/SMS, recuperação externa de senha, limite robusto de tentativas, MFA ou auditoria confiável neste modo. O administrador redefine senhas locais de funcionários; não há recuperação da própria senha administrativa além de limpar os dados de teste. Exportação/backup e servidor local corporativo ficam para evolução posterior.

## Produtos, estoque e financeiro existentes

Estoque em unidades-base inteiras: 3 fardos de 12 latas = 36. Venda de 1 fardo baixa 12. Preço/custo são por unidade-base, em centavos. Uma venda possui um produto nesta versão, sem carrinho multi-item. Venda recebida gera entrada liquidada; a receber exige cliente e gera entrada prevista.

Financeiro inicial: entradas/saídas, previsto/liquidado, custo fixo/variável, resumo mensal e projeção determinística por vencimento, com saldo inicial zero. Sem folha de pagamento, recorrências automáticas, feriados/sazonalidade, relatório anual consolidado, pagamento parcial, conciliação, cancelamento ou estorno. Salários são referência administrativa, sem geração automática de despesas.

## Firebase depois

O modo padrão permanece local. Não há mudança ou deploy em projetos existentes ou no repositório antigo de produção.

Quando chegar a integração: copie `.env.example` para `.env.local`, configure o projeto e use `VITE_DATA_ADAPTER=firebase`. O adaptador Firebase atual suporta e-mail/senha e exige Functions publicadas para os comandos comerciais. Username, telefone + senha, bootstrap local e arquivos locais deste PR ainda **não** possuem fluxo equivalente de autenticação/armazenamento na nuvem; no modo Firebase, o formulário de equipe permanece por e-mail. Não habilite em produção esperando suporte automático a esses novos identificadores.

Functions em São Paulo usam `southamerica-east1`. O limite padrão agora é `minInstances: 0` e `maxInstances: 2` por função, incluindo os endpoints que antes tinham limites explícitos maiores. Esse limite reduz picos, mas não é uma cota global do projeto nem um teto de faturamento: todas as instâncias ativas na região ainda compartilham a cota regional de CPU. Se ela for atingida, novas instâncias podem falhar e as chamadas podem retornar 503. Ajuste limites por função após observar o tráfego real.

### Teste local sem acessar produção

O `firebase.json` já configura Auth, Firestore, Functions e Storage Emulator. Use um ID `demo-` para impedir que o Firebase CLI opere em um projeto real. Na raiz do repositório, em dois terminais PowerShell:

```powershell
Copy-Item .env.emulator.example .env.emulator.local
npm ci
npm --prefix functions ci
firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage
```

No segundo terminal:

```powershell
npm run dev -- --mode emulator
```

O `.env.emulator.local` configura `VITE_USE_EMULATORS=true` e tem precedência sobre `.env.local`, preservando sua configuração existente. Confirme essa variável antes de usar a aplicação. Não use `VITE_USE_EMULATORS=false` com credenciais de produção durante testes. Para validar Google OAuth, push, Mercado Pago ou comportamento integrado real, crie um projeto Firebase de homologação separado, configure nele seus próprios parâmetros e segredos e selecione explicitamente esse projeto antes de publicar. Uma branch chamada `homologacao` não separa recursos se continuar usando o ID `comercio-cloud`.

Para publicar Functions, selecione primeiro o projeto de homologação correto e confira o ID exibido pelo Firebase CLI antes do deploy. Não use o comando abaixo sem substituir o ID por um projeto separado de homologação:

```bash
firebase deploy --only functions:orbita,firestore --project SEU_PROJECT_ID_DE_HOMOLOGACAO
```

Blaze é necessário para publicar Functions e usar Cloud Storage. O emulador local não exige Blaze. Informações oficiais: https://firebase.google.com/docs/functions/get-started e https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024 . Regiões, uso e serviços auxiliares afetam a cobrança; configure alertas de orçamento no projeto de homologação.

## Métricas, planos e internacionalização

Contadores de comandos/escritas são parciais e cumulativos; não equivalem à fatura Firebase, não incluem todos os serviços nem demonstram lucro. No modo local, são contadores simulados de negócio, sem consumo Firebase. Planos Premium Básico/Premium são futuros, sem checkout nem cobrança. Idioma inicial pt-BR; recursos em `src/locales/pt-BR.json`. Moedas de duas casas BRL/USD/EUR, sem conversão cambial.

Consultas do modo Firebase atual limitam-se a 100 registros recentes por coleção. Relatórios não representam o histórico completo acima desse limite. Paginação, agregados mensais e apuração de margem devem ser implementados antes de escalar.

## Estrutura e validação

`src/domain`: regras puras. `src/application`: sessão, repositório e porta de arquivos. `src/infrastructure`: Firebase, persistência local, credenciais e IndexedDB. `src/pages`: telas por módulo. `tests`: testes de domínio e fluxos. `functions/src`: backend Firebase, sem deploy automático neste PR.

```bash
npm test
npm run build
node check-render.mjs
cd functions
npm run check
```

Este PR tem 29 testes para normalização, duplicidade por loja, política de login, bloqueio de inativos, senha incorreta/redefinição, migração, cadastro público, empresas/filiais, separação de admin global, primeira senha de funcionário legado e arquivos locais. Fluxos no Chromium verificam Home desktop/mobile, cadastro sem privilégio geral, criação de empresa e filial e login do Gabriel legado após definir a senha. O modo Firebase real ainda requer testes integrados e projeto separado antes da publicação.

## Git e teste do PR

Branch `feat/acesso-local-admin-storage`, destino `main`. Não faz merge ou deploy automático. Versão proposta `0.3.0`; tag de release só depois da revisão/merge, sem mover `v0.2.0`.

```bash
git fetch origin
git switch --track origin/feat/acesso-local-admin-storage
npm install
npm run dev
```

Se já tiver essa branch local, use `git switch feat/acesso-local-admin-storage` e `git pull --ff-only` em vez de `--track`. Preserve seu `.env.local`; não comite credenciais.

## Vendas e conta do cliente (local)

Baseado na análise de `CadastrarVenda.tsx`, `VendaRepository.tsx` e histórico de clientes do sistema antigo, sem alterar o repositório em produção.

- Vendas: adicione vários produtos por unidade ou embalagem, selecione cliente e adicione um ou mais pagamentos em Pix, dinheiro, cartão de crédito ou débito. Crédito do cartão é recebimento; fiado é ausência ou insuficiência de pagamentos.
- Confira saldo atual/projetado e confirme a dívida quando existir. Para consumidor avulso, o recebido precisa ser exatamente o total (informe dinheiro líquido após troco).
- Clientes → Extrato: compras, total recebido, débito, crédito disponível e movimentações com saldo acumulado. Registre recebimentos parciais ou totais com permissão `finance.manage`. O excedente vira crédito e é usado automaticamente na próxima compra.
- Recebimentos/créditos abatem dívidas da mais antiga para a mais recente. Ajustes justificados de débito/crédito não movimentam caixa. Venda pendente de aprovação não movimenta estoque, caixa ou conta do cliente até ser aprovada.
- Financeiro separa recebido de saldo a receber, evitando contar crédito reaproveitado como nova receita. Recebíveis de vendas são baixados pelo extrato, com a forma de pagamento registrada.
- Valores monetários em centavos; eventos de extrato preservados. O legado local `payment: credit` continua sendo a receber; nunca é convertido em cartão de crédito.

O novo fluxo comercial está habilitado no adaptador local. Operações de venda/aprovação/conta no adaptador Firebase são bloqueadas até integrar o backend equivalente. Não há processamento bancário, taxas ou conciliação de cartões. Cancelamento, alteração dos itens já lançados e importação dos dados de produção ainda não fazem parte deste fluxo. A importação será mapeada e conferida após a validação funcional.

### Detalhes e continuidade de compras

Em Clientes, **Nova venda** abre o lançamento com o cliente selecionado. No extrato, **Movimentações de débito e crédito** mostra o saldo acumulado; **Compras realizadas** lista as vendas e oferece **Ver compra**. O mesmo detalhe pode ser aberto em Vendas.

O detalhe mostra itens, preços registrados, pagamentos e saldo a receber. Permite acrescentar produtos pelo preço atual, com confirmação e baixa de estoque; itens e eventos anteriores são preservados. Com política de aprovação, apenas quem possui `sales.approve` pode complementar compra concluída. Sem essa política, exige `sales.create`. O complemento requer cliente vinculado e entra na conta do cliente. Não é possível complementar uma venda pendente.

Recebimentos pelo detalhe exigem `finance.manage` e priorizam a compra selecionada; o excedente abate outras dívidas e depois vira crédito. Recebimentos gerais pelo extrato continuam abatendo a dívida mais antiga. O atalho **Nova venda** também está no detalhe e no extrato. Troca de loja ou usuário limpa o contexto de navegação.

### Fluxo de vendas simplificado

A interface comercial mostra uma tarefa por vez:

1. **Vendas realizadas**: busca e filtro por situação, botão Nova venda e Abrir venda. A receber e Quitada indicam o saldo financeiro; aprovação pendente continua separada.
2. **Nova venda**: Cliente e produtos → Pagamento → Conferência. Somente Confirmar e registrar venda grava a operação. O campo de pagamento preenchido precisa ser adicionado antes de seguir.
3. **Rascunho**: mantido em sessionStorage, por estabelecimento e usuário, na aba do navegador. Salvar rascunho e sair permite retomar após navegar ou recarregar. Descartar exige confirmação. Fechar a aba encerra esse armazenamento temporário; não é uma venda persistida nem compartilhada.
4. **Detalhe**: substitui a lista e começa em consulta. Receber pagamento, Acrescentar produtos e Aprovar abrem tarefas separadas com conferência antes da gravação. Voltar da conferência não grava.
5. **Clientes**: lista, cadastro e conta em modos separados. Compras realizadas e Movimentações de débito e crédito ficam em abas. Recebimento e ajuste de saldo também têm conferência; ajuste fica em Outras opções da conta.

O rascunho usa os preços atuais do catálogo na conferência. O backend/adaptador local continua validando estoque, preços e permissões na gravação. Não houve alteração nos dados existentes.

### Cabeçalho e retorno

O cabeçalho permanece visível ao rolar a página, com **Voltar**, identidade da sessão e atualização. O retorno usa a tarefa mais específica: conferência → formulário → detalhe → lista/conta; na criação de venda, volta uma etapa e mantém o rascunho. Nas listas, volta ao módulo anterior; na visão geral inicial fica desabilitado. Trocar usuário ou estabelecimento limpa esse histórico. O botão não depende do histórico externo do navegador.

A saudação usa o primeiro nome da sessão (ou perfil do membro/identificador disponível) e o horário local do navegador: Bom dia entre 05h e 11h59, Boa tarde entre 12h e 17h59, Boa noite entre 18h e 04h59. Atualiza a cada minuto e ao retornar à aba. O identificador da conta fica abaixo do nome, ao lado de atualizar. Textos preparados na tradução pt-BR.

## Planos comerciais iniciais (teste local)

| Plano | Mensalidade | Empresas/filiais | Funcionários ativos na conta | Financeiro |
| --- | --- | --- | --- | --- |
| Free | R$ 0,00 | Limites a definir; acesso de testes preservado | A definir | Resumo, entradas/saídas, pendências e gráfico básico |
| Básico | R$ 49,90 | 1 | 1 | Financeiro + gráficos diários e anuais |
| Profissional | R$ 99,90 | 2 | 10 no total | Financeiro + gráficos diários e anuais |
| Premium IA | R$ 149,90 | 2 (provisório, herda Profissional) | 10 (provisório) | Gráficos + assistente IA/voz planejado |

Vendas, produtos e clientes não têm teto de quantidade no catálogo atual. A assinatura pertence ao proprietário e cobre suas unidades: cada empresa/filial conta como unidade e o proprietário não ocupa vaga de funcionário. Funcionário inativo não ocupa vaga; reativação volta a validar capacidade. Identidades ativas são contadas uma vez pelo UID em toda a conta. Regras atuais de segurança, estoque e tamanho de cada operação continuam valendo.

Administração da plataforma → Planos da plataforma permite **Aplicar plano de teste** a uma conta selecionando uma de suas unidades. Isso não cobra, não cria assinatura real e não aceita alterações por proprietários/funcionários. Troca para plano com capacidade inferior à utilização é recusada sem apagar registros. O recurso de alteração de plano fica bloqueado no adaptador Firebase até integração com cobrança e backend.

Premium IA ainda não executa comandos ou reconhecimento de voz. A proposta é preparar vendas/produtos por voz, vincular a operação à identidade autenticada, verificar permissões e confirmar antes de gravar. Reconhecimento/verificação de voz por usuário, proteção dos dados de voz, provedor de IA, custos/cotas e cobrança dependem de implementação e validação futuras. Não se coleta áudio ou biometria nesta versão.

O financeiro Free mostra comparação de recebidos/pagos e pendências. Nos pagos há série diária do mês ou mensal do ano, filtro por entrada/saída/saldo e tabela acessível. O saldo acumulado parte de zero no período selecionado e não representa saldo bancário; valores previstos não são contados como realizados.

## Estoque mínimo, relatórios e migração

Produtos têm mínimo em unidades-base e alertas na visão geral/estoque. Relatórios de inventário, reposição e vendas por mercadoria exportam CSV por empresa. A importação local de produtos/clientes tem permissão específica, prévia, validação e prevenção de duplicação.

Consulte [o roteiro de migração](docs/MIGRACAO_LEGADO.md) para exportar as coleções do Firebase antigo e importar na empresa escolhida. O exportador é somente leitura e exige credenciais locais autorizadas; o proprietário já confirmou a importação dos dados reais no seu navegador local.

### Importar a única empresa antiga

Em **Backup e restauração → Restaurar backup**, a empresa/filial selecionada recebe produtos, clientes e vendas no mesmo fluxo. O exportador atualizado inclui `vendas`; gere um novo arquivo `exports/empresa-completa.json` a partir de `distribuidora-play-boy`. Vendas são histórico consultável sem reaplicar estoque/caixa/dívida: saldos atuais dos cadastros são a referência inicial. Fornecedores e equipe ficam fora. Veja o roteiro atualizado de migração.

## Backup e restauração

Módulo exclusivo do dono da unidade, com JSON restaurável, CSV normalizado em ZIP e ZIP seletivo de JSON/CSV/mídias. Anexos são arquivos binários separados, sem base64. A restauração exige prévia e confirmação pelo nome da unidade, substitui dados operacionais sem importar credenciais/plano e requer novas senhas para funcionários restaurados. Produtos/clientes/fornecedores podem ser excluídos ou arquivados com histórico preservado. Veja [Backup e restauração](docs/BACKUP_RESTAURACAO.md) para formatos, limites, etapas e recuperação local.

## Exportação temporária do sistema antigo

Tela **Exportar sistema antigo** preservada, mas oculta do sidebar por padrão. Em manutenção futura, o dono pode reexibi-la no Vite local com `VITE_ENABLE_LEGACY_EXPORT=true` e `VITE_SHOW_LEGACY_EXPORT_MENU=true`. Configuração web separada em `VITE_LEGACY_FIREBASE_*`, login antigo digitado na tela e conexão somente leitura com `distribuidora-play-boy`. Exporta produtos/clientes/vendas no JSON do importador sem precisar de gcloud. Veja [configuração e uso](docs/EXPORTACAO_TEMPORARIA.md). Senhas e chaves administrativas não devem ser colocadas em VITE_*; a tela fica desabilitada por padrão e no build de produção.
