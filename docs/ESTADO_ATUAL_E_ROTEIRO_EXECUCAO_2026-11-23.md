# Órbita — inventário histórico de 23/11/2026

> **Documento arquivado:** este retrato descreve o repositório e as decisões em 23/11/2026 e não deve ser usado como estado atual. Consulte [o inventário revisado em 30/11/2026](ESTADO_ATUAL_E_ROTEIRO_EXECUCAO_2026-11-30.md) antes de testar ou implantar.

**Data de referência histórica:** 23/11/2026 (horário de Brasília).  
**Repositório:** `lincomdistribuidora/comercio-cloud`  
**Branch original:** `feat/mercadopago-sponsor-pix-v0.15.0` (já substituída por `main`/`homologacao`).  
**Objetivo:** separar claramente o que existe no código, o que foi solicitado/decidido, o que ainda depende de configuração externa e o que precisa passar por teste.

> **Critério de leitura:** “Implementado no código” não significa “validado em produção”. Recursos que dependem de credenciais, deploy, webhook, dados reais ou validação do usuário aparecem como pendentes de validação.

---

## 1. Resumo executivo

O Órbita é uma plataforma SaaS multiempresa para gestão de pequenos negócios, com módulos habilitados conforme o segmento da empresa. O sistema possui autenticação, isolamento por estabelecimento, permissões, módulos operacionais, páginas públicas, integrações e rotinas administrativas.

O trabalho de 23/11/2026 também avançou em:
- governança de planos, inadimplência, cancelamento e medição de consumo;
- programa de parceiros, indicações, comissões e simulações;
- base administrativa para roteamento financeiro e auditoria;
- preparação da página pública de patrocínio;
- melhoria de acessibilidade, temas e carregamento sob demanda;
- atualização de dependências e verificações de segurança.

**Situação financeira:** antes desta entrega, o repositório tinha regras de domínio, ledger/simuladores, rotinas de ciclo e uma tela de patrocínio que encaminhava o usuário ao WhatsApp. Isso não constituía integração de cobrança real. Nesta branch, o WhatsApp foi removido da página de patrocínio e foi adicionada a primeira implementação de criação de Pix no Mercado Pago, QR Code, consulta de status e webhook. Ainda falta configurar credenciais reais, implantar as funções e validar o recebimento efetivo.

---

## 2. Arquitetura e ambiente

### 2.1 Aplicação
- Frontend React com Vite.
- Firebase Authentication, Cloud Firestore, Cloud Functions e Cloud Storage.
- Functions em Node.js 22, região `southamerica-east1`, codebase `orbita`.
- Aplicação configurada para usar Firebase real quando `VITE_DATA_ADAPTER=firebase`.
- A configuração desejada para testes do projeto é `VITE_USE_EMULATORS=false`; não iniciar Firebase Emulator nesse fluxo.
- Hospedagem de homologação conhecida: Render, `https://comercio-cloud.onrender.com`.

### 2.2 Projeto Firebase de testes
- Projeto: `comercio-cloud`.
- Project number: `131317011899`.
- Região: `southamerica-east1`.
- Bucket: `gs://comercio-cloud.firebasestorage.app`.
- O usuário informou que esse projeto não contém clientes reais ativos e autorizou testes de infraestrutura nele, ciente de custos. Os clientes reais ficam em outro projeto.

### 2.3 Segurança operacional
- Segredos de servidor devem ficar no Firebase Secret Manager.
- Nunca inserir Access Token, segredo de webhook, chave privada ou credenciais em `VITE_*`, frontend, Git, issue ou conversa.
- O frontend nunca deve receber credenciais do Mercado Pago.
- A autorização visual no React não substitui validação de autorização nas Functions.
- Alterações devem ser feitas em branch; o usuário executa testes locais e abre PR manualmente.
- Não fazer merge, PR ou deploy automaticamente sem solicitação específica.

---

## 3. Contas, empresas e acesso

