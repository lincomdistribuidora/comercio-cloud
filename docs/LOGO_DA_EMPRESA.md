# Logo da empresa

O proprietário seleciona a unidade e abre Configurações → Logo da empresa. Enviar PNG, JPEG ou WebP de até 5 MB salva a imagem separadamente e vincula o ID às configurações somente daquela loja. O arquivo é validado e precisa poder ser decodificado pelo navegador. Upload não envia o formulário geral de configurações.

O sidebar mostra a logo da empresa selecionada, com proporção preservada. Sem logo ou sem acesso ao arquivo local, usa a marca Órbita; ao trocar empresa, a imagem anterior é descartada imediatamente. Funcionários autenticados na unidade podem ver a logo, mas somente o dono pode alterar sua identificação. Remover logo desassocia a imagem, preservando o acervo para backups anteriores.

Como fotos de produtos, a mídia fica no IndexedDB deste navegador nesta etapa; a base compartilhada guarda só o ID. Não aparece automaticamente em outro perfil/InPrivate. ZIP com JSON e mídias inclui a imagem original, sem base64; JSON sozinho não transporta a imagem. Storage Firebase permanece para etapa posterior. Limites de acervo locais existentes: 100 arquivos e 50 MB por unidade.

Com Site da loja publicado no servidor local compartilhado, a logo atual é sincronizada em `.orbita-local/media/` ao enviar a imagem ou salvar o site, ficando disponível também para visitantes e outras sessões. O restante do acervo continua por navegador. Veja SITE_PUBLICO_DA_LOJA.md.
