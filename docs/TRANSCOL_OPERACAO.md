# Transcol — operação diária, videomonitoramento e jurídico
28/12/2026 · v0.80.0 · dev. Base funcional para homologação; não corresponde à rotina completa, produção ou integração em tempo real.

## Habilitação e perfis
Em uma empresa aprovada no segmento Transporte coletivo, o proprietário entra em Configurações da empresa, habilita Operacional do tráfego, Administrativo do tráfego, Equipe, Criação e gestão de escalas, Frota, Portal de fiscal e, separadamente, Videomonitoramento e Jurídico. Em Equipe, crie credenciais de teste reais (cada usuário com seu próprio login). Cadastro de matrícula no transporte não cria credencial de acesso. Uma conta com vínculo em duas empresas pode alternar o estabelecimento; nunca se copia ou compartilha a base automaticamente, nem se concede acesso por prefixo.

| Perfil inicial | Capacidade inicial |
|---|---|
| Escalante (`scheduler`) | `transport.shifts`: modelos de escala, tabelas, jornadas, folgas e consulta dos dados necessários. Planejamento (`planner`) já existia e mantém suas capacidades. |
| Assistente de Tráfego (`dispatcher`) | `transport.operations`, consulta de escala, manutenção conforme módulos liberados. Registra soltura, recolhimento, vistoria, conferência de arrecadação e ocorrências. Não altera modelos. |
| Fiscal (`inspector`) | `transport.operations`, `transport.attendance`, conforme portal habilitado. Registra fiscalização/vistoria no painel diário, sem editar eventos de soltura, recolhimento ou arrecadação. |
| Videomonitoramento (`monitor`) | `transport.video`, `transport.video.request`. Atendimento, alterações e histórico. |
| Solicitante interno | Permissão `transport.video.request` sem `transport.video`: cria e consulta os próprios pedidos, sem editar atendimento, consultar referências internas de evidência ou histórico administrativo. |
| Jurídico (`legal`) | `transport.legal`: casos e prazos; não recebe acesso a videomonitoramento automaticamente. |
| Proprietário / administrador autorizado | Configura procedimentos com Administrativo do tráfego e `transport.admin`; proprietário tem os módulos habilitados. Acesso aos casos/imagens não é concedido por `transport.manage` legado. |

Os perfis iniciais podem ter permissões ajustadas na Equipe. O servidor exige módulo, vínculo ativo, estabelecimento e capacidade. Dados ficam nas coleções privadas de transporte; navegador não efetua leitura/escrita direta. Histórico das últimas 50 versões no painel (versões anteriores preservadas). Edições concorrentes são recusadas quando a versão original mudou. Não há exclusão de casos ou eventos no novo painel.

## 1. Padrões e configuração
Transporte → Configurações → Transcol · empresas, frota e procedimentos. A lista inicial é **referência fornecida pelo usuário**, a confirmar com o responsável, não um cadastro oficial do órgão nem definição jurídica de sociedade. CETURB e GVBUS são rótulos editáveis. Consórcios e prefixos iniciais:

| Consórcio | Empresas e prefixos |
|---|---|
| Atlântico Sul | Praia Sol 12, Vereda 13, Serramar 14, Serrana 15, Santa Paula 16 |
| Sudowest | Santa Zita 21, Nova Transporte 22, Grande Vitória 23, Unimar 24, Satélite 25 |

Selecione a operadora do estabelecimento para restringir a validação de prefixo; sem seleção, reconhece o catálogo inteiro. Ex.: 16000 (5 dígitos, ônibus/frota); 1600 (4 dígitos, van/Mão na Roda). O padrão não diferencia articulado, elétrico, micro ou outros tipos de ônibus pelo comprimento — confirme o tipo no cadastro de frota. Prefixos permanecem texto. Pode alterar catálogo, comprimentos e níveis: desativado, alerta amarelo, obrigatório vermelho. O cadastro de frota e os eventos operacionais verificam o padrão no servidor. A associação de permissões continua independente da identificação de frota.

Na mesma configuração escolha separadamente se vistoria e catraca são esperadas na soltura e no recolhimento, matrícula motorista/cobrador, tabela, local, valor conferido, resultado de fiscalização, dados de vídeo e jurídico. Campos estruturais (data, hora válida, tipo de evento, prefixo, período válido de imagem, referência e assunto jurídico etc.) sempre exigem formato válido. Níveis administrativos não dispensam validações de integridade.

