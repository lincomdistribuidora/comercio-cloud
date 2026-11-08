# Órbita / Comércio Cloud — inventário funcional e técnico

> **Documento de auditoria do código, não certificado de homologação.** Elaborado em 08/11/2026 a partir da branch `main` do repositório. Descreve o que está implementado no código, o que tem suporte parcial, o que ainda não existe e o que o responsável pelo produto precisa validar manualmente.
>
> **Escopo importante:** esta documentação foi criada a partir de `main`. A branch `feat/industry-onboarding-modules` (35 commits à frente de `main` no momento da análise) não foi incorporada aqui. Recursos existentes somente nela — como o onboarding em etapas do Orbit e o catálogo de segmentos — não devem ser tratados como funcionalidades já disponíveis em produção até que a branch seja revisada, testada e integrada.

## 1. Visão geral

Órbita / Comércio Cloud é uma aplicação web de gestão comercial multiempresa, com frontend React + Vite, persistência local para desenvolvimento e integração com Firebase (Authentication, Firestore, Cloud Functions e Storage) para o ambiente conectado.

O sistema organiza a operação por empresa/estabelecimento (tenant), membro, permissões e módulos. O proprietário pode administrar sua empresa, equipe, catálogo, vendas, estoque, clientes, fornecedores, financeiro, site e integrações disponíveis. Há áreas distintas para administração da plataforma e para parceiros.

**Não confundir:** existir uma tela, um card, uma rota ou uma estrutura de dados não significa que a operação esteja completa no Firebase, que exista cobrança real, que esteja publicada, ou que tenha sido homologada com usuários reais.

## 2. Estado executivo

| Área | Estado observado no código | Observação |
|---|---|---|
| Autenticação Firebase | Implementada | Fluxos de e-mail/senha; validar recuperação, verificação e onboarding em produção |
| Adaptador local | Implementado | Útil para desenvolvimento; não é segurança de produção |
| Multiempresa / filiais | Implementado com restrições | Validar limites, isolamento e cenários reais |
| Produtos / estoque | Implementado | Inventário, mínimos e movimentações; validar concorrência e importações |
| Vendas / conta de cliente | Implementação ampla | Revalidar todos os caminhos no adaptador Firebase |
| Financeiro | Implementado em escopo operacional | Não equivale a contabilidade, banco ou conciliação |
| Equipe / permissões | Implementado | Testar matriz de permissões por perfil e tenant |
| Backup / restauração | Implementado com regras | Validar cópias reais e recuperação antes de depender dele |
| Site público / cardápios | Implementado | Publicação e conteúdo precisam de homologação |
| Instagram | Integração implementada | Depende de conta profissional, Meta, permissões e configuração |
| Arquivos / anexos | Parcial por adaptador | Modo local usa IndexedDB; Storage Firebase exige verificar fluxo por fluxo |
| Administração da plataforma | Parcial / sensível | Revisar claims, provisionamento, cobrança e relatórios |
| Parceiros / indicações | Parcial | Relatório informa status financeiro não integrado |
| Planos | Catálogo e controles de capacidade | Não há checkout/cobrança automática demonstrada |
| Assistente IA / voz | Planejado | Não tratar como funcionalidade disponível |
| Segmentos e módulos verticais | Não consolidado em main | Consultar branch de onboarding separada |
| Caixa de balcão / abertura e fechamento | Não confirmado como módulo completo | Requer desenvolvimento e homologação |
| Agendamento, serviços e comissões | Não confirmado como módulo completo | Requer desenvolvimento e homologação |

## 3. O que o sistema já faz

### 3.1 Acesso, contas e sessão

- Home pública com caminhos de entrar e criar conta.
- Login conectado ao Firebase Auth no modo Firebase.
- Sessão do usuário, carregamento das associações/empresas e seleção da unidade.
- Adaptador local com credenciais próprias para testes, independente das senhas Google.
- Saudação contextual, tema claro/escuro e navegação responsiva.
- Foco de campos e melhorias de navegação mobile já trabalhadas em branches anteriores; confirmar se estão presentes na versão atualmente implantada.
- Entrada de funcionários por identificadores locais configuráveis é descrita em partes antigas do README, mas o README também declara que username/telefone não têm fluxo equivalente no Firebase. Tratar esses identificadores como **não garantidos na nuvem** até teste específico.

**Limites:** não presumir que login por telefone envie SMS; no fluxo local documentado, telefone é identificador + senha, não autenticação por SMS. Não conceder privilégio administrativo apenas por e-mail no frontend.

### 3.2 Empresas, estabelecimentos e filiais