### Implementado no código
- Autenticação Firebase e entrada na aplicação.
- Cadastro/onboarding de empresa com nome, segmento, módulos e sugestões iniciais para o site.
- Associação de usuários a estabelecimentos e seleção de contexto de trabalho.
- Papéis e permissões por membro, com validação também no backend.
- Proprietário pode gerenciar seus estabelecimentos e configurações autorizadas.
- Administração da plataforma com allowlist de e-mails verificados no backend.
- Gerenciamento/arquivamento de estabelecimentos e limites administrativos.
- Proteções de isolamento por tenant em operações de dados.

### Decisões e pendências
- Manter a criação e edição de estabelecimentos clara e com feedback de sucesso.
- Somente segmentos e módulos efetivamente disponíveis devem aparecer como ativos.
- Validar em produção o fluxo de contas com mais de um estabelecimento e a autorização de cada papel.
- Rever periodicamente regras de Firestore e Storage junto com cada alteração de acesso.

---

## 4. Segmentos e módulos operacionais

### Segmentos ativos previstos no catálogo atual
- Distribuidora.
- Restaurante.
- Lanchonete.
- Tabacaria.
- Vendedor independente.
- Imobiliária.
- Corretor(a).
- Construtora.

Os demais segmentos discutidos (por exemplo mercado, padaria, açougue, barbearia, salão, advocacia, engenharia, farmácia, clínica e petshop) não devem ser apresentados como plenamente disponíveis enquanto não tiverem módulos e testes específicos concluídos.

### Módulos presentes no produto
- Visão geral.
- Produtos.
- Vendas.
- Estoque.
- Clientes.
- Fornecedores.
- Equipe.
- Financeiro.
- Relatórios.
- Site público e configurações do site.
- Cardápios.
- Vale/benefícios de funcionários.
- Gestão de imóveis.
- Qualidade.
- Backup e restauração.
- Arquivos em ambientes compatíveis.
- Administração da plataforma.
- Medição/relatório de consumo.
- Página de suporte e callable de abertura/registro de chamados.

### Regras de compatibilidade por segmento
- Corretor(a) e Imobiliária não devem receber módulos de distribuidora por padrão.
- Estoque para corretor(a) é opcional e só deve aparecer se habilitado.
- Construtora pode utilizar estoque e gestão de imóveis.
- Os módulos devem respeitar o segmento e as permissões do usuário.

### Pendente
- Concluir a matriz de disponibilidade para todos os segmentos ainda não ativos.
- Validar cada combinação segmento/módulo em testes automatizados e interface.
- Definir preços individuais por módulo no painel administrativo quando o catálogo comercial estiver pronto. A regra atual mantém módulos abertos; não se deve bloquear o acesso apenas porque existe um campo de preço configurável.

---

## 5. Operação comercial

### Recursos existentes
- Cadastro e gestão de produtos.
- Registro de vendas e detalhes de itens.
- Controle de estoque e regras para venda com estoque.
- Clientes e fornecedores.
- Compras/entradas e relatórios operacionais.
- Financeiro com despesas e custos.
- Equipe e permissões.
- Cardápios e páginas públicas para segmentos compatíveis.
- Exportação/importação legada em fluxo restrito de manutenção.
- Backup e restauração.
- Vale/benefícios de funcionários, conforme permissões e regras.

### Pendente de validação
- Percorrer cada fluxo com contas de proprietário e funcionário.
- Validar consistência de estoque, vendas, estornos internos e relatórios com dados de produção de teste.
- Confirmar que os campos, alertas e mensagens funcionam em todos os temas e tamanhos de tela.

---

## 6. Segmento imobiliário

### Implementado no código
- Isolamento dos módulos imobiliários dos módulos de distribuidora.
- Gestão de imóveis e fluxo de captação.
- Campos e filtros para imóveis disponíveis.
- Suporte a localização/endereço e mapas.
- Wizard de cadastro/captação e salvamento de rascunho.
- Upload de mídia com limite ampliado em relação ao limite anterior.
- CRM/relacionamento com clientes e conversas.
- Página pública de imóveis e chamada de interesse.
- Integração de mensagem de interesse com WhatsApp no fluxo imobiliário (não confundir com a página de patrocínio, da qual o WhatsApp foi removido).

