# Qualidade de código e relatórios locais

**Revisado em:** 28/12/2026 · pacote `0.83.1` · branch `dev`.

O comando `npm run quality:report` reúne ESLint, testes da raiz, verificação/testes das Functions, build do modo emulator e Sonar (quando há `SONAR_TOKEN`). Os artefatos vão para `temp/quality-reports/`. Leia o resultado de cada etapa separadamente: um ESLint com saída zero não comprova que testes, build ou Sonar terminaram sem falha.



## Histórico automático para perfis DEV

A workflow `.github/workflows/development-quality-history.yml` é executada em cada push integrado à branch `dev`. Ela registra o resultado do ESLint (com erros, avisos e até 30 apontamentos), testes, verificação das Functions, build, métricas do tamanho final dos arquivos gerados e `npm audit` do frontend e das Functions. O quality gate reprova a execução se uma dessas etapas falhar ou se houver avisos do ESLint/vulnerabilidades.

Os resumos ficam em `reports/history.json` na branch técnica `quality-history`; cada execução também gera um commit nessa branch, preservando o histórico no Git. A tela **Área do sócio → Desenvolvimento Órbita → Qualidade e segurança** mostra as últimas 50 execuções para quem estiver com perfil DEV ativo. Os logs completos continuam no link da execução do GitHub Actions. A callable confere novamente o status ativo no backend antes de entregar os dados.

O Sonar é opcional e só roda quando o segredo `SONAR_TOKEN` estiver configurado nos GitHub Actions. Cobertura permanece como “não informada” até o projeto gerar e publicar um relatório de cobertura que o Sonar consiga consumir; não é calculada por estimativa. A auditoria de dependências usa `npm audit` em ambos os lockfiles. O histórico também registra tamanho total e gzip do build, separa JavaScript e CSS e lista os oito maiores assets. A versão do pacote acompanha cada registro para comparar a evolução entre commits.

## Publicação segura das Functions

Use os scripts para impedir que dezenas de revisões subam em paralelo:

```powershell
npm run deploy:function -- --name workspace --project comercio-cloud
npm run deploy:functions -- --project comercio-cloud
```

O primeiro publica uma Function; o segundo lê as exportações de `functions/src/index.js` e publica uma por vez, parando se alguma falhar. Isso reduz a pressão de CPU e de chamadas à API durante o deploy. Cotas regionais do Cloud Run e permissões IAM ainda podem impedir uma publicação; o script interrompe a fila para você consultar o erro sem continuar tentando as demais. O comando manual `firebase deploy --only functions:orbita` continua publicando o codebase inteiro em paralelo e deve ser evitado neste fluxo.

## Instalar e executar

Na raiz do repositório, depois de atualizar `dev`:

```powershell
git switch dev
git pull --ff-only origin dev
npm ci
npm --prefix functions ci
npm run quality:report
```

O relatório principal é `temp/quality-reports/summary.json`. Os resultados de ESLint, testes, Functions, build, métricas do build e Sonar também são separados em arquivos da mesma pasta. O arquivo `build-metrics.json` registra o tamanho total, gzip, JavaScript, CSS e os maiores arquivos do `dist`. Para rodar somente ESLint:

```powershell
npm run lint
```

Para gravar uma saída JSON detalhada manualmente:

```powershell
New-Item -ItemType Directory -Force temp/quality-reports | Out-Null
node .\node_modules\eslint\bin\eslint.js . --format json --output-file .\temp\quality-reports\eslint.json
```

Desde a 0.83.1, tanto `npm run lint` como o relatório de qualidade usam `--max-warnings 0`: qualquer aviso do ESLint reprova o comando. A auditoria da raiz e das Functions deve informar zero vulnerabilidades no momento da execução. O resultado não garante que novas vulnerabilidades não sejam publicadas depois.

## Integração real emulada antes da PR

Feche os emuladores que estejam usando a porta 8080. Com Firebase CLI disponível no PATH e Java compatível com a versão instalada, execute na raiz, em uma árvore Git limpa:

```powershell
npm run quality:integration
npm run quality:verify
```

