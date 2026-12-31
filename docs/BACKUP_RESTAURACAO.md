# Backup e restauração

## Acesso e escopo

O menu **Backup e restauração** está disponível ao **dono da empresa/filial selecionada**. O backend local revalida a propriedade para exportar, restaurar e excluir/arquivar cadastros; não basta liberar uma permissão de funcionário ou abrir a tela diretamente. Uma assinatura de plano não dá acesso aos dados de outro proprietário.

O backup abrange somente essa unidade: produtos, clientes, fornecedores, vendas, estoque/movimentações, financeiro, equipe, extratos, importações e configurações. Não contém credenciais/senhas, identidade do proprietário, assinatura/plano ou dados de outras empresas. Arquivados continuam no backup para preservar histórico.

O módulo está implementado no adaptador local. Firebase/Storage exigem integração posterior; nenhuma leitura/escrita de backup na nuvem ou alteração das regras é executada nesta etapa.

## Formatos

- **JSON**: documento `orbita-backup-v1`, completo e restaurável, sem anexos binários.
- **CSV (tabelas em ZIP)**: exportação tabular das coleções. Itens de vendas, pagamentos, contatos, permissões e outros arrays vão em tabelas separadas, vinculadas por `parentId`/índice. Objetos viram colunas escalares. Textos acima de 30 mil caracteres são divididos em `textos_longos.csv`; não são colocados inteiros numa célula. Fórmulas em textos são neutralizadas.
- **ZIP personalizável**: selecionar JSON, CSV e/ou mídias. Cada mídia é arquivo binário separado em `media/`, com ID e nome seguro; nome original e MIME ficam no manifesto. Nunca há mídia em base64 em célula ou JSON.

O ZIP inclui manifesto com SHA-256 dos arquivos para detectar corrupção. Isso não é assinatura de autenticidade nem criptografia. CSV ou ZIP apenas com mídia/CSV servem para consulta/cópia de arquivos; **restauração operacional exige JSON da Órbita** dentro do ZIP ou JSON avulso.

## Fazer backup

1. Selecione a unidade no sidebar.
2. Entre em Backup e restauração → Fazer backup.
3. Escolha formato e conteúdo. Para cópia restaurável completa, escolha ZIP + JSON + mídias (CSV opcional).
4. Baixe e mantenha uma cópia do arquivo fora do navegador. O botão de download não envia dados para outro serviço.

Limites locais: ZIP até 70 MB descompactados e 150 entradas; mídias até 100 arquivos/50 MB, 5 MB por arquivo, tipos já permitidos no módulo de arquivos. JSON avulso até 20 MB na leitura. O armazenamento disponível no navegador pode impor limites menores.

## Restaurar

1. Faça antes um backup atual da unidade de destino e feche outras abas que estejam alterando essa unidade.
2. Abra Restaurar backup e selecione JSON ou ZIP com JSON.
3. Confira nome de origem, data, coleções e quantidade de mídias.
4. Digite exatamente o nome da unidade de destino e confirme.

A operação **substitui**, não mescla, os dados e configurações operacionais da unidade selecionada. Configurações, inclusive nome da unidade, voltam ao retrato do backup. O proprietário e seu acesso administrativo, plano e outras unidades permanecem fora da restauração.

ZIP que inclua mídias substitui os arquivos da unidade; um ZIP com seção de mídia vazia remove os atuais. JSON/ZIP sem a opção de mídias mantém os arquivos atuais. Dados são validados antes de qualquer substituição. Mídias são substituídas em transação IndexedDB e, se a gravação dos dados falhar, o serviço tenta compensar restaurando as mídias anteriores. Alteração concorrente dos dados bloqueia a gravação por revisão. A operação entre IndexedDB e localStorage não é uma transação única: encerramento abrupto do navegador durante restauração pode exigir repetir a restauração a partir do backup atual.

Funcionários restaurados recebem novas identidades locais e ficam **sem senha local configurada**. O dono deve definir nova senha em Equipe e acessos. Isso evita herdar uma credencial de outra conta ou reativar acesso com senha antiga. Os limites de funcionários ativos do plano continuam sendo validados antes de gravar.

## Exclusão e arquivamento

O dono vê Excluir / arquivar em produtos, clientes e fornecedores. Cada ação exige confirmação no registro. Cadastro sem histórico pode ser removido. Produto/cliente ligado a vendas, movimentos ou extrato é arquivado, preservando IDs, saldos e histórico. Arquivado sai da seleção para novas vendas/movimentações; contas antigas ainda podem ser consultadas/recebidas.

Ative **Incluir arquivados na lista** para localizar e reativar o cadastro. Funcionários mantêm controle de ativo/inativo existente; arquivos mantêm exclusão pelo módulo Arquivos. Vendas e lançamentos financeiros não ganham exclusão física irrestrita por este módulo, para evitar apagar o histórico contábil.

## Arquivo exportado do sistema antigo nesta tela

