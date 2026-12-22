# Local Windows speech synthesis. JSON stdin, JSON stdout; no network or file writes.
$ErrorActionPreference = "Stop"
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Write-Result($result) { [Console]::WriteLine(($result | ConvertTo-Json -Depth 5 -Compress)) }
try {
  $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $nativeVoices = @()
  $sapiVoices = @()
  $sapi = $null
  $diagnostics = @()
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
    $null = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
    $nativeVoices = @([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like "pt*" })
  } catch { $nativeVoices = @(); $diagnostics += ("WinRT: " + $_.Exception.Message) }
  try {
    Add-Type -AssemblyName System.Speech
    $sapi = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $sapiVoices = @($sapi.GetInstalledVoices() | Where-Object Enabled | ForEach-Object VoiceInfo | Where-Object { $_.Culture.Name -like "pt*" })
  } catch { $sapiVoices = @(); $diagnostics += ("SAPI: " + $_.Exception.Message) }
  $voices = @()
  foreach ($v in $nativeVoices) { $voices += @{ id = "winrt:" + $v.Id; name = $v.DisplayName; lang = $v.Language; engine = "winrt" } }
  foreach ($v in $sapiVoices) { $voices += @{ id = "sapi:" + $v.Name; name = $v.Name; lang = $v.Culture.Name; engine = "sapi" } }
  if ($request.action -eq "list") { Write-Result @{ voices = @($voices); diagnostics = @($diagnostics) }; return }
  if ($request.action -ne "synthesize") { throw "Operacao invalida." }
  $voice = $voices | Where-Object { $_.id -eq $request.voiceId } | Select-Object -First 1
  if (-not $voice) { throw "A voz selecionada nao esta disponivel para gerar arquivos no Windows." }
  $narration = [string]$request.text
  if ([string]::IsNullOrWhiteSpace($narration) -or $narration.Length -gt 1500) { throw "Texto invalido." }
  $rate = [Math]::Max(0.65, [Math]::Min(1.4, [double]$request.rate))
  $pitch = [Math]::Max(0.5, [Math]::Min(1.6, [double]$request.pitch))
  $memory = New-Object System.IO.MemoryStream
  try {
    if ($voice.engine -eq "winrt") {
      $synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]::new()
      try {
        $synth.Voice = $nativeVoices | Where-Object { ("winrt:" + $_.Id) -eq $voice.id } | Select-Object -First 1
        $synth.Options.SpeakingRate = $rate
        $synth.Options.AudioPitch = $pitch
        $synth.Options.AudioVolume = 1.0
        $operation = $synth.SynthesizeTextToStreamAsync($narration)
        $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
          $_.Name -eq "AsTask" -and $_.IsGenericMethodDefinition -and $_.GetGenericArguments().Length -eq 1 -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
        } | Select-Object -First 1
        if (-not $asTask) { throw "Windows Runtime nao conseguiu iniciar a sintese." }
        $task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($operation))
        $task.GetAwaiter().GetResult() | Out-Null
        $speech = $task.Result
        try {
          $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($speech.GetInputStreamAt(0))
          try { $stream.CopyTo($memory) } finally { $stream.Dispose() }
        } finally { $speech.Dispose() }
      } finally { $synth.Dispose() }
    } else {
      $sapi.SelectVoice([string]$voice.name)
      $sapi.Rate = [int][Math]::Round(($rate - 1) * 10)
      $sapi.Volume = 100
      $sapi.SetOutputToWaveStream($memory)
      try {
        if ([Math]::Abs($pitch - 1.0) -lt 0.001) { $sapi.Speak($narration) }
        else {
          # SAPI supports SSML prosody, although individual engines may interpret
          # the requested pitch differently. Never switch to screen capture.
          $relativePitch = [int][Math]::Round(($pitch - 1.0) * 100)
          $pitchValue = $relativePitch.ToString("+0;-0;0", [Globalization.CultureInfo]::InvariantCulture) + "%"
          $escapedText = [Security.SecurityElement]::Escape($narration)
          $ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + $voice.lang + '"><prosody pitch="' + $pitchValue + '">' + $escapedText + '</prosody></speak>'
          $sapi.SpeakSsml($ssml)
        }
      } finally { $sapi.SetOutputToNull() }
    }
    Write-Result @{ voice = $voice; wav = [Convert]::ToBase64String($memory.ToArray()) }
  } finally { $memory.Dispose() }
} catch {
  Write-Result @{ error = $_.Exception.Message }
} finally { if ($sapi) { $sapi.Dispose() } }
