# Migração de produtos e clientes

## Estado atual

A importação do legado está disponível no modo local e também no adaptador Firebase, com fluxo de plataforma/Cloud Functions para uma empresa de destino nova. O exportador continua sendo somente leitura e não se conecta automaticamente ao projeto antigo. Este documento descreve o formato e o caminho local; para checklist de segurança e validação isolada do fluxo Firebase, consulte [PRODUCAO_HOMOLOGACAO_MIGRACAO.md](PRODUCAO_HOMOLOGACAO_MIGRACAO.md). O estado dos dados reais não pode ser inferido apenas pelo código: confirme no ambiente autorizado antes de iniciar nova migração.

O exportador lê somente as coleções `produtos`, `clientes` e `vendas` do Firestore antigo, que representa uma única empresa. A importação de empresa inclui as três tabelas e remapeia suas relações para a unidade de destino. Não migra usuários/senhas, fornecedores, equipe ou arquivos. O saldo atual do cliente entra como ajuste inicial sem movimentar caixa, não como venda/recebimento duplicado.

## Fluxo local documentado aqui

As etapas técnicas abaixo exportam e importam no modo local. O fluxo Firebase de plataforma/Functions tem outras pré-condições e deve seguir o checklist de validação isolada em [PRODUCAO_HOMOLOGACAO_MIGRACAO.md](PRODUCAO_HOMOLOGACAO_MIGRACAO.md). Não use produção para ensaios.

## Opção mais simples: tela temporária local

Também é possível exportar pelo navegador, usando a configuração web antiga no `.env.local` e login do aplicativo antigo. Veja [Exportação temporária](EXPORTACAO_TEMPORARIA.md). Não exige gcloud ou chave administrativa. A alternativa CLI permanece abaixo.

## 1. Preparar a exportação no Windows (CMD)

Na pasta raiz `comercio-cloud`, instale as dependências do exportador:

```bat
npm --prefix functions install
```

É necessário saber o **ID do projeto Firebase antigo**, encontrado em `VITE_FIREBASE_PROJECT_ID` no `.env` do projeto antigo ou em Configurações do projeto no console Firebase. O ID não é senha. A configuração pública do frontend sozinha não autentica o exportador.

Use uma credencial Google autorizada a **ler Firestore no projeto antigo**. O script aceita Application Default Credentials (ADC). Se já usa Google Cloud CLI, autentique localmente na conta com acesso:

```bat
gcloud auth application-default login
```

Alternativamente, se já possui um arquivo de credencial administrativa autorizado, mantenha-o fora do repositório e informe somente o caminho no seu computador:

```bat
set "GOOGLE_APPLICATION_CREDENTIALS=C:\Credenciais\firebase-antigo.json"
```

Não envie a chave privada ou o conteúdo desse arquivo ao chat e não faça commit dele. A conta Firebase da plataforma nova não concede acesso automático ao projeto antigo.

## 2. Exportar sem escrever na base antiga

Origem confirmada: `distribuidora-play-boy`. Novo projeto: `comercio-cloud`. A exportação abaixo não grava em nenhum deles:

```bat
node functions/scripts/export-legacy.mjs --project distribuidora-play-boy --output exports\empresa-completa.json
```

O comando pagina por ID, lê as três coleções inteiras e informa as contagens. Preserva o ID real de cada documento. O arquivo é criado exclusivamente: não sobrescreve exportação existente; escolha outro nome para novo retrato. A pasta `exports/` está ignorada pelo Git. Ausência de credenciais/permissões aborta a exportação, sem escrita remota.

Para o retrato final, interrompa temporariamente lançamentos/edições no aplicativo antigo durante exportação e conferência. As leituras paginadas não constituem um snapshot transacional único: alterações simultâneas podem produzir saldos/estoques de momentos diferentes. Até o corte definitivo, a produção antiga continua sendo a referência. Não comece a operar simultaneamente nos dois sistemas como se estivessem sincronizados.

## 3. Importar para uma empresa específica

1. Atualize a branch e gere **nova exportação** com o exportador atualizado. Arquivos antigos sem `vendas` não servem para a importação completa; use outro nome para não sobrescrever o retrato anterior.
2. Rode `npm run dev` na Órbita em modo local.
3. Selecione a empresa/filial de destino no sidebar. Prefira uma unidade nova para a primeira conferência.
4. Abra **Backup e restauração → Restaurar backup**.
5. Selecione `exports\empresa-completa.json`. Confira a empresa, projeto de origem e contagens de produtos/clientes/vendas. Corrija erros; leia avisos de custos, divergência de totais ou referências removidas.
6. Confirme a migração única. As três tabelas são validadas antes de qualquer gravação.
7. Confira estoque, alguns clientes conhecidos (dívida/crédito/zero), histórico de compras e relatórios antes de considerar o corte.

O botão opera sobre a unidade **já selecionada**, cujo nome aparece destacado na prévia e confirmação. Não cria outras empresas ou funcionários. Os atalhos nas tabelas foram removidos. A importação completa reutiliza cadastros já migrados pelos IDs de origem e fica exclusivamente em Backup e restauração.