## 2. Operação diária
Transporte → Operações → Operação diária. Selecione a data, registre eventos por horário e prefixo, tabela/escala de referência e matrículas. O painel usa nome de colaborador e prefixo cadastrado quando encontrados nos dados carregados. Informe local, resultado da vistoria, leitura absoluta da catraca e observação. Arrecadação: somente valor conferido em R$, origem (terminal, venda a bordo, outra), sem apuração tarifária automática ou integração TACOM. Zero é distinto de não informado.

- Resumo por prefixo: último movimento (soltura/recolhimento), leituras e diferença da última dupla ordenada por horário; quando leitura final menor, revisão. Não interpreta zeragem, passageiros pagantes nem travessia de meia-noite. Eventos com várias pegadas exigem conferência. Lançamentos são independentes, não bloqueia sequência de eventos/dupla soltura.
- Filtros, paginação de 100 eventos por data, exportação dos registros filtrados, totais explicitamente limitados às páginas carregadas. O formulário legado de ocorrências continua disponível a perfis de operação autorizados.
- Hoje não publica automaticamente modelos de escala para a operação nem importa realizado do Pontual. Referências de tabela e matrícula são textuais; não presume associação efetiva de veículo ou trabalhador. Próxima etapa: integração com planilha diária, lotação, faltas, substituições, jornada realizada, alertas e reconciliação.

## 3. Videomonitoramento
Referência funcional consultada: https://github.com/praiasolvr/monitoramento (main; último push informado pelo GitHub 26/05/2025). Há solicitação por usuário, data/hora inicial e final, veículo, motivo e descrição; administração por situação, indicação de imagem e relatório por motivo, status e horas. Há também cadastros de clientes/serviços e tipos de serviço. Implementação nova no Órbita, independente do código e Firebase antigos.

Crie motivos configuráveis e solicitação; equipe muda pendente → em análise → finalizada/cancelada, registra imagem localizada sim/não, referência interna e resolução. Para finalizar é obrigatório responder se encontrou imagem. Relatório dos registros carregados apresenta quantidade por situação e motivo e horas solicitadas; exporta CSV (não exporta referência interna de evidência). Histórico de revisões para equipe autorizada. Solicitante interno não pode alterar seus pedidos depois de enviar (não existe portal público nesta fase). Não há captura de imagens, player, upload de gravações, exportação de vídeos, fluxo de clientes e serviços tarifados, integração com DVR/NVR, cadeia de custódia ou política automatizada de retenção. Próxima etapa: testar com procedimentos e manual, definir autorização, metadados de evidência, acesso, retenção e segurança antes de qualquer gravação real.

## 4. Jurídico
Transporte → Jurídico. Cadastre números de referência, assunto, categoria configurável, abertura, prazo informado, situação, responsável, próxima providência e ID textual de solicitação de vídeo, se houver. Não busca vídeo nem concede acesso a ele. Consulte vencidos e filtre/exporte casos carregados; histórico de alterações. O prazo é uma data fornecida pela equipe, não é cálculo processual. Base inicial até receber modelo anterior; não há intimações, anexos, tribunais, processos automatizados, custos, provisionamento ou notificações automáticas.

## 5. Testes de homologação
1. Habilite módulos em organização de teste; defina Santa Paula e prefixos. Verifique 16000, 1600, 15000; altere amarelo → vermelho e confirme erro do servidor em cadastro e evento.
2. Configure vistoria na soltura obrigatória e no recolhimento desativada; catraca no recolhimento obrigatória. Lance soltura, recolhimento, fiscalização, arrecadação, consulte diferença e relatório. Troque perfil para fiscal e confirme que não pode lançar soltura/arrecadação.
3. Utilize conta Escalante para criar DU/SAB/DOM, modelo, tabelas e jornada manual ou importada; alternar paridade e níveis em conta administrativa. Teste escala ímpar de tarde, faixa fora do tipo de dia, carro extra e horário 25:30. Alertas salvam, obrigatórios bloqueiam; importação histórica permanece revisável.
4. Crie dois solicitantes internos e um monitor; confirme pedidos próprios, isolamento, validação de período e resultado obrigatório. Revise relatórios e CSV. Teste jurídico com conta distinta e prazo vencido.
5. Teste com duas empresas independentes. Mesmo prefixo/código não significa acesso cruzado. Evite usar informações pessoais ou gravações reais durante homologação.

Testes automatizados direcionados: `node --test tests/transport-scale-csv.test.js tests/transport-imports.test.js functions/test/transport-scale-management.test.js functions/test/transport-planning-rules.test.js functions/test/transport-planning-data.test.js functions/test/transport-operational-management.test.js`. Testes em dublê de Firestore não substituem emulador, browser, carga ou homologação com pessoas usuárias.
