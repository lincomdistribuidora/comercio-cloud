# Órbita — inventário arquivado de 30/11/2026

**Arquivado em:** 30/11/2026  
**Código auditado:** `main` em `873ae1d` (25/11/2026)  
**Código de referência:** `main` em novembro de 2026 · versão do pacote à época: `0.15.8`

> Este inventário descreve o código e a documentação. Não confirma que credenciais, Functions, Storage, OAuth, webhooks, publicação ou dados de produção estejam configurados ou validados.

> **Documento histórico:** não representa a branch `dev` de 08/12/2026. Consulte o [inventário atual](ESTADO_ATUAL_2026-12-08.md) e o [índice atualizado](README.md) antes de executar comandos, testar integrações ou implantar.

## Resumo

Órbita é uma aplicação React/Vite com adaptadores local e Firebase. O modo Firebase usa Authentication, Firestore, Cloud Functions e Storage para os fluxos que já têm suporte na nuvem. O modo local continua útil para desenvolvimento e algumas rotinas específicas, mas não sincroniza os dados automaticamente com Firebase ou entre computadores.

Desde o inventário de 23/11, os commits de 24 e 25/11 ampliaram principalmente o patrocínio/divulgação, o portal e catálogo público de parceiros e a experiência de instalação PWA.

## Alterações recentes verificadas no código

### Patrocínio e carrossel público

- Patrocínio é criado como Pix via API Orders do Mercado Pago, com QR Code e código copia-e-cola.
- O servidor valida login, e-mail verificado, valor, modalidade, ambiente e assinatura do webhook; consulta o pedido ao provedor para reconciliar o status.
- Há pagamento único e modalidade mensal. A modalidade mensal requer renovação manual com novo Pix, concede 30 dias de validade e mais 3 dias de tolerância; não é cobrança recorrente automática.
- Há segredos separados para teste e produção no Firebase Secret Manager. O código não confirma que eles existam, que o webhook esteja registrado ou que as Functions estejam implantadas.
- Um pagamento aprovado não publica automaticamente uma empresa no carrossel. O proprietário precisa habilitar a divulgação na empresa e manter uma logo; a elegibilidade também tem prazo.

### Parceiros e sócios

- O portal reúne indicações, ganhos/bonificação, contato, dados Pix, catálogo, módulos disponíveis, propostas e preferências de notificações.
- O sócio pode publicar um catálogo por link público, escolhendo título, descrição e módulos. O telefone fica oculto até autorização explícita.
- A tela de módulos usa os recursos cadastrados no catálogo Órbita; módulos podem ser incluídos no rascunho público ou em uma proposta.
- O orçamento de referência oferece composições predefinidas pelos segmentos ativos de comércio e serviço. A pessoa pode ajustar departamentos, módulos, páginas e componentes.
- A fórmula é R$ 1,00 por página selecionada ao mês mais R$ 0,01 por componente selecionado dentro da página. A lista padrão discrimina rótulos, campos, listas, filtros, botões e demais itens; itens obrigatórios permanecem marcados e não podem ser removidos. A simulação não cria conta, contratação ou cobrança.
- A partir da área de sócio é possível abrir a Central de suporte já selecionando “novo módulo”. O chamado usa o mesmo fluxo e backend dos clientes.
- O portal público de cadastro e login tem cabeçalho com retorno à página inicial, benefícios para sócios e alternância entre acesso de cliente e de sócio. O botão Google identifica o perfil em que a pessoa está entrando.
- Chave Pix é cifrada no backend; cadastro de chave não comprova titularidade, nem habilita split/repasse. Comissões e ledgers não executam transferências financeiras por si só.

### PWA e instalação

A aplicação usa manifesto e service worker para o shell estático; o manifesto inclui ícones PNG nos tamanhos 192×192 e 512×512 exigidos pelos critérios de instalação do Chrome. O cache não inclui dados de negócio ou chamadas autenticadas, portanto não caracteriza operação offline. O estado deste documento descrevia a então branch `homologacao`, que capturava o evento de instalação antes da montagem da interface, oferece instruções manuais quando o navegador não apresenta prompt e mostra o estado instalado quando aberta em modo standalone. Os formulários de entrada agora têm navegação visível para a página inicial e para os benefícios do programa de sócios. O cabeçalho público também fica fixo; as rotas técnicas existentes foram preservadas.