Restaurar backup agora reconhece também `orbita-legacy-v1` (`empresa-completa-...json`). Ao selecionar esse arquivo, mostra **Arquivo do sistema antigo reconhecido** e abre a mesma prévia de migração por empresa, com contagens de produtos/clientes/vendas e confirmação.

Não aplica a substituição de dados de um backup nativo: importa o legado pelo adaptador de migração, preservando configurações da empresa, estoque atual e saldos sem duplicar efeitos de vendas históricas. O destino é exclusivamente a unidade selecionada no sidebar, cujo nome fica explícito. Para migrar Play Bebidas, selecione Play Bebidas antes de escolher o arquivo. Backups nativos e ZIPs continuam seguindo o fluxo de substituição já descrito acima.

## Fila travada e suporte assistido (0.84.0)
Antes de reenviar, use **Baixar fila pendente (JSON)** para preservar as operações locais; não limpe o armazenamento do navegador. Para produtos com conflito, compare o cadastro confirmado no Firebase com a edição pendente. A confirmação mantém a ordem e as proteções de estoque/vendas. Consulte [Suporte assistido](SUPORTE_ASSISTIDO.md) para os detalhes de diagnóstico, autorização e homologação.


## Recuperação segura de cadastros pendentes (0.90.0)

**Não limpe o navegador, não desinstale a PWA e não restaure um backup completo para tratar uma diferença de contagem.** A fila é específica da conta, empresa e navegador onde os dados foram registrados. O modo de simulação administrativa lê o Firebase; ele não pode enviar as operações guardadas no computador do cliente.

1. No computador original, selecione a empresa correta e abra **Backup e restauração → Sincronização e dados offline**.
2. Baixe **Baixar fila pendente (JSON)** e guarde em local seguro. O JSON contém dados operacionais privados. Baixe também **Baixar relatório técnico (CSV)**: não inclui payload, nomes, e-mails, credenciais ou caminhos de arquivos; informa versão, conexão, contagem remota, revisão, códigos, ações e datas das pendências.
3. Clique em **Consultar quantidade no Firebase** e em **Enviar pendências ao Firebase**. A contagem confirmada não inclui a projeção local. Permissão de pasta é independente.
4. Se a fila travar em conflito de cadastro legado, clique em **Revisar cadastros ausentes no Firebase**. Confira os nomes e IDs; selecione apenas registros que realmente devem existir. Um ID ausente pode ter sido excluído, portanto não há recuperação automática de dados históricos. Códigos de barras/SKU já presentes são sinalizados e não selecionáveis. Será feita nova consulta e a transação do servidor exige que o ID continue ausente. O comando mantém o ID/idempotência e ordem originais. Nenhum cadastro existente é sobrescrito.
5. Quando a primeira falha corresponder a um produto existente, use **Revisar conflito do produto**; compare os campos. Para contagem com saldo divergente, confira fisicamente o estoque antes de confirmar a revisão. Não descarte vendas ou movimentos para liberar a fila. Contagens iniciais impossíveis, registros arquivados, erros de permissão, mídia ou outros conflitos não são forçados.
6. Reenvie e compare a quantidade do Firebase no dispositivo do cliente, na simulação administrativa e no PDV (respeitando produtos ativos, estoque e filtros). Se persistir divergência, envie o CSV técnico pelo chamado e preserve o JSON. Se não houver operação pendente correspondente aos dados locais, a recuperação por fila não se aplica: investigue as cópias locais antes de importar qualquer dado.

Envio automático: a aplicação tenta enviar a fila a cada 15 s, no retorno da conexão e ao focar a janela, enquanto a sessão está autenticada e online. Conflitos continuam bloqueando o FIFO para evitar efeitos fora de ordem. Produtos, estoque e PDV revalidam a revisão a cada 30 s com a página ativa; cópias offline não substituem a leitura remota dessas páginas. A pasta local só pode ser atualizada quando autorizada pelo navegador.

Após PR mergeada e main sincronizada, publicar as Functions `command`, `workspace` e `supportTickets`, além de `firebase deploy --only storage --project comercio-cloud`, antes de testar anexos e recuperação no cliente. O teste automatizado de 4 → 55 utiliza dados fictícios e não confirma a quantidade real em produção.

## Recuperação de fila legada (0.91.0)

No dispositivo original, com o mesmo login e empresa, mantenha o cache e exporte a fila JSON antes de qualquer limpeza. Na área Sincronização e dados offline, clique em Enviar fila ao Firebase. Se houver conflito legado, abra **Revisar fila antiga de produtos em lote**, compare o cadastro atual e as operações, selecione somente as revisadas e confirme. O envio mantém IDs e ordem FIFO, com criação condicional e base de edição conferida; edições subsequentes dependem do recibo da anterior no mesmo estabelecimento e ator. Não apague pendências. Contagem física conflitante deve ser revisada separadamente com o saldo atual, sem substituir automaticamente a quantidade contada. Confira novamente o total confirmado, a fila e o estoque em outro dispositivo. Permissão da pasta local é independente do envio Firebase. O export não é uma autorização para gravar em produção a partir de outra máquina.
