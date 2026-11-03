# Evolução comercial local

Esta entrega continua no adaptador demo. Não altera o projeto Firebase antigo ou o novo, não faz deploy e não transporta os dados locais do proprietário para outra máquina.

## Empresas e acesso

Empresas de donos diferentes podem ter nomes iguais. O identificador interno e o endereço público são distintos. Novas empresas com mesmo nome na mesma conta são recusadas; as existentes são preservadas.

O login principal usa e-mail e senha do proprietário, sem lista pública de lojas no formulário. Funcionários entram pelo endereço da sua unidade: `/conta/loja/login`. Em Configurações, o dono consulta o link e pode alterar os dois slugs (minúsculas, números e hífens). Alterar o slug da conta muda os links de todas suas unidades. Links antigos deixam de resolver; avise a equipe. O nome da loja e o backup operacional não alteram esses identificadores.

O formulário da loja respeita os identificadores permitidos (telefone/e-mail/username). A autorização real continua validada no repositório local; esta implementação não deve ser tratada como segurança de produção. A integração Firebase dos novos fluxos permanece bloqueada para a etapa final.

Empresas e filiais mostra somente unidades do dono conectado, com e-mail e ID para distinguir homônimas. Arquivar exige o nome exato, bloqueia acesso/funcionários e preserva dados e mídias; reativar revalida limite do plano. A última unidade ativa não pode ser arquivada e filiais devem ser arquivadas antes da matriz. Para arquivar a Play Bebidas antiga, entre na conta proprietária antiga; a conta real não administra dados de outro dono. Não foi implementada exclusão física de empresa ou conta.

## Catálogo e nova venda

Produtos começa pela lista, com busca sem acentos (nome comercial, nome da nota, descrição, categoria, SKU, código de barras), categoria, reposição e paginação de 20 itens. Novo produto e Editar abrem o formulário. Categorias são livres; ao cadastrar uma categoria nova ela passa a aparecer nos filtros. Nome comercial e nome da nota ficam preservados; a escolha do nome exibido afeta a lista de produtos, sem renomear snapshots de vendas passadas.

Na nova venda, a busca substitui o seletor longo. Sugestões: cinco produtos com maior quantidade comprada pelo cliente (vendas confirmadas), seguidos de até cinco produtos mais recentemente vendidos pela loja, excluindo os favoritos. Produtos arquivados e referências sem vínculo não aparecem. Menos de dez produtos é normal quando falta histórico. Cada seleção ainda passa pela quantidade, embalagem e conferência da venda; sugestão não grava nem altera preço/estoque.

## Fotos e câmera

Depois de salvar um produto, abra Editar e envie PNG/JPEG/WebP de até 5 MB. O blob fica no IndexedDB, separado do JSON e CSV; o produto guarda apenas o ID. Mídias são por empresa e seguem os limites locais existentes de 100 arquivos/50 MB. Remover foto desvincula o cadastro; arquivos anteriores permanecem no acervo até limpeza manual. Backup ZIP com mídias é necessário para transportar fotos; JSON sozinho mantém as referências e não carrega os bytes.

Leitura pela câmera usa BarcodeDetector quando disponível e getUserMedia com vídeo traseiro, somente por ação do usuário. Vídeo não é enviado a serviços. A câmera é encerrada ao fechar/trocar tela. HTTPS ou localhost é necessário. Navegador sem suporte mantém digitação/leitor USB como alternativa. Não há consulta de catálogo externo pelo código de barras.

Geração de foto por IA **não está operacional**. A interface identifica o recurso como Premium em preparação; o comando recusa outros planos e informa falta de integração mesmo no Premium. Não chama provedor, não gera imagem e não cobra. Integração futura exige provedor/modelo, credencial somente no servidor, cotas, validação do plano/permissão no backend e confirmação do usuário. Nenhuma chave secreta deve ser colocada em VITE_*.

## Entrada e reposição

