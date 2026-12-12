# Modelo 3D de imóveis no ambiente local

Este fluxo é experimental e adequado para validação local. A captura do Órbita salva o vídeo como anexo privado. O processamento ocorre no computador do corretor, fora do Firebase Functions. O resultado precisa ser enviado manualmente como um arquivo `.glb`.

## Requisitos para o notebook de teste

- Windows 10/11 com Docker Desktop usando WSL 2.
- 24 GB de RAM: aloque até 16 GB ao Docker e deixe o restante para o Windows.
- Reserve cerca de 100 GB livres para imagens, cache e resultados.
- A Intel Iris Xe não será usada para aceleração CUDA. O processamento de CPU pode levar bastante tempo.
- Grave um cômodo por vez, com movimento lento, boa iluminação, foco estável e superfícies/texturas visíveis. Vidro, espelhos, paredes sem textura e objetos em movimento reduzem a qualidade. O resultado depende muito das imagens e pode não reconstruir espaços internos com precisão.

O OpenDroneMap/ODM é uma ferramenta open source de reconstrução fotogramétrica. Esta orientação usa o contêiner de CPU; não use a imagem GPU nem a opção `--gpus all`.

## 1. Capture o imóvel no Órbita

1. Abra **Imóveis** e crie a captação.
2. Salve como rascunho para gerar o identificador do imóvel.
3. Reabra/edite a captação e escolha **Gravar vídeo do imóvel**. O navegador pedirá acesso à câmera.
4. O vídeo aparecerá nos anexos privados do imóvel. Use **Abrir** para baixar o arquivo ao computador.
5. Publique o imóvel no site. A opção de modelo 3D só pode ser publicada para um imóvel com status **Disponível** e publicação ativa.

Faça uma gravação contínua por cômodo, cobrindo as paredes e os principais ângulos; evite correr ou girar rapidamente. O telefone não cria automaticamente uma malha 3D dentro do Órbita.

## 2. Processe o vídeo com Docker

Instale e abra o Docker Desktop. No PowerShell, crie a pasta de trabalho e copie o vídeo para ela:

```powershell
New-Item -ItemType Directory -Force C:\orbita-3d\imovel\images
Copy-Item "$env:USERPROFILE\Downloads\SEU-VIDEO.mp4" C:\orbita-3d\imovel\images\tour.mp4
docker pull opendronemap/odm
docker run --rm -v "C:\orbita-3d:/datasets" opendronemap/odm --project-path /datasets imovel --gltf
```

Troque `SEU-VIDEO.mp4` pelo nome real do arquivo. O ODM extrai quadros do vídeo (limite padrão de 500) e tenta reconstruir um modelo texturizado. O processo pode demorar bastante em CPU. A documentação do ODM também permite preparar imagens manualmente com FFmpeg se a extração automática falhar.

Ao terminar, procure o arquivo GLB na pasta:

```text
C:\orbita-3d\imovel\odm_texturing\odm_textured_model_geo.glb
```

Se essa variante não existir, procure `odm_textured_model.glb` dentro de `odm_texturing`. Se o processamento terminar apenas com OBJ, essa saída ainda não pode ser enviada pelo Órbita; será necessário exportar/converter para GLB em uma ferramenta 3D.

## 3. Publique e confira no site

1. Em **Imóveis**, edite o mesmo anúncio publicado e escolha **Adicionar modelo 3D (.glb)**.
2. Selecione o arquivo gerado. O limite atual é 200 MB.
3. Abra o link público do site em uma janela anônima. O cartão do imóvel exibirá o visualizador 3D.
4. Arraste para girar, use pinça/roda do mouse para aproximar e teste também no celular.

Os vídeos continuam privados. Só o GLB associado a um anúncio disponível e publicado é entregue ao site público. Ao remover o modelo no cadastro, o arquivo é excluído.

## Limites desta etapa

- ODM é voltado principalmente à fotogrametria de imagens e seus resultados em interiores variam; uma gravação de celular não garante reconstrução completa, escala correta ou dimensões para laudo.
- O modelo exibido é uma malha navegável, não um passeio virtual com cômodos separados.
- **A IA ainda não altera o imóvel nesta versão.** Os modos de organizar objetos preservando construção/avarias e de preparar visual comercial precisam de um provedor e fluxo de processamento próprios.
- OpenAI, Gemini e endpoint ComfyUI próprio permanecem como frentes futuras sem credenciais nem endpoint configurados. Não há envio de fotos para esses serviços nesta versão.
- Para publicar ODM/WebODM como serviço para terceiros, confira as obrigações da licença AGPLv3 do projeto.

