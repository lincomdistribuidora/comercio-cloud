# Escala operacional — Transcol / Órbita
Revisão 28/12/2026 — v0.80.0, branch dev. Guia de homologação e inventário do planejamento; não representa implantação em produção.

## Separação operacional

| Objeto | O que representa |
|---|---|
| Tipo de dia | Nomenclatura da empresa: DU, SAB, DOM, atípico etc. O código e a descrição são configurados no cadastro de Planejamento. |
| Modelo de escala | Programação de referência por tipo de dia e vigência, com número/nome escolhido pela empresa. Pode começar vazio ou receber um dia do Pontual. |
| Tabela de carro | Conjunto de movimentos em uma OSO e número de tabela/carros. Pode atender mais de uma linha. Prefixo padrão é opcional; não é a mesma coisa que o número da tabela. |
| Movimento | Partida/chegada programadas, linha/itinerário quando se tratar de viagem, locais, KM e classificação. Inclui Volta direto, saída/recolhimento à garagem e reposicionamento. |
| Jornada / escala individual do modelo | Número/nome da escala da pessoa, função, grupo, categoria, colaborador opcional e uma ou mais pegadas, cada qual com horários e tabela de carro opcional. Carro extra possui duas pegadas A/B configuráveis e o mesmo colaborador. |
| Quadro de equipe | Efetivos, folguistas, feristas e reservas, grupo, disponibilidade, tipo de folga, período e referência ao colaborador. |
| Operação diária | Cadastro individual/ocorrências e [novo painel de eventos diários](TRANSCOL_OPERACAO.md); **não é publicado nem preenchido automaticamente a partir do modelo**. A futura planilha do assistente de tráfego orientará esta integração. |

O modelo é um planejamento, não registro de operação efetiva, jornada efetivamente cumprida, folha, notificação ou prova de KM a remunerar. Nenhum dado real enviado para homologação foi incluído no repositório.

## 1. Preparação de ambiente e tipo de dia

Em uma organização de transporte coletivo aprovada, habilite Planejamento, Escala, Funcionários e Administração de tráfego conforme necessário. O gerente de escala precisa de `transport.shifts` com módulo `transport_scheduling`. Portais de motoristas, cobradores, fiscais e soltadores não podem alterar modelos. Use o emulador com dados de teste.

1. No Planejamento → Tipos de dia, cadastrar código e descrição conforme a organização. Ex.: DU — Dia útil, SAB — Sábado, DOM — Domingo, SAB-AT — Sábado atípico. Não existe lista fechada de tipos.
2. Configurações → Convenção, jornada e apuração (administração): cadastrar 07:20 ou 07:00 segundo as datas e parâmetros informados pela empresa. A jornada normal e pesos aplicáveis ao início da vigência do modelo são retornados à tela da escala, sem divulgar salários.
3. Na Escala → **Configurações da escala**, criar grupos (código/nome), tipos de folga (código/nome), faixas de numeração personalizadas por tipo de dia e paridade. Padrões iniciais de referência: DU 100–499, SAB 500–699, DOM 800–999, ímpar manhã / par tarde a partir de 12h (confirmar/inverter/desativar). Tipo de dia customizado pode receber sua própria faixa. Use Carregar padrões DU/SAB/DOM para editar. Faixa de jornada e paridade são alertas por padrão; faixa de tabela é desativada por padrão, pois os números do Pontual podem diferir. Nomes não numéricos são permitidos se a validação de faixa não for obrigatória. Configure severidades: desativado, alerta amarelo, obrigatório vermelho. Regras estruturais de integridade sempre bloqueiam.
4. Carro extra: configurar sufixos A/B (editáveis), jornada trabalhada de referência, intervalo mínimo/máximo em minutos. Deixar parâmetros não confirmados em branco. Não se presumem limites legais nem horário de quatro horas. A mudança da convenção deverá ser homologada com DP.

## 2. Criar modelo inteiramente manual

1. Escala → Planejamento de escala: informar número/nome do modelo e tipo de dia; definir início/fim de vigência, se desejar, e observações. Criar e abrir. Não é necessário arquivo, linha/frota cadastrada ou colaborador importado.
2. Tabelas de carro e viagens → Nova tabela manual: informar número/nome da tabela, OSO (opcional no cadastro manual), prefixo padrão (opcional), tipo de veículo e observações.
3. Adicionar movimentos. Viagem programada exige linha e itinerário; demais movimentos podem ter origem/destino livres. Partida obrigatória; chegada e KM desconhecidos ficam em branco. Ex.: 25:15 representa 01:15 do dia seguinte. Horários vão de 00:00 a 47:59; não se atribui automaticamente dia seguinte quando fim for anterior ao início.
4. Selecionar classificação de KM independentemente do tipo: a classificar, operacional/comercial, ocioso ou pleno voo. Volta direto, garagem e reposicionamento devem ser classificados conforme regra homologada; a falta de monitoramento não é automaticamente KM ocioso. Os valores conhecidos por categoria são somados e a quantidade de movimentos sem KM é explícita.
5. Intervalos entre movimentos são indicações para revisar parada/transferência; o programa não inventa distância nem deduz a localização final usando apenas o ponto de partida.
6. Salvar. A lista permite editar, pesquisar, paginar e arquivar. Uma tabela vinculada a jornada ativa não pode ser arquivada. Alterações preservam revisões no histórico.

