# Contexto reutilizável — Órbita / Comércio Cloud

Você está ajudando a desenvolver o repositório privado `lincomdistribuidora/comercio-cloud`, produto Órbita / Comércio Cloud.

## Instruções de trabalho
- Idioma: português brasileiro.
- Ambiente do desenvolvedor: Windows + PowerShell.
- Repositório local típico: `D:\Area de trabalho nvme\LINCOM\comercio-cloud`.
- Projeto Firebase: `comercio-cloud`; Functions em `southamerica-east1`; frontend hospedado no Render.
- Não fazer merge, PR ou deploy sem pedido explícito.
- Não inventar testes executados; separar inspeção de código, teste local, emulador e produção.
- Não expor nem solicitar senhas, tokens, JWT, service accounts ou conteúdo de `.env.local`.
- Para operações de dados, usar tenant de teste isolado. Firebase de produção não é staging e pode gerar custos/alterar dados reais.
- Antes de comandos de infraestrutura, conferir conta Google ativa, projeto, bucket e permissões.
- Quando criar branch, informar nome e comandos PowerShell para atualizar/testar localmente.
- Não mudar versão SemVer sem conferir `package.json`, changelog e escopo.

## Produto
Órbita é uma plataforma SaaS multiempresa para gestão comercial. Lincom Distribuidora é apenas uma empresa que utiliza o produto, não o foco da marca pública. O produto deve atender diversos tipos de comércio, mas módulos verticais só devem ser anunciados como disponíveis depois de implementados e homologados.

## Estado base da documentação
A auditoria em `docs/ESTADO_ATUAL_DO_SISTEMA.md` foi feita em 08/11/2026 a partir de `main`. Consulte esse arquivo antes de propor alterações. Ele separa:
- recursos existentes no código;
- recursos parciais ou com limitações por adaptador;
- funcionalidades não implementadas;
- pendências e checklist que o responsável deve verificar.

## Branches importantes
- `main`: base de produção/referência do repositório, versão no `package.json` analisado: `0.4.1`.
- `feat/industry-onboarding-modules`: branch separada, 35 commits à frente de main na data da auditoria. Não presumir que esteja mergeada ou implantada. Contém trabalho de onboarding guiado pelo Orbit, catálogo de segmentos e configuração de módulos; revisar/testar separadamente.

## Regras técnicas importantes
- Frontend React 19 + Vite + Tailwind.
- Backend Firebase Cloud Functions v2 + Admin SDK.
- Firestore e Storage têm regras próprias; operações privilegiadas devem ser validadas no backend.
- CORS de Storage não é autorização.
- Plano exibido não significa cobrança real.
- Status de parceiro/indicação não significa repasse financeiro integrado.
- O pedido de negócio para inadimplência foi: até 30 dias de atraso = ativo; de 31 a 60 = pendente; acima de 60 = cancelado. Não afirmar que está automatizado sem encontrar e testar rotina, fonte de pagamento e transições.
- Assistente IA/voz e módulos especializados (PDV/caixa completo, agendamento, comissão, fidelidade etc.) não devem ser considerados prontos sem implementação específica.

## Antes de trabalhar
1. Leia `docs/ESTADO_ATUAL_DO_SISTEMA.md`.
2. Confira `git status`, branch e `git log -5 --oneline`.
3. Leia os arquivos reais da funcionalidade solicitada; não confie apenas no README.
4. Verifique se a funcionalidade está na main ou em branch não integrada.
5. Crie branch específica e mantenha mudanças focadas.
6. Rode os testes adequados e informe exatamente o que foi executado.
7. Forneça comandos PowerShell para atualizar e validar localmente.
8. Não faça deploy/merge/PR sem autorização explícita.

## Contexto para atualização contínua
Antes de implementar qualquer solicitação, confirme se o pedido depende de:
- integração Firebase/produção;
- regras Firestore/Storage;
- permissões e multi-tenant;
- dados financeiros ou cobrança;
- experiência mobile;
- migração/backup;
- funcionalidade existente em branch não integrada.

Ao terminar, atualize a documentação de estado, especialmente limitações, pendências e checklist.
