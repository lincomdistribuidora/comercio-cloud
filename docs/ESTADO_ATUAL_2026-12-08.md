# Órbita — estado atual e pendências

**Revisado em:** 08/12/2026  
**Branch auditada:** `dev`  
**Versão declarada no `package.json`:** `0.26.8`  
**Limite desta revisão:** código e documentação do repositório. Não foi verificado o estado implantado em provedores externos.

## Resumo

Órbita é uma aplicação React/Vite modular, com modos de desenvolvimento local e Firebase. A branch `dev` contém módulos comerciais, páginas públicas, portal de parceiros, ferramentas administrativas, suporte/notificações e a integração de desenvolvedores com GitHub. O modo Firebase utiliza Firebase Auth, Firestore, Cloud Functions e Storage para os fluxos que já têm implementação correspondente. Os modos locais continuam tendo capacidades próprias; os dados não são sincronizados automaticamente entre eles.

Este documento é a referência para o estado do produto nesta data. O [README](../README.md) é o guia rápido, o [changelog](../CHANGELOG.md) registra alterações por versão e os guias especializados detalham procedimentos. Nenhum desses documentos comprova que um serviço externo esteja configurado ou publicado.

## Arquitetura e execução

- **Frontend:** React 19, Vite 6, JavaScript e Tailwind; Node.js 22 ou superior.
- **Separação:** `src/domain` mantém regras de domínio; `src/application` coordena casos de uso e adaptadores; `src/infrastructure` conecta armazenamento local, Firebase e serviços; `src/pages` e `src/components` compõem a interface.
- **Backend Firebase:** `functions/src` contém Cloud Functions v2 para workspace, autenticação de entrada, comandos suportados, parceiros, pagamentos, suporte, notificações, transporte, qualidade e outras áreas. Functions são executadas na região configurada, por padrão `southamerica-east1`.
- **Persistência local compartilhada:** durante `vite dev`, `localServerRepository` é selecionado por padrão, a menos que `VITE_LOCAL_SERVER=false`. O servidor Vite grava dados em `.orbita-local/`; sessões locais são por navegador. Não é backend de produção.
- **Adaptador demo do navegador:** `demoRepository`, selecionado quando o servidor local é desativado e Firebase não está selecionado.
- **Firebase:** `VITE_DATA_ADAPTER=firebase` exige configuração Firebase válida; `VITE_USE_EMULATORS=true` aponta SDKs para Auth, Firestore, Functions e Storage Emulator. O repositório também oferece o script PowerShell `npm run emulators:start`, que verifica portas e encerra apenas processos reconhecidos como emuladores órfãos.
- **PWA:** manifesto/service worker atendem o shell estático. Cache do shell não oferece operação offline de vendas, estoque ou comandos autenticados.

## Produto presente no catálogo

O catálogo marca como selecionáveis: Distribuidora, Restaurante, Lanchonete, Tabacaria, Vendedor independente, Imobiliária, Corretor(a), Construtora, Barbearia e Transporte coletivo. Mercado, Padaria, Açougue, Salão de beleza, Advocacia, Engenharia, Farmácia, Clínica e Petshop permanecem inativos/em desenvolvimento. `active: true` indica seleção no catálogo, não validação operacional de toda combinação em ambiente implantado.

Há módulos de catálogo, vendas, estoque/compras, clientes, fornecedores, equipe, financeiro, relatórios, site, cardápios/vitrines, vales, gestão imobiliária, qualidade, serviços, fidelidade e agenda, além da família de módulos de transporte (planejamento, escalas, ponto, tráfego, equipe, frota, manutenção, comunicação e portais operacionais). Módulos opcionais aparecem conforme segmento e configuração; o backend também deve validar o módulo e permissão antes de gravar.

Áreas notáveis já representadas no código:

- Empresas e filiais, associação de membros, perfis/permissões e seleção do contexto de empresa.
- Catálogo, compras/estoque, vendas, conta de cliente, equipe, financeiro, relatórios, backup/restauração e importação de legado, com diferenças por adaptador.
- Barbearia: serviços e preços, vendas de serviços e módulo separado de fidelidade.
- Imobiliária/corretor/construtora: carteira de imóveis, captação, anexos e atendimento.
- Transporte coletivo: tipos de empresa, módulos operacionais e portais conforme configuração.
- Site público de loja, cardápios, notícias, conexão Instagram por autorização e catálogo público de parceiros.
- Portal de sócios, catálogo/propostas, patrocínio, notificações e chamados; área de desenvolvimento com solicitação, aprovação e integração GitHub.

Consulte o [changelog](../CHANGELOG.md) para mudanças recentes e os documentos ligados no [índice](README.md) para limites de cada área.

## Autenticação e armazenamento de credenciais

O fluxo varia por modo; não combine senha local com credencial Firebase.