### Notificações push

A homologação implementa preferências de notificação por conta e ativação por dispositivo. A pessoa escolhe as categorias que deseja receber e pode editar ou desativar a permissão depois. O painel de plataforma lista usuários e dispositivos que aceitaram notificações, mostra os perfis (administração, sócio, cliente) e permite enviar alertas segmentados; o servidor filtra dispositivos sem permissão, público e categoria desativada. O histórico do envio é registrado no Firestore.

Para habilitar o recebimento, configure a chave pública Web Push do Firebase como `VITE_FIREBASE_VAPID_KEY`, mantenha os dados públicos do app Firebase no `.env.local` e implante a Cloud Function `notificationCenter`. A chave VAPID é pública; não coloque credenciais de service account em `VITE_*`. O navegador exige HTTPS (localhost é aceito para desenvolvimento) e permissão explícita. No iPhone/iPad, o usuário precisa adicionar o site à Tela de Início, abrir o app instalado e permitir notificações; a disponibilidade varia por versão do iOS/Safari. A implementação não afirma que os avisos estejam operacionais até concluir configuração e validar em cada plataforma.

O cache permanece restrito ao shell estático e não habilita vendas, estoque ou outros dados offline.

## Firebase, modo local e migração

- O adaptador Firebase usa Functions para os comandos suportados e Storage para mídias de logo, cardápios, arquivos e anexos nos módulos correspondentes.
- Cardápios e site público têm persistência/projeção no Firebase; as regras separam mídias públicas permitidas das privadas.
- Importação de legado está disponível em modo local e no fluxo Firebase de plataforma, para tenant de destino novo. O exportador do Firestore antigo é somente leitura.
- A importação não transporta usuários/senhas nem todas as mídias, fornecedores e demais dados operacionais da origem. Ela não é sincronização contínua.
- Backup e restauração nativos, servidor local compartilhado e alguns fluxos específicos permanecem distintos do adaptador Firebase; consulte o documento de cada módulo antes de migrar operação.
- O teste com projeto Firebase isolado é preferível. O documento de homologação com Firebase de produção descreve custos e riscos de escrever no projeto real.

## Pagamentos e itens que ainda dependem de validação externa

- OAuth/split, repasses reais a parceiros, recorrência de planos de clientes, estornos e conciliação completa não são habilitados pelo cadastro de chave Pix nem pelo ledger.
- Pagamento mensal de patrocínio não renova sozinho; o usuário gera outro Pix.
- Credenciais Mercado Pago, webhook, Firebase Secret Manager, permissões Meta, URLs de callback, deploy e políticas de privacidade precisam ser conferidos no ambiente escolhido.
- A métrica interna de consumo é parcial e não substitui a fatura de Cloud Billing.
- Código e testes automatizados não provam que a conta Mercado Pago, Meta ou Firebase em produção esteja aprovada/configurada.

## Documentação

O índice [docs/README.md](README.md) lista os guias e aponta quais descrevem modo local, Firebase, migração, parceiros e sites públicos. O inventário de 23/11 foi preservado como histórico.

## Comandos de homologação local (PowerShell)

Use uma árvore de trabalho limpa. Atualize a branch, instale dependências e rode as suítes. Node 22 é exigido pelas Functions.

```powershell
git status --short
git fetch origin
git switch homologacao
git pull --ff-only origin homologacao
node --version
npm ci
npm test
npm run build
npm --prefix functions ci
npm --prefix functions run check
npm --prefix functions test
npm run dev
```

Pare o servidor com `Ctrl+C`. Para conferir uma integração Firebase, configure `.env.local` com um projeto de teste e use um tenant isolado. Não use dados de produção nem faça deploy como parte da validação local.

**Verificação desta atualização documental:** comparação estática entre os guias e os arquivos atuais; as suítes automatizadas não foram executadas nesta revisão.