# Estúdio do Órbit (administrador da plataforma)
 
O estúdio é local, disponível no menu do administrador com ou sem estabelecimento. Não usa Functions, Firestore, Storage ou serviços pagos. O roteiro e as mídias ficam por UID no IndexedDB do navegador, sem sincronização entre dispositivos. Desde 0.93.0 há recuperação automática separada do projeto salvo e backup completo importável com arquivos de mídia. O JSON de texto continua disponível para ferramentas como o script de narração.

## Dirigir um vídeo

1. Abra Estúdio do Órbit. O exemplo é a Play Bebidas, com dados fictícios.
2. Ajuste o título, empresa, cor do personagem, legendas e cenas. Reordene as cenas e ajuste conteúdo e duração.
3. Selecione uma voz brasileira instalada no navegador e ouça, ajustando velocidade, tom e volume. A disponibilidade e a qualidade dependem do sistema e navegador; vozes online podem usar serviço externo do próprio navegador. Nenhuma voz inglesa é escolhida automaticamente.
4. Vincule o áudio definitivo (arquivo ou gravação do microfone). O áudio da Web Speech API não pode ser capturado diretamente; o exportador exige um arquivo para toda cena com fala. Escute o áudio final antes de exportar. As legendas e boca do personagem são aproximadas, não sincronização fonética.
5. Salve o projeto no dispositivo. Exporte o vídeo, mantendo a aba em primeiro plano durante toda a renderização. A gravação usa WebM; no ambiente local, o FFmpeg finaliza MP4 quando instalado (veja a seção 0.71.1).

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

## Layouts, personagens e operação real (0.70.0)

Carregue o exemplo em dupla da Play Bebidas (substitui o roteiro atual, mediante confirmação). O projeto existente continua disponível e os roteiros antigos usam o quadro ilustrativo por padrão.

- **Apresentação em dupla:** personagem Órbit e avatar do proprietário; escolha quem fala em cada cena. Para um diálogo, crie cenas alternadas com o mesmo layout.
- **Aula com tela real:** personagens ao lado de uma captura real.
- **Demonstração em tela cheia:** prioriza a captura do sistema, com legenda opcional.
- **Quadro ilustrativo:** mantém o modelo anterior.

No projeto, ajuste o nome, tom de pele e roupa do proprietário. Cada personagem tem sua própria configuração de voz (teste do navegador, não incorporado na exportação). Para o script Windows, `-Voz` seleciona a voz do Órbit e `-VozProprietario` seleciona a do proprietário; os nomes precisam estar disponíveis em `-ListarVozes`. A gravação e importação de áudio definitivo continuam por cena.

Para demonstração real, abra uma segunda aba do ambiente local de teste, em uma conta/perfil adequado. Escolha um layout de tela real e use **Gravar tela / aba**. Autorize apenas a aba do sistema desejada, opere manualmente o cadastro, PDV, relatórios etc. Depois clique em parar compartilhamento no navegador ou em **Finalizar captura**. O vídeo capturado não inclui áudio; limite de 175 s por gravação e 100 MB por vídeo. Também é possível importar PNG/JPEG/WebP (15 MB) ou MP4/WebM (100 MB e até 180 s; conforme suporte do navegador). A duração da cena acompanha a captura, e se a narração for mais longa o último quadro permanece. As capturas ficam no IndexedDB local por administrador, mediante salvamento explícito; o JSON não contém mídias. O exportador mantém as cenas ilustrativas identificadas; a partir de 0.71.3, não bloqueia cenas sem captura, preservando o quadro reservado. Não executa ações automaticamente, não acessa dados do cliente e não envia capturas ao Firebase. Revise a captura para evitar expor dados pessoais ou credenciais antes de divulgar o filme.

## Voz automática do Windows e apresentação individual (0.71.0)

O layout **Apresentação individual** mostra somente o personagem selecionado. Projetos anteriores mantêm seus layouts, falas e mídias.

No Windows com `npm run dev -- --mode emulator` (ou modo local), o estúdio consulta vozes portuguesas instaladas pelo Windows Runtime e pelo SAPI. A opção marcada **exportável** é convertida automaticamente em WAV durante a exportação; por exemplo, se Microsoft Daniel estiver instalado e disponível no mecanismo de síntese local. As vozes apenas do navegador seguem disponíveis para prévia, mas não podem ser gravadas diretamente pela Web Speech API. A voz WinRT usa velocidade e tom; SAPI apenas velocidade, com volume aplicado na composição do vídeo. Não há serviços pagos, rede externa ou instalação automática de vozes. O endpoint é somente do Vite local, não existe no build de produção.

O áudio personalizado agora é opcional; um arquivo vinculado prevalece sobre a voz automática. Remova-o para usar a voz escolhida. A exportação final gera as narrações ausentes; se a voz não for exportável, informa as cenas pendentes sem trocar a voz silenciosamente. **Exportar cena selecionada** produz um vídeo separado. **Exportar rascunho** permite espaços reservados de capturas faltantes; desde 0.71.2 também inclui a narração automática.

Reinicie o Vite após atualizar. A disponibilidade de cada voz depende da versão do Windows e dos pacotes locais. O WinRT/SAPI deve ser validado no Windows; os testes do servidor simulam a geração de WAV.

## Exportação compatível (0.71.1)

O estúdio não grava MP4 diretamente pelo MediaRecorder: grava WebM e, no Vite local/emulador, pode converter para MP4 H.264 (yuv420p) e AAC, quando houver áudio. Instale gratuitamente o FFmpeg no Windows:

    winget install --id Gyan.FFmpeg --exact
    ffmpeg -version
    ffprobe -version

Abra um novo terminal após a instalação e reinicie o Vite. O seletor de formato indica se o MP4 local está disponível. A gravação é validada antes do download (duração, formato e, no MP4, faixa de áudio esperada). Desde 0.71.2, o rascunho inclui narração automática conforme a prévia. Na produção ou sem FFmpeg, a saída é WebM; a conversão manual acima continua possível. Não há envio para nuvem, e os arquivos temporários locais são removidos após a conversão. Limite de 512 MB por arquivo.


## Voz da prévia em todos os vídeos (0.71.2)

Ambos os personagens usam o mesmo caminho de síntese na prévia e na exportação. O áudio importado ou gravado continua opcional e prevalece se vinculado. Quando o motor local não consegue gerar diretamente a voz selecionada (por exemplo, Microsoft Daniel disponível só no navegador), a exportação solicita permissão de captura. No Chrome/Edge do Windows, escolha **Tela inteira** e habilite **Compartilhar áudio do sistema**. Nenhuma imagem compartilhada é incluída no filme; o estúdio grava somente a faixa de áudio durante a fala, encerra a captura após preparar a narração e aplica o volume configurado no mixer. Desative outras fontes de som e notificações: a faixa do sistema pode capturá-las. Não usa microfone. Se o navegador não compartilhar o áudio ou se a captura for silenciosa, a exportação falha explicitamente, sem baixar um vídeo mudo. O suporte depende do navegador e do sistema; a permissão não pode ser persistida pela aplicação. Rascunho e filme final usam o mesmo fluxo de narração; a partir de 0.71.3, ambos também permitem capturas reais pendentes.

A voz nativa direta evita o compartilhamento quando disponível. O mecanismo SAPI não implementa o tom; para uma voz do navegador com esse ajuste, o estúdio usa a captura da prévia. O teste real do compartilhamento de áudio deve ser realizado no Windows.


## Seleção de cenas e exportação sem capturas (0.71.3)

Todas as cenas começam marcadas; as caixas da lista escolhem quais entram em **Exportar seleção**, preservando a ordem do roteiro. Clicar no título continua abrindo a cena para edição independentemente da marcação. **Exportar vídeo completo** e **Exportar rascunho** incluem todas; **Exportar cena em edição** inclui apenas a atual. Todos aceitam capturas faltantes, avisando quais cenas terão o mesmo quadro reservado da prévia. A seleção é local à sessão e não modifica o roteiro salvo.