O comando inicia somente o Firestore Emulator com o projeto fictício `demo-orbita`, executa o relatório completo com ZIP e encerra o emulador. Nunca use um ID de produção para esse teste. As verificações de criação/site/regras/isolamento, migração concorrente e idempotência offline usam o Firestore real emulado; a migração consulta as páginas de produtos, clientes e financeiro separadamente e confirma que os dados privados não são retornados na visão geral. As negativas de permissão esperadas podem gerar logs do SDK e são parte dos testes de isolamento, não avisos do ESLint.

O teste de simulação Bash é destinado a Linux/macOS/WSL (é ignorado pelo Node no Windows); o teste MP4 requer FFmpeg e FFprobe no PATH; o teste local da voz Kokoro exige o modelo opcional preparado. Confira explicitamente a contagem de testes ignorados. O Sonar requer seu próprio token e nunca deve ser considerado aprovado quando não executado.

## SonarQube Cloud

O scanner é instalado com `npm ci`. Sonar requer projeto configurado e `SONAR_TOKEN`. Sem token, o script registra que a etapa foi ignorada e continua as demais verificações. Node.js 22.12 ou superior é requerido pelo scanner atual.

No PowerShell, leia o token sem exibi-lo e remova-o do ambiente após a execução:

```powershell
$sonarSecure = Read-Host "Token do SonarQube Cloud" -AsSecureString
$env:SONAR_TOKEN = [System.Net.NetworkCredential]::new("", $sonarSecure).Password
npm run quality:report
Remove-Item Env:SONAR_TOKEN
```

Não salve o token em arquivo versionado ou em `VITE_*`.

## Guardar e compartilhar resultados

Confira os arquivos antes de compartilhar. Relatórios e logs podem conter caminhos locais, dados de teste ou informações do ambiente; não anexe `.env`, credenciais, tokens ou arquivos de dados. Se apenas ESLint tiver divergência, envie `eslint.json` ou compacte somente `eslint-console.txt`. Para falha em outra etapa, envie apenas o relatório daquela etapa e as últimas linhas relevantes do console.

Os arquivos gerados podem ser preparados para commit quando o time solicitar o relatório, após revisão de conteúdo:

```powershell
git add temp/quality-reports
git commit -m "test: [v0.26.8] registra relatório local de qualidade"
```

Não faça `git push` de logs automaticamente; confirme o conteúdo e o destino da branch. A pasta pode ser incluída no `.gitignore` do checkout local conforme a política do projeto.

## Diagnóstico de falhas do navegador/emuladores

No primeiro terminal PowerShell:

```powershell
New-Item -ItemType Directory -Force temp/quality-reports | Out-Null
firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage 2>&1 | Tee-Object temp/quality-reports/firebase-emulators.txt
```

No segundo terminal:

```powershell
npm run dev -- --mode emulator 2>&1 | Tee-Object temp/quality-reports/vite-dev.txt
```

Reproduza o erro uma vez. Se ele só aparecer no navegador, compartilhe a primeira mensagem completa do Console e a requisição falhada (URL, status e resposta), removendo tokens e dados pessoais. Não envie logs enormes se o arquivo filtrado da etapa que falhou for suficiente.

### Simulação Bash no Windows

O teste de simulação usa Git Bash quando executado no Windows, com diretório convertido e PATH preparado dentro do shell. A ausência de Bash mantém o teste ignorado. Execute `bash --version`, `npm run quality:integration` e `npm run quality:e2e` antes da PR; verifique o resultado do teste de simulação e da exportação real.

### Google no E2E sem rede externa (0.96.1)

Execute `npm run quality:e2e` somente depois de encerrar os emuladores locais já abertos. O projeto isolado `demo-orbita-e2e` mantém o bloqueio de rede não local do Playwright. O build nesse modo substitui somente o transporte do popup OAuth por uma credencial fictícia Google aceita pelo Firebase Auth Emulator. O teste clica no botão real, exige sucesso de `accounts:signInWithIdp`, confirma o UID sem criar outra identidade e valida o provedor Google no token. Não injeta sessão nem permissões: as regras e Functions reais emuladas são utilizadas.

O popup oficial depende de `apis.google.com` e precisa ser homologado separadamente em um navegador com rede; o visualizador 3D externo também não faz parte deste E2E offline. Ambos continuam disponíveis no build normal. O relatório HTML pode usar outra porta se a 9323 estiver ocupada: `npx playwright show-report temp/e2e-report --port 9324`.
