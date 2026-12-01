# Logo da empresa

O proprietário seleciona a unidade e abre Configurações → Logo da empresa. Enviar PNG, JPEG ou WebP de até 5 MB salva a imagem separadamente e vincula o ID às configurações somente daquela loja. O arquivo é validado e precisa poder ser decodificado pelo navegador. Upload não envia o formulário geral de configurações.

O sidebar mostra a logo da empresa selecionada, com proporção preservada. Sem logo ou sem acesso ao arquivo local, usa a marca Órbita; ao trocar empresa, a imagem anterior é descartada imediatamente. Funcionários autenticados na unidade podem ver a logo, mas somente o dono pode alterar sua identificação. Remover logo desassocia a imagem, preservando o acervo para backups anteriores.

No modo local, a imagem fica no IndexedDB do navegador e a base compartilhada guarda só o ID; ela não aparece automaticamente em outro perfil/InPrivate. ZIP com JSON e mídias inclui a imagem original, sem base64; JSON sozinho não transporta os bytes. No adaptador Firebase, a logo é guardada no Firebase Storage em caminho público controlado pelas regras da própria empresa e só pode ser alterada pelo proprietário. Os limites locais de acervo (100 arquivos/50 MB por unidade) aplicam-se ao modo local.

No modo local compartilhado, a logo é sincronizada em `.orbita-local/media/` ao enviar a imagem ou salvar o site publicado; o restante do acervo continua por navegador. No Firebase, a projeção pública do site entrega a logo publicada e as regras impedem leitura cruzada entre empresas. Veja SITE_PUBLICO_DA_LOJA.md.
