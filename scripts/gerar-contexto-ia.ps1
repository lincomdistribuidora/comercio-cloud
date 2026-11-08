[CmdletBinding()]
param(
  [switch]$NoClipboard,
  [string]$OutputPath = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$docsRoot = Join-Path $PSScriptRoot "..\\docs"
$docs = @(
  (Join-Path $docsRoot "ESTADO_ATUAL_DO_SISTEMA.md"),
  (Join-Path $docsRoot "CONTEXTO_PARA_IA.md")
)

$parts = [System.Collections.Generic.List[string]]::new()
$parts.Add("# CONTEXTO DO PROJETO — ÓRBITA / COMÉRCIO CLOUD")
$parts.Add("Gerado em: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')")
$parts.Add("")

Push-Location $root
try {
  $branch = git branch --show-current 2>$null
  $head = git log -1 --format="%h %s" 2>$null
  $status = git status --short 2>$null
  $parts.Add("## Estado Git")
  $parts.Add("Branch: $branch")
  $parts.Add("HEAD: $head")
  $parts.Add("Working tree:")
  $parts.Add($(if ($status) { $status -join "`n" } else { "(limpa)" }))
  $parts.Add("")
} finally {
  Pop-Location
}

foreach ($file in $docs) {
  if (Test-Path $file) {
    $parts.Add((Get-Content -LiteralPath $file -Raw -Encoding UTF8))
    $parts.Add("")
  } else {
    $parts.Add("AVISO: arquivo não encontrado: $file")
  }
}

$context = $parts -join "`n"
if ($OutputPath) {
  $destination = [System.IO.Path]::GetFullPath($OutputPath)
  $parent = Split-Path -Parent $destination
  if ($parent -and !(Test-Path $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
  Set-Content -LiteralPath $destination -Value $context -Encoding UTF8
  Write-Host "Contexto salvo em: $destination"
}
if (!$NoClipboard) {
  Set-Clipboard -Value $context
  Write-Host "Contexto copiado para a área de transferência. Cole na outra IA."
}
Write-Host "Nenhum arquivo .env, credencial ou token é incluído por este script."