### Pendente
- Testar em aparelhos Android e iOS a geolocalização, CEP, mapas e upload.
- Validar permissões de equipe/corretores, anexos e estados do funil.
- Validar navegação por âncoras e links públicos após publicação.
- Confirmar o comportamento de cada segmento imobiliário sem módulos incompatíveis.

---

## 7. Qualidade e acessibilidade

### Qualidade
- Módulo de Qualidade baseado em conceitos da ISO 9001:2015.
- O módulo deve estar disponível para os clientes e ser adaptável a segmentos distintos.
- Estrutura para missão, visão, valores, processos, indicadores e registros.
- Não equivale a certificação ISO nem substitui auditoria ou consultoria técnica.

### Acessibilidade e temas
- Temas claro/escuro e personalização visual.
- Perfis de visão de cores/daltonismo e ajustes para contraste/legibilidade.
- Ajustes recentes em seletores e campos para preservar a legibilidade em temas.
- Preferir semântica, foco visível, rótulos e mensagens acessíveis.

### Pendente
- Validar contraste e legibilidade de todos os campos em cada tema e perfil de visão de cores.
- Fazer teste de teclado e leitor de tela nos principais fluxos.
- Evitar que cores sejam o único indicador de status.

---

## 8. Site público, Instagram e arquivos

### Recursos existentes
- Site público por empresa, identidade visual e logotipo.
- Configurações de conteúdo e sugestões iniciais de texto.
- Cardápios públicos em segmentos compatíveis.
- Conexão de Instagram empresarial via fluxo de autorização Meta, com funções de servidor.
- Upload e leitura de arquivos conforme permissões.
- Storage com regras de acesso e configuração CORS já trabalhadas.
- Páginas públicas de descoberta de segmentos e programa de parceiros.

### Pendente
- Validar credenciais Meta, URLs de callback, permissões e tokens no ambiente final.
- Validar logotipo isolado por tenant, incluindo contas que não são suporte.
- Confirmar publicação e navegação de todas as páginas públicas no Render.

---

## 9. Programa de parceiros e indicações

### Regras de negócio acordadas
- O parceiro indica clientes e acompanha indicações.
- Comissão do parceiro: **50% da receita líquida elegível** do cliente indicado, conforme regras de conciliação.
- Ranking: primeira metade dos parceiros recebe peso 2; segunda metade recebe peso 1.
- O modelo antigo de percentuais fixos de 5%, 10%, 15% e 20% foi descontinuado.
- A calculadora/simulador considera 10 parceiros e cenários de classificação, com reserva de bônus de 20% por 12 meses conforme a simulação acordada.
- Comissão, assinatura mensal do parceiro e patrocínio são relações financeiras distintas.

### Recursos existentes
- Portal e landing page de parceiros.
- Cadastro/entrada de parceiro e código de indicação.
- Registro/ledger de parceiros e indicações.
- Dados de recebimento Pix de parceiro com proteção/criptografia no backend e chave de criptografia em Secret Manager.
- Laboratório local de simulação de comissões e eventos.
- Base administrativa para configuração e auditoria de roteamento financeiro.

### Pendente
- Confirmar se o segredo `PARTNER_DATA_ENCRYPTION_KEY` já foi criado no Secret Manager do projeto correto e se a função que o utiliza foi implantada.
- Testar indicação real de uma conta para outra, sem duplicidade e com atribuição correta.
- Confirmar a regra de elegibilidade e a base líquida após tarifa, estorno e chargeback.
- Implementar e validar repasse efetivo ao parceiro; o ledger não transfere dinheiro sozinho.
- Concluir OAuth/marketplace split somente após verificar elegibilidade e requisitos da conta Mercado Pago.
- Validar ranking e distribuição com dados reais controlados.

---

## 10. Patrocínio Órbita

### Valores definidos
- R$ 100,00.
- R$ 1.000,00.
- R$ 2.000,00.
- R$ 3.000,00.
- R$ 1,00 exclusivamente como teste controlado da transação real, sem ser divulgado como cota pública nem gerar benefício adicional.

