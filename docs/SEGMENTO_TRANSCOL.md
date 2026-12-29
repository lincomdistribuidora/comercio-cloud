# Órbita — transporte coletivo / Transcol
Revisão específica: 28/12/2026 · referência v0.80.0 (branch dev). Esta página é um inventário de implementação, não uma confirmação de implantação ou homologação.

## Fluxo e responsabilidades

Organizações operadoras, órgão gestor e entidades regionais têm perfis e módulos habilitados pelo administrador da plataforma. O planejamento recebe OSO/programação; a escala designa veículo e equipe; a operação registra ocorrências e ponto; a apuração distingue programado, associação e realizado. A compensação tarifária deve ser validada separadamente com o órgão responsável. Não existe integração automática com serviços externos nesta entrega.

### O que já existe no código

| Área | Estado |
|---|---|
| Cadastros | Departamentos, linhas, versões de linha, tipos de dia, frota, colaboradores. |
| Escala e operação | Modelos de escala por tipo de dia; criação manual ou importação de um dia do CSV Pontual; tabelas por OSO, movimentos, jornadas normais e carro extra, quadro de equipe e folgas. Mantém escala individual diária, ocorrências, ponto, portais e comunicação. Guia: [Escala Transcol](TRANSCOL_ESCALA.md). |
| Planejamento / Itinerários Pontual | Importação KML regional por linha → itinerário → vigência, prévia com contagens, filtro opcional por códigos de linha, lotes de 15, consulta paginada de metadados e desenho do trajeto sob demanda. |
| Administração de tráfego | Regras de convenção/escala por data de vigência: jornada normal, limites de extras diário/mensal, adicionais, divisor mensal, salário-base motorista/cobrador, pesos de viagem e mínimo de cumprimento Pleno. Revisões auditáveis por data. |
| Colaboradores | Importação CSV genérica com mapeamento de colunas e funções, prévia, preservação de zeros à esquerda, validação de matrícula/nome/função, lotes de 40, atualização por matrícula, detecção de duplicidade. Consulta em páginas de 250 além dos 500 iniciais; cadastro individual e seleção pesquisável nas escalas/ponto. |
| Operação, imagens e jurídico | Eventos diários manuais, fiscalização, catraca, conferência da arrecadação, solicitações internas de imagem e acompanhamento jurídico, permissões e histórico. [Guia e limites atuais](TRANSCOL_OPERACAO.md). |
| Usabilidade | Campos obrigatórios marcados, contagens, status de processamento, mensagens de erro e ações explícitas antes de persistir dados. |

### Itinerários: modelo e importação

Abra Planejamento → Linhas → Itinerários Pontual (KML). Selecione a exportação do Pontual (até 100 MB), confira a prévia e opcionalmente informe os códigos exatos das linhas de seu interesse separados por vírgula. Confirme a importação. KML com formato diferente, registros inválidos ou vigência repetida no arquivo exige revisão. Não se deve preencher automaticamente o tipo circular/ida e volta pelo nome do itinerário.

