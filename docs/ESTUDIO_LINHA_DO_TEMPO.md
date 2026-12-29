# Estúdio do Órbit — edição de vídeo, áudio e legendas

O estúdio mantém os arquivos originais no navegador (IndexedDB, por conta do administrador). Nenhuma gravação, transcrição ou texto é gravado no Firebase. Salve o projeto no dispositivo antes de sair. O roteiro JSON e SRT são arquivos de texto; o JSON não inclui as mídias originais.

## Fluxo sugerido

Use a seta no cabeçalho da administração para recolher/expandir o menu lateral. No card **Roteiro por cenas**, a seta vertical alterna a lista e o ícone de painel lateral reduz a coluna, liberando espaço para o editor. A preferência horizontal é lembrada neste navegador; a cena selecionada não muda ao recolher o painel. Em telas estreitas, o roteiro e o editor ficam empilhados para evitar rolagem da página na horizontal.

1. Abra o Estúdio pelo painel administrativo. Use **Adicionar clipe de vídeo** ou escolha uma cena com layout de tela real.
2. Marque Microfone para gravar a explicação. Opcionalmente marque Áudio da janela/aba. Chrome/Edge pedem autorização; algumas janelas não oferecem áudio do sistema. Selecione uma aba com áudio quando necessário. O microfone continua funcionando independentemente do áudio da janela.
3. Finalize a captura; a faixa original fica ativa se houver áudio. Para clipes importados, habilite a faixa quando desejar.
4. Ajuste início e fim do corte, use **Usar duração do corte** para reduzir a duração mínima. Se áudio ou legenda exceder o corte, a cena permanece até terminar a faixa mais longa. Arraste o cursor para examinar o quadro. Reordene cenas com Subir/Descer.
5. Para áudio próprio, use Vincular áudio ou Gravar narração. Ajuste corte, posição e volume na linha do tempo. Para manter somente a captura, deixe a narração desativada.
6. Para IA, transcreva o áudio do vídeo (ou áudio vinculado), importe SRT ou adicione legendas manualmente no cursor. Revise o texto e os horários. Escolha **Substituir voz original**: desativa o áudio da captura sem apagar o arquivo e seleciona geração de voz por legenda. Escolha a voz local Windows ou Kokoro na direção de voz. Não sobreponha legendas narradas; o estúdio acelera a fala até 1,6x para caber no intervalo, ou pede ajuste se ficar longa demais. Legendas no arquivo final dependem da opção Legendas no vídeo no Projeto.
7. Confira Prévia animada (cena atual), salve e exporte o vídeo ou rascunho completo. O vídeo final usa as mesmas faixas e horários. MP4 requer FFmpeg; WebM é alternativa. Não é necessário compartilhar a tela para exportar.
8. Limites: até 40 cenas, 180 s por cena, vídeo de até 100 MB, áudio de até 25 MB, até 100 legendas por cena. Uma faixa de vídeo e uma faixa de narração por cena, além do áudio original. Para vídeos longos, divida em clipes. Prévia de voz sincronizada requer motor de voz que gere WAV; síntese do navegador somente para cenas antigas sem edição.

## Whisper opcional, local e sem custo de API

A transcrição usa faster-whisper com modelo small multilíngue, executado localmente em português, em CPU. O modelo precisa ser preparado uma vez (download de dependências/modelo; não transfere gravações). Se não instalar, continue usando legendas manuais ou SRT. A transcrição não reescreve automaticamente o conteúdo; para uma explicação melhor, revise o texto e a voz neural vai ler a versão revisada.

PowerShell, na raiz do projeto, com Python 3.12 e FFmpeg já instalados:

```powershell
ffmpeg -version
py -3.12 -m venv .venv-studio-whisper
& .\.venv-studio-whisper\Scripts\python.exe -m pip install faster-whisper huggingface-hub
& .\.venv-studio-whisper\Scripts\python.exe -c "from huggingface_hub import snapshot_download; snapshot_download(repo_id='Systran/faster-whisper-small', local_dir='.orbita-local/whisper-small')"
```

Reinicie Vite no modo emulator/local; o botão Transcrever áudio do vídeo (Whisper) chama uma ferramenta local, restrita a 127.0.0.1/localhost. O FFmpeg extrai a faixa de áudio, o modelo gera horários e texto; arquivos temporários são removidos ao terminar ou cancelar. Em produção remota, a ferramenta Python não é exposta. A extração de áudio original também usa FFmpeg local quando o navegador não decodifica o contêiner de vídeo. Consulte [Kokoro](ESTUDIO_KOKORO.md) para configurar vozes neurais locais. Não é necessário instalar Whisper para gravar, cortar, adicionar áudio ou escrever legendas manualmente.