Quando a voz depende da captura do áudio do sistema, o contexto de áudio é liberado no clique, antes da janela de compartilhamento. Escolha Tela inteira e habilite Compartilhar áudio do sistema; não interrompa o compartilhamento até terminar a etapa de falas. As etapas e mensagens de erro ficam visíveis junto aos botões e permitem cancelar. O navegador pode impedir o compartilhamento ou a reprodução; nesses casos o estúdio informa a falha, sem exportar uma narração silenciosa. Teste a seleção de uma cena no Windows antes do filme completo.


## Exportação direta e nivelamento de voz (0.71.4)

O compartilhamento de áudio do sistema usado nas versões 0.71.2–0.71.3 foi retirado da exportação, inclusive rascunhos e seleção. O Windows gera WAV diretamente pelo WinRT ou SAPI; os controles de velocidade e tom não acionam captura. O tom via SSML depende do motor SAPI. Prévia e exportação utilizam a mesma voz local e o mesmo nivelamento automático (RMS dos trechos ativos, teto de pico e ganho limitado); o controle de volume permanece aplicado separadamente. Áudio personalizado não é normalizado. Se a antiga voz escolhida só estiver no navegador, uma alternativa disponível localmente aparece explicitamente na interface; se não houver nenhuma, a prévia de navegador continua disponível, mas o exportador informa a indisponibilidade e não cria filme mudo. **Atualizar vozes locais** consulta novamente o serviço local. No Windows, instale vozes pt-BR por Configurações > Hora e idioma > Fala e reinicie o Vite. Não há modificações no registro, serviços pagos ou captura do microfone. Gravar tela/aba como mídia de uma cena continua sendo uma ação separada e opcional.


## FFmpeg e compartilhamento MP4 (0.73.9)

Instalação opcional no computador que exportará, não em Firebase, Render ou todos os computadores DEV. Consulte https://ffmpeg.org/download.html. Windows (PowerShell, CMD ou Git Bash): `winget install --id Gyan.FFmpeg --exact`; Ubuntu/Debian: `sudo apt update && sudo apt install ffmpeg`; macOS com Homebrew: `brew install ffmpeg`. Outras distribuições Linux: gerenciador correspondente. Reabra o terminal e confira `ffmpeg -version`, `ffprobe -version` e `ffmpeg -hide_banner -encoders` (libx264 e aac). Reinicie Vite no modo emulador/local. No Estúdio, clique Verificar FFmpeg e selecione MP4. O teste `node --test tests/orbit-studio-video-export.test.js` gera e decodifica uma amostra sintética; se estiver ignorado, o ambiente não está pronto. O MP4 H.264/AAC é indicado para compartilhar pelo WhatsApp, sem garantia de aceitação de vídeos grandes ou longos. Nunca apenas renomeie WebM para MP4. Se precisar converter um vídeo já baixado, use o comando na seção Converter WebM para MP4 acima. Consulte o FAQ do portal de sócios, capítulo 3.8.


## Proteção do trabalho, backup e direção do roteiro (0.93.0)