- O catálogo regional é separado do cadastro de linhas utilizado na escala; importar um KML não cria automaticamente linhas operacionais, veículos, funcionários, OSOs ou escalas.
- Cada variante usa o código textual da linha e do itinerário e uma data de início. A identidade da versão é hash de linha + itinerário + início; a geometria tem SHA-256 dos pontos normalizados, em ordem, como chave de armazenamento. Metadados ficam separados das coordenadas, e não se persiste o KML bruto.
- O escopo da deduplicação é **por organização/tenant**, evitando exposição entre empresas. Geometrias com trajetos exatamente iguais (mesma sequência e ordem de coordenadas normalizadas) reutilizam documentos; proximidade geográfica não é igualdade. Pontos inicial/final ficam na versão, preservando informação independente do traçado. Não se elimina a versão apenas porque sua geometria é repetida.
- `...` à esquerda representa início não informado (sem limite inferior conhecido); `...` à direita representa fim não informado (vigência aberta). Períodos fechados são tratados como [início, fim) para futura resolução sem duplicar o dia de mudança. Essa interpretação precisa de homologação com o usuário/órgão gestor antes de calcular KM oficialmente.
- Reimportar o mesmo arquivo não altera os registros iguais; uma vigência antes aberta pode ser encerrada quando chega o término com o mesmo trajeto. Se datas fechadas, pontos ou geometrias conflitarem, mantém-se o existente e o conflito é reportado. Arquivo anterior não reabre vigência encerrada. Não se elimina ausência de uma versão em nova exportação. A revisão manual de conflitos e a validação de sobreposição entre versões distintas ainda são pendências.
- Importações são em lotes idempotentes, sem transação global para o arquivo; em interrupção, reimporte. O cliente realiza a leitura local; para arquivo regional completo o processo pode demandar várias chamadas e milhares de gravações no Firestore. Use o filtro por linha para homologar e controlar custos.
- Consulta: código exato da linha, 50 versões por página, coordenadas buscadas somente ao abrir o traçado. A prévia desenha a geometria, não oferece mapa-base, GPS ou quilometragem oficial.
- Armazenamento: `tenants/{tenantId}/transportData/pontualItineraries/records/{versionId}` e `tenants/{tenantId}/transportRouteGeometries/{geometryId}`. Escrita/leitura via callable `transportManagement` e permissão `transport.plan` com módulo Planejamento. O navegador não tem acesso direto às coleções privadas.
- KMZ ainda não suportado; não converter KML em uma única linha via o importador manual de linhas.

### Configurações por data de vigência

Administração de tráfego → Configurações → Convenção, jornada e apuração. Campos financeiros são opcionais e vazios permanecem desconhecidos. Valores de partida de tela são editáveis: 07:00, circular 1, trecho ida/volta 0,5, mínimo Pleno 91% (observado no CSV Pontual, sujeito a confirmação). 07:20 é configurável em uma vigência anterior; **não é declarada regra legal**. Salários e percentuais devem ser informados pela empresa com documento/validade e conferidos com DP/convenção aplicável. Ajustes na mesma data geram revisão anterior preservada em `history`.

A equivalência proposta: quantidade de viagens circulares × peso circular + quantidade de trechos de ida/volta × peso de trecho. Exemplo: 3 circulares e 4 trechos = 5 viagens equivalentes quando pesos 1 e 0,5. Não confundir com KM efetivo, cumprimento ou remuneração de uma viagem. A configuração e o cálculo puro estão disponíveis. O modelo de escala consulta a jornada normal e pesos por vigência para indicadores de planejamento; a aplicação automática a relatórios de realizado, folha, bilhetagem, notificações CETURB e CCT **ainda não está implementada**.

Dados trabalhistas ficam em `transportData/workRules/records/{YYYY-MM-DD}`, somente administração com `transport.admin` e módulo Administração. Não entram na listagem geral acessada pela operação/motoristas/cobradores.

### Importar cadastro de colaboradores

Funcionários → Importar colaboradores (Globus ou outro sistema). Exporte CSV do cadastro e mapeie matrícula, nome e função (obrigatórios), telefone, e-mail e situação ativa (opcionais). Para cargos diferentes, abra o mapa de funções; as matrículas são tratadas como texto, inclusive no cabeçalho CHAPA. Linhas completamente vazias são ignoradas e contabilizadas. Repetições no arquivo bloqueiam a confirmação até revisão. Em caso de cadastros legados duplicados no Órbita, o lote sinaliza conflitos sem sobrescrever os envolvidos. Campos opcionais não mapeados são preservados; colunas explicitamente mapeadas podem atualizar dados. A importação não cria credenciais, contas ou perfis de acesso.

O importador reconhece as colunas CHAPA, NOME, FUNCAO e SITUACAO de uma exportação cadastral de exemplo recebida da Serrana. O mapa de situações exibe códigos distintos e quantidades. A recebe a sugestão automática Ativo, editável; códigos de licença/afastamento ou lotação não são presumidos. Defina cada situação desconhecida como ativa, inativa ou não alterar. O último preserva os cadastros existentes, mas novos registros são ativos; confirme a conveniência operacional antes de importar. O botão permanece bloqueado enquanto houver pendências. Inativo impede a seleção normal na escala, não exclui o registro e não equivale a demissão. A tela não importa o texto original da situação, as datas de nascimento/admissão ou sexo; o controle de disponibilidade por período continua na escala.