### Estado anterior
A página `SponsorPage` já existia em uma branch e era acessível pela rota `/#/patrocinador`, mas os botões abriam o WhatsApp. Não havia checkout, QR Code ou confirmação automática do Mercado Pago. Por isso, o usuário não conseguia concluir o teste de pagamento diretamente na página.

### Alterações desta branch
- Removidos os links e botões de WhatsApp da página de patrocínio.
- Botões agora solicitam criação de Pix pelo backend Mercado Pago.
- Adicionado QR Code, código Pix copia-e-cola e link do ticket quando retornados pela API.
- Adicionada consulta do status do pagamento.
- Adicionado backend `createSponsorPix`, `getSponsorPaymentStatus` e `sponsorPaymentWebhook`.
- Criação de pagamento vinculada à conta autenticada e e-mail verificado.
- Valores permitidos no backend são uma lista fechada; não confiar em valor enviado livremente pelo navegador.
- Registro de pagamentos em `sponsorPayments`.
- Webhook consulta o pagamento diretamente na API Mercado Pago e valida valor/moeda/referência antes de atualizar o status.
- A página apresenta instruções de configuração da conta e dos segredos quando a integração ainda não está pronta.

### Ainda não validado
- Conta Mercado Pago empresarial da Órbita criada e validada.
- Aplicação de desenvolvedor Mercado Pago configurada.
- Access Token de produção e segredo de assinatura de webhook cadastrados no Firebase Secret Manager.
- Deploy das três funções novas.
- URL de webhook cadastrada no painel do Mercado Pago.
- Geração do QR Code com credenciais reais.
- Pagamento de R$ 1,00 concluído em banco do pagador.
- Webhook recebido e validado.
- Status aprovado salvo no Firestore e valor efetivamente identificado no saldo/atividade da conta Mercado Pago Órbita.

**Atenção:** esta implementação de patrocínio é Pix avulso. Não implementa, por si só, assinatura recorrente nem ativação de parceiro ou plano de cliente.

---

## 11. Cobrança de planos, inadimplência e cancelamento

### Regras de negócio acordadas
- Pix normal ou agendado: cobrança única; ativa somente após confirmação; um ciclo de acesso; sem renovação automática.
- Pix Automático: recorrência mensal somente se a API e a conta Mercado Pago permitirem e o cliente autorizar.
- Cartão Visa/Mastercard: recorrência mensal, com cancelamento a qualquer momento.
- Boleto: acesso somente após liquidação/compensação.
- QR Code, checkout criado ou pagamento pendente não significam pagamento recebido.
- Pagamento avulso concede o período contratado, não acesso permanente.
- Cliente pode cancelar a qualquer momento, sem multa de cancelamento; acesso permanece até o final do período já pago, quando aplicável, e novas cobranças devem parar.
- Inadimplência de três meses completos leva ao cancelamento automático, conforme ciclo mensal definido.
- O sistema deve medir consumo operacional inclusive quando o cliente ainda não pagou, para análise de custos.

### Recursos existentes no código
- Domínio de ciclo de cobrança e estados de assinatura.
- Plano interno de parceiro Teste previsto para R$ 1,00, com um dia de validade e três dias de tolerância após o início confirmado; a rotina de verificação é diária. A ativação real desse plano depende de vincular o evento aprovado do pagamento à ativação do parceiro.
- Cancelamento solicitado pelo proprietário com registro do período de acesso restante.
- Rotina `billingCycle` agendada para o dia 1 de cada mês às 02:00, fuso `America/Sao_Paulo`.
- Rotina `partnerTestTrialCycle` agendada diariamente às 03:00, fuso `America/Sao_Paulo`.
- Rotina de avaliação de consumo mensal e gravação de avaliações/estimativas.
- Administração de planos comerciais e preços configuráveis.
- Simulador local de ciclo de cobrança, métodos, eventos, recorrência, falhas e estornos.
- Simulação de ativação de parceiro de teste restrita ao Firebase Emulator; não equivale a pagamento real.

