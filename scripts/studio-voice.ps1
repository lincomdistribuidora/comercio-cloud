# Offline, no network: Windows SAPI / System.Speech (Windows PowerShell 5.1).
param(
  [string]$Roteiro,
  [string]$Saida = ".\orbita-narracoes",
  [string]$Voz,
  [switch]$ListarVozes
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $installed = @($synth.GetInstalledVoices() | Where-Object Enabled | ForEach-Object VoiceInfo)
  if ($ListarVozes) {
    $installed | Select-Object Name, Culture, Gender | Format-Table -AutoSize
    return
  }
  if (-not $Roteiro) { throw "Informe -Roteiro com o caminho do JSON exportado pelo Estudio." }
  $project = Get-Content -LiteralPath $Roteiro -Raw -Encoding UTF8 | ConvertFrom-Json
  if (-not $project.scenes -or $project.scenes.Count -gt 40) { throw "Roteiro invalido." }
  if (-not $Voz) {
    $Voz = ($installed | Where-Object { $_.Culture.Name -eq "pt-BR" } | Select-Object -First 1).Name
  }
  if (-not $Voz -or -not ($installed | Where-Object { $_.Name -eq $Voz -and $_.Culture.Name -like "pt*" })) {
    throw "Nenhuma voz em portugues selecionada. Instale uma voz pt-BR no Windows e use -ListarVozes."
  }
  $synth.SelectVoice($Voz)
  $synth.Rate = [int][Math]::Max(-10, [Math]::Min(10, [Math]::Round(([double]$project.voice.rate - 1) * 10)))
  # Keep source WAV at full volume; the studio applies the chosen volume on export.
  $synth.Volume = 100
  $directory = New-Item -ItemType Directory -Force -Path $Saida
  foreach ($scene in $project.scenes) {
    if (-not $scene.narration) { continue }
    if ($scene.id -notmatch '^[a-zA-Z0-9_-]{1,80}$') { throw "Identificador de cena invalido." }
    $path = Join-Path $directory.FullName ($scene.id + ".wav")
    $synth.SetOutputToWaveFile($path)
    try { $synth.Speak([string]$scene.narration) } finally { $synth.SetOutputToNull() }
    Write-Host "Gerado: $path"
  }
} finally { $synth.Dispose() }
