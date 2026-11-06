# Homologação da migração usando o projeto Firebase de produção

## Estratégia aprovada

A homologação pode usar o mesmo projeto Firebase de produção para validar Auth, Firestore, Cloud Functions, Storage e as regras reais. Para reduzir o risco de misturar dados, **o destino da importação deve ser uma empresa/tenant novo, criado exclusivamente para homologação**. Nunca importar na empresa principal nem em um tenant que já tenha dados.

Isso não cria um ambiente de staging: chamadas, leituras, escritas, Functions e Storage pertencem ao projeto de produção e podem gerar cobrança. O isolamento por tenant protege os dados de negócio, mas não separa custos, quotas, logs ou configuração do projeto.

Não executar deploy, alterar regras, criar secrets, habilitar APIs ou iniciar importação sem autorização explícita e conferência do project ID.

## O que já existe no código

- Exportador de leitura do projeto legado `distribuidora-play-boy`, usando app Firebase nomeado, sessão em memória e paginação das coleções `produtos`, `clientes` e `vendas`.
- Exportador só gera arquivo completo; erro/cancelamento não produz JSON parcial. Limite de 20.000 registros por coleção.
- Formato `orbita-legacy-v1`, origem validada no backend.
- Importação de produtos/estoque atual, clientes/saldos atuais e vendas históricas.
- Vendas são armazenadas como histórico sem reaplicar estoque, caixa ou dívida.
- Backend valida arquivo inteiro antes da primeira escrita, moeda BRL, destino vazio, autorização do proprietário ou operador, tamanho e documentos.
- Um único arquivo por empresa; reenvio do mesmo arquivo retoma/idempotente. Arquivo diferente é recusado. Comandos comerciais ficam bloqueados durante a migração.
- Lotes transacionais de até 100 documentos/500 KB aproximados; cursor e documentos são confirmados juntos.
- Testes automatizados e os dois testes Firestore Emulator passaram em 06/11/2026.

## Requisitos e limites ainda relevantes

1. O exportador da origem requer acesso de leitura às três coleções com a conta antiga. Não alterar regras do projeto legado para contornar `permission-denied`.
2. A interface de exportação exige usuário reconhecido como `platformAdmin` e membro com papel `owner` no tenant selecionado.
3. A importação pelo painel de plataforma permite escolher destino, mas o backend ainda exige destino existente, ativo e em BRL. Para este teste, crie um tenant novo e confirme o ID.
4. O destino precisa estar vazio nas coleções `products`, `customers`, `sales`, `movements`, `customerLedger` e `entries`. Se a verificação falhar, pare; não limpe dados para forçar a importação.
5. O arquivo tem limite de 8 MB JSON, 20.000 registros por coleção e 200 KB por documento. O exportador da UI tem proteção adicional de 10 MB no Blob; respeitar o menor limite.
6. O painel operacional limita listas a 100 registros recentes por coleção. Não usar apenas essas listas para reconciliar uma migração maior que 100 registros; o resumo da migração e consultas administrativas controladas devem ser usados.
7. O escopo não inclui usuários/senhas, fotos, cardápios, anexos ou outros dados não exportados. Não é uma migração completa de todos os módulos locais.
8. Não há rollback/cancelamento automático. Se houver interrupção, retomar com o mesmo arquivo exato. Não iniciar um segundo arquivo para o mesmo tenant.
9. O projeto de produção pode cobrar por leituras da origem, chamadas/leituras/escritas no destino, Functions, Storage, Auth e logs. A telemetria do app é parcial e não substitui Billing do Google Cloud.

## Preparação local com backend de produção

Usar uma branch de homologação e iniciar o frontend local apontando para o Firebase de produção. Isso permite corrigir UI/build sem publicar frontend, mas as operações realizadas no navegador local serão operações reais no projeto de produção.

Na raiz, criar/editar `.env.local` (não versionar):

```dotenv
VITE_DATA_ADAPTER=firebase
VITE_LOCAL_SERVER=false
VITE_FIREBASE_API_KEY=CHAVE_WEB_DO_PROJETO_PRODUCAO
VITE_FIREBASE_AUTH_DOMAIN=ID_PROJETO_PRODUCAO.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=ID_PROJETO_PRODUCAO
VITE_FIREBASE_STORAGE_BUCKET=BUCKET_DO_PROJETO_PRODUCAO
VITE_FIREBASE_MESSAGING_SENDER_ID= SENDER_ID_DO_PROJETO
VITE_FIREBASE_APP_ID=APP_ID_DO_PROJETO
VITE_FUNCTIONS_REGION=southamerica-east1
VITE_USE_EMULATORS=false

VITE_ENABLE_LEGACY_EXPORT=true
VITE_SHOW_LEGACY_EXPORT_MENU=true
VITE_LEGACY_FIREBASE_PROJECT_ID=distribuidora-play-boy
VITE_LEGACY_FIREBASE_API_KEY=CHAVE_WEB_DO_PROJETO_LEGADO
VITE_LEGACY_FIREBASE_AUTH_DOMAIN=distribuidora-play-boy.firebaseapp.com
VITE_LEGACY_FIREBASE_APP_ID=APP_ID_WEB_DO_PROJETO_LEGADO
```