Esta é uma importação genérica, não uma integração homologada com o Globus/Praxio. Não há API de fornecedor, acesso ao banco de terceiros, nem sincronização automática. O cadastro operacional por matrícula é isolado por organização; vinculação com a ficha de RH, lotações e empresas/filiais do grupo é pendência. Para listas extensas, o operador pode carregar mais ou todos os colaboradores em páginas antes de procurar por nome/matrícula. As opções de escala mostram até 100 resultados filtrados. Os portais de equipe consultam o próprio e-mail em vez de depender dos primeiros 500 cadastros; os e-mails devem estar corretos e normalizados.

## Próximas etapas a homologar com empresas operadoras

- [x] Importação de **programação** do CSV Pontual com ou sem operação: leitura incremental, seleção de empresa/dia e tipo de dia do modelo, tabelas por OSO, origem e lotes idempotentes, sem importar realizado como programação.
- [ ] Importação do **realizado** em armazenamento privado/auditável, notificações, histórico de associações e status, reprocessamento e fechamento da operação diária; o arquivo original ainda não é armazenado pelo Órbita.
- [ ] Relacionar itinerários do catálogo aos códigos de linha/itinerário das viagens e OSO por data; definir comportamento em vigência desconhecida, conflitos e trajetos alternativos. Classificar circular/ida e volta explicitamente.
- [x] Modelos manuais, cadastro de grupos/tipos de folga, faixas e paridade opcionais, tabelas de carro, movimentos de retorno e garagem, jornadas normais e carro extra de duas pegadas A/B, quadro de equipe e conflitos indicativos.
- [ ] Receber VBA/planilhas reais do Hernane, homologar rendições, dupla, escala mensal, recorrência de folgas, reserva/ferista automáticos, parametrização da convenção e cálculo completo de horas e pagamento.
- [x] Compatibilidade inicial com a exportação cadastral CSV de exemplo (CHAPA, NOME, FUNCAO, SITUACAO); mapeamento revisável por código e prévia por quantidade.
- [ ] Homologar classificação das situações com a empresa, armazenamento de lotação/afastamentos por período, identificação por filial e vinculação segura com RH.
- [ ] Relatórios programado × realizado, plena/parcial/interrompida, viagens equivalentes, KM previsto/realizado, justificativas, notificações, revisões e auditoria.
- [ ] Tacom/GVBUS/CETURB: bilhetagem, terminais, integração autorizada, custo/KM por operador e competência, planilha de CCT, rateio, tarifas e validações financeiras.
- [ ] Oferecer mapa-base autorizado, GPS, KMZ, reprocessamento de conflitos e importação em segundo plano se o volume exigir.
- [ ] Revisar internacionalização PT/EN/JA dos novos cartões de homologação (rótulos novos atualmente em PT-BR).
- [ ] Homologar build, emuladores, desempenho no navegador, permissões do operador/gestor e deploy granular.

## Testes e homologação

```powershell
node --test tests/transport-imports.test.js
npm test
npm --prefix functions test
npm run build -- --mode emulator
```

Testes unitários e simulador de Firestore da entrega: importador KML, datas/validade, deduplicação, fechamento de vigência, conflito, isolamento por tenant, regras/revisões e permissões, mapeamento CSV, matrículas, mais de 1.000 colaboradores sintéticos, paginação. Teste manual: no emulador, habilitar módulos de planejamento, administração e funcionários no segmento de transporte; importar um subconjunto de linhas, conferir histórico, reimportar sem criar novos documentos, salvar regras com duas vigências, importar colaboradores sem dados sensíveis reais primeiro e testar a seleção na escala.

A callable alterada é `transportManagement`. Não é necessário fazer deploy de Functions não alteradas. O deploy deve seguir o fluxo habitual dev → PR → main e suas validações. Não há alteração nas regras de Storage ou Firestore nesta entrega.

## Complemento v0.80.0

Veja [Operação, videomonitoramento e jurídico](TRANSCOL_OPERACAO.md) e o [guia da escala](TRANSCOL_ESCALA.md). Defaults de referência DU/SAB/DOM, paridade e severidades editáveis; novas áreas iniciadas para homologação. A publicação automática de escalas, apuração do realizado, R$/KM e integração com sistemas externos continuam pendentes.