### Pendente
- Ligar o pagamento real aprovado de R$ 1,00 ao início do plano interno Teste do parceiro. A página de patrocínio e o plano Teste são fluxos distintos nesta versão; pagar o patrocínio de R$ 1,00 não ativa automaticamente o cadastro de parceiro.
- Implementar o checkout real de planos.
- Implementar webhooks e conciliação real para Pix, Pix Automático, cartão e boleto.
- Implementar renovação recorrente de cartão e autorização de Pix Automático.
- Implementar cancelamento de recorrência no provedor e reconciliar estado local.
- Implementar política de retry, chargeback, estorno e reembolso.
- Garantir idempotência em todos os eventos e impedir extensão duplicada.
- Validar as rotinas no Cloud Scheduler após deploy.
- Configurar e revisar tarifas e custos reais do provedor.

---

## 12. Recebimentos, split e conciliação

### Já existe
- Configuração administrativa de recebimento centralizado ou intenção de split automático.
- Contingência definida para manter recebimento centralizado na conta Órbita quando split não estiver disponível.
- Auditoria de alterações de configuração de roteamento.
- Ledger/simuladores para receita líquida, comissão, reserva e operação.

### Ainda não existe como operação financeira validada
- OAuth Mercado Pago de contas recebedoras.
- Split automático real em produção.
- Transferências/repasses automáticos.
- Conciliação completa entre cobrança, tarifa, comissão, reserva, estorno e saldo bancário.
- Rotina de recuperação/reprocessamento de webhook com painel operacional.
- Relatório contábil/fiscal definitivo.

Não selecionar “split automático” no painel como se isso ativasse transferências: a seleção administrativa não substitui OAuth, habilitação da conta e implementação do fluxo no provedor.

---

## 13. Custos e observabilidade

### Já existe
- Instrumentação parcial de consumo por tenant para chamadas, leituras/escritas, bytes e chamadas externas contempladas.
- Estimativa por tabela de preços configurada e avaliação mensal.
- Tela/área administrativa para consulta de consumo.
- Registro de auditoria para algumas ações administrativas e financeiras.

### Limitações
- A estimativa interna não substitui a fatura oficial do Google Cloud/Firebase.
- Alguns custos podem não estar instrumentados ou ter atraso de contabilização.
- Tarifas do Mercado Pago precisam ser obtidas da transação real; não devem ser digitadas pelo cliente.
- O painel de custos não deve afirmar precisão contábil se os dados forem parciais.

### Pendente
- Comparar as estimativas com Billing Reports do Google Cloud.
- Configurar exportação de faturamento quando aplicável.
- Instrumentar funções e operações ainda não cobertas.
- Exibir claramente estimado, parcial, pendente de preço e faturado.

---

## 14. Segurança, dependências e desempenho

### Feito/registrado nas branches de trabalho
- Atualização do i18next para versão corrigida do alerta de segurança.
- Auditorias npm reportadas pelo usuário com zero vulnerabilidades na última verificação.
- Correção de erro JSX no módulo de Qualidade.
- Carregamento sob demanda de páginas do workspace e páginas públicas.
- Redução significativa do bundle principal em comparação com a versão anterior.
- O aviso de chunks maiores que 500 kB ainda precisa ser avaliado pelo resultado do build mais recente; não deve ser escondido aumentando o limite.

### Pendente
- Rodar novamente build e testes depois de integrar a página e funções de pagamento.
- Confirmar que a função webhook só aceita assinatura válida.
- Revisar regras de acesso à coleção `sponsorPayments`; escrita deve permanecer no backend.
- Revisar limites, rate limit e proteção contra criação abusiva de cobranças.
- Revisar logs para que tokens, QR sensível ou dados pessoais não sejam expostos.

---

## 15. Ordem recomendada de validação local

Executar na branch `feat/mercadopago-sponsor-pix-v0.15.0`, mantendo o adaptador Firebase e emuladores desativados conforme a configuração do projeto.

1. Conferir branch e alterações locais.
2. Atualizar a branch com `git pull --ff-only`.
3. Instalar dependências apenas se necessário.
4. Executar `npm test`.
5. Executar `npm --prefix functions test`.
6. Executar `npm --prefix functions run check`.
7. Executar `npm run build`.
8. Abrir a aplicação local conectada ao Firebase de testes e conferir `/#/patrocinador`.
9. Confirmar que nenhum botão abre WhatsApp.
10. Sem credenciais Mercado Pago, confirmar que a tela explica a configuração necessária e não simula sucesso.
11. Após configurar segredos e implantar as Functions, testar QR Code com uma conta autenticada.
12. Confirmar webhook, consulta de status e conciliação antes de considerar o pagamento concluído.

