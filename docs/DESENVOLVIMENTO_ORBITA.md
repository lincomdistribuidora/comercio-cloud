# Desenvolvimento do Órbita

A documentação interativa fica em Sócio → Desenvolver com Órbita, após aprovação do perfil DEV. Configure o caminho da pasta, terminal e modo de trabalho; os blocos usam sua branch pessoal atribuída pelo servidor e podem ser copiados. O navegador salva preferências localmente, separadas por perfil (não envia caminhos pessoais ao servidor).

## Fluxo de contribuição real (branch remota provisionada)
1. Aceitar convite GitHub e configurar Git, Node.js 22, JDK 21, GitHub CLI e Firebase CLI. Instale Node 22 e gh pelos sites oficiais. Windows: PowerShell, Git Bash ou CMD; macOS: zsh/bash; Linux: bash.
2. Opcional: conectar GitHub no ChatGPT (Configurações → Plugins/Apps → GitHub). Autorizar somente a conta/repositório correto. Consulte https://help.openai.com/pt-br/articles/11145903-connecting-github-to-chatgpt. A disponibilidade de escrita varia por interface/plano; nunca compartilhar tokens.
3. Clonar a branch pessoal, instalar `npm ci` e `npm ci --prefix functions`. Copiar os arquivos de ambiente de exemplo apenas quando inexistentes. Usar exclusivamente o projeto demo-orbita-local.
4. Em terminais separados, executar `firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage` e `npm run dev -- --mode emulator`.
5. Antes de qualquer PR executar `npm run quality:report`. Revisar relatórios em temp/quality-reports: internacionalização, ESLint (zero avisos/erros), testes, verificação das Functions, build, métricas e auditorias npm das duas pastas. Sonar é condicional à configuração. Não utilizar npm audit fix --force nem suprimir regras.
6. Registrar os testes funcionais e enviar somente a branch pessoal. PR para dev; administração revisa integração e PR dev → main. Não publicar em produção como colaborador.

## Inventário e comprovação de todas as Functions

Disponível em **Sócio → Desenvolver com Órbita → Functions · GitHub e Firebase produção**, e no capítulo **Functions e produção** do guia. A administração tem o fluxo de cinco passos e o seletor de deploy granular; colaboradores consultam o snapshot e, apenas com acesso concedido, executam a consulta de leitura. Simulação não consulta produção.