Substituir todos os valores de exemplo pelos dados corretos. Não incluir senha, service account, token, `META_APP_SECRET` ou `INSTAGRAM_ENCRYPTION_KEY` em variáveis `VITE_*`. As variáveis `VITE_LEGACY_*` identificam o Firebase antigo; as `VITE_FIREBASE_*` identificam o destino de produção. Não inverter os projetos.

O exportador só faz leituras no projeto antigo. A importação chama Cloud Functions do projeto indicado por `VITE_FIREBASE_PROJECT_ID`. O navegador local não deve conectar emuladores durante esse teste.

## Sequência segura de homologação

### A. Conferir antes de começar

- Confirmar que o usuário autenticado no Órbita tem claim `platformAdmin=true`.
- Confirmar que a conta é owner de uma empresa de teste selecionada para abrir a tela de exportação.
- Confirmar o project ID de destino no `.env.local` e no Console Firebase.
- Confirmar que as Cloud Functions e regras esperadas já estão publicadas no projeto de destino. Não executar deploy automaticamente.
- Confirmar que a empresa de destino é nova, ativa, em BRL e sem dados comerciais. Guardar o tenant ID.
- Não usar a empresa principal como tenant de destino.

### B. Exportar o legado sem escrever na origem

1. Executar `npm run dev`.
2. Entrar no Órbita com a conta de plataforma/owner autorizada.
3. Abrir **Exportar sistema antigo**.
4. Autenticar com a conta de leitura do sistema antigo.
5. Ler as coleções e conferir as contagens.
6. Baixar o JSON completo.
7. Guardar o arquivo original em local privado, fora do Git e fora de pastas sincronizadas/publicadas. Criar uma cópia de trabalho e não editar o conteúdo.
8. Desconectar o exportador antigo.

A origem não deve receber escrita. Não alterar regras, dados ou usuários do Firebase antigo.

### C. Conferir o destino antes da importação

1. Abrir o painel de plataforma e selecionar explicitamente o tenant de homologação.
2. Confirmar nome e ID do destino.
3. Verificar que está vazio. Se o sistema recusar por já existir qualquer coleção protegida, parar e criar outro tenant; não apagar documentos.
4. Conferir moeda BRL e que o tenant está ativo.

### D. Importar uma única vez

1. Abrir **Backup e restauração → Restaurar** e selecionar a cópia do JSON legado.
2. Conferir que o formato reconhecido é `orbita-legacy-v1`.
3. Conferir contagens de produtos, clientes e vendas, avisos, empresa de destino e tenant ID.
4. Só confirmar se o destino exibido for exatamente o tenant de homologação.
5. Aguardar conclusão. Se houver falha/interrupção, não trocar de arquivo; retomar usando exatamente o mesmo JSON.
6. Não executar vendas, recebimentos ou lançamentos comerciais enquanto a migração estiver em andamento.

### E. Reconciliar os dados

Registrar antes da importação as contagens do arquivo e os totais de referência. Depois conferir:

- Produtos: quantidade de registros, nome/ID de origem, preço, custo, estoque atual e estoque mínimo.
- Clientes: quantidade, nome, contatos/endereço e saldo de abertura convertido para centavos.
- Vendas: quantidade, datas, total, cliente e itens históricos; itens sem vínculo devem manter snapshot e aviso.
- Efeitos colaterais: importação não pode criar caixa novo, baixar estoque de novo nem duplicar dívida/recebimento.
- Resumo da migração: status `completed`, cursor igual ao total e contagens coerentes.
- Isolamento: outra empresa/usuário não deve visualizar os dados do tenant de homologação.

Validar também que uma repetição do mesmo arquivo não duplica registros e que um arquivo diferente é recusado. Fazer essas tentativas somente no tenant de teste e após registrar o resultado original.

## Comandos locais para o usuário

Depois de atualizar a branch:

```powershell
node -v
npm ci
npm --prefix functions ci
npm test
npm --prefix functions test
npm --prefix functions run check
npm run build
npm run dev
```

Esperado: Node 22; todos os testes sem falhas; check sem erros; build concluído. O último comando abre o frontend local, que, com as variáveis acima, aponta para produção.

## Encerramento

- Desabilitar `VITE_ENABLE_LEGACY_EXPORT` e `VITE_SHOW_LEGACY_EXPORT_MENU` depois do teste.
- Remover as variáveis do exportador do ambiente quando não forem mais necessárias.
- Preservar o JSON original em local privado conforme a política de retenção.
- Não fazer deploy/merge até revisar os resultados locais e aprovar explicitamente.
- Registrar custos reais no Billing do Google Cloud; a página Consumo do Órbita fornece estimativa parcial, não faturamento completo.
