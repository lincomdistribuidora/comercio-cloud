# Qualidade de código e relatórios locais

**Revisado em:** 08/12/2026 · pacote `0.26.8` · branch `dev`.

O comando `npm run quality:report` reúne ESLint, testes da raiz, verificação/testes das Functions, build do modo emulator e Sonar (quando há `SONAR_TOKEN`). Os artefatos vão para `temp/quality-reports/`. Leia o resultado de cada etapa separadamente: um ESLint com saída zero não comprova que testes, build ou Sonar terminaram sem falha.

## Instalar e executar

Na raiz do repositório, depois de atualizar `dev`:

```powershell
git switch dev
git pull --ff-only origin dev
npm ci
npm --prefix functions ci
npm run quality:report
```

O relatório principal é `temp/quality-reports/summary.json`. Os resultados de ESLint, testes, Functions, build e Sonar também são separados em arquivos da mesma pasta. Para rodar somente ESLint:

```powershell
npm run lint
```

Para gravar uma saída JSON detalhada manualmente:

```powershell
New-Item -ItemType Directory -Force temp/quality-reports | Out-Null
node .\node_modules\eslint\bin\eslint.js . --format json --output-file .\temp\quality-reports\eslint.json
```

O código de saída `0` do ESLint pode ocorrer mesmo que existam warnings. Para afirmar que não há avisos, some os campos `warningCount` e `errorCount` em todos os objetos de `eslint.json`. Em 08/12/2026, o relatório local enviado para esta revisão listou 266 arquivos com 0 erros, 0 warnings e 0 erros fatais.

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
