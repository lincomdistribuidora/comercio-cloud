# Migração de produtos e clientes

## Estado atual

Importador pronto para o modo local da Órbita. Não conecta automaticamente ao projeto antigo nem altera a produção. Ainda não houve exportação ou importação dos dados reais. No modo Firebase novo, a importação permanece bloqueada até implementar o backend equivalente.

O exportador lê somente as coleções `produtos` e `clientes` do Firestore antigo. Não migra usuários/senhas, arquivos ou histórico de vendas. O saldo atual do cliente entra como ajuste inicial sem movimentar caixa, não como venda/recebimento duplicado.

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

Substitua `ID_DO_FIREBASE_ANTIGO` pelo ID correto:

```bat
node functions/scripts/export-legacy.mjs --project ID_DO_FIREBASE_ANTIGO --output exports\legado.json
```

O comando pagina por ID, lê as duas coleções inteiras e informa as contagens. Preserva o ID real de cada documento. O arquivo é criado exclusivamente: não sobrescreve exportação existente; escolha outro nome para novo retrato. A pasta `exports/` está ignorada pelo Git. Ausência de credenciais/permissões aborta a exportação, sem escrita remota.

Para o retrato final, interrompa temporariamente lançamentos/edições no aplicativo antigo durante exportação e conferência. As leituras paginadas não constituem um snapshot transacional único: alterações simultâneas podem produzir saldos/estoques de momentos diferentes. Até o corte definitivo, a produção antiga continua sendo a referência. Não comece a operar simultaneamente nos dois sistemas como se estivessem sincronizados.

## 3. Importar para uma empresa específica

1. Rode `npm run dev` na Órbita em modo local.
2. Selecione a empresa/filial de destino no sidebar. Prefira uma unidade nova para a primeira conferência.
3. Como proprietário, abra **Produtos → Importar do sistema antigo** e selecione `exports\legado.json`.
4. Confira projeto de origem, empresa de destino, contagem, estoque e preços. Avisos podem exigir revisão; erros bloqueiam o lote inteiro.
5. Marque a confirmação e clique **Confirmar importação**.
6. Em **Clientes**, repita com o mesmo arquivo. A tela seleciona somente a coleção correspondente.
7. Confira alguns clientes conhecidos (dívida, crédito e saldo zero), contagem de cadastros e estoque total antes de considerar o corte.

A capacidade **Importar produtos e clientes** (`data.import`) é configurada em Equipe e acessos. Para produtos também exige `products.write`; para clientes, `sales.create`. Relatórios exigem `reports.view`. Essas permissões não são dadas automaticamente ao vendedor ou gerente; proprietário tem acesso.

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

Limites atuais: 10 MB por arquivo e 20.000 registros por coleção. Arquivos maiores devem ser divididos mantendo `format`, `sourceProjectId`, `produtos` e `clientes`. O armazenamento do navegador também tem limite: se não houver espaço, a gravação falha e não importa parcialmente.

Reimportar o mesmo projeto/coleção/ID na mesma unidade é ignorado: não duplica estoque, saldo ou cadastros. Não atualiza registros já importados e não substitui cadastros manuais por nome. Uma nova exportação do mesmo ID não sincroniza diferenças; não use reimportação como sincronização. Cada unidade mantém rastreabilidade independente. A exportação deve ser validada antes da primeira gravação definitiva; mantenha uma cópia do arquivo.

## Relatórios e estoque mínimo

No cadastro de produto, informe **Estoque mínimo (unidades)**. Zero desativa o alerta de mínimo. Saldo zero é Zerado; saldo positivo menor ou igual ao mínimo é No mínimo ou abaixo. Reposição calcula a diferença até o mínimo, não uma recomendação de compra por demanda.

**Relatórios → Inventário e reposição** mostra saldos, mínimos, quantidades de reposição e valor em estoque. **Vendas por mercadoria** mostra quantidades/valor bruto das vendas confirmadas locais, com período. Complementos pertencem à data original da compra. Cada relatório exporta o filtro atual em CSV. Custo zero legado precisa ser revisado; valor potencial não é lucro realizado. Histórico de vendas antigas não está incluído nesta importação.

No adaptador Firebase, as leituras atuais seguem a janela de 100 registros por coleção; os relatórios não devem ser tratados como completos nesse modo até integrar paginação/relatórios do servidor. No modo local, usam todos os dados da unidade carregada.
