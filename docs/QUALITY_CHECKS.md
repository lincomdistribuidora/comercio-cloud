# Qualidade de código e relatórios locais

O projeto usa ESLint para análise estática e SonarScanner for NPM para análise SonarQube Cloud. O comando de relatório executa lint, testes, verificação das Functions e build do modo emulador, salvando a saída em `temp/quality-reports/`.

## Instalação e execução

Na raiz do repositório, depois de atualizar a branch:

```powershell
npm ci
npm run quality:report
```

O relatório principal é `temp/quality-reports/summary.json`. Também são gravados arquivos separados para ESLint, testes da raiz, verificação/testes das Functions, build e Sonar. O script retorna código diferente de zero se lint, teste, verificação ou build falhar.

Os arquivos em `temp/quality-reports/` são intencionalmente versionáveis para que possam ser anexados ao próximo commit da branch `dev`. Revise-os antes de enviar; eles não devem conter tokens ou segredos.

## SonarQube Cloud

O scanner já é instalado por `npm ci`. A análise Sonar requer um projeto configurado no SonarQube Cloud e um token com permissão de análise. O identificador inicial está em `sonar-project.properties`; ajuste `sonar.projectKey` e `sonar.organization` se os identificadores exibidos na conta Sonar forem diferentes.

No PowerShell, solicite o token sem exibi-lo na tela, execute os relatórios e remova-o do ambiente ao terminar:

```powershell
$sonarSecure = Read-Host "Token do SonarQube Cloud" -AsSecureString
$env:SONAR_TOKEN = [System.Net.NetworkCredential]::new("", $sonarSecure).Password
npm run quality:report
Remove-Item Env:SONAR_TOKEN
```

Sem `SONAR_TOKEN`, o script não executa o scanner e grava essa informação em `sonar.txt`; ESLint, testes, check das Functions e build continuam sendo executados.

## Compartilhar os relatórios na branch dev

Depois de revisar os resultados:

```powershell
git add temp/quality-reports
git commit -m "test: [v0.25.5] registra relatórios locais de qualidade"
git push origin dev
```

O scanner npm atual requer Node.js 22.12 ou superior. Confira com `node --version`.