- **Salvar no dispositivo** confirma o projeto local completo, incluindo mídias. O **rascunho protegido** é separado do último salvamento e atualizado automaticamente cerca de 500 ms após editar; uma captura ou áudio vinculado inicia a proteção imediatamente. Ao reabrir o Estúdio, um rascunho pendente é restaurado. As edições são locais, isoladas por conta e origem do navegador. Evite editar a mesma conta em várias abas simultaneamente.
- Ao clicar na mensagem de suporte, navegar pelo menu, trocar de empresa ou sair com alterações/atividade, escolha **Continuar editando**, **Descartar e continuar** ou **Salvar e continuar**. Durante gravação, **Finalizar, salvar e continuar** espera o arquivo ser vinculado e o IndexedDB confirmar o salvamento. Se falhar, a saída é bloqueada. Outras operações em andamento precisam terminar antes de sair. Novo projeto, exemplo e importação também protegem rascunhos.
- Fechar/recarregar a aba ou usar navegação externa pode disparar a confirmação nativa do navegador; não é possível finalizar uma gravação em um encerramento forçado. O rascunho já confirmado pode ser recuperado; uma captura ainda não finalizada pode ser perdida. Falhas de quota, limpeza dos dados do site e modo privado exigem atenção. Faça backups periódicos para não depender do navegador.
- **Exportar backup completo** gera um arquivo binário versionado `.orbita-studio` com manifesto e os arquivos originais sem recodificação nem base64. Ele inclui todas as cenas (inclusive desmarcadas), fotos, vídeos, áudios, configurações, cortes, legendas e demonstrações geradas. O limite existente por cena permanece: 100 MB de vídeo/15 MB de imagem, 25 MB de áudio, 180 s de duração e 40 cenas por projeto. O tamanho total depende das mídias, da memória e do espaço disponível. Confira o download e mantenha o arquivo em local seguro, pois pode conter dados exibidos em capturas reais.
- **Importar backup ou roteiro** aceita o arquivo completo e os JSONs antigos. Valida formato, tamanhos, associação por ID da cena e integridade estrutural antes de substituir a edição; um arquivo incompleto é recusado. JSON continua sendo somente o roteiro, sem mídias. O backup não é um filme renderizado; use a exportação de vídeo para gerar WebM/MP4.
- **Linha do tempo · roteiro completo** localiza todas as cenas pela duração prevista, com estado de captura e seleção. Clique numa cena para editar. O painel lateral permanece acessível abaixo do cabeçalho enquanto rola a área de direção, com sua própria rolagem quando necessário. Em telas pequenas ou ampliação de fonte, fica empilhado para não encobrir o editor.

### Roteiro de homologação local

1. Grave um trecho de tela com microfone (Chrome/Edge) e clique no ícone de mensagens durante a captura. Cancele a saída e confira que continua gravando. Repita e finalize/salve; volte ao Estúdio e reproduza o clipe.
2. Edite uma legenda ou o título, aguarde o estado de rascunho protegido, recarregue e confirme a recuperação. Teste descarte e confirmação de salvamento pelo menu.
3. Exporte o backup completo, crie outro projeto e importe o arquivo. Confira cada cena, áudio, captura, cortes e legendas, inclusive cenas desmarcadas. Teste um arquivo incompleto sem sacrificar o projeto atual.
4. Role a página com o roteiro expandido e recolhido horizontalmente; confira que a linha do tempo geral e a seleção da cena correspondem ao editor. Teste também em janela estreita.
5. Rode `npm run quality:report` e `npm run quality:e2e` (sem emuladores já ocupando as portas). Nenhuma Function precisa de deploy nesta versão.


## Pausa de vídeo e foto da tela (0.94.0)

Em uma cena com layout **Aula com tela real** ou **Demonstração em tela cheia**, abra **Tela real do Órbita**:

1. Escolha microfone e/ou áudio da janela e clique **Gravar tela / aba**. Selecione a fonte no seletor do navegador.
2. **Pausar gravação** congela a gravação de imagem e áudio. O compartilhamento permanece autorizado, e o contador mostra apenas o tempo efetivamente gravado. Use **Retomar gravação** para continuar no mesmo arquivo, sem nova permissão. O limite permanece 175 segundos ativos e 100 MB. **Finalizar captura** funciona durante a gravação ou a pausa. Parar o compartilhamento pelo navegador também finaliza. A confirmação de saída oferece finalizar e salvar mesmo quando pausado.
3. Para uma imagem estática, clique **Capturar foto da tela**, selecione a tela, janela ou aba desejada e aguarde a captura do quadro PNG. Não solicita áudio nem microfone; o compartilhamento é encerrado automaticamente após copiar o quadro. A foto é vinculada à cena (até 15 MB), sem mudar sua duração mínima, narração ou legendas. A cena usa a foto durante sua duração, e as legendas sincronizadas continuam editáveis em **Linha do tempo · edição não destrutiva**. A captura anterior só é substituída depois de confirmar e obter uma imagem válida.
4. Confira a prévia, salve no dispositivo e exporte um backup completo para recuperar tanto os vídeos quanto as fotos. Não há envio dessas mídias ao Firebase.

