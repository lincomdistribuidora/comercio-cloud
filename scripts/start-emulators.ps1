$ErrorActionPreference = "Stop"

$ports = @(4000, 5001, 8080, 9099, 9199)
$firebaseCommandPattern = '(?i)(firebase-tools[\\/].*firebase\.js|firebase\.js.*emulators:|cloud-firestore-emulator|cloud-storage-rules-runtime|firebase.*emulator)'
$processes = @(Get-CimInstance -ClassName Win32_Process)
$processById = @{}
foreach ($process in $processes) {
  $processById[[int]$process.ProcessId] = $process
}

function Find-FirebaseEmulatorAncestor([int]$processId) {
  $currentId = $processId
  for ($depth = 0; $depth -lt 10 -and $currentId -gt 0; $depth++) {
    if (-not $processById.ContainsKey($currentId)) { return $false }
    $current = $processById[$currentId]
    $commandLine = [string]$current.CommandLine
    if ($commandLine -match $firebaseCommandPattern) { return $true }
    $currentId = [int]$current.ParentProcessId
  }
  return $false
}

$firebasePids = @()
$unrecognized = @()
foreach ($port in $ports) {
  $connections = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
  foreach ($connection in $connections) {
    $processId = [int]$connection.OwningProcess
    if ($firebasePids -contains $processId -or $unrecognized -contains $processId) { continue }
    $process = $processById[$processId]
    if (-not $process) { continue }
    if (Find-FirebaseEmulatorAncestor $processId) {
      $firebasePids += $processId
    } else {
      $unrecognized += $processId
      Write-Host "Porta $port ocupada por processo externo; não vou encerrá-lo automaticamente." -ForegroundColor Yellow
      Write-Host "PID: $processId | Processo: $($process.Name) | Comando: $($process.CommandLine)"
    }
  }
}

if ($unrecognized.Count -gt 0) {
  Write-Error "Libere manualmente apenas o processo externo identificado acima e execute novamente."
  exit 1
}

foreach ($processId in $firebasePids) {
  $process = $processById[$processId]
  Write-Host "Encerrando processo remanescente do Firebase Emulator: PID $processId ($($process.Name))"
  Stop-Process -Id $processId -Force -ErrorAction Stop
}

if ($firebasePids.Count -gt 0) {
  Start-Sleep -Milliseconds 800
}

$stillListening = @()
foreach ($port in $ports) {
  $stillListening += @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
}
if ($stillListening.Count -gt 0) {
  Write-Error "Uma porta de emulador continua ocupada. Confira os processos antes de iniciar."
  exit 1
}

$env:FUNCTIONS_DISCOVERY_TIMEOUT = "60"
Write-Host "Prazo de descoberta das Functions configurado para 60 segundos."
Write-Host "Iniciando os emuladores locais..."
& firebase emulators:start --project demo-orbita-local --only auth,firestore,functions,storage
exit $LASTEXITCODE