| Modo | Entrada e credencial | Sessão/dados |
| --- | --- | --- |
| Local compartilhado | E-mail, username ou telefone com senha local conforme métodos habilitados pelo proprietário; hash local com PBKDF2/SHA-256, sal aleatório e 210.000 iterações | Dados em `.orbita-local/`; sessão por navegador via servidor local; apenas desenvolvimento |
| Adaptador demo | Identificador local habilitado e senha local | Estado de demonstração do navegador; não é identidade Firebase |
| Firebase | E-mail/senha ou Google pelo Firebase Auth. Cadastro de cliente/sócio usa e-mail; usuário recém-criado recebe solicitação de verificação de e-mail | Firebase SDK gerencia sessão/tokens; associação ao tenant e permissões são carregadas pelo backend |

O formulário Firebase começa por `accountEntry` para decidir se exibe entrada ou cadastro. Login por telefone/username e senha não foi integrado ao Firebase; em Firebase o formulário de equipe permanece por e-mail. A explicação completa e a divergência de autorização administrativa estão em [Autenticação e segurança](AUTENTICACAO_E_SEGURANCA.md).

## Alterações recentes relevantes

O pacote chegou a `0.26.8` em 07/12. As versões `0.26.2` a `0.26.8` cobrem cadastro por vários segmentos de transporte, organização de notificações/chamados, primeiro acesso administrativo sem empresa, melhorias do atalho de suporte, inicialização segura dos emuladores e relatório de qualidade. Em 08/12 a branch também recebeu correções ESLint em `no-unused-vars` e React Hooks. O relatório ESLint gerado pelo usuário nessa data analisou 266 arquivos e registrou 0 erros e 0 avisos.

Esse resultado confirma a análise estática daquele checkout, mas não substitui `npm run quality:report`, testes integrados Firebase, verificação Sonar ou validação manual dos fluxos.

## Pendências e limites conhecidos

| Tema | Situação em 08/12/2026 | Próxima verificação/decisão |
| --- | --- | --- |
| Autorização do administrador da plataforma | A documentação antiga e scripts citam custom claim `platformAdmin`; o helper compartilhado no frontend/backend realmente autoriza por e-mail verificado em lista fixa. A claim sozinha não é o critério usado pelo helper. | Escolher e implementar uma fonte única de autorização; migrar/validar as contas existentes e alinhar código, scripts e docs. Até lá, não conceder a claim supondo que ela basta. |
| Identificadores de funcionário | Username e telefone com senha funcionam no modo local; Firebase Auth e formulário de equipe não têm login equivalente por esses identificadores. | Implementar fluxo Firebase seguro ou manter explicitamente o uso por e-mail no modo Firebase. Telefone local não envia SMS. |
| Operações em Firebase | O adaptador e Functions implementam uma parte dos fluxos; comandos exclusivamente locais recusam a chamada Firebase. Não presumir equivalência total pela presença da tela. | Testar cada fluxo em emulator/projeto isolado e manter a matriz por funcionalidade atualizada. |
| Operação offline | O PWA instala e cacheia shell/recursos estáticos. Não há sincronização/fila offline geral para comandos de negócio. | Projetar idempotência, conflitos, escopo do tenant e fila antes de anunciar modo offline. |
| Pagamentos e repasses | Patrocínio/pagamento e ledger têm caminhos de código; credenciais, webhook, OAuth/split, recorrência e conciliação precisam de configuração/aprovação e validação externa. O ledger não prova transferência bancária. | Validar em sandbox, revisar contrato/regras e confirmar webhook/segredos no projeto escolhido. |
| Instagram, notificações e GitHub | Integrações dependem de permissões Meta, VAPID/HTTPS, secrets, convites e regras do repositório. Emulador com segredo real ainda pode executar ações externas. | Usar credenciais de teste com escopo mínimo e validar cada provedor antes de produção. |
| Deploy/produção | Este levantamento não verificou Render, Netlify, Firebase, Meta, Mercado Pago ou GitHub. Branch `dev` não isola recursos externos por si só. | Confirmar URL, projeto Firebase, branch/serviço e secrets antes de deploy ou teste integrado. |
| Backups/migração | Backup, migração local e fluxo Firebase têm escopos diferentes; não há sincronização contínua implícita entre adaptadores. | Usar os guias específicos, tenant vazio de teste e reconciliação antes de migrar dados. |
| Qualidade | ESLint: 266 arquivos, 0 erros/avisos no relatório local enviado em 08/12. O relatório completo e Sonar não foram validados nesta atualização documental. | Rodar `npm run quality:report`; Sonar depende de `SONAR_TOKEN`. |

## Comandos locais de referência

Para atualização da branch de desenvolvimento:

```powershell
git switch dev
git pull --ff-only origin dev
npm ci
npm run lint
npm run quality:report
```

Para emuladores, use o ID de projeto demo e a configuração de emulator descrita em [README](../README.md) e [QUALITY_CHECKS](QUALITY_CHECKS.md). Não execute deploy como parte da validação local.

**Verificação desta revisão documental:** comparação estática com a branch `dev`, `package.json`, changelog, documentação existente, adaptadores, Firebase Auth, regras Firestore/Storage, helper de operador e scripts administrativos. Nenhum teste ou deploy foi executado como parte da revisão dos documentos.
