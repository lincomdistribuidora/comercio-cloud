# Órbita — Comércio Cloud

**Documentação revisada em 08/12/2026 · pacote `0.26.8` · branch de trabalho `dev`.** Este README é um resumo. O inventário funcional e as pendências estão em [docs/ESTADO_ATUAL_2026-12-08.md](docs/ESTADO_ATUAL_2026-12-08.md); autenticação e tratamento de credenciais estão em [docs/AUTENTICACAO_E_SEGURANCA.md](docs/AUTENTICACAO_E_SEGURANCA.md). O código e a configuração do ambiente escolhido continuam sendo a referência para comportamento e disponibilidade.

Órbita é uma aplicação web de gestão comercial modular. A interface usa React, Vite e Tailwind; o código separa domínio, aplicação, infraestrutura e apresentação. Há adaptadores de desenvolvimento local e Firebase. A disponibilidade de cada fluxo varia entre adaptadores e não deve ser presumida como sincronizada.

## Início rápido

Requisitos: Node.js 22 ou superior. Na raiz do repositório:

```powershell
npm ci
npm run dev
```

Em `vite dev`, o servidor local compartilhado é usado por padrão. Ele grava dados em `.orbita-local/`, que não deve ser enviada ao Git. Para voltar ao adaptador local de navegador durante um diagnóstico, defina `VITE_LOCAL_SERVER=false`. Sem selecionar Firebase, nenhum projeto Firebase é usado.

Para validar com os emuladores, veja [docs/README.md](docs/README.md) e [docs/QUALITY_CHECKS.md](docs/QUALITY_CHECKS.md). Use o ID demonstrativo `demo-orbita-local`; confira `.env.emulator.example` e as instruções antes de iniciar. Testes locais com credenciais reais ou com o ID de produção podem executar operações reais.

## Visão do produto

- Contas, empresas e filiais com associação de membros, perfis, permissões e módulos por segmento.
- Operação comercial: catálogo, vendas, clientes, estoque, fornecedores, equipe, financeiro, relatórios, backup e migração, conforme o adaptador e as permissões disponíveis.
- Segmentos configuráveis no catálogo: distribuição, restaurante, lanchonete, tabacaria, vendedor independente, imobiliária, corretor, construtora, barbearia e transporte coletivo. Outros segmentos aparecem como indisponíveis/em desenvolvimento no catálogo.
- Módulos específicos para imóveis, serviços e fidelidade de barbearia, qualidade e operação de transporte coletivo.
- Site público por empresa, cardápios/vitrines, Instagram autorizado, portal de sócios, catálogo público, patrocínio, notificações e central de suporte.
- A área de desenvolvimento Órbita tem solicitação e aprovação de perfis, integração GitHub e consulta de atualizações; o acesso real depende de configuração e regras no GitHub.

Veja a matriz local/Firebase e as limitações conhecidas no [estado atual](docs/ESTADO_ATUAL_2026-12-08.md). Recursos de pagamento, integrações e deploy precisam de configuração externa; a presença do código não comprova que estejam habilitados no ambiente publicado.

## Modos de execução

| Modo | Seleção | Autenticação e dados | Uso recomendado |
| --- | --- | --- | --- |
| Servidor local compartilhado | `npm run dev` em desenvolvimento; habilitado por padrão | Sessões locais por navegador e arquivos em `.orbita-local/`; não é backend de produção | Desenvolvimento funcional em um computador/servidor local |
| Adaptador demo do navegador | `VITE_LOCAL_SERVER=false`, sem `VITE_DATA_ADAPTER=firebase` | Dados locais do navegador; credenciais locais não são contas Firebase | Diagnóstico de fluxos isolados |
| Firebase Emulator | `.env.emulator.local` + Vite em `--mode emulator` e emuladores com ID `demo-*` | Auth, Firestore, Functions e Storage emuladas | Integração local sem apontar para projeto real |
| Firebase configurado | `VITE_DATA_ADAPTER=firebase` e variáveis Firebase válidas | Firebase Auth, Firestore, Functions e Storage; apenas ações implementadas no adaptador/cloud | Teste de integração em projeto isolado |

Um `.env.local` de produção pode ser carregado sem querer se a configuração de emulator estiver errada. Confirme `VITE_USE_EMULATORS=true`, o hostname e o ID do projeto antes de testar.

## Qualidade local

```powershell
npm run lint
npm test
npm --prefix functions run check
npm --prefix functions test
npm run build
npm run quality:report
```

O relatório de qualidade salva arquivos em `temp/quality-reports/`. Sonar só executa quando `SONAR_TOKEN` estiver configurado. Consulte [docs/QUALITY_CHECKS.md](docs/QUALITY_CHECKS.md) para interpretação e compartilhamento seguro dos resultados.

## Segurança e limites importantes

- Não coloque chaves privadas, service accounts, PATs do GitHub, segredos da Meta ou tokens de pagamento em `VITE_*`, commits, relatórios ou capturas de tela.
- No Firebase, comandos comerciais passam pelas Functions; as regras do Firestore bloqueiam escrita direta pelo navegador. Storage separa objetos públicos publicados e objetos privados por tenant/permissão.
- No modo local, credenciais não concedem segurança de servidor; use dados de teste. Arquivos e sessões locais não são sincronização nem backup de produção.
- A verificação do administrador da plataforma tem uma divergência entre custom claim documentada/script e helper compartilhado frontend/backend. O comportamento atual e a pendência estão descritos em [Autenticação e segurança](docs/AUTENTICACAO_E_SEGURANCA.md); não trate apenas a custom claim como autorização efetiva.
- A branch `dev` é a base de validação desta entrega. Ela não prova qual código está implantado em Render, Firebase, Netlify, Meta, GitHub ou Mercado Pago. Confirme o projeto e o serviço antes de qualquer deploy.

## Documentação

O [índice de documentação](docs/README.md) identifica o documento atual, os guias operacionais por módulo e os inventários arquivados. Para começar, leia [Estado atual e pendências](docs/ESTADO_ATUAL_2026-12-08.md), depois o guia específico do fluxo que será testado.