Estoque → Compras e abastecimento → Entrada a partir da nota: lançamento manual dos itens, fornecedor, número, data e vencimento. A quantidade é da embalagem da nota e o fator é a quantidade de unidades-base em cada embalagem. Exemplo: 3 caixas × 12 = 36 unidades. O custo informado é por caixa. Nome original do item da nota pode ser preservado. Não interpreta XML/PDF/foto e não é integração fiscal.

Conferir não grava. Confirmar requer stock.adjust e finance.manage, valida todas as linhas e grava uma vez: estoque, movimentos e uma despesa variável paga ou prevista. Custo unitário é arredondado ao centavo e atualizado no produto. O fator padrão do cadastro não muda. Repetir a mesma solicitação não duplica; mesmo número + fornecedor é bloqueado (inclua série no número quando necessário). Frete/impostos/descontos não são rateados automaticamente.

Planejar reposição permite condições por produto/fornecedor: custo por embalagem, fator, prazo em dias, frequência e próxima data prevista. Demanda diária = quantidade vendida em 30 dias / 30. Alvo = maior entre mínimo e demanda estimada até entrega + ciclo; desconta estoque e arredonda a compra à embalagem do fornecedor. Sem histórico, usa mínimo. Dados antigos vinculados contam; lançamentos só com pagamentos não contam como consumo. Sem condições cadastradas mostra somente falta até mínimo.

As alternativas são ordenadas por custo unitário informado, não uma promessa de melhor compra total. Conferir frete, impostos, lote mínimo, disponibilidade e sazonalidade. Esta versão não gera pedido automático nem altera estoque ao planejar.

## Financeiro, aparência e acessibilidade

Financeiro mantém custos fixos/variáveis e caixa. Relatório comercial no mês selecionado inclui vendas confirmadas/importadas, quantidade, ticket médio e total por dia, sempre da unidade selecionada. Lançamentos históricos só com pagamentos não são vendas. Não transforma histórico em caixa nem soma receita comercial novamente às entradas. Custos exibidos incluem pagos e previstos; não é lucro contábil e custos antigos podem estar ausentes.

Configurações permite cor de fundo por unidade, com superfícies/textos derivados para contraste e opção de voltar ao padrão claro/escuro. O painel usa a largura disponível com espaçamento menor no desktop. A−/A+ no sidebar ajustam fonte de 100% a 150%, com botão para retornar a 100%; preferência fica neste navegador.

## Autocomplete e consulta de estoque

Seleções com cadastros extensos usam combobox de busca por texto e teclado: produtos no estoque, nota e complemento de venda, fornecedores, clientes na nova venda, empresa matriz e conta no painel da plataforma. Categorias no filtro de produtos também podem ser pesquisadas. A busca percorre todos os registros carregados; mostra no máximo 20 resultados e solicita refinar quando houver mais. Somente escolher uma opção envia seu ID; texto livre não confirma uma seleção obrigatória. Na nova venda, pesquisar um cliente sem selecionar bloqueia avanço para evitar tratá-lo silenciosamente como consumidor não identificado. Papéis, situação, planos e meios de pagamento mantêm listas pequenas.

Estoque atual é uma tabela de saldos, separada dos movimentos. Começa filtrada nos produtos zerados ou no mínimo quando houver alerta, com busca, paginação e ordenação por produto, saldo, mínimo e situação. O botão do alerta retorna a esse filtro. Produtos arquivados não entram. Estoque zero é alertado mesmo com mínimo zero; nesse caso, o dono ainda precisa configurar o mínimo/fornecedor para estimar compra. O planejamento usa a mesma regra para não esconder esses itens.

Histórico de movimentações inicia inteiramente recolhido por ano, mês e dia locais. Abra cada nível para consultar. Variação (+/−) mostra quantidade que entrou/saiu, não saldo atual. As colunas data/hora, produto, variação e motivo são ordenáveis dentro dos dias abertos; Recolher tudo fecha os níveis. Consultar, ordenar e expandir não alteram estoque.