A capacidade **Importar produtos e clientes** (`data.import`) é configurada em Equipe e acessos. Para produtos também exige `products.write`; para clientes, `sales.create`. A importação completa exige ainda `finance.manage`, além de `data.import`, `products.write` e `sales.create`, pois inclui saldos e histórico. O acesso ao módulo Backup e restauração é exclusivo do proprietário; os comandos técnicos de importação preservam suas verificações de capacidade. Relatórios exigem `reports.view`. Essas permissões não são dadas automaticamente ao vendedor ou gerente; proprietário tem acesso.

## Mapeamento e conferência

| Origem | Destino |
| --- | --- |
| `produtos.nome` | Nome |
| `valorVenda` ou `preco` | Preço em centavos; valorVenda tem prioridade |
| `quantidadeEstoque` | Saldo inicial em unidades-base |
| `custo` ou `valorCusto` | Custo em centavos; ausente vira zero com aviso |
| `estoqueMinimo` | Mínimo; ausente vira zero |
| Embalagem ausente | Unidade `un`, fator 1; configurar caixas/fardos depois |
| `clientes.nome` | Nome |
| `contatos` | Lista preservada; primeiro e-mail/telefone extraídos |
| `endereco` | Endereço preservado no cadastro importado |
| `saldo` negativo | Dívida inicial do cliente |
| `saldo` positivo | Crédito inicial do cliente |

Números ou textos como `15.50`, `15,50` e `1.234,50` são aceitos. Formato ambíguo como `1.000` é rejeitado. Estoque negativo/fracionado, nome vazio, valor inválido ou ID repetido no arquivo bloqueiam o lote. A prévia mostra até 30 registros e os primeiros erros/avisos, mas valida todos os registros.

Limites atuais: 10 MB por arquivo e 20.000 registros por coleção. Arquivos maiores devem ser divididos mantendo `format`, `sourceProjectId`, `produtos`, `clientes` e `vendas`. O armazenamento do navegador também tem limite: se não houver espaço, a gravação falha e não importa parcialmente.

Reimportar o mesmo projeto/coleção/ID na mesma unidade é ignorado: não duplica estoque, saldo ou cadastros. Não atualiza registros já importados e não substitui cadastros manuais por nome. Uma nova exportação do mesmo ID não sincroniza diferenças; não use reimportação como sincronização. Cada unidade mantém rastreabilidade independente. A exportação deve ser validada antes da primeira gravação definitiva; mantenha uma cópia do arquivo.

## Relatórios e estoque mínimo

No cadastro de produto, informe **Estoque mínimo (unidades)**. Zero desativa o alerta de mínimo. Saldo zero é Zerado; saldo positivo menor ou igual ao mínimo é No mínimo ou abaixo. Reposição calcula a diferença até o mínimo, não uma recomendação de compra por demanda.

**Relatórios → Inventário e reposição** mostra saldos, mínimos, quantidades de reposição e valor em estoque. **Vendas por mercadoria** mostra quantidades/valor bruto das vendas confirmadas locais, com período. Complementos pertencem à data original da compra. Cada relatório exporta o filtro atual em CSV. Custo zero legado precisa ser revisado; valor potencial não é lucro realizado. Histórico antigo passa a aparecer após importar a empresa completa.

No adaptador Firebase, as leituras atuais seguem a janela de 100 registros por coleção; os relatórios não devem ser tratados como completos nesse modo até integrar paginação/relatórios do servidor. No modo local, usam todos os dados da unidade carregada.

## Vendas históricas e prevenção de duplicação

- `vendas.produtos` preserva nome, quantidade e preço histórico; `valor` é o total registrado. Divergência entre total e soma dos itens aparece como aviso, preservando os valores da origem.
- `pagamentos` mantém Pix, dinheiro, débito e crédito de cartão. Divergência de `pagamentoRecebido` com a lista gera aviso; não se inventa um pagamento para compensar.
- `cliente.id`/`clienteId` e `produtos.produtoId` são remapeados para os novos IDs. Referências a cadastros removidos preservam o snapshot textual e geram aviso, sem criar saldo ou produto fictício.
- `criadoEm` preserva a data. ID repetido, data/valor/quantidade inválida ou meio de pagamento desconhecido bloqueiam a migração inteira.
- Estoque atual vem de `produtos.quantidadeEstoque`; saldo atual vem de `clientes.saldo`. Vendas históricas **não reaplicam baixa de estoque, dívida ou caixa**.
- Vendas importadas são marcadas **Histórico importado**, somente para consulta no módulo Vendas e nas compras do cliente. O status original (ex.: Pendente) é preservado; não vira pedido de aprovação novo. Valor pendente original é metadado, não um novo recebível.
- Recebimentos de dívida antiga são registrados pela **conta do cliente**, abatendo o saldo atual importado. Não é permitido complementar/reprocessar a venda histórica. Nova venda continua disponível.
- Total comprado/recebido na conta inclui o histórico; caixa financeiro não é recriado por importação de pagamentos antigos.
- Repetir o arquivo não duplica nenhuma das três tabelas. É importação inicial, não sincronização: alterações posteriores da origem não sobrescrevem dados já importados.

Os dados reais continuam pendentes de exportação autenticada e conferência. O acesso ao código no GitHub não fornece acesso aos documentos do Firestore.


Lançamentos antigos somente com pagamentos são aceitos como histórico sem mercadorias, com aviso. O formulário legado permite esse caso. As listas de produtos e pagamentos são preservadas; nenhum produto é inventado e saldo/caixa/estoque não são reaplicados. Registros sem itens e sem pagamento positivo continuam bloqueados. O backup nativo também preserva esses registros históricos.