### 1. Conferir a integração e preparar o terminal
Após aprovação e merge dev → main, confira o commit da main e a versão do site Render. O site e o backend podem ser publicados em momentos diferentes. Instale Google Cloud CLI (https://cloud.google.com/sdk/docs/install) e Firebase CLI na máquina autorizada. Execute na raiz do repositório:

```
gcloud --version
gcloud auth list
git status --short --branch
git fetch origin --prune
```

Se necessário, autentique sua própria conta com `gcloud auth login`. Não compartilhe tokens ou credenciais. Colaboradores permanecem na branch pessoal.

### 2. Gerar e importar o relatório (somente leitura)

```
npm run functions:inventory
```

O comando consulta o projeto comercio-cloud, região southamerica-east1, e mostra main/dev com versão/commit, a tabela de cada Function e os totais de estados. A consulta não executa deploy. O arquivo gerado fica em `temp/functions-inventory/report.json`. Importe em Administração → Desenvolvedores Órbita → Functions · GitHub e Firebase produção → passo 2. O relatório sanitizado fica disponível aos DEV ativos. É uma fotografia, não telemetria ao vivo. Não confunda com summary.json de qualidade. Guarde `temp/functions-inventory/receipts.json` na máquina administrativa e em backup seguro.

### 3. Interpretar a situação e decidir a ordem de revisão

| Status | Interpretação |
| --- | --- |
| current | Recibo corresponde à revisão ativa e assinatura do código da main. Versão SemVer anterior pode estar atualizada se a assinatura não mudou. |
| pending | Recibo válido, assinatura diferente da main. Revise alteração direta e dependências antes de publicar. |
| missing | Function exportada na main, não localizada pela consulta. Confirme projeto, região e configuração. |
| unknown | Sem recibo correspondente à revisão ativa. Não significa automaticamente desatualizada; a data de updateTime não revela a versão histórica. |
| outside-main | Encontrada em produção/dev, não exportada na main. Investigue; não exclua automaticamente. |

ACTIVE não comprova versão nem homologação funcional. devChanged compara dev com main, não o backend em produção. O contador de recibos válidos soma evidências de versões comprovadas, inclusive pending; não é a quantidade current. O inventário analisa index/bootstrap, manifests, configuração Firebase e dependências compartilhadas conservadoramente; importações dinâmicas ou configuração externa exigem revisão manual. Não interprete todos os pending como alteração direta. Não interprete ausência de pending como 100% de atualização se existirem unknown ou missing.

No painel é possível buscar pelo nome, filtrar status e visualizar versão, commit, revisão, runtime e data. Use o prompt de diagnóstico para enviar o report.json sanitizado à IA. Não compartilhe recibos, tokens, credenciais ou dados de clientes. Se não houver evidência histórica confiável para um unknown, uma nova publicação planejada registra uma referência comprovada; não recupera a versão histórica. Revise e escalone em lotes pequenos, priorizando o fluxo operacional afetado.

### 4. Admin: deploy de uma Function revisada

Na máquina administrativa, pare os servidores locais, confira que a árvore está limpa e execute somente após merge:

```
git status --short --branch
git fetch origin --prune
git switch main
git pull --ff-only origin main
git status --short --branch
git rev-parse HEAD
git rev-parse origin/main
```

Se houver alteração local ou algum comando falhar, pare. Os hashes devem coincidir. Instale dependências com `npm ci --prefix functions` se necessário e confira status novamente. Nunca use reset/clean para contornar proteção. Mantenha os recibos e dados locais. No painel de inventário, escolha a Function (pending, missing ou unknown), confirme a revisão e copie **somente um** comando:

```
npm run functions:inventory -- --deploy NOME_DA_FUNCTION
```

Valide configuração externa, secrets e impacto antes de executar. O comando chama o deploy sequencial existente para um endpoint, verifica se uma nova revisão está ativa no Google Cloud e registra commit, versão e assinatura do código. Ele não executa deploy geral ou exclusão, nem altera IAM. Regras Firestore/Storage, índices e secrets são tratados separadamente.

### 5. Revalidar, publicar o snapshot e homologar
Após cada endpoint, execute novamente `npm run functions:inventory`, confira current, versão/commit comprovados, revisão ativa e data; interrompa se houver falha. Reimporte report.json e preserve receipts.json. Se a revisão ou recibo não corresponder, não declare sucesso. Um deploy externo sem recibo fica unknown. Para comprovação integral, todas as Functions exportadas na main precisam estar current; avalie qualquer outside-main separadamente. Teste os fluxos no emulador primeiro e depois em produção de modo controlado e autorizado.

## FAQ
- Timeout Functions: ver Node 22, dependências, inicialização e logs. Diagnóstico: FUNCTIONS_DISCOVERY_TIMEOUT=60 (sintaxe depende do terminal), reiniciar emulador.
- ESLint: analisar arquivo, linha e regra; corrigir causa. npm audit nas duas pastas: atualizar menor versão compatível e testar.
- Portas: identificar processo antes de encerrar; nunca finalizar processos não reconhecidos.
- Credenciais: rotacionar/revogar na origem, notificar administração, nunca colar valores em IA. Para chave de criptografia, planejar migração. Secrets de produção gerenciados apenas pela administração.
- Se a regra de aprovação do último push bloquear: revisão independente, não remover proteção por conta própria.

## Roteiro prático: implementar, validar e compartilhar com IA (contribuição real)

1. Na página Sócio → Desenvolver com Órbita, configure o caminho absoluto e o terminal. Use os botões de copiar para clonar/atualizar a branch pessoal. Confirme `git status --short --branch` antes de editar. Não use a main para desenvolvimento.
2. Defina a tarefa, perfil, critérios de aceite e teste com dados fictícios. Utilize o prompt de desenvolvimento para ChatGPT ou trabalhe localmente. Após a IA publicar na branch pessoal, atualize-a pelo capítulo Ambiente local.
3. Revise `git diff`, `git diff --cached` e os arquivos alterados. Adicione somente os arquivos pretendidos e crie um commit. Se a branch precisa de mudanças de dev, integre-as na sua branch limpa e resolva os conflitos antes dos testes; não use force push.
4. Copie o bloco **Trocar para sua branch, atualizar, testar e gerar ZIP** do capítulo Qualidade. Encerre os processos Vite/emulador antes de executá-lo: ele verifica se há alterações locais, busca a branch atribuída, troca para ela, atualiza com pull --ff-only, verifica o nome/commit, instala as dependências nas duas pastas e executa `npm run quality:share`. Se houver alterações, conflito, ausência da branch ou falha de instalação, pare e resolva a causa; não force nem descarte arquivos. A branch pessoal deve existir no GitHub e conter o script quality:share (se estiver desatualizada, integre dev conscientemente, pelo capítulo 4 — Implementação e correções). O terminal permanece na branch pessoal; relatórios da dev integrada ou main não validam a contribuição individual. O comando executa a qualidade e cria **um ZIP novo em temp/quality-reports/** mesmo se houver etapas falhas. A saída indica o nome exato; não compacte toda a pasta temp. O ZIP lista somente saídas da execução atual, não inclui .env, dados de emulação, recibos ou logs antigos. Logs de testes podem conter informações sensíveis: revise antes de compartilhar. Não edite o código durante a execução.
5. Na aba Qualidade, importe **temp/quality-reports/summary.json**. Deve ser da branch atribuída, com commit e data identificados. Uma árvore alterada ou relatório antigo não comprova o commit. Sonar sem token é não executado; testes ignorados e quality gate exigem verificação própria.
6. Use o botão para copiar o prompt de análise, abra ChatGPT e anexe manualmente o ZIP mais recente. Peça correção das falhas sem reduzir segurança. Use o FAQ pesquisável para encontrar prompts e comandos por erro. Gere relatório novamente após a correção e novo commit.
7. Revise a PR: objetivo, versão, commit, requisitos, evidências de teste (inclusive ignorados), mudanças de backend, riscos e validação manual. Envie a branch pessoal e abra PR para dev. Acompanhe Actions no commit atual; corrija falhas na mesma branch. A administração revisa e integra, testa dev, abre PR dev → main, aguarda checks e revisores e somente então autoriza merge e publicação.
8. No Render, confira a versão e o deploy do commit da main. O frontend e as Functions podem ter versões diferentes. O administrador consulta o inventário e publica só endpoints comprovadamente necessários. Importe **temp/functions-inventory/report.json** em Administração → Desenvolvedores → Functions · GitHub e Firebase produção. Não confunda com o summary.json da qualidade.

### Diagnóstico de bloqueio de deploy

Na máquina administrativa, antes de qualquer deploy:

```
git fetch origin
git branch --show-current
git status --short --branch
git rev-parse HEAD
git rev-parse origin/main
git diff -- functions/package.json functions/package-lock.json
```

A branch tem que ser main, os hashes devem coincidir e o status não pode listar arquivos. Revise mudanças legítimas e preserve-as em uma branch de desenvolvimento ou stash seletivo, nunca descarte tudo com reset/clean. `temp/` e `.emulator-data/` são ignorados no Git (preserve os recibos e os dados locais). Execute `npm ci --prefix functions`, confira novamente o status e, somente com autorização, use o comando de deploy granular acima. O script não permite contornar a proteção e agora informa os arquivos pendentes.

### Outros erros recorrentes
- **npm ci / ERESOLVE:** confira Node 22 e divergência de manifest/lockfile nas duas pastas; corrija na branch pessoal, sem force ou legacy-peer-deps.
- **Relatório de branch incorreta:** faça pull da branch atribuída e gere nova execução; não edite o JSON para passar na validação.
- **Build top-level await, MIME text/jsx ou tela branca:** investigue logs do build e console/rede; preserve o target e confirme o artefato no ambiente correto.
- **i18n:** chave objeto em vez de string ou tradução ausente; revise PT/EN/JA e teste no navegador.
- **Testes ignorados:** informe requisitos de emulador/FFmpeg; não confunda skipped com sucesso.
- **Sonar:** consultar quality gate real e cobertura; se não executou, declare a limitação e não compartilhe tokens.
- **PR bloqueada:** conferir Actions, checks obrigatórios e revisão independente. Nunca desativar proteções para publicar.
- **Firebase permission-denied/internal:** reproduzir no emulador com perfil fictício e revisar regras, autorização e isolamento entre tenants; nunca desabilitar regras.

## Iniciar em modo desenvolvedor (capítulo 3)

Os oito capítulos do manual são cards numerados que podem ser abertos e fechados independentemente; os atalhos levam diretamente à inicialização, qualidade e FAQ. No topo do guia, selecione um dos dois fluxos. O modo vale para todos os capítulos e fica salvo neste navegador. No Vite em modo emulator, a simulação é a preferência inicial:

- **Branch pessoal:** preserva alterações locais (interrompe se houver), busca e troca para a branch atribuída, atualiza com pull --ff-only, confirma a branch e instala dependências.
- **Simulação local:** antes da atribuição simulada, instale no checkout atual para iniciar o emulador. Após o aceite fictício, os comandos selecionam a branch pessoal local existente ou criam a branch a partir de dev local, sem buscar, puxar ou publicar a referência simulada no GitHub. Nenhum commit existente é descartado. A integração opcional de dev local usa somente fast-forward; divergências exigem revisão manual. Não publique a branch simulada.

Siga as subetapas numeradas e copie os blocos do terminal escolhido:
1. Feche os servidores anteriores com Ctrl+C; instale dependências no checkout pretendido.
2. Prepare os arquivos .env.emulator e functions/.env.demo-orbita-local se inexistentes. Verifique também functions/.env.local e functions/.secret.local; use exclusivamente valores fictícios e não conecte serviços externos de produção.
3. Terminal 1: defina FUNCTIONS_DISCOVERY_TIMEOUT=60 na sessão e execute `firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage`. Aguarde a confirmação e verifique carregamento das Functions, não apenas a mensagem de emuladores prontos.
4. Terminal 2: execute o bloco que define as variáveis VITE_* de demonstração e `npm run dev -- --mode emulator`. O frontend usa explicitamente demo-orbita-local e VITE_USE_EMULATORS=true. Os ajustes são da sessão do terminal, não do ambiente de produção.
5. Abra a URL que o Vite informar, normalmente http://localhost:5173, confira o aviso de emulação e use dados fictícios. Abra http://localhost:5173/#/parceiros/portal para o perfil DEV.
6. Terminal opcional: confira versões, branch e commit; finalize os servidores com Ctrl+C.

O capítulo 5 verifica a branch atribuída nos dois modos, mas em simulação executa `npm run quality:share -- --simulation` (sem fetch/pull), com marcação no summary.json. Importação de relatório simulado só no modo simulação; contribuição real recusa esse arquivo. Checklists são separados e a publicação é indisponível no modo simulado. Não altere manualmente o JSON para passar na validação. Para passar a contribuir realmente, confirme o provisionamento e revise se há commits locais de simulação antes de selecionar a contribuição real; em dúvida, mantenha um checkout separado.

### Recuperação segura: EPERM / EBUSY / esbuild.exe

1. Interrompa Vite e Firebase Emulator com Ctrl+C em seus terminais originais antes de qualquer instalação ou geração de relatório.
2. Se houver bloqueio de arquivo (EPERM/EBUSY ao remover esbuild.exe), identifique o processo e o caminho. PowerShell:
   ```powershell
   Get-Process -Name esbuild -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, Path
   ```
   CMD ou Git Bash no Windows:
   ```
   powershell.exe -NoProfile -Command "Get-Process -Name esbuild -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, Path"
   ```
   Linux e macOS (Bash/Zsh):
   ```bash
   ps -ax -o pid=,command= | grep '[e]sbuild' || true
   ```
3. Encerre somente o processo reconhecido do próprio projeto pelo terminal original ou gerenciador de tarefas. Se persistir, reinicie o computador e revise permissões e eventual bloqueio por software de segurança com o administrador da máquina. Não desative antivírus, não execute como administrador por padrão, não mate todos os processos Node, não exclua lockfiles e não use npm install para mascarar o erro.
4. Repita o bloco de instalação/qualidade inteiro. Em caso de falha, os comandos interrompem a execução; não inicie Vite com uma instalação incompleta.

### Branch remota ausente

`fatal: couldn't find remote ref dev-orbita-...` significa que o Git não encontrou a referência remota solicitada. Em simulação, selecione Simulação local: use dev local já disponível e o bloco do capítulo 5, sem fetch/pull da branch pessoal. Em contribuição real, interrompa e peça confirmação de nome, conta e provisionamento à administração. Não crie uma branch remota para contornar o erro. Para testar uma nova versão, atualize dev real separadamente e, com árvore limpa, use o bloco do capítulo 4 para avançar a branch simulada por fast-forward. Se divergir, não use reset/force; preserve os commits.

### Navegação e identificação da branch

Capítulos, subetapas numeradas, blocos de comandos e orientações opcionais/FAQ podem ser recolhidos individualmente. Expandir/recolher todos também controla os níveis internos; o botão Copiar do bloco de comandos continua disponível quando o código está recolhido.

Os comandos de revisão, comparação e envio verificam primeiro se a branch individual atribuída está ativa; se não estiver, interrompem sem trocar ou descartar alterações. Use a atualização da branch pessoal no capítulo 3 quando necessário. A comparação usa explicitamente origin/dev...refs/heads/<branch-atribuída> em contribuição real e refs/heads/dev...refs/heads/<branch-atribuída> em simulação para commits e lista mudanças locais de backend separadamente. Integrar dev é uma operação distinta, que exige árvore limpa e confirma a branch de destino antes do merge; o modo simulado não busca referências remotas. Nenhum desses comandos publica em main ou faz deploy.


### Navegação e histórico de qualidade

O histórico de qualidade pode ser recolhido completamente e é organizado por ano, mês e dia no horário de Brasília, com execuções recentes primeiro. No manual, Recolher automaticamente vem ligado: abrir um card recolhe seus irmãos do mesmo nível, sem apagar a seleção dos filhos. Desligue a chave para manter vários cards abertos; a preferência fica salva no navegador por conta DEV. Expandir todos e Recolher todos continuam disponíveis independentemente da chave.


## Estúdio do Órbit — Kokoro-82M (opcional)

O Python 3.12 e o pip **não são dependências obrigatórias** do desenvolvimento do Órbita. Os comandos comuns de npm, Firebase Emulator e Vite e o workflow de qualidade permanecem independentes. As vozes Windows existentes continuam funcionando sem Kokoro.

Somente desenvolvedores que testarem a síntese Kokoro devem preparar o ambiente, uma vez em cada clone/máquina, seguindo a [documentação técnica](ESTUDIO_KOKORO.md). Na documentação do portal de sócios, capítulo **3 → 3.7**, selecione seu terminal e diretório para copiar os comandos de preparo e teste. O FAQ inclui diagnóstico de Python, pip, eSpeak NG e vozes indisponíveis. A instalação fica em ambiente virtual local e ignorado pelo Git, sem dependências no Firebase/Render. O pip normalmente vem com Python/venv. Há uma opção JavaScript (kokoro-js), mas a compatibilidade em português brasileiro e com as exportações do Órbita ainda precisa ser validada antes de substituir a integração Python. O teste de WAV real exige modelo preparado; um teste ignorado não comprova áudio.


## Estúdio do Órbit — FFmpeg e MP4 (opcional)

No portal de sócios, acesse capítulo **3 → 3.8**. Instale FFmpeg e FFprobe somente se precisar gerar/testar MP4 no ambiente local. Os comandos de instalação, verificação e teste são adaptados ao terminal. Não é requisito para npm ci, demais módulos, Kokoro, Firebase ou Render. O formato MP4 com H.264/yuv420p e AAC (se houver áudio) é indicado para compartilhamento, inclusive WhatsApp; tamanho e duração ainda podem limitar o envio. Veja [manual de exportação](estudio-orbit.md).

## Integração de PR e evidência do commit (0.73.16)

Capítulos 5 e 6: encerre os servidores antes de reinstalar dependências; execute o bloco da branch atribuída no terminal selecionado. Para retestar um commit já instalado, use o bloco de reteste sem troca de branch. Na dev integrada, o administrador pode usar:

```
npm run quality:share -- --skip-sonar
npm run quality:verify
```

A primeira etapa executa i18n, ESLint com zero avisos, auditorias npm completas dos dois pacotes, testes frontend/Functions, verificação Functions, build e métricas, e gera summary.json + ZIP. Sonar fica explicitamente não executado (não aprovado); para executar quando configurado, omita --skip-sonar. A simulação usa também --simulation nos dois comandos. A segunda etapa verifica árvore limpa, branch, commit, versão e resultados obrigatórios do summary.json; o bloco de push da branch pessoal exige essa evidência. A validação local não substitui CI/revisão, nem comprova testes ignorados; registre testes manuais e limitações. Corrija falhas na mesma branch, crie commit e gere novo ZIP. Não edite relatórios para passar. Acompanhe o commit integrado em dev no GitHub Actions; a administração valida dev e abre PR para main. Sonar permanece exigido no CI somente se configurado.

## Conferência do backend antes e depois da PR

No capítulo 7, compare os arquivos da branch pessoal com dev e consulte o inventário publicado (timestamp e commits dev/main). Se tiver autorização expressa para leitura de produção, instale o Google Cloud CLI, autentique sua própria conta e execute, na raiz:

```
git fetch origin --prune
npm run functions:inventory
```

Sem permissão, peça um snapshot ao administrador. Não execute em simulação; não é necessário conceder acesso Google Cloud a todos os desenvolvedores. current = recibo compatível com a revisão e assinatura; pending = recibo confirmado com assinatura diferente da main; missing = endpoint exportado pela main não localizado; unknown = sem comprovação, não obriga deploy; devChanged = diferença dev/main, não evidência de publicação. O administrador reconsulta após merge e publica report.json no painel, preservando receipts.json. Nenhum deploy deve ser executado pelo colaborador.

### FAQ: CORS/internal/503 e cota de CPU do Cloud Run

Se o preflight OPTIONS falhar, anote versão, data/hora e status HTTP. Uma resposta 503 pode não conter os cabeçalhos CORS esperados. Recarregue com Ctrl+F5, confira o estado antes de repetir escritas e, com autorização de leitura, consulte o log (últimas duas horas):

```
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=command AND severity>=ERROR" --project=comercio-cloud --freshness=2h --limit=30 --format="table(timestamp,httpRequest.requestMethod,httpRequest.status,textPayload)"
```

Se o log indicar run.googleapis.com/cpu_allocation, a administração deve conferir a quota regional e uso de CPU no Google Cloud Console. É diferente de erro de permissão ou configuração CORS. Avalie uso e custos antes de solicitar mudança de quota; não use no-cors, não altere IAM ou regras e não faça deploy geral. A consulta não altera produção. Revise e sanitize logs antes de compartilhar. Referência: https://docs.cloud.google.com/run/quotas.

## Qualidade completa por contribuição (0.83.2)

Na área **Desenvolver com Órbita → Qualidade**, use o card **Integração completa · Firestore Emulator** após instalar as dependências e registrar o commit na branch atribuída. Encerre Vite e emuladores antes do teste. Em contribuição real, o comando equivalente é:

```powershell
npm run quality:integration
npm run quality:verify
```

Na simulação local:
```powershell
firebase emulators:exec --only firestore --project demo-orbita "npm run quality:share -- --simulation --skip-sonar"
npm run quality:verify -- --simulation
```

Confira zero erros/avisos ESLint e zero vulnerabilidades em **ambos** os pacotes. Revise testes ignorados (integração Firestore, Bash, FFmpeg, Kokoro), não apenas o código de saída. Gere novo ZIP depois de corrigir e fazer commit; importe summary.json e compartilhe somente relatórios sanitizados. PR de contribuição real destina-se a dev; main, deploy e homologação são responsabilidade da administração. Consulte [QUALITY_CHECKS.md](QUALITY_CHECKS.md) e [ACESSIBILIDADE_LAYOUT.md](ACESSIBILIDADE_LAYOUT.md) para o padrão de qualidade e responsividade.

## Suporte assistido e sincronização
Para investigar chamados sem operar dados reais de clientes, use exclusivamente o emulador e cenários de filas pendentes. Consulte [Suporte assistido](SUPORTE_ASSISTIDO.md): diagnóstico sanitizado, exportação de pendências, conflito por produto, permissões por chamado, revogação e roteiro de teste. Nunca solicitar credenciais, limpar os dados do navegador do cliente ou reenviar contagens sem conferir o saldo.

### Regressão de sincronização e anexos de suporte
- `node --test tests/offline-sync.test.js tests/sales-workspace-freshness.test.js tests/support-attachments.test.js`: fila persistente, cenário de cadastro legado 4 → 55, checagem de saldo, conflito/isolamento, CSV sanitizado e validação de anexos.
- `npm run quality:e2e`: navegador e emuladores dedicados; inclui anexar CSV, download original/renomeado, recuperação de cadastro e contagem no Firebase emulado.
- `npm run quality:report`: relatório do projeto; depois de aprovado, atualizar main e somente as Functions alteradas com o inventário. Na 0.90.0: `command`, `workspace`, `supportTickets` e regras do Storage (deploy separado `firebase deploy --only storage --project comercio-cloud`).
- Na homologação, não usar dados pessoais nos testes automatizados. Para o dispositivo real, seguir [Backup e restauração](BACKUP_RESTAURACAO.md), baixar relatório técnico CSV e manter o JSON da fila em local protegido. Não forçar edição nem descartar operações para atingir uma quantidade.