Homologação: grave alguns segundos com áudio, pause durante um carregamento, aguarde e retome; depois pause novamente e finalize. Confira o clipe e áudio sem o intervalo de espera. Repita finalizando a partir do aviso de saída. Capture uma foto em outra cena com legendas configuradas, confira a duração e as legendas na prévia, e teste salvar/exportar/importar o backup. O navegador controla as permissões e as fontes de compartilhamento; valide o Chrome/Edge com o microfone e o áudio real no Windows. Os testes automatizados usam fontes sintéticas. Nenhuma Function precisa ser atualizada.


## Cortes internos e prévia navegável (0.95.0)

1. Grave ou importe um vídeo e abra **Linha do tempo · edição não destrutiva → Remover trechos do vídeo**.
2. Arraste **Posição da prévia** (ou a posição da linha do tempo), clique em **Marcar início no cursor**, avance até o fim da parte indesejada e clique em **Marcar fim no cursor**. Também pode digitar os horários em segundos na linha do tempo editada.
3. Clique em **Remover trecho**. O período é retirado tanto da imagem quanto do áudio original; os demais trechos ficam contíguos, sem alterar o arquivo. Pode repetir até 40 intervalos internos por cena, mantendo no mínimo 0,1 s de vídeo. A duração mínima da cena ainda é 2 s, e narração ou legendas mais longas podem estender a composição.
4. O mapa mostra os intervalos mantidos e removidos na mídia original. **Desfazer último corte** durante a mesma edição recupera a configuração anterior (incluindo legendas). **Restaurar trecho** ou **Restaurar todos os trechos** recupera o vídeo original e reposiciona as legendas restantes, mas não recria textos totalmente removidos. As legendas sincronizadas são encurtadas e deslocadas seguindo o vídeo; a narração independente (personalizada ou texto da cena) permanece na sua própria faixa e deve ser revisada se necessário. A transcrição do vídeo também utiliza os intervalos mantidos.
5. Na direção da cena, use **Prévia animada**, **Pausar prévia**, **Retomar prévia**, **Voltar 5 s**, **Avançar 5 s** ou arraste a barra para examinar qualquer posição. A prévia e a linha do tempo compartilham a posição; a tela cheia mantém os controles. A reprodução com áudio original, arquivo vinculado e vozes locais utiliza o mesmo relógio de mídia. A síntese de voz do navegador (somente prévia) não suporta posicionamento dentro da fala: ao buscar, a prévia continua visualmente, com aviso; para navegação com voz use voz local ou áudio vinculado.
6. Salve e exporte o vídeo ou backup completo. O backup guarda os cortes, as legendas e o vídeo original. A exportação aplica os cortes; o arquivo fonte permanece intacto.

Homologação: capture áudio e vídeo, retire dois trechos, confira a duração e as legendas, recue e avance na prévia, pause e retome, restaure um trecho e exporte a cena. Confira o vídeo e reimporte o backup. Em máquinas lentas, a transição visual depende da velocidade de busca/decodificação do navegador; confira a prévia e o arquivo exportado. Não há deploy de Functions.

### Inicialização do exportador (0.95.1)

Quando há áudio, o destino Web Audio recebe PCM silencioso durante a inicialização do MediaRecorder. As faixas reais continuam sendo agendadas após o primeiro bloco codificado. Validar exportação com cortes, áudio e legendas no E2E; o teste unitário não substitui a codificação real do navegador.
