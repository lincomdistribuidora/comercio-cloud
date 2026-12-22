# Desenvolvimento do Órbita

A documentação interativa fica em Sócio → Desenvolver com Órbita, após aprovação do perfil DEV. Configure o caminho da pasta e terminal; os blocos usam sua branch pessoal atribuída pelo servidor e podem ser copiados. O navegador salva preferências localmente, separadas por perfil (não envia caminhos pessoais ao servidor).

## Fluxo
1. Aceitar convite GitHub e configurar Git, Node.js 22, JDK 21, GitHub CLI e Firebase CLI. Instale Node 22 e gh pelos sites oficiais. Windows: PowerShell, Git Bash ou CMD; macOS: zsh/bash; Linux: bash.
2. Opcional: conectar GitHub no ChatGPT (Configurações → Plugins/Apps → GitHub). Autorizar somente a conta/repositório correto. Consulte https://help.openai.com/pt-br/articles/11145903-connecting-github-to-chatgpt. A disponibilidade de escrita varia por interface/plano; nunca compartilhar tokens.
3. Clonar a branch pessoal, instalar `npm ci` e `npm ci --prefix functions`. Copiar os arquivos de ambiente de exemplo apenas quando inexistentes. Usar exclusivamente o projeto demo-orbita-local.
4. Em terminais separados, executar `firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage` e `npm run dev -- --mode emulator`.
5. Antes de qualquer PR executar `npm run quality:report`. Revisar relatórios em temp/quality-reports: internacionalização, ESLint (zero avisos/erros), testes, verificação das Functions, build, métricas e auditorias npm das duas pastas. Sonar é condicional à configuração. Não utilizar npm audit fix --force nem suprimir regras.
6. Registrar os testes funcionais e enviar somente a branch pessoal. PR para dev; administração revisa integração e PR dev → main. Não publicar em produção como colaborador.

## Inventário de Functions (admin autorizado)
Instale Google Cloud CLI: https://cloud.google.com/sdk/docs/install. Faça login com uma conta com leitura de Cloud Functions. Execute da raiz:

```
gcloud auth login
git fetch origin --prune
npm run functions:inventory
```

Importe temp/functions-inventory/report.json em Administração → Desenvolvedores Órbita. O relatório sanitizado fica disponível também aos DEV ativos. É uma fotografia da consulta, não telemetria ao vivo. O Firebase fornece updateTime/revision, não a versão SemVer do Git. Sem recibo confirmado, a versão fica desconhecida mesmo que a Function exista. Guarde temp/functions-inventory/receipts.json (sem segredos), faça backup; o histórico anterior não pode ser reconstruído com certeza apenas pelos horários.

Para futuras publicações, somente na main limpa e igual a origin/main, com autorização de produção:

```
git switch main
git pull --ff-only origin main
npm run functions:inventory -- --deploy NOME_DA_FUNCTION
```

O comando chama o deploy sequencial existente para um endpoint, verifica revisão ativa nova no Google Cloud e registra commit, versão e assinatura do código. Reimportar o relatório após a publicação. Mudanças no index/manifesto, dependências compartilhadas e Firebase config são analisadas conservadoramente; importações dinâmicas ou config externa exigem revisão manual. Não há exclusão automática, nem deploy geral, nem alteração de IAM. Regras Firestore/Storage, índices e secrets são tratados separadamente. Para deploy externo, sem recibo, a versão fica desconhecida. Não interpretar ausência de pendências conhecidas como confirmação de todas as versões.

## FAQ
- Timeout Functions: ver Node 22, dependências, inicialização e logs. Diagnóstico: FUNCTIONS_DISCOVERY_TIMEOUT=60 (sintaxe depende do terminal), reiniciar emulador.
- ESLint: analisar arquivo, linha e regra; corrigir causa. npm audit nas duas pastas: atualizar menor versão compatível e testar.
- Portas: identificar processo antes de encerrar; nunca finalizar processos não reconhecidos.
- Credenciais: rotacionar/revogar na origem, notificar administração, nunca colar valores em IA. Para chave de criptografia, planejar migração. Secrets de produção gerenciados apenas pela administração.
- Se a regra de aprovação do último push bloquear: revisão independente, não remover proteção por conta própria.

## Roteiro prático: implementar, validar e compartilhar com IA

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

Os oito capítulos do manual são cards numerados que podem ser abertos e fechados independentemente; os atalhos levam diretamente à inicialização, qualidade e FAQ. Na inicialização, selecione um dos dois fluxos:

- **Branch pessoal:** preserva alterações locais (interrompe se houver), busca e troca para a branch atribuída, atualiza com pull --ff-only, confirma a branch e instala dependências.
- **Simulação no checkout atual:** instala dependências sem trocar ou criar branches. Útil para testar cadastro, aceite e vínculo simulados no emulador. Um aceite simulado não cria uma branch GitHub real e não autoriza importar um relatório da dev como contribuição individual.

Siga as subetapas numeradas e copie os blocos do terminal escolhido:
1. Feche os servidores anteriores com Ctrl+C; instale dependências no checkout pretendido.
2. Prepare os arquivos .env.emulator e functions/.env.demo-orbita-local se inexistentes. Verifique também functions/.env.local e functions/.secret.local; use exclusivamente valores fictícios e não conecte serviços externos de produção.
3. Terminal 1: defina FUNCTIONS_DISCOVERY_TIMEOUT=60 na sessão e execute `firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage`. Aguarde a confirmação e verifique carregamento das Functions, não apenas a mensagem de emuladores prontos.
4. Terminal 2: execute o bloco que define as variáveis VITE_* de demonstração e `npm run dev -- --mode emulator`. O frontend usa explicitamente demo-orbita-local e VITE_USE_EMULATORS=true. Os ajustes são da sessão do terminal, não do ambiente de produção.
5. Abra a URL que o Vite informar, normalmente http://localhost:5173, confira o aviso de emulação e use dados fictícios. Abra http://localhost:5173/#/parceiros/portal para o perfil DEV.
6. Terminal opcional: confira versões, branch e commit; finalize os servidores com Ctrl+C.

A validação da contribuição permanece no capítulo 5: exige a branch individual real; não troque ou publique branches automaticamente durante uma simulação.

### Navegação e identificação da branch

Capítulos, subetapas numeradas, blocos de comandos e orientações opcionais/FAQ podem ser recolhidos individualmente. Expandir/recolher todos também controla os níveis internos; o botão Copiar do bloco de comandos continua disponível quando o código está recolhido.

Os comandos de revisão, comparação e envio verificam primeiro se a branch individual atribuída está ativa; se não estiver, interrompem sem trocar ou descartar alterações. Use a atualização da branch pessoal no capítulo 3 quando necessário. A comparação usa explicitamente origin/dev...refs/heads/<branch-atribuída> para commits e lista mudanças locais de backend separadamente. Integrar dev é uma operação distinta, que exige árvore limpa, busca as referências e confirma a branch de destino antes do merge. Nenhum desses comandos publica em main ou faz deploy.