- Estrutura multi-tenant com documentos de empresa e membros.
- Proprietário e membros ativos vinculados ao tenant.
- Criação/gestão de empresas e filiais, com escopo de dados por unidade.
- Seleção da unidade de trabalho no painel.
- Regras de capacidade associadas ao plano da conta proprietária.

**Validar:** isolamento entre tenants, usuário com múltiplas empresas, filial sem acesso à matriz alheia, arquivamento, limites de plano e experiência do cadastro Firebase. Confirmar se compartilhamento de estoque/dados entre filiais é necessário; não assumir que exista.

### 3.3 Produtos e catálogo

- Cadastro e manutenção de produtos e preços.
- Identificadores/códigos e suporte a unidades/embalagens conforme regras de domínio.
- Imagens de produtos e recursos de seleção/autocomplete.
- Importação de dados com validação e prevenção de duplicidade em fluxos específicos.
- Relatórios relacionados a produtos e vendas por mercadoria.

**Validar:** importação com arquivos reais, códigos repetidos, unidades/fardos, atualização de preço e comportamento de imagem em desktop/mobile.

### 3.4 Estoque

- Quantidades em unidades-base inteiras e conversão de embalagem por fator cadastrado.
- Movimentações e histórico.
- Estoque mínimo e alertas.
- Relatórios de inventário/reposição.
- Baixa de estoque vinculada à confirmação/aprovação da venda conforme fluxo.

**Limites/validação:** não assumir sincronização automática entre filiais. Testar venda simultânea, estoque insuficiente, devolução, perda, ajuste manual, cancelamento e consistência após importação/restauração.

### 3.5 Vendas e clientes

- Fluxo de venda com cliente, produtos, pagamento e conferência.
- Formas de pagamento registradas no domínio comercial, incluindo Pix, dinheiro e cartões.
- Venda a receber/fiado vinculada ao cliente.
- Aprovação de venda separada do estado financeiro (pendente de aprovação não é o mesmo que a receber).
- Conta do cliente com compras, débitos, créditos, pagamentos e extrato.
- Recebimentos parciais/totais e ajustes justificados conforme permissões.
- Detalhe da venda e complementos em fluxos suportados.
- Rascunho temporário no navegador em fluxos descritos pelo README.

**Limites:** não há processamento bancário de cartão, captura de pagamento, taxas de adquirente ou conciliação bancária. Confirmar no Firebase cada operação de venda, aprovação, complemento, recebimento e ajuste; documentação antiga descreve algumas delas como bloqueadas até implementação do backend.

### 3.6 Compras e fornecedores

- Cadastro e consulta de fornecedores.
- Fluxos de compras/condições comerciais e integração com estoque em partes da aplicação.
- Consultas e telas auxiliares de procurement.

**Validar:** confirmar o ciclo completo de compra (pedido, recebimento parcial/total, custo, atualização do estoque, contas a pagar, cancelamento e auditoria). Não assumir que há integração com fornecedores externos ou emissão de pedido fiscal.

### 3.7 Financeiro

- Lançamentos de entrada e saída.
- Valores previstos e liquidados.
- Resumos e análises de fluxo/caixa.
- Insights e gráficos financeiros em diferentes planos/visões.
- Extratos de clientes e lançamentos associados às vendas.

**Não é:** sistema contábil, ERP fiscal, banco, folha de pagamento ou conciliação automática. Salário cadastrado como referência não significa folha processada. Validar saldo inicial, períodos, recebimentos parciais, estornos, crédito de cliente e consistência entre venda e caixa.

### 3.8 Equipe, acessos e permissões

- Membros por empresa, com papéis e permissões.
- Capacidades no domínio incluem produtos, vendas, aprovação, estoque, equipe, financeiro, arquivos, importação, relatórios, mesas e site.
- Proprietário tem acesso amplo no tenant; demais membros dependem de permissões.
- Regras de Firestore e Storage restringem leituras/escritas conforme associação/capacidade; operações comerciais passam por Cloud Functions.

**Validar:** criar usuários de cada perfil, testar URL direta, API callable e tentativa de acesso cruzado entre tenants. A interface ocultar um botão não substitui autorização no servidor.

### 3.9 Site público, identidade visual e cardápios

- Configurações de apresentação, contato, endereço público, links e redes sociais.
- Logo do estabelecimento e aparência.
- Site público por tenant com rota pública.
- Cardápios públicos e mídia relacionada.
- Conteúdo pode ser preparado e publicado conforme configuração do estabelecimento.