## 3. Importar um dia do CSV Pontual

1. Criar modelo e selecionar seu tipo de dia — inclusive SAB-AT ou outro nome configurado. A data no calendário não determina tipo de dia automaticamente.
2. Abrir Importar programação do Pontual (CSV). Selecionar exportação de até 250 MB em UTF-8, com ou sem campos de operação/associação. O arquivo é processado localmente em partes, sem manter o mês em memória.
3. Selecionar a empresa do arquivo e o dia de referência (campo Horário agendado). Se a coluna Empresa não estiver presente, a origem será indicada como empresa não informada. Se há várias datas ou empresas, a seleção é explícita.
4. Preparar tabelas. O leitor reconhece Linha, Itinerário, Horário agendado, OSO e Tabela (obrigatórios no cabeçalho), Empresa, ponto de partida, chegada programada, tipo de veículo, quilometragem e associação opcionais. Suporta o formato semicolon/tab/comma e anotações multilinha do export conhecido.
5. O agrupamento é **OSO + número da tabela** dentro da empresa e data escolhidas, não por linha nem pelo prefixo histórico. Tabelas incompletas (sem OSO ou sem número) são mantidas separadamente para revisão. Duplicatas exatas por chave e campos de planejamento/histórico são ignoradas; divergências da mesma partida bloqueiam a importação para revisão.
6. Reaproveitar prefixos? Por padrão **não**. Se ativar, somente tabelas em que todas as viagens têm exatamente o mesmo prefixo recebem o padrão. Associações múltiplas/incompletas ficam sem prefixo e indicadas para revisão. A associação histórica permanece apenas na prévia, não vira operação registrada.
7. Opcional: selecionar outro modelo para comparar OSOs. Exibe códigos novos, ausentes, programação idêntica e mesmo código com partidas/itinerários/KM diferentes. Ignora prefixos e classificação manual de KM. Não presume que um novo código revoga outro nem apaga versões.
8. Confirmar. Importa até 10 tabelas por requisição idempotente. Se ocorrer interrupção, reimporte a mesma empresa e dia; não sobrescreve edições existentes. Modelos já importados mantêm empresa/data de referência e tipo de dia. Para outra data, outra empresa ou alteração da programação, criar outro modelo e comparar com anterior. Não é uma transação global.
9. Conferir as tabelas. Viagens de serviço importadas ficam com formato circular/trecho e classificação de KM **a classificar**, sem operação efetiva. Informações como chegada realizada, bilhetagem, validação e anotações não entram no modelo. O arquivo bruto não é gravado no Firebase.
10. A seleção é pela data civil da partida agendada. Chegadas no dia seguinte são preservadas. Critério de virada operacional (atribuir partidas de madrugada ao dia anterior) ainda precisa ser confirmado pela empresa.

## 4. Montagem das jornadas

Jornadas / escalas → Nova jornada. Escolher número/nome, função, grupo, categoria (efetivo, folguista, ferista ou reserva) e colaborador cadastrado ou referência manual de nome/matrícula. A busca de colaboradores usa o diretório operacional; carregar todos permite pesquisar além dos primeiros 500. Na importação CSV de colaboradores, CHAPA é reconhecida como matrícula e os valores de SITUACAO são mapeados para ativo/inativo operacional (ou não alterar). Confirme os códigos com a empresa antes de importar; licença ou afastamento sem período não substitui o quadro de disponibilidade e deve ser tratado em Equipe e folgas.

- Jornada normal: uma ou mais pegadas com horários e vínculo opcional a diferentes tabelas. A soma considera apenas os intervalos explicitamente informados como trabalho.
- Carro extra: duas pegadas do mesmo colaborador; sufixos iniciais A e B configuráveis; horários podem apontar para tabelas distintas, ou ficar sem vínculo enquanto a escala é preparada. O intervalo entre pegadas não conta como trabalho. Exemplo de teste: 05:00–09:00 + 13:00–16:00 = 07:00 de trabalho, 04:00 de intervalo e 11:00 de amplitude. Não é uma regra de convenção.
- A tela calcula trabalho, intervalos, amplitude, jornada de referência e excedente indicativo. Faixa, limites configurados e sobreposições da programação geram avisos. O servidor bloqueia pegadas sobrepostas na mesma jornada e outra jornada ativa com sobreposição para a mesma matrícula/vínculo dentro do modelo.
- Uma jornada pode ficar sem atribuição; não cria empregado, login, folha ou lançamento de ponto. Número/nome é único por função dentro do modelo. A paridade de turno é apenas referência configurável.

