# Estúdio do Órbit (administrador da plataforma)
 
O estúdio é local, disponível no menu do administrador com ou sem estabelecimento. Não usa Functions, Firestore, Storage ou serviços pagos. O roteiro e os arquivos de áudio são salvos explicitamente por UID no IndexedDB do navegador, sem sincronização entre dispositivos. Exporte JSON para transportar o roteiro; leve também os arquivos de áudio separadamente.

## Dirigir um vídeo

1. Abra Estúdio do Órbit. O exemplo é a Play Bebidas, com dados fictícios.
2. Ajuste o título, empresa, cor do personagem, legendas e cenas. Reordene as cenas e ajuste conteúdo e duração.
3. Selecione uma voz brasileira instalada no navegador e ouça, ajustando velocidade, tom e volume. A disponibilidade e a qualidade dependem do sistema e navegador; vozes online podem usar serviço externo do próprio navegador. Nenhuma voz inglesa é escolhida automaticamente.
4. Vincule o áudio definitivo (arquivo ou gravação do microfone). O áudio da Web Speech API não pode ser capturado diretamente; o exportador exige um arquivo para toda cena com fala. Escute o áudio final antes de exportar. As legendas e boca do personagem são aproximadas, não sincronização fonética.
5. Salve o projeto no dispositivo. Exporte o vídeo, mantendo a aba em primeiro plano durante toda a renderização. O navegador define o suporte a MP4; quando indisponível, o estúdio exporta WebM real.

## Voz offline no Windows (opcional)

Em Windows PowerShell 5.1, liste as vozes instaladas:
    
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/studio-voice.ps1 -ListarVozes

Exporte o JSON do roteiro na página, então:

    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/studio-voice.ps1 -Roteiro "$HOME\Downloads\orbita-roteiro.json" -Saida ".\orbita-narracoes"

Use `-Voz "nome da voz"` para escolher outra voz portuguesa retornada pela lista. Se não houver voz pt-BR instalada, configure-a nas opções de idioma do Windows. A voz do navegador pode ser diferente da voz SAPI exposta ao PowerShell. O script gera WAVs com os IDs das cenas e não altera o sistema. Use "Importar WAVs do roteiro" na página para vincular os arquivos. Como alternativa, produza áudios com Piper ou gravação humana e importe os arquivos. O script SAPI não gera voz neural nem clona voz.

## Converter WebM para MP4

Com FFmpeg instalado localmente:

    ffmpeg -i orbita-video.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart orbita-video.mp4

Não há renderização 3D, Remotion/Blender ou Piper embarcado nesta primeira versão. A geração usa Canvas e MediaRecorder; a prévia e a exportação têm a mesma composição gráfica 2D, com telas sempre identificadas como ilustrativas.