**Validar:** publicação/despublicação, acesso anônimo, mobile, SEO/metadados, domínio próprio (se necessário), links de WhatsApp, carregamento de imagens e isolamento do conteúdo de cada loja.

### 3.10 Instagram / Meta

- Fluxos de autorização, seleção de conta, status, sincronização, preferências e desconexão.
- Cada loja tem sua própria conexão.
- Integração requer conta profissional do Instagram (Business ou Creator) vinculada a uma Página do Facebook, conforme o fluxo de conexão.

**Limites:** conta pessoal não é compatível. A conexão depende de configuração do app Meta, permissões aprovadas, portfólio/Página e tokens válidos. Não prometer publicação automática ou recursos além do que as telas/Functions realmente oferecem.

### 3.11 Arquivos, imagens e backup

- Serviços de mídia para logo, imagens de produto, cardápio e anexos.
- Backup e restauração com prévia e formatos exportáveis, conforme documentação específica.
- Arquivos locais descritos no README usam IndexedDB e não sincronizam entre dispositivos.
- Storage Firebase possui regras próprias e CORS configurado no bucket de produção para os domínios conhecidos.

**Atenção:** regras de Storage, CORS e autorização são camadas diferentes. CORS não concede permissão de leitura/escrita. Antes de assumir que anexos genéricos funcionam na nuvem, testar upload, leitura, exclusão e autorização em cada categoria.

### 3.12 Administração da plataforma

- Área separada para administração global.
- Catálogo de planos comerciais e controles administrativos.
- Dados de uso/relatórios e visão de estabelecimentos conforme funções disponíveis.
- Backend utiliza claim administrativa (por exemplo, `platformAdmin`) para rotas privilegiadas.

**Pontos críticos:** conferir quais contas têm a claim, como ela é concedida/revogada, se a listagem de estabelecimentos é realmente alimentada em produção, quais status são exibidos, e se os dados de pagamento vêm de uma fonte real. Não inferir que card vazio significa que nenhum cliente existe: pode significar ausência de consulta/integração ou filtro.

### 3.13 Parceiros e indicações

- Área de entrada/portal de parceiro e registro de indicações.
- Relatório de indicações vinculadas ao parceiro.
- Backend retorna `financialStatus: "not-integrated"` no relatório de parceiro.

**Não implementado de ponta a ponta:** cálculo/repasse de comissão, saldo a pagar, pagamento do parceiro e conciliação financeira. Não usar como controle financeiro real sem completar integração.

### 3.14 Planos e consumo

- Catálogo com Free, Básico, Profissional e Premium IA.
- Preços e limites definidos no código para algumas capacidades.
- Verificações de capacidade de empresas/filiais e funcionários em fluxos existentes.
- Relatórios de uso/contadores em Functions.

**Limites:** preço exibido não significa assinatura contratada. Não foi identificada integração completa com gateway/checkout/cobrança recorrente. Contadores internos não equivalem à fatura do Firebase nem a medição contábil de uso.

## 4. O que não faz ou não deve ser anunciado como pronto

1. Cobrança recorrente automática, checkout, cartão salvo, emissão de cobrança, baixa por webhook e conciliação.
2. Cancelamento automático de assinatura por inadimplência com política de 30/60 dias, até que exista implementação e teste ponta a ponta. A regra de negócio solicitada pelo produto é: até 30 dias de atraso = ativo; de 31 a 60 = pendente; acima de 60 = cancelado. Confirmar como os limites inclusivos serão definidos e qual evento/rotina efetua o cancelamento.
3. Painel global confiável de clientes pagantes, inadimplentes, receita recorrente e churn sem fonte de cobrança integrada.
4. Assistente IA Orbit executando ações, comandos por voz, reconhecimento de voz ou biometria vocal.
5. Módulos verticais completos para barbearia/salão, agendamento, fila, serviços, comissões, fidelidade, imobiliária, advocacia, engenharia, clínica, farmácia ou petshop.
6. Frente de caixa (PDV) completa com leitor de código de barras, operador, abertura com fundo de troco, sangria, suprimento, fechamento e conferência diária.
7. Folha de pagamento, comissão automática, cálculo de extras e obrigações trabalhistas.
8. Integração bancária, adquirentes, emissão fiscal/NF-e/NFC-e, contabilidade ou conciliação automática.
9. Sincronização de arquivos locais IndexedDB entre dispositivos.
10. Garantia de paginação/relatórios históricos completos em todos os endpoints. Algumas consultas Firebase usam limites; conferir função por função.
11. Recuperação de senha, MFA, e-mail transacional, SMS ou convites corporativos completos, salvo se fluxo específico tiver sido homologado.
12. Multiestoque/transferência automática entre empresas e filiais.
13. Garantia de que todos os recursos descritos no README antigo estejam habilitados no adaptador Firebase.