---

## 16. Deploy e configuração Mercado Pago — quando os testes locais passarem

### 16.1 Criar/validar conta e aplicação
1. Criar/acessar a conta Mercado Pago da operação Órbita usando os dados empresariais do CNPJ/MEI.
2. Concluir validação de identidade/empresa, dados bancários e habilitação para receber pagamentos.
3. Acessar o painel de desenvolvedores do Mercado Pago e criar uma aplicação para Órbita.
4. Para a primeira validação, usar as **credenciais de teste** (Access Token com prefixo `TEST-`). A implementação atual usa a API legada de pagamentos `/v1/payments`.
5. Configurar a URL de teste do Webhook e selecionar **Pagamentos (legacy)**; obter a chave/segredo de assinatura correspondente ao ambiente de teste. Não selecionar `Order (Mercado Pago)` nesta versão.
6. Não usar credenciais de teste se a intenção for que o R$ 1,00 seja realmente recebido.

### 16.2 Guardar credenciais no Firebase Secret Manager
Na raiz do projeto, executar e colar os valores somente no prompt do terminal:

```powershell
firebase functions:secrets:set MP_ACCESS_TOKEN --project comercio-cloud
firebase functions:secrets:set MP_WEBHOOK_SECRET --project comercio-cloud
```

Nunca compartilhar esses valores no chat ou em arquivos versionados. O servidor seleciona o Access Token pelo secret do ambiente escolhido; o prefixo `APP_USR-` pode aparecer tanto em credenciais de teste quanto de produção. Public Key não serve como Access Token.

### 16.3 Implantar apenas as funções de patrocínio
Após os testes e a confirmação do projeto selecionado:

```powershell
firebase deploy --only functions:orbita:createSponsorPix,functions:orbita:getSponsorPaymentStatus,functions:orbita:sponsorPaymentWebhook --project comercio-cloud
```

A URL esperada para webhook nesta configuração é:

`https://southamerica-east1-comercio-cloud.cloudfunctions.net/sponsorPaymentWebhook`

Cadastrar a URL no painel de Webhooks do Mercado Pago e selecionar eventos de pagamento. Se o painel do Mercado Pago apresentar URL ou segredo diferentes, usar os dados efetivamente fornecidos pelo painel e validar a URL publicada antes de habilitar cobranças.

### 16.4 Verificações antes de pagar
- Confirmar que as três funções aparecem como implantadas e sem erro.
- Na primeira rodada, confirmar que o secret `MP_ACCESS_TOKEN_TEST` contém o Access Token de testes da aplicação correta; não inferir o ambiente pelo prefixo.
- Confirmar que a URL de teste do webhook e o evento `Pagamentos (legacy)` estão ativos.
- Antes de cobrar dinheiro real, selecionar produção e confirmar que os secrets `MP_ACCESS_TOKEN_PROD` e `MP_WEBHOOK_SECRET_PROD` pertencem à aplicação/ambiente de produção.
- Confirmar que a conta pagadora é diferente ou está apta a realizar o pagamento.
- Gerar o QR Code de R$ 1,00 pela página.
- Pagar pelo aplicativo do banco escolhido.
- Aguardar status aprovado e verificar a transação na conta Mercado Pago da Órbita.
- Guardar o ID da transação e comparar com o registro `sponsorPayments`.

---

## 17. Critérios de aceite do pagamento de teste

O teste não será considerado concluído até que todos os itens abaixo sejam verdadeiros:

- [ ] A página de patrocínio abre para uma conta de cliente autenticada.
- [ ] A página não apresenta WhatsApp nem redireciona para conversa.
- [ ] O botão de R$ 1,00 chama o backend.
- [ ] O backend cria uma cobrança Pix real no Mercado Pago.
- [ ] A tela exibe QR Code e Pix copia-e-cola retornados pelo Mercado Pago.
- [ ] O pagamento é feito no aplicativo de um banco/carteira escolhido pelo pagador.
- [ ] O Mercado Pago recebe o pagamento e muda o status para aprovado.
- [ ] O webhook é recebido e sua assinatura é validada.
- [ ] A referência, o valor de R$ 1,00 e a moeda BRL são conferidos no servidor.
- [ ] O Firestore registra o pagamento aprovado uma única vez.
- [ ] A conta Mercado Pago da Órbita mostra o crédito/transação de R$ 1,00 (considerando a tarifa do provedor no saldo líquido).
- [ ] O usuário consegue consultar o status aprovado pela página.

**Este é deliberadamente o último item do roteiro:** transação real de R$ 1,00, confirmada e conciliada na conta Mercado Pago da Órbita.

---

## 18. Próximos marcos após o teste de R$ 1,00

1. Testar o cadastro de parceiro e o convite/indicação de outro usuário.
2. Confirmar atribuição do código e vínculo do indicado.
3. Validar cálculo de 50% da receita líquida e ranking por peso 2/1.
4. Implementar e testar repasses de comissão.
5. Implementar checkout e recorrência de planos (cartão e Pix Automático quando suportados).
6. Implementar boleto e confirmação de liquidação.
7. Implementar cancelamento de recorrência no provedor e assegurar que o cliente possa cancelar a qualquer momento.
8. Validar inadimplência, tolerância, bloqueio de acesso e rotinas automáticas.
9. Fazer conciliação, estorno, reembolso e tratamento de chargeback.
10. Ampliar instrumentação e comparar custo estimado com faturamento oficial.

---

## 19. Histórico de alterações desta entrega

- Branch criada a partir de `feat/sponsor-page-v0.14.1`, que já continha a rota pública `/#/patrocinador`.
- `src/pages/SponsorPage.jsx`: substituídos links WhatsApp por geração de Pix Mercado Pago, exibição de QR Code, copia-e-cola e consulta de status; guia orienta primeiro o ambiente de teste e o evento `Pagamentos (legacy)`.
- `functions/src/sponsorPayments.js`: backend Pix, tokens selecionados por secrets separados (sem inferência de ambiente pelo prefixo), chave de idempotência UUID e validação estrita da assinatura do webhook.
- `functions/src/index.js`: exportadas as novas funções.
- Nenhuma transação real foi criada por esta alteração.
- Nenhum deploy, merge ou PR foi executado nesta entrega.
- A implementação ainda precisa passar pelos testes locais e pela revisão do usuário antes de publicação.



## Atualização — ambientes separados de patrocínio Mercado Pago (v0.15.2)

A implementação mantém credenciais independentes para cada ambiente:
- `MP_ACCESS_TOKEN_TEST` e `MP_WEBHOOK_SECRET_TEST`.
- `MP_ACCESS_TOKEN_PROD` e `MP_WEBHOOK_SECRET_PROD`.

A seleção é persistida no documento `platformSettings/sponsorPayments` e alterada pela tela de patrocínio somente por usuário operador da plataforma. O padrão inicial é **testes**, por segurança. A mudança para produção exige confirmação explícita e afeta apenas novos pagamentos; cada registro guarda o ambiente de origem. O webhook tenta validar a assinatura com os pares de credenciais dos dois ambientes e consulta o pagamento com o Access Token correspondente. O prefixo do Access Token não identifica o ambiente: o backend usa o secret separado de cada ambiente e aceita `APP_USR-` nos dois quando o formato é válido.

Para configurar, cadastrar cada secret no Firebase Secret Manager e implantar as funções `createSponsorPix`, `getSponsorPaymentStatus`, `sponsorPaymentWebhook`, `getSponsorPaymentConfig` e `setSponsorPaymentEnvironment`.

**Bloqueio de integração ainda pendente:** o código atual continua usando a API legada `/v1/payments`. A aplicação criada pelo usuário foi configurada como API de Orders. Antes de liberar cobrança, confirmar a compatibilidade da aplicação ou migrar criação, consulta e webhook para Orders. Não realizar cobrança real enquanto esse ponto não estiver resolvido.