Equipe e folgas → cadastrar colaboradores, grupo, categoria e disponibilidade. Folga, férias e afastamento exigem data inicial; permite data final e tipo de folga. Pode manter pessoas disponíveis sem jornada atribuída. O quadro ainda não gera automaticamente folgas mensais ou cobertura de férias.

## 5. Testes automatizados e roteiro manual

```powershell
node --test tests/transport-scale-csv.test.js functions/test/transport-scale-management.test.js
node --test tests/transport-imports.test.js functions/test/transport-planning-rules.test.js functions/test/transport-planning-data.test.js
npm test
npm --prefix functions test
npm run build -- --mode emulator
```

Testes desta entrega: leitura incremental com/sem associação, anotações, madrugada, agrupamento entre linhas, conflitos de identidade, comparação de OSO, modelo manual, configuração, duas pegadas, movimentos sem monitoramento, bloqueio de sobreposição, isolamento por tenant, disponibilidade de prefixos, reimportação e preservação de edição. O CSV regional enviado foi processado localmente e o dia de exemplo importado duas vezes no simulador Firestore sem duplicar as tabelas.

Checklist manual:
- [ ] Criar os tipos de dia DU e SAB-AT.
- [ ] Criar modelo DU manual e cadastrar uma tabela com viagem, volta direto e recolhimento.
- [ ] Classificar KM conhecido, deixar um movimento sem KM, verificar subtotais.
- [ ] Configurar grupos, folga, faixa numérica e sufixos.
- [ ] Criar jornada normal, outra de carro extra (A/B), conferir horas e intervalo; tentar sobreposição para a mesma matrícula.
- [ ] Criar folguista, ferista e reserva no quadro, colocar folga com período.
- [ ] Criar outro modelo, selecionar CSV/empresa/dia, conferir o tipo de dia, importar com e sem prefixos padrão. Reimportar no mesmo modelo e confirmar ausência de duplicação.
- [ ] Criar outro modelo de referência, comparar OSOs sem substituir o anterior.
- [ ] Testar portais e permissões de empresa diferente.
- [ ] Conferir build e navegador no emulador; homologar textos PT/EN/JA (novos cartões estão em PT-BR).

Armazenamento: `tenants/{tenantId}/transportData/scaleModels/records/{modelId}` com subcoleções `tables`, `duties`, `staff` e histórico de revisão de registros; `transportData/scaleConfiguration/records/config` com histórico. Todas as ações passam pela callable `transportManagement` autenticada. Sem alteração das regras Firestore/Storage. Não enviar dados reais de empresas a projetos públicos.

## 6. Pendências que dependem da homologação

- Planilha VBA da escala, regras de numeração e paridade reais, recorrência das folgas/grupos, renderização completa de escalas mensais, dupla, rendições, folguistas/feristas e reservas automáticos.
- Exportação sem operação real do Pontual (teste atual usa variante sintética do cabeçalho); cadastro Globus real; convenção atualizada para regras corretas por função/vigência, jornada normal e carro extra.
- Comparação mais detalhada de versões de OSO, migração seletiva de tabelas, cruzamento itinerário KML/posição final e ponto inicial posterior, sugestão de deslocamentos sem monitoramento, KM de garagem e pleno voo.
- Planilha do assistente de tráfego para **Operação diária**: instância de modelo por data, substituição de equipe/veículo, partidas, ocorrências, apuração de realizado. Importação e histórico do realizado, bilhetagem e comparação programado × realizado.
- Critérios de jornada/intervalos reais, fiscalização e rateio CCT, relatos e notificações, cálculo de remuneração validado. A equivalência circular/trecho não define KM oficial ou remuneração.
- Internacionalização completa, otimização de tela e homologação no Firebase Emulator/ambiente real. Não há deploy nesta entrega.

## Validações v0.80.0

O perfil Escalante (scheduler) recebe capacidade de escala; somente administrador autorizado altera as regras. A paridade é comparada ao início do movimento/jornada antes de 24h; jornada extra não usa essa comparação. Horários inválidos e conflito de jornada do mesmo colaborador bloqueiam independentemente da severidade. O servidor reaplica os níveis quando salva tabelas/jornadas manuais. A importação Pontual histórica preserva a programação de origem, inclusive pendências, que são mostradas na lista e corrigidas na edição; não é publicação. Não há autoalocação, aprovação conforme convenção, nem impedimento de uso operacional de um modelo ainda não publicado.