## 5. Pendências de produto e desenvolvimento

Prioridade sugerida (rever com o responsável):

### P0 — Segurança e operação comercial

- [ ] Fazer matriz de testes de isolamento tenant × usuário × permissão.
- [ ] Auditar claims de administração global e processo seguro de concessão/revogação.
- [ ] Homologar operações críticas no Firebase: venda, aprovação, estoque, recebimento, conta do cliente, importação, backup e mídia.
- [ ] Confirmar política de retenção, exclusão, auditoria e restauração.
- [ ] Confirmar paginação e limites das consultas de produção.

### P1 — Assinatura e administração SaaS

- [ ] Definir gateway de pagamento, checkout, recorrência, webhooks e idempotência.
- [ ] Definir estados de assinatura e calendário: data de vencimento, início do atraso, tolerância, bloqueio e cancelamento.
- [ ] Implementar política pedida: até 30 dias atrasado = ativo; 31–60 = pendente; acima de 60 = cancelado. Definir explicitamente o que acontece no dia 30, 60 e 61.
- [ ] Implementar rotina agendada e trilha de auditoria para suspensão/cancelamento.
- [ ] Alimentar painel da plataforma com clientes, plano, status, vencimento, dias em atraso e histórico.
- [ ] Testar as contas administrativas autorizadas e acesso somente por claim.
- [ ] Implementar comissão e extrato de parceiros se o programa de indicação for lançado.

### P1 — Onboarding e segmentos

- [ ] Revisar e integrar a branch `feat/industry-onboarding-modules` separadamente.
- [ ] Validar cadastro inicial do Orbit, seleção múltipla de segmentos e módulos.
- [ ] Confirmar persistência e edição de segmentos em empresas já criadas.
- [ ] Manter segmentos sem módulo concluído desabilitados.
- [ ] Testar sugestões de chamada principal, sobre a loja e mensagem WhatsApp.
- [ ] Validar tour guiado, retomada do tour e botão permanente de ajuda.
- [ ] Garantir que a configuração de módulos realmente controle navegação e autorização no servidor, não só a visibilidade.

### P2 — Verticais comerciais

- [ ] PDV: leitor de código de barras, múltiplos itens, operador e permissões.
- [ ] Caixa: abertura com fundo de troco, suprimento, sangria, fechamento, conferência e divergência.
- [ ] Barbearia/salão: agenda ou fila, profissionais, serviços, execução, comissão/salário/extra e fidelidade.
- [ ] Outros segmentos: especificar módulos mínimos antes de habilitar a seleção.
- [ ] Testar cada vertical em celular e desktop.

### P2 — Integrações e crescimento

- [ ] Definir escopo de publicação/sincronização Instagram e limites da API Meta.
- [ ] Definir domínio próprio, SEO, métricas de conversão e formulários de captação.
- [ ] Definir e-mail de divulgação, consentimento, descadastro e política de privacidade.
- [ ] Definir limites, custo, monitoramento e alertas Firebase/Cloud Functions/Storage.
- [ ] Revisar acessibilidade, desempenho e observabilidade.

## 6. Checklist de validação do responsável pelo produto

Marque cada item somente depois de executar com uma conta de teste e registrar resultado/evidência.

### Contas e multiempresa
- [ ] Criar conta nova sem privilégio administrativo global.
- [ ] Criar duas empresas e uma filial; alternar entre elas.
- [ ] Confirmar que usuário de uma empresa não lê nem altera outra.
- [ ] Testar proprietário, gerente, vendedor e funcionário com permissões customizadas.
- [ ] Desativar membro e confirmar bloqueio imediato no frontend e backend.

### Comercial
- [ ] Cadastrar produto, unidade/embalagem, preço e estoque inicial.
- [ ] Fazer venda paga e venda a prazo.
- [ ] Aprovar venda pendente e conferir estoque/caixa.
- [ ] Registrar pagamento parcial, total e excedente/crédito.
- [ ] Conferir extrato do cliente e financeiro sem duplicidade.
- [ ] Testar compra de fornecedor e entrada de estoque.
- [ ] Testar estoque mínimo, ajuste e relatório CSV.

### Site e mídia
- [ ] Enviar, substituir, visualizar e excluir logo.
- [ ] Publicar/despublicar site e abrir sem login.
- [ ] Conferir cardápios/imagens e links de contato.
- [ ] Testar Instagram com Business/Creator e Página vinculada; testar conta pessoal e confirmar mensagem clara.
- [ ] Testar em Android/iPhone e rede móvel.

