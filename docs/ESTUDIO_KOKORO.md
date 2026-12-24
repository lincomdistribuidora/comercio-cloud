# Estúdio do Órbit — Kokoro-82M (opcional)

O Estúdio mantém as vozes Windows SAPI/WinRT e as opções do navegador. Kokoro-82M acrescenta três vozes neurais oficiais em português brasileiro: Alex (pm_alex), Santa (pm_santa) e Dora (pf_dora). Escolha a voz de cada personagem em Direção de voz. A prévia, o teste de voz e todas as exportações usam o mesmo sintetizador local e nivelamento de áudio; arquivos gravados/importados seguem tendo prioridade na narração da cena.

Kokoro suporta velocidade; volume é aplicado pelo Estúdio. O tom ajustável (pitch) não está disponível nesse motor. A qualidade das pronúncias deve ser avaliada ouvindo as falas. O primeiro preparo baixa pesos públicos do modelo e vozes; requer internet, espaço em disco (Python, PyTorch e os pesos), e pode demorar. Depois, a síntese usa CPU e cache offline. Nenhum roteiro é enviado ao modelo hospedado, ao Firebase ou a um serviço de IA pago. O recurso é exclusivo do Vite local nos modos emulator/local.

**Não é requisito geral do projeto:** Python, pip e pesos são necessários apenas para quem efetivamente testa Kokoro, não para as vozes Windows, os emuladores, os demais módulos ou os checks comuns. O manual interativo no portal de sócios (capítulo 3.7) gera comandos para PowerShell, CMD, Git Bash, Linux e macOS. O pip normalmente é fornecido pelo Python/venv, sem instalação global adicional.

## Preparar no Windows (PowerShell)

Instale Python 3.12 x64 (https://www.python.org/downloads/) caso necessário. Se o eSpeak NG não estiver disponível, instale a versão Windows x64 do projeto oficial (https://github.com/espeak-ng/espeak-ng/releases). O pacote misaki também pode fornecer o carregador eSpeak; se a preparação falhar, revise essa instalação.

Na raiz do clone (feche Vite se estiver reinstalando dependências):

```powershell
py -3.12 -m venv .orbita-local\kokoro-venv
if (-not $?) { throw 'Falha ao criar ambiente Python.' }
$python = ".\.orbita-local\kokoro-venv\Scripts\python.exe"
& $python -m pip install --upgrade pip
if (-not $?) { throw 'Falha no pip.' }
& $python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
if (-not $?) { throw 'Falha ao instalar PyTorch CPU.' }
& $python -m pip install "kokoro==0.9.4"
if (-not $?) { throw 'Falha ao instalar Kokoro.' }
& $python scripts/studio-kokoro-voice.py --prepare
if (-not $?) { throw 'Falha na preparação do Kokoro.' }
```

O comando de preparo executa uma síntese curta das três vozes, valida se há áudio e só então cria o indicador de prontidão. Não instale Python no Firebase nem no Render. As dependências e cache ficam em .orbita-local/ (ignorado pelo Git). O download inicial não é feito automaticamente durante a exportação. Caso o cache seja removido durante limpeza da máquina, execute o preparo de novo.

## Linux / macOS

Instale Python 3.12 e eSpeak NG pelo gerenciador do seu sistema (por exemplo Ubuntu/Debian: `sudo apt install espeak-ng`; macOS: `brew install espeak-ng`). Na raiz:

```bash
python3.12 -m venv .orbita-local/kokoro-venv &&
.orbita-local/kokoro-venv/bin/python -m pip install --upgrade pip &&
.orbita-local/kokoro-venv/bin/python -m pip install "kokoro==0.9.4" &&
.orbita-local/kokoro-venv/bin/python scripts/studio-kokoro-voice.py --prepare
```

A ponte exige a venv indicada acima. Não é necessário ativá-la globalmente. Se aparecer um erro, não desative as proteções do Windows, não instale como administrador sem necessidade e não substitua as dependências Node.

## Testar no Órbita

1. Inicie os emuladores e o Vite com `npm run dev -- --mode emulator`. Entre no perfil de administrador da plataforma e abra Estúdio do Órbit.
2. Em Direção de voz, clique em Atualizar vozes locais. Selecione Kokoro · Alex, Santa ou Dora para o Órbit ou o proprietário. As opções Windows continuam no grupo Windows / navegador.
3. Ajuste velocidade e volume. O tom fica indisponível para Kokoro, mas retorna ao selecionar Windows.
4. Ouça a voz de teste, reproduza a prévia animada e exporte uma cena ou seleção. Use MP4 (H.264/AAC) se FFmpeg local estiver instalado, ou WebM.
5. Se houver áudio personalizado vinculado à cena, remova-o apenas se desejar usar a voz automática. Se uma voz Kokoro salva estiver indisponível, o Estúdio avisa e não a substitui silenciosamente.

Modelo: https://huggingface.co/hexgrad/Kokoro-82M (Apache-2.0); código Python: https://github.com/hexgrad/kokoro. As licenças das dependências locais (incluindo eSpeak NG) continuam aplicáveis. Não distribuímos pesos nem dependências Python neste repositório.
