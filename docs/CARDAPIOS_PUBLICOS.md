# Cardápios públicos

O módulo Cardápios fica no sidebar para o proprietário e quem possuir website.manage. Novos gerentes recebem essa capacidade; usuários existentes precisam de concessão em Equipe e acessos. Não concede acesso às configurações gerais ou às vendas.

Cada cardápio tem nome, descrição, capa opcional, cor de destaque, apresentação em grade/lista e itens próprios com categoria, descrição, preço opcional, imagem ilustrativa, ordem e visibilidade. Itens do formulário podem ser expandidos/recolhidos. A lista de cardápios possui busca, situação e paginação; não há cota comercial de quantidade por plano. Persistência e backup continuam sujeitos aos limites técnicos locais existentes (requisição JSON, espaço em disco, 20 mil registros por coleção no backup e acervo de 100 arquivos/50 MB por navegador/unidade).

## Publicação por período

Habilitar publicação e definir início/término opcionais no horário do navegador. Datas são salvas em ISO/UTC. Início inclusivo, término exclusivo. Sem início, elegível imediatamente; sem término, permanece ativo. Inativo, agendado e encerrado não são retornados publicamente. É preciso ter ao menos um item ativo e o Site da loja publicado. Estado é calculado na leitura do servidor, sem cron ou cobrança. A home atualiza a cada 30 segundos ou ao retornar à janela; uma aba aberta pode levar esse intervalo para refletir a mudança.

## Catálogo selecionado e estoque

Nenhum produto é incluído automaticamente. Cada item pode ser livre ou vinculado a um produto da própria empresa por autocomplete. Preço/descrição/categoria do cardápio são snapshots próprios e podem ser editados, sem mudar o catálogo operacional. Item livre pode ter quantidade manual; não sofre baixas automáticas de vendas. Produto vinculado consulta saldo atual quando o estoque é mostrado. Arquivamento/ausência de produto vinculado oculta esse item; produtos com vínculo em cardápios são arquivados em vez de apagados fisicamente.

Estoque no site: oculto (nenhuma quantidade/estado é retornado), disponibilidade, ou quantidade. Quantidade manual ausente aparece sob consulta. Publicar/editar/excluir não gera venda, pedido, reserva, movimento, caixa ou conta de cliente. Site é vitrine consultiva; visitantes falam com a equipe pelos contatos existentes.

## Imagens, privacidade e backup

PNG/JPEG/WebP até 5 MB com validação de decodificação. Blobs locais por empresa e IDs no cardápio, sem base64. Salvar sincroniza imagens para o servidor local compartilhado. Endpoint recebe apenas imagens vinculadas da unidade e valida sessão/capacidade/assinatura/tamanho. Visitante recebe apenas imagens de cardápios e itens ativos no período com site publicado; administrador autorizado pode visualizar imagens de rascunhos. Exclusão/desativação remove acesso público à referência; bytes antigos permanecem no acervo para backups.

Projeção pública omite IDs de produto, fornecedor, custo, histórico e configurações internas. Menus privados não são enviados aos funcionários sem a capacidade. Escritas validam versão para rejeitar edição concorrente desatualizada. JSON/ZIP inclui cardápios; ZIP com mídias leva as imagens originais. Restauração não reaplica estoque/caixa. Backups antigos sem menus continuam aceitos. Em outra base, abrir/salvar cardápio após restaurar as mídias sincroniza a cópia pública.

## Home reorganizada

Conteúdo ocupa largura útil, com apresentação em duas colunas, imagem de um cardápio ativo quando houver, seção de cardápios filtrável por nome/categoria e paginação, notícias e contato separados. Sem cardápio elegível, não exibe uma seção vazia. Fontes/cores/contraste da empresa preservados. Celular usa uma coluna. Feed social automático continua fora desta etapa.

Implementação local: não faz deploy nem integra Firebase/Storage. Novos comandos bloqueados no adaptador Firebase até regras/backend equivalentes. Sem limites de plano para quantidade de cardápios; isso não significa armazenamento físico infinito.