### Backup e produção
- [ ] Exportar backup de tenant de teste.
- [ ] Restaurar em tenant isolado e comparar contagens/saldos.
- [ ] Confirmar que credenciais e privilégios não são restaurados indevidamente.
- [ ] Executar testes automatizados e build.
- [ ] Verificar logs das Functions e erros do navegador.
- [ ] Conferir regras Firestore/Storage e CORS sem expor credenciais.
- [ ] Registrar data, branch, commit, ambiente e resultado de cada teste.

### Administração SaaS
- [ ] Confirmar claim de administrador apenas nas contas autorizadas.
- [ ] Verificar se lista estabelecimentos corresponde aos tenants reais.
- [ ] Confirmar fonte de plano/status/vencimento.
- [ ] Simular vencimento, 30 dias, 31 dias, 60 dias e 61 dias em ambiente de teste.
- [ ] Confirmar que cancelamento não apaga dados e que reativação segue regra definida.
- [ ] Confirmar se parceiros têm apenas relatório informativo ou extrato financeiro integrado.

## 7. Arquitetura e pontos de entrada

| Caminho | Responsabilidade |
|---|---|
| `src/App.jsx` | Shell, rotas internas, navegação e composição das páginas |
| `src/pages/` | Telas por módulo |
| `src/components/` | Componentes compartilhados, tours e integrações |
| `src/domain/` | Regras puras, políticas, planos, modelos e validações |
| `src/application/` | Casos de uso, repositórios e serviços |
| `src/infrastructure/` | Firebase, persistência local, mídia e adaptadores |
| `functions/src/index.js` | Callable Functions e comandos de backend |
| `functions/src/domain/` | Regras de domínio do backend |
| `firestore.rules` | Autorização de leitura/escrita Firestore |
| `storage.rules` | Autorização de objetos Storage |
| `storage.cors.json` | Política CORS do bucket (não é regra de autorização) |
| `tests/` | Testes Node do frontend/domínio/adaptadores |
| `functions/test/` | Testes de Functions/domínio |

## 8. Ambiente, comandos e segurança

Requisitos: Node.js 22+ e npm.

```powershell
npm ci
npm test
npm run build
npm --prefix functions ci
npm --prefix functions test
npm --prefix functions run check
```

Para desenvolvimento local:

```powershell
npm run dev
```

Para emuladores Firebase, conferir `firebase.json` e variáveis `.env.local` antes de iniciar. Para produção, o frontend está configurado no Render e o backend Firebase usa região `southamerica-east1` conforme configuração atual.

- Nunca versionar `.env.local`, tokens, service accounts, cookies ou dados pessoais de clientes.
- Não copiar logs contendo JWT, refresh token, API key privada ou dados financeiros para outra IA.
- Usar tenant e contas de teste isolados; Firebase de produção não é staging.
- Não executar deploy, alteração de regras, CORS ou migração sem revisar alvo, conta ativa, projeto e impacto.
- CORS permite que um navegador leia respostas de determinada origem; não concede autorização Firebase.
- O script de contexto incluído nesta branch não lê arquivos `.env` nem coleta segredos.

## 9. Divergências documentais conhecidas

A documentação preexistente não está totalmente sincronizada com o código:

- `package.json` informa versão `0.4.1`, enquanto o cabeçalho do README ainda diz `v0.3.0`.
- O README contém descrições históricas de funcionalidades e limitações locais/Firebase que podem não refletir todos os commits mais recentes.
- A branch de onboarding/segmentos existe separadamente e não foi incorporada à `main` no momento desta auditoria.
- Telas e funções de administração/parceiros/planos existem, mas não significam que faturamento, comissões ou status de cobrança estejam integrados.
- O estado de produção não foi consultado por este documento. Código em `main` não comprova que o mesmo commit foi implantado.

## 10. Como manter esta documentação

Quando uma funcionalidade for concluída:
1. Atualize a seção de capacidade correspondente.
2. Mova o item de pendência para implementado somente após código + testes.
3. Registre limitações locais/Firebase separadamente.
4. Atualize o checklist de validação e evidências.
5. Atualize a data e o commit auditado.
6. Não marque integração financeira como pronta sem confirmação do gateway, webhooks, rotina e painel.

**Regra de comunicação:** diferenciar sempre “existe no frontend”, “implementado no backend”, “testado em emulador”, “testado em produção” e “implantado”. São estados diferentes.
