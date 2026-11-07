
$ErrorActionPreference = "Continue"

# Gera o relatório na raiz do projeto.
$ProjectRoot = "D:\Area de trabalho nvme\LINCOM\comercio-cloud"
$OutputFile = Join-Path $ProjectRoot "log-ia-gpt-temp.md"

Set-Location $ProjectRoot

$Report = [System.Collections.Generic.List[string]]::new()

function Add-Section {
    param([string]$Title)
    $Report.Add("")
    $Report.Add("## $Title")
    $Report.Add("")
}

function Add-CommandOutput {
    param(
        [string]$Title,
        [scriptblock]$Command
    )

    Add-Section $Title
    $Report.Add('```text')

    try {
        $Result = (& $Command 2>&1 | Out-String)
        if ([string]::IsNullOrWhiteSpace($Result)) {
            $Result = "(sem saída)"
        }
        $Report.Add($Result.TrimEnd())
    }
    catch {
        $Report.Add("ERRO: $($_.Exception.Message)")
    }

    $Report.Add('```')
}

function Protect-Log {
    param([string]$Content)

    # Mascara tokens e credenciais comuns.
    $Content = $Content -replace '(?i)(Bearer\s+)[A-Za-z0-9._~+/=-]+', '$1[REDACTED]'
    $Content = $Content -replace '(?i)("?(access_token|refresh_token|id_token|sourceToken|private_key|client_secret)"?\s*[:=]\s*")[^"]*"', '$1[REDACTED]"'
    $Content = $Content -replace '(?i)(Authorization:\s*).+', '$1[REDACTED]'
    $Content = $Content -replace '(?i)(-----BEGIN [A-Z ]*PRIVATE KEY-----)[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----)', '[PRIVATE KEY REDACTED]'
    $Content = $Content -replace '(?i)(password|passwd|secret|api_key|apikey)\s*[:=]\s*["'']?[^"''\s,}]+', '$1=[REDACTED]'

    return $Content
}

$Report.Add("# Relatório temporário para análise")
$Report.Add("")
$Report.Add("- Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
$Report.Add("- Projeto: comercio-cloud")
$Report.Add("- Diretório: $ProjectRoot")
$Report.Add("- Este relatório não deve conter arquivos .env ou credenciais.")

Add-CommandOutput "Git - branch atual" {
    git branch --show-current
}

Add-CommandOutput "Git - último commit" {
    git log -1 --oneline
}

Add-CommandOutput "Git - situação da árvore de trabalho" {
    git status --short
}

Add-CommandOutput "Git - resumo das alterações" {
    git diff --stat
}

Add-CommandOutput "Versão do Node.js" {
    node --version
}

Add-CommandOutput "Versão do npm" {
    npm --version
}

Add-CommandOutput "Versão do Firebase CLI" {
    firebase --version
}

Add-CommandOutput "Configuração do Firebase (sem arquivos de ambiente)" {
    Get-Content ".\firebase.json"
}

Add-CommandOutput "Scripts do package.json das Functions" {
    node -e "const p=require('./functions/package.json'); console.log(JSON.stringify({name:p.name, engines:p.engines, scripts:p.scripts}, null, 2))"
}

Add-CommandOutput "Verificação estática das Functions" {
    Push-Location ".\functions"
    try {
        npm run check
    }
    finally {
        Pop-Location
    }
}

# Coleta o final do firebase-debug.log, se existir.
Add-Section "Final dos logs do Firebase CLI"

$DebugFiles = @(
    (Join-Path $ProjectRoot "firebase-debug.log"),
    (Join-Path $ProjectRoot "functions\firebase-debug.log")
)

$FoundLog = $false

foreach ($DebugFile in $DebugFiles) {
    if (Test-Path $DebugFile) {
        $FoundLog = $true
        $Report.Add("### $DebugFile")
        $Report.Add("")
        $Report.Add('```text')

        $Tail = Get-Content $DebugFile -Tail 1200 | Out-String
        $Report.Add($Tail.TrimEnd())

        $Report.Add('```')
        $Report.Add("")
    }
}

if (-not $FoundLog) {
    $Report.Add("Nenhum firebase-debug.log encontrado nos locais verificados.")
}

# Sanitiza o relatório inteiro antes de gravar.
$FinalText = Protect-Log ($Report -join [Environment]::NewLine)

Set-Content -Path $OutputFile -Value $FinalText -Encoding UTF8

Write-Host ""
Write-Host "Relatório gerado:" -ForegroundColor Green
Write-Host $OutputFile -ForegroundColor Cyan
Write-Host ""
Write-Host "Revise o arquivo antes de compartilhar ou commitar." -ForegroundColor Yellow
