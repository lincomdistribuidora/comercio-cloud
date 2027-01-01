## 0.98.3

- Reduz o limite máximo da escala tipográfica compartilhada de 500% para 200%, mantendo mínimo de 25%, padrão de 100% e incrementos de 5%. Preferências anteriores acima de 200% são normalizadas automaticamente.

## 0.98.2

- Proprietário pode abrir e solicitar a instalação de ADM e VENDAS pelo próprio menu; o vendedor instala VENDAS e abre ADM somente mediante autenticação autorizada.
- Manifestos preservam o ID dos aplicativos existentes, mas passam a usar escopos não sobrepostos por empresa e perfil; os atalhos anteriores são migrados sem expor credenciais.
- Nos navegadores compatíveis, solicita instalação direta pelo Web Install API e verifica instalações confirmadas via Get Installed Related Apps. Sem suporte, usa o convite nativo da janela dedicada.
- Distingue aplicativo instalado e instalação anterior, apresenta orientação para conflitos de escopo sem apagar dados do site, e permite testar em outro endereço local mediante novo login.

## 0.98.1

- Move instalação e alternância ADM/VENDAS para os menus do proprietário e do vendedor, sem ampliar o cabeçalho.
- Preserva o convite nativo de instalação por empresa/perfil e abre o fluxo de confirmação do Chrome/Edge diretamente quando disponível; a janela dedicada recebe a intenção de instalação.
- Habilita a instalação no Vite local com service worker de escopo restrito sem cachear módulos ou dados.
- Mantém a instalação manual como alternativa somente quando o navegador não oferece o prompt nativo.

## 0.98.0

- Administração delegada para estagiários com aprovação do administrador principal, GitHub ativo, branch pessoal e colaboração por PR restrita ao próprio escopo.
- Links explícitos de login permitem continuar com a sessão atual ou trocar de conta sem janela anônima.
- Aplicativos instaláveis ADM e VENDAS por empresa, com manifesto de identidade estável, sessão separada por perfil e validação de associação.
- Cabeçalhos compactos em telas menores: voz, busca, conexão e calculadora permanecem disponíveis; ferramentas secundárias podem ser expandidas.
- O cache de navegação do service worker distingue os shells ADM, VENDAS e público, e o build gera a lista de cache somente com os arquivos efetivamente publicados.

## 0.97.0

- Órbit por voz nos produtos abre no card compacto, em cadastro por padrão para quem pode editar e em busca para quem só consulta; alternância de operação no próprio card.
- Expansão, recolhimento e minimização externa preservam a sessão, microfone, preferências e sugestões; aviso recolhido sinaliza escuta e propostas pendentes, com atalho para parar.
- Card compacto e aviso reposicionáveis por mouse, toque ou teclado, limitados à área visível. Janela completa conserva o ajuste de tamanho.
- Sem mudanças nas Functions, autenticação ou permissões.

- Área DEV autorizada: assistente de voz e texto com seleção de etapa, sugestões revisáveis, documentação contextual, preparação de pedido e resumo para PR na branch individual. Mantém a sessão ao minimizar e alternar páginas internas; não executa código, PR, merge ou deploy. Acesso depende da aprovação DEV e da branch atribuída; simulação não gera resumo de publicação.
- Traduções do assistente DEV em PT/EN/JA e testes de autorização, navegação e preparação de contribuição. Sem novas Functions ou alterações de regras.

## 0.96.2

- Cabeçalho de trabalho responsivo: menu, página atual, retorno quando disponível e voltar ao topo permanecem em uma barra compacta no celular; as demais ferramentas continuam acessíveis no topo.
- PDV real do vendedor: rolagem única no celular, atalhos para catálogo, itens e pagamentos, lista responsiva, alvos de toque maiores e confirmação sem sobrepor o conteúdo. Mantém painel de desktop, rascunhos e validações de venda.
- Sem alterações em Functions, Firebase Auth, regras, permissões ou configuração de produção.

## 0.96.1

- Corrige o bloqueio da autenticação Google no Playwright: o build E2E usa credencial Google fictícia aceita pelo Auth Emulator, sem acessar a infraestrutura OAuth externa. Confere UID e provedor reais do emulador; sem modificar permissões ou o login Google por popup em produção.
- O build E2E exige projeto demo, chave fictícia e emuladores; mantém o bloqueio de rede externa e não carrega o CDN opcional do visualizador 3D. A interface de produção e a vinculação de contas continuam intactas.
- Testes de regressão do isolamento do adaptador; a abertura do popup oficial Google e o visualizador 3D ficam fora do escopo do E2E offline. Sem alterações nas Functions.

## 0.96.0

- Entrada pública separada para proprietário, sócio, desenvolvedor e administração; Google para clientes, sócios e desenvolvedores, preservando acesso administrativo legado.
- Área DEV independente com onboarding, GitHub, documentação, qualidade, inventário e portfólio, preservando aprovação e permissões existentes.
- Vitrine pública de templates aprovados e propostas privadas de contribuição, com preço e participação por projeto. Sem cobrança automática, contrato ou deploy.
- Perfis acumuláveis mediante ativação explícita, sem apagar vínculos anteriores; testes de isolamento e regressão.

## 0.95.1

- Estúdio: inicialização da faixa de áudio com PCM silencioso antes da espera pelo primeiro bloco codificado; narração e relógio do filme continuam aguardando o codificador.
- Teste de regressão da inicialização e adaptação da simulação Bash para Git Bash no Windows, com caminhos e PATH do próprio shell.
- Sem alterações em Functions. Homologação de navegador e qualidade obrigatória antes da integração à main.

## 0.95.0

- Estúdio: remoção não destrutiva de múltiplos trechos internos do vídeo, seleção por cursor ou horários, mapa da mídia original, restauração de trechos e desfazer o último corte durante a edição.
- Áudio original, legendas sincronizadas e transcrição acompanham os trechos mantidos; roteiro e backup preservam o arquivo sem recodificação.
- Prévia: play/pause, arrastar a posição da cena, voltar/avançar 5 s e continuar a reprodução a partir do ponto escolhido, inclusive com controles na tela cheia.
- Exportação usa a mesma sequência de intervalos mantidos; sem alterações em Functions do Firebase.

## 0.94.0

- Estúdio: pausar e retomar o mesmo vídeo com áudio, sem contabilizar o período pausado no limite de gravação; finalizar inclusive durante a pausa, com proteção do rascunho e confirmação de saída.
- Foto da tela, janela ou aba: captura PNG sem áudio, encerramento automático do compartilhamento e vínculo à cena, preservando duração, legendas e narração.
- Indicador de tempo ativo, diferenciação entre vídeo e foto no roteiro e confirmação antes de substituir uma captura existente.
- Frontend e testes; não exige deploy de Functions.

## 0.93.0

- Estúdio: confirmação antes de sair para suporte, menu, troca de empresa, logout ou rota com rascunho/operação em andamento; finalizar a gravação e salvar antes da saída, descartar ou continuar editando.
- Recuperação automática local em IndexedDB, independente do último salvamento explícito, com proteção imediata dos arquivos vinculados e aviso se o armazenamento falhar.
- Backup completo importável (.orbita-studio) com roteiro, configurações, vídeos, imagens, áudios e edição não destrutiva; JSON de texto continua disponível para ferramentas de narração.
- Linha do tempo geral acima do roteiro, seleção sincronizada e painel de cenas fixado abaixo do cabeçalho em telas largas, com rolagem interna; layout empilhado em telas estreitas.
- Alterações apenas no frontend; não exige deploy de Functions.

## 0.92.0

- Administração: o espelho passa a abrir o painel real do Órbita em um ambiente isolado, preservando os módulos, as permissões, a configuração do site, a aparência e os dados operacionais disponíveis no Firebase para o perfil selecionado.
- Captura coerente em transação, auditoria administrativa, limite explícito de 5.000 registros por cadastro e 8 MB por cópia; sem truncamento silencioso. Alterações de teste são locais e descartadas ao restaurar, atualizar ou encerrar.
- Adaptador de memória para as telas comuns e operações locais selecionadas de caixa, qualidade, comunicação, recrutamento e transporte. Dados pessoais privados, credenciais, mídias, integrações externas, mensagens privadas e a fila/cache do dispositivo não são reproduzidos. Fluxos especializados não implementados falham explicitamente.
- Após homologação e merge, atualizar a Function supportTickets; nenhuma migração dos dados dos clientes é necessária.


## 0.91.0

- Sincronização: revisão agrupada da fila legada, inclusive cadastros sem revisão e edições subsequentes; sequência original e IDs idempotentes preservados, conflitos de produto protegidos pela base do recibo anterior e contagens físicas conferidas separadamente.
- Vendas: proprietário pode abrir o painel PDV no próprio login, sem mudar seu perfil, mantendo as permissões, regras de estoque e caixa.
- Administração: espelho operacional em tela cheia com sidebar, perfis e módulos da empresa, usando componentes de Produtos, Estoque e PDV e cópia efêmera. Sem gravações externas; módulos não reproduzidos permanecem bloqueados, dados pessoais e custos privados não são carregados.
- Testes de regressão com 89 operações e 55 IDs fictícios, alterações locais e isolamento. Após merge, atualizar a Function command; manter workspace e supportTickets atualizadas conforme inventário anterior.

## 0.90.1

- Segurança: atualiza minimatch, glob, rimraf e dependências transitivas nos lockfiles para corrigir novos avisos moderados da auditoria npm; mantém Node 22 e o bloqueio de qualidade. O pacote compartilhado de Functions mudou: validar o inventário e programar a atualização gradual das Functions implantadas, priorizando command, workspace e supportTickets para a sincronização e o suporte.
## 0.90.0

- Suporte: anexos de qualquer formato limitados a 10 por chamado e 20 MB por arquivo, preservando o nome e extensão. Arquivos novos são opacos, sem visualização executável. Download autenticado em blocos (sem depender de URL assinada), opção de nome/ extensão e inclusão em chamado já existente.
- Sincronização: revisão em lote de cadastros antigos com ID ausente no Firebase, confirmação do proprietário, proteção transacional de criação sem sobrescrita e manutenção da fila e contagens originais. Conflitos reais continuam exigindo revisão, inclusive contagem física.
- Catálogo/estoque consultam o Firebase diretamente e revalidam a revisão a cada 30 segundos com a tela ativa; envio automático da fila com sessão aberta, conferência explícita de produtos confirmados e relatório CSV técnico sanitizado. Backup da pasta não substitui o envio de comandos.
- Testes de recuperação 4 → 55, isolamento, duplicidade, contagem e anexos CSV. Após merge, atualizar Functions command, workspace e supportTickets e regras do Storage.

## 0.89.0

- Administração: modo de simulação interna por ID, sem abrir chamado ou solicitar autorização pontual; sessão de 30 minutos exclusiva de operador verificado, com auditoria segregada de consultas.
- Mantém suporte assistido com autorização explícita para dados pessoais identificáveis e ações no ambiente do cliente. No laboratório interno, perfis e colaboradores usam identificadores fictícios e nomes de colaboradores nos turnos são ocultados.
- Cópia em memória, módulos e permissões operacionais respeitados, encerramento e expiração. Testes de isolamento, expiração, perfis e projeções. Requer atualização da Function supportTickets.

## 0.88.0

- Administração: consulta de clientes pelo ID completo, em Minhas empresas de teste e Estabelecimentos cadastrados, sem dependência da lista limitada de empresas.
- Suporte assistido: solicitação dedicada de autorização ao proprietário, inclusive sem chamado prévio, consulta direta ao chamado, escopos temporários, auditoria e revogação. Não concede acesso automático nem altera vínculos.
- Laboratório em memória: atualizar catálogo do Firebase, simular Produtos/Estoque/PDV e cadastros selecionados do transporte coletivo; inclusão, edição, exclusão e restauração locais. Sem comandos de escrita em estabelecimentos reais. Novas telas exigem novo consentimento.
- Testes de isolamento, permissão e cadastro local, traduções PT-BR/EN/JA e documentação de homologação. Requer deploy granular de supportTickets após integração.

## 0.87.3

- Transporte coletivo: importação de colaboradores reconhece CHAPA como matrícula, apresenta nome do arquivo e contagem de linhas vazias, agrupa situações distintas e sugere A como ativo, com revisão e override por código.
- Prévia de ativos/inativos/situação preservada, bloqueio de importação para valores desconhecidos sem mapeamento, alerta sobre novos cadastros ativos e validação de teste com 334 registros sintéticos. Os campos de situação permanecem no contrato existente, sem alterar backend.

## 0.87.2

- Inventário de Functions: fluxo em cards expansíveis para consulta, interpretação, revisão individual de deploy e revalidação; contadores de atividade, recibos e status, busca, filtros e versão/commit/revisão comprovados.
- Guia DEV: passos após integração da PR, prompt para análise do relatório sanitizado e orientação de comprovação gradual das versões. A CLI exibe também os totais e versões de main/dev, mantendo os recibos e fingerprints existentes.
- Deploy granular continua restrito à administração, com confirmação individual e sem execução automática; não há mudança de backend ou regras Firebase.

## 0.87.1

- Estúdio do Órbit: aguarda dados efetivamente codificados pelo MediaRecorder antes de iniciar o relógio das cenas e a narração, preservando o início e o último quadro da gravação.
- Reduz renderizações do editor durante a exportação e mantém a validação da duração do WebM/MP4; um vídeo incompleto continua bloqueado.
- Testes de inicialização, cancelamento e diagnóstico de falhas de exportação no navegador, sem desativar o teste de download real.

## 0.87.0

- Estúdio do Órbit: novo tipo de cena opcional com demonstrações geradas em tela cheia ou acompanhadas pelos personagens, sem gravação manual de tela.
- Modelos de cadastro, edição de produto, PDV do vendedor, expansão/recolhimento de cards e página personalizada, com dados fictícios, tema, cursor animado e ações configuráveis por duração, ordem e texto.
- Linha do tempo mostra os segmentos das ações e permite copiar seus horários para legendas para narração local. Prévia em tela cheia e exportação utilizam a mesma composição; mantêm-se os layouts e arquivos já vinculados.
- Demonstrações são ilustrações locais dos fluxos, não comandos executados no sistema real. Testes de regressão de normalização, cálculos, renderização, persistência e fluxo no navegador.

## 0.86.2

- Estúdio do Órbit: miniaturas numeradas e clicáveis no roteiro recolhido horizontalmente, com seleção individual, seleção geral e ações de inclusão/exclusão.
- Roteiro: exclusão individual ou em lote com confirmação, limpeza integral sem recriar o exemplo e criação de projeto em branco; preserva as cenas restantes e permite salvar um roteiro vazio.
- Direção: opção para limpar os textos da cena sem remover mídias e cortes existentes; modelo Play Bebidas continua disponível quando solicitado.
- Testes de regressão para exclusão, seleção, persistência e navegação compacta; corrige aviso de ESLint no suporte administrativo.

## 0.86.1

- Administração da plataforma: controle de recolher/expandir o menu lateral acessível no cabeçalho, mesmo após rolar o menu, e Central de suporte integrada com as permissões já validadas pela função de chamados.
- Estúdio do Órbit: roteiro por cenas recolhível horizontalmente e verticalmente, preservando a seleção e a preferência local de largura; layout adaptado à largura disponível e rolagem confinada da linha do tempo.
- Testes de navegação administrativa e acesso ao suporte sem ampliar autorização, inclusive persistência dos painéis e seleção de cena no navegador emulado.

## 0.86.0

- Estúdio do Órbit: captura de janela/aba com microfone e áudio compartilhado opcional, mixagem local e preservação dos arquivos originais.
- Linha do tempo por cenas com corte de vídeo e de narração, posição e volume das faixas, legenda com horários e cursor de prévia, importação/exportação SRT e voz local sincronizada por legenda.
- Transcrição opcional de áudio/vídeo com Whisper local e FFmpeg, sem envio ao Firebase nem custos de API. Guia de instalação e uso em docs/ESTUDIO_LINHA_DO_TEMPO.md.

## 0.85.6

- Ajusta o teste de backup no navegador para abrir os cards recolhíveis de exportação e restauração antes de interagir com os formulários.

## 0.85.5

- Corrige a validação do backup para estoque negativo histórico, vendas canceladas, pagamentos personalizados, perfis imobiliários e de transporte e configurações de empresas antigas.
- Amplia o backup manual JSON/ZIP com dados próprios de recrutamento e RH (inclusive currículos), transporte e escalas, qualidade e comunicação interna, sem incluir credenciais nem outros clientes; preserva o custo da cópia automática.
- Valida integridade e limites do ZIP na exportação/leitura; o backup de mídia manual consulta os arquivos atuais do Storage. Mantém restauração Firebase bloqueada até existir um procedimento seguro e completo, com avisos explícitos.
- Testes de regressão para todos os segmentos ativos, multi-segmento, isolamento de dados e download/prévia no navegador emulado.

## 0.85.4

- Estabiliza o carregamento inicial de testes E2E servindo o bundle previamente compilado no modo emulado, sem ler arquivos dotenv locais, em vez de transformar módulos durante a primeira visita.
- Amplia o prazo do login inicial e registra URL, tela e erros do navegador nas falhas, mantendo as mesmas verificações de autenticação e isolamento dos dados.
- Acrescenta execução Windows no workflow de PR para main e em acionamentos manuais, preservando o Linux em cada push de dev.

## 0.85.3

- Corrige o layout do PDV simulado dentro do suporte: painéis com altura natural e rodapé sem sobrepor os controles do catálogo. Mantém o layout de tela inteira do vendedor real.

## 0.85.2

- Identifica explicitamente os seletores de tela e perfil no suporte assistido para acessibilidade e automação Playwright; reforça a verificação de isolamento durante as alterações simuladas.

## 0.85.1

- Corrige a navegação e os seletores de autenticação dos testes Playwright para o fluxo real de login, sem criar usuários pelo navegador.
- Isola as credenciais padrão e a configuração da CLI durante a execução E2E, usando chave descartável de uma conta fictícia.

## 0.85.0

- Simulação isolada de empresas de clientes via chamado de suporte, com autorização temporária do proprietário, perfis de proprietário/vendedor e contagem atual do catálogo do Firebase.
- Editor local de produtos e PDV com pagamentos/vendas simulados em memória, sem persistir operações ou alterar dados comerciais reais.
- Testes funcionais Playwright com projeto Firebase exclusivamente emulado, relatório HTML/JSON e pipeline de navegador separado.

## 0.84.0

- Suporte assistido vinculado ao chamado, autorizado pelo solicitante por tela, escopo e prazo; revogação, diagnóstico técnico, captura individual com prévia e consulta guiada do catálogo (somente leitura).
- Revisão explícita de conflitos de produto e proteção por campos do cadastro, sem reenvio automático de contagens, vendas ou outras operações.
- Exportação independente das pendências, consulta direta após falha transitória, indicadores de sincronização e diagnóstico sanitizado.
- Documentação operacional e testes de isolamento, consentimento, revogação e recuperação de 53 operações.

## 0.83.2

- Guia de desenvolvimento com integração Firestore, auditorias sem avisos/vulnerabilidades, testes condicionais, evidência por commit e fluxo seguro de PR.
- Largura fluida na administração, portal e páginas públicas; escala tipográfica compartilhada de 25% a 500% com prévia, restauração e reflow adaptativo.
- Documenta o padrão de acessibilidade, zoom do navegador e roteiro de homologação.

## 0.83.1

- Corrige os seis avisos de React Hooks sem desabilitar regras: navegação administrativa em transição cancelável, área de sócio isolada por sessão e carregamentos acionados pelas respostas assíncronas.
- Atualiza o override e o lockfile de `node-forge` para 1.5.0 (GHSA-4f24-j528-49r3), mantendo o Sonar Scanner.
- Define zero avisos no comando `lint` e adiciona `quality:integration` para gerar o relatório completo com Firestore Emulator em projeto de demonstração.
- Atualiza o teste de migração para consultar as páginas autorizadas e preservar os testes de saldo, histórico, concorrência e isolamento; configura segredos fictícios exclusivamente no teste de Instagram emulado.
- Documenta pré-requisitos, avisos esperados de negativas intencionais e testes opcionais em `docs/QUALITY_CHECKS.md`.

## 0.83.0

- Navegação lateral agrupada por contexto nos perfis de empresa, plataforma e sócio; controles comuns de expansão, recolhimento e menu móvel.
- Idioma e versão acessíveis inclusive na barra recolhida e na gaveta do vendedor; tema fixo verde da administração preservado.
- Textos dos grupos, simulação de proprietário, visão geral e lista de estabelecimentos da administração localizados em português, inglês e japonês.
- Testes de agrupamento, preservação de páginas autorizadas e paridade dos textos em três idiomas.

## 0.82.0

- Configuração explícita dos módulos Caixa, Despesas, Compras e Comunicação, com compatibilidade para empresas antigas, validação Firebase e páginas de orçamento independentes.
- Sidebar de sócios responsiva e editor de aparência compartilhado, com cinco temas de parceria e variações clara/escura.
- Cards expansíveis com estados semânticos, cadastro mais compacto e seleção de cores pessoais por amostras.
- Roteiro de homologação em docs/CONFIGURACAO_MODULOS_USABILIDADE.md.

## 0.81.0

- Administração Órbita com menu integral, escopo independente de estabelecimento, tema verde e alternância explícita para simulação de empresas próprias.
- Cadastro simplificado, nome único de organização, aprovação de transporte também em empresas adicionais/filiais, compatibilidade de módulos e escolha explícita preservada.
- Orçamento com páginas/componentes previstos para módulos do Transcol, sem cobrar o acesso-base duas vezes; correção de totais de cancelamento.
- Área de sócios com menu recolhível, busca e cinco paletas; preferências pessoais opcionais, consentimento, exclusão e resumo agregado para a administração.
- Testes de domínio e roteiro de homologação em docs/ADMINISTRACAO_SIMULACAO_PERFIL.md.

## 0.80.0

- Transcol: referências configuráveis de numeração por tipo de dia e paridade manhã/tarde, severidades desativada/alerta/obrigatória e validação compartilhada de tabelas, movimentos, jornadas e carro extra.
- Perfil Escalante, Assistente de Tráfego, Fiscal, Videomonitoramento e Jurídico, com capacidades e módulos próprios, isolamento por estabelecimento e validação no servidor.
- Administração das empresas/consórcios e prefixos, reconhecimento do formato de frota, procedimentos de vistoria e catraca independentes para soltura/recolhimento.
- Painel de eventos diários, conferência da arrecadação, resumo por prefixo, filtros, histórico e CSV. Solicitações internas de imagens por veículo/período/motivo e atendimento; acompanhamento jurídico inicial com prazos informados e categorias.
- Documentação de homologação e limites: sem publicação automática da escala, apuração do realizado, integrações externas, armazenamento de vídeo ou automação processual.

## 0.79.0

- Transcol: planejamento de modelos de escala por tipo de dia e vigência, cadastro manual de tabelas por OSO e movimentos de viagem, volta direto, garagem e reposicionamento, classificação de KM e conferência de intervalos.
- Importador incremental do CSV Pontual com/sem operação e associação; seleção de empresa/dia, reaproveitamento explícito de prefixo estável, agrupamento OSO+tabela, comparação de OSOs entre modelos e persistência idempotente sem registrar realizado.
- Jornadas com pegadas por tabela, carro extra A/B configurável, indicadores de horas e intervalos, faixas e paridade opcionais por tipo de dia, bloqueio de horários sobrepostos para a mesma matrícula. Quadro de efetivos, folguistas, feristas, reservas e tipos de folga, com períodos e grupos configuráveis.
- Permissões por estabelecimento, auditoria de alterações, testes de escala manual/importação e documentação de homologação. Operação diária, cálculo de folha e distribuição automática permanecem pendentes.

## 0.78.0

- Transcol: importa catálogo KML do Pontual por linha, itinerário e vigência com geometrias deduplicadas por organização, prévia, filtro por linha, lotes idempotentes, consulta paginada e traçado sob demanda.
- Regras administrativas por vigência com jornada normal, parâmetros de horas extras, salários-base, pesos circular/trecho e percentual Pleno; revisões preservadas e acesso restrito.
- Importação CSV de colaboradores com mapeamento para matrícula, nome, cargo e dados opcionais; atualiza registros por matrícula, preserva zeros iniciais, suporta diretórios grandes com paginação e pesquisa; validação destacada nos cadastros de transporte.
- Documentação Transcol distingue entregas e pendências de programação/realizado, VBA, integração Globus e compensação tarifária. Testes de parser, regras, importação transacional e isolamento por empresa.

## 0.77.1

- Corrige o simulador de Firestore utilizado pelos testes para reconhecer FieldPath.documentId(), ordenar pelo ID real e aceitar cursores por ID ou snapshot. Preserva a paginação de catálogos e do histórico de RH, sem alterar o PDV em produção.

## 0.77.0

- RH: estrutura organizacional por empresa, filial, departamento, setor e área, com níveis configuráveis, lotações cadastradas e seleção na ficha.
- Importação de cadastros exportados pela folha/DP e jornadas mensais por CSV, com modelos, pré-validação, lotes de 40, duplicidade por CPF/competência, opção de ignorar/atualizar e preservação do histórico.
- Registros de desenvolvimento incluem metas mensuráveis com progresso, trilhas com etapas e agenda consolidada por empresa e lotação; sincronização dos registros anteriores pela ficha.
- Indicadores sob demanda por competência: quadro de pessoal, admissões, desligamentos, turnover, taxas de entrada/saída, absenteísmo com cobertura de jornada e acompanhamento de avaliações, feedbacks, PDI, treinamentos, metas e trilhas; resumo, evolução mensal, agrupamentos e exportação CSV.
- Consultas privadas por estabelecimento e permissão de desenvolvimento de pessoas; ausência de jornada não é equivalente a zero faltas. Relatórios utilizam a lotação atual e um vínculo de admissão/desligamento por ficha. Importação por arquivo, sem API de fornecedor de folha nesta versão.

## 0.76.0

- Amplia o módulo de RH com desenvolvimento de pessoas: ficha profissional identificada por CPF validado por estabelecimento, admissão, cargo, gestor, matrícula e situação do vínculo.
- Permite transformar uma candidatura selecionada em ficha de colaborador, com vínculo de origem e proteção contra duplicidade, ou cadastrar diretamente colaboradores existentes.
- Adiciona linha do tempo com avaliações, ferramentas/metodologias, feedbacks, PDI, treinamentos, integração, reuniões, resultados, responsáveis, datas e acompanhamento das próximas ações.
- Mantém registros privados e online, sem armazenamento no cache geral nem divulgação pública, com permissão adicional para desenvolvimento de pessoas e controles de edição e exclusão.

## 0.75.0

- Novo segmento RH e recrutamento e módulo opcional de Recrutamento e seleção para outros segmentos.
- Cadastro e publicação de vagas, requisitos profissionais, formas de candidatura, divulgação por e-mail ou formulário público, pesquisa e filtros.
- Captação privada de currículos em texto/PDF, gestão de candidaturas por vaga e etapas de seleção, remoção de dados e controle de acesso por estabelecimento.
- Destaques opcionais de vagas no carrossel, em notícias e em avisos do site; vagas encerradas ou expiradas deixam de ser divulgadas.

## 0.74.4

- Corrige chaves React duplicadas entre as calculadoras e o indicador de conexão no cabeçalho do vendedor, preservando a identidade de cada componente por usuário e estabelecimento.

## 0.74.3

- Adiciona o filtro opcional Somente em estoque no catálogo do vendedor, ocultando produtos com saldo não informado, zero ou negativo em cartões, lista, pesquisas, categorias, ícones e últimas vendas.
- Atualiza contagens e paginação usando apenas o estoque disponível, sem novas consultas ao servidor, sem excluir itens do carrinho nem alterar as regras de venda com estoque insuficiente.

## 0.74.2

- Permite fechar a calculadora comum ou a simulação de venda mantendo os valores, operações em andamento, produtos e itens da comanda; reabre a última calculadora utilizada.
- Mantém as opções de continuar calculando ou descartar somente os valores da calculadora atual, sem afetar a outra. Os dados ficam na sessão local do vendedor, sem gravação no Firebase.

## 0.74.1

- Centraliza a consulta, atualização manual e pendências do catálogo no menu Online/Offline dos cabeçalhos do proprietário e do vendedor, sem ocupar espaço nas páginas Produtos ou PDV.
- Mantém as consultas por perfil e estabelecimento, sem novas leituras ao abrir o menu, e preserva a preparação offline e a proteção do cache.
- Exibe um único ícone de calculadora no PDV; a alternância entre calculadora comum e simulação de venda permanece dentro da janela.

## 0.74.0

- PDV da distribuidora: consulta completa dos produtos sob demanda, horários separados de verificação no servidor e de recebimento do catálogo, revalidação leve e atualização periódica da lista sem limpar rascunhos.
- A página Produtos do proprietário distingue o catálogo confirmado e os cadastros pendentes no dispositivo, com envio explícito e acesso à fila em caso de falha.
- O catálogo online do proprietário e vendedor não depende do IndexedDB para consultar o servidor nem é substituído por uma projeção offline; cópias locais permanecem disponíveis como fallback.
- Permite dispensar a solicitação de proteção do cache sem excluir dados e indica quando a persistência continua concedida pelo navegador.
- Calculadora de simulação de venda com teclado touch, busca opcional no catálogo, itens avulsos, comanda e total em centavos; alternância com a calculadora comum, sem registrar operações comerciais.

## 0.73.18

- Sincroniza caixa alta e filtro de sugestões de campos vazios ou de todos os campos nos painéis de voz completo e compacto; guarda as preferências locais por operador e estabelecimento.
- Permite revisar valores já preenchidos ou aceitos por voz, com confirmação explícita antes de aplicar e comparação de valores no painel compacto.

## 0.73.17

- Corrige caixa alta das sugestões de cadastro por voz durante a escuta e preserva identificadores técnicos; mantém a preferência local do operador.
- Adiciona modo compacto flutuante ao Órbit de produtos, com controle de microfone, revisão de sugestões, restauração e confirmação ao fechar com escuta ativa.

## 0.73.16

- Organiza o roteiro de integração de PR, validação local vinculada ao commit, Sonar opcional explícito, inventário de Functions em modo leitura e diagnóstico de CORS/503 por cota de CPU do Cloud Run.
- Reforça o CI para testar o commit exato e exigir internacionalização e sucesso das auditorias.

## 0.73.15

- Distingue falhas do Firebase, sessão, permissão e modo offline na configuração do caixa; mantém a opção vinculada aos dados confirmados e registra o contexto técnico sem repetir a alteração automaticamente.

## 0.73.14

- Torna os nomes dos campos obrigatórios pendentes clicáveis no cadastro e edição de produtos; expande os cards necessários e direciona o foco ao campo, preservando os valores e as demais seções.

## 0.73.13

- Corrige GHSA-26pv-57r2-4g6r (Axios) na dependência de desenvolvimento do SonarScanner com override restrito a @sonar/scan e lockfile regenerado pelo npm. Mantém a análise Sonar e as auditorias completas.

## 0.73.12

- Padroniza busca expansível, filtros por categoria com contagem dinâmica e ordenação de produtos por nome, categoria, código, tamanho, preço e estoque nos cartões, tabela do proprietário e PDV.
- Carrega o catálogo completo na página Produtos, mantendo as permissões e os filtros existentes.

## 0.73.11

- Destaca campos obrigatórios e opcionais pendentes e seus cards no editor de produtos; integra a contagem de estoque às informações do produto e colore o saldo em relação ao mínimo.
- Abre configuração de senha da loja em modal acessível, salva telefone opcional do funcionário e prepara convite de WhatsApp sem senha em texto aberto, com e-mail sugerido no login.
- Apresenta nome e logo pública da loja na tela de acesso do funcionário, sem depender da vitrine ativa.

## 0.73.10

- Atualiza o PDV online com o catálogo e a política de caixa do servidor, sem substituição pela cópia offline; revalida a revisão a cada 30 segundos e ao voltar à tela.
- Preserva a validação de caixa e o rascunho ao atualizar após conflito de venda; inclui estoque mínimo na projeção autorizada do vendedor.
- Exibe contagem do catálogo, paginação explícita, remoção de produto do carrinho e destaque de quantidade/estoque em cards e lista.

## 0.73.9

- Documenta instalação opcional do FFmpeg e FFprobe por terminal, validação MP4 e FAQ; adiciona verificação de disponibilidade no Estúdio e orientações de compartilhamento.

## 0.73.8

- Documenta no portal de sócios a instalação opcional do Kokoro por máquina/clone, com comandos personalizados em cinco terminais, FAQ e teste WAV; Python/pip não são requisitos gerais do Órbita.

## 0.73.7

- Adiciona o Kokoro-82M opcional ao Estúdio do Órbit, com três vozes pt-BR, preparo local e síntese offline compartilhada entre prévia e exportação. Mantém as vozes Windows e os áudios personalizados.

## 0.73.6

- Organiza o histórico de qualidade e segurança em cards recolhíveis por ano, mês e dia, no horário de Brasília.
- Adiciona recolhimento automático de cards irmãos na documentação DEV, com chave de preferência local e ações globais preservadas.

## 0.73.5

- Corrige vulnerabilidade na dependencia postcss-selector-parser.

## 0.73.4

- Separa contribuição real de simulação local em todos os capítulos; cria ou seleciona a branch simulada sem referência remota, separa relatórios/checklists e bloqueia publicação no modo simulado.
- Documenta recuperação segura de EPERM/EBUSY em esbuild com diagnóstico por terminal e preservação dos lockfiles.

## 0.73.3

- Torna subetapas, comandos, integrações opcionais e FAQ recolhíveis, com títulos destacados, ícones e cópia disponível mesmo com código recolhido.
- Aplica expandir/recolher todos aos três níveis da documentação.
- Exige a branch pessoal ativa para revisão, comparação de backend e push; compara explicitamente sua referência local com origin/dev e lista alterações locais de backend. A integração de dev verifica árvore limpa antes da troca.

## 0.73.2

- Reorganiza o manual DEV em oito cards numerados, recolhíveis e independentes, com subetapas, atalhos e ações de expandir/recolher todos.
- Separa inicialização da branch pessoal real da simulação no checkout atual, com comandos de instalação, configuração e dois terminais para emuladores e Vite.
- Explicita o projeto de demonstração nas variáveis de inicialização do frontend, sem alterar as proteções da validação individual.

## 0.73.1

- Faz o comando de qualidade selecionar e atualizar explicitamente a branch individual, verificar árvore limpa, instalar dependências e gerar relatórios nessa branch.
- Explica a rejeição de relatórios de outra branch e oferece o comando de recuperação junto ao erro de importação.

## 0.73.0

- Amplia o guia DEV com fluxo de contribuição, revisão, publicação administrativa, FAQ pesquisável e prompts por problema.
- Gera pacote ZIP da execução atual de qualidade, inclusive em caso de falhas; identifica branch, commit e alterações locais.
- Melhora o diagnóstico de importação de relatórios e do bloqueio de deploy com árvore local suja, sem relaxar proteções.
- Ignora arquivos temporários e dados dos emuladores no Git.

## 0.72.0

- Organiza documentação DEV por capítulos, com comandos personalizados por branch, diretório e terminal, integração ChatGPT, checklist e FAQ.
- Adiciona auditorias npm ao relatório local e inventário de Functions com referências Git, metadados Firebase e recibos de deploy por endpoint.
- Publica inventário sanitizado para administradores e desenvolvedores ativos.

## 0.71.4

- Retira o compartilhamento de tela e áudio da exportação do Estúdio do Órbit: narração automática é sintetizada diretamente pelo Windows local.
- Evita disputa entre consultas simultâneas de vozes e permite atualizar a lista; prioriza vozes locais e informa alternativas quando a voz salva não está disponível.
- Nivela o volume de fala automática na prévia e no vídeo, preservando o controle de volume e a prioridade do áudio personalizado.

## 0.71.3

- Permite marcar as cenas do Estúdio do Órbit e exportar a seleção em ordem, com todas marcadas por padrão.
- Exporta qualquer cena sem captura real com o mesmo quadro reservado da prévia, mediante aviso não bloqueante em todos os modos.
- Inicia o contexto de áudio no clique de exportação e exibe as etapas da autorização, narração, renderização e erros junto aos botões; limita esperas do navegador.

## 0.71.2

- Inclui a narração selecionada na prévia em todos os modos de exportação, inclusive rascunhos.
- Captura automaticamente a reprodução das vozes do navegador mediante autorização de áudio do sistema, sem microfone e sem salvar a imagem compartilhada; valida áudio não silencioso.
- Preserva a prioridade da narração personalizada opcional e unifica a seleção de voz da prévia e do filme.

## 0.71.1

- Corrige a exportação de vídeos do Estúdio do Órbit com captura WebM e finalização MP4 H.264/AAC pelo FFmpeg local.
- Confere formato e duração antes de liberar o download; evita arquivos incompletos e mantém WebM como opção explícita.

## 0.71.0

- Adiciona apresentação individual no Estúdio do Órbit e corrige a legenda do menu no cabeçalho.
- Integra a geração automática de narração via vozes locais do Windows no emulador, com áudio personalizado opcional.
- Permite exportar cena selecionada e rascunho, com feedback explícito de pendências.

## 0.70.0

- Permite escolher o layout de cada cena do Estúdio do Órbit, com apresentação em dupla, aula com tela real, tela cheia ou quadro ilustrativo.
- Adiciona avatar personalizável do proprietário, vozes independentes e roteiro em diálogo.
- Permite importar imagens e vídeos ou gravar uma aba do sistema e renderizar a captura com a narração.

## 0.69.0

- Adiciona o Estúdio do Órbit ao administrador da plataforma, com roteiro por cenas, prévia animada e direção de voz.
- Permite importar/gravar narrações, salvar o projeto localmente e exportar vídeos com áudio e legendas.
- Inclui roteiro demonstrativo da Play Bebidas e script de narração offline no Windows.

## 0.68.0

- Valida a política e a sessão do caixa no servidor antes de cada venda online.
- Separa o cadastro e acompanhamento de despesas.
- Detalha vendas e lançamentos financeiros por forma de pagamento.

## 0.67.0

- Cria a página Caixa com abertura, movimentos, conferência e relatórios separados.
- Destaca dinheiro e permite consultar atividades por funcionário.
- Atalha a conferência de mercadorias no Estoque.

## 0.66.0

- Exige caixa aberto por padrão para funcionários e limita alterações ao dia e à sessão do caixa.
- Permite ao proprietário configurar a exigência em Financeiro.
- Adiciona histórico de fechamentos com resumo por forma de pagamento e filtro mensal.

## 0.65.0

- Permite voltar à Tela de Venda pelo nome ou logo e navegar pelo caminho da edição.
- Permite corrigir pagamentos de vendas com conferência, motivo e registros financeiros e de auditoria.
- Preserva o rascunho de edição na sessão do navegador.

## 0.64.3

- Permite configurar o fundo dos cards de produtos da venda por tema e modo.
- Exibe a prévia da cor no cadastro e preserva a cor de identificação do produto.

## 0.64.2

- Evita consultas de vendas para perfis sem acesso à página.
- Direciona vendedores sem permissão de venda para Comunicação.

## 0.64.1

- Recupera os cartões de temas e as paletas visuais da implementação original de aparência.
- Restaura as cores originais nos dois modos e permite personalizar cards gerais, produtos, itens e pagamentos.
- Aplica as cores escolhidas ao painel e à Tela de Venda com contraste de texto.

## 0.64.0

- Adiciona calculadora básica ao cabeçalho do vendedor.
- Confirma o descarte de valores ao fechar a calculadora.

## 0.63.0

- Permite personalizar as versões clara e escura de cada tema da empresa.
- Aplica as cores e a fonte escolhidas ao painel e à Tela de Venda do vendedor.
- Preserva cores legadas e separa a preferência de modo por usuário e empresa.

## 0.62.0

- Calcula e exibe o troco em dinheiro, com confirmação da entrega antes de registrar a venda.
- Adiciona controle de caixa com abertura, reforços, retiradas e fechamento por forma de pagamento.
- Registra diferenças de conferência e mantém histórico dos fechamentos.
- Inclui os registros de caixa na exportação de backup.

## 0.61.0

- Integra a personalização de aparência com temas, cores, fontes e prévia da loja.
- Melhora o contraste e sincroniza as cores do menu e dos avisos com o tema.
- Preserva a navegação e os recursos da Tela de Venda e demais atualizações da versão anterior.

## 0.60.1

- Publica relatórios de qualidade como artifacts do Actions sem gravar na branch protegida.
- Mantém a consulta ao histórico legado e exibe relatórios recentes do Actions na área DEV.

## 0.60.0

- Reconhece no histórico PRs de colaboradores integradas primeiro em outra branch quando seus commits alcançam a main.
- Identifica a contribuição autorizada e a branch de integração nas entregas publicadas.

## 0.59.5

- Define quatro colunas de produtos por padrão no PDV, com preferência por vendedor e adaptação à largura disponível.
- Aproxima o catálogo do cabeçalho e identifica a venda ativa junto às ações de rascunho.

## 0.59.4

- Renomeia a tela do vendedor para Tela de Venda na navegação.
- Organiza catálogo, itens e pagamentos em painéis recolhíveis com rolagem independente em telas largas.
- Mantém totais e confirmação no rodapé e identifica a venda em edição no cabeçalho.

## 0.59.3

- Mantém a posição dos itens do carrinho ao alterar quantidades.
- Organiza os itens do PDV em linhas compactas com miniaturas circulares.

## 0.59.2

- Abre a seleção de rascunhos em modal com descarte confirmado.
- Exibe ações de venda à direita somente com itens ou pagamentos lançados.
- Compacta a lista de produtos e adapta sua altura à janela.

## 0.59.1

- Recolhe o seletor de vendas por padrão e o oculta enquanto não houver itens.
- Mantém a ação discreta de nova venda sem reservar espaço para o seletor.

## 0.59.0

- Permite alternar vendas simultâneas por rascunho no PDV do vendedor.
- Adiciona exclusão em lote de itens e pagamentos e visualização em lista.
- Preserva o tipo de filtro ao selecionar produtos da venda.

## 0.58.1

- Corrige a gravação e a leitura da logo no ambiente local.
- Separa a instalação de Órbita - Vendas do aplicativo principal no Chrome.

## 0.58.0

- Adiciona instalação independente do Órbita Vendas pelo cabeçalho do vendedor.
- Separa a sessão do aplicativo de vendas da sessão administrativa.

## 0.57.9

- Exibe a logo da empresa no cabeçalho do vendedor quando cadastrada.
- Permite a leitura local da logo por membros ativos da empresa.

## 0.57.8

- Abre a busca de telas junto à lupa, com ajuste automático às bordas da janela.
- Fecha a busca ao clicar fora ou pressionar Esc e respeita movimento reduzido.

## 0.57.7

- Exibe o ícone e a cor dos produtos nos cartões do PDV sem duplicar o ícone quando não há foto.
- Move a busca de telas ao cabeçalho e identifica a tela do vendedor junto à empresa.
- Substitui o fechamento textual dos painéis de voz por um X vermelho.

## 0.57.6

- Permite redimensionar o painel de voz e memoriza o tamanho neste navegador.
- Organiza o conteúdo conforme a largura disponível e fecha painéis concorrentes do cabeçalho.

## 0.57.5

- Move a política de vendas com saldo insuficiente para as configurações de Estoque.
- Preserva a política ao editar empresas e filiais.

## 0.57.4

- Fecha os gerenciadores de produtos pelo botão X vermelho.
- Amplia os cartões recolhíveis e adiciona ícones por finalidade.
- Disponibiliza os modos claro e escuro no perfil do vendedor.

## 0.57.3

- Organiza os gerenciadores de categorias e ícones de produtos em áreas responsivas.
- Adiciona cores sugeridas à identidade visual do produto.
- Recolhe cartões com título no espaço de trabalho dos segmentos, preservando formulários abertos ao iniciar cadastros.

## 0.57.2

- Adiciona ícones aos rótulos de produtos, filtros, preços e estoque sem remover os textos.

## 0.57.1

- Exibe nome e logo da empresa no cabeçalho do vendedor.
- Move as orientações de cada tela para o ícone de ajuda do cabeçalho.
- Renomeia o preenchimento de produtos e destaca a edição com identificação e salvamento de alterações.

## 0.57.0

- Adiciona busca de telas por perfil e módulos disponíveis, com atalho de teclado.
- Exibe caminho da tela e orientações contextuais em português, inglês e japonês.
- Melhora a navegação móvel do site público e o acesso ao conteúdo por teclado.
- Destaca campos obrigatórios e apresenta erros de validação nos campos compartilhados.
- Respeita a preferência de movimento reduzido e orienta a revisão de filtros vazios.

## 0.56.1

- Reserva horários ao solicitar, bloqueia conflitos e libera a vaga ao recusar.
- Publica convites pendentes quando há autorização explícita.
- Preenche o período padrão de sete dias antes e depois de hoje e filtra ao sair das datas.
- Prepara respostas de e-mail e WhatsApp com nome, horário, assunto e mensagem.

## 0.56.0

- Adiciona agenda pública da plataforma com solicitação de horários sem login.
- Valida antecedência mínima de uma hora no servidor e recomenda 24 horas.
- Permite ao administrador aceitar ou recusar convites com mensagem.
- Oferece visibilidade opcional, contatos privados e resposta por e-mail ou WhatsApp.
- Inclui paginação, filtros por período e cache de consultas públicas.

## 0.55.4

- Adiciona cancelamento auditável de vendas com devolução de estoque e registro financeiro.
- Preserva vendas canceladas, motivo, responsável e métricas de uso.

## 0.55.3

- Reorganiza o PDV do vendedor com título da etapa, voz no cabeçalho e totais abaixo do carrinho.
- Move cliente e tabela de preços para pagamento e confirma a venda em modal antes de iniciar outra.
- Exige cliente para débito e crédito sem autorização explícita da empresa.

## 0.55.2

- Posiciona o menu e a informação do vendedor à direita, junto aos indicadores de sessão.
- Mantém as orientações do PDV e explicita a consulta ao administrador quando não há produtos.

## 0.55.1

- Separa o PDV da consulta de vendas do vendedor.
- Compacta o cabeçalho do vendedor com menu à esquerda e orientações no botão de informação.

## 0.55.0

- PDV do vendedor com menu compacto, grupos horizontais e carregamento progressivo.
- Resumo de pagamento e horários dos itens no carrinho e na revisão.
- Consulta e edição de vendas por funcionário, com configuração de acesso e histórico de alterações.

## 0.54.0

- Restringe o vendedor ao fluxo de vendas e ao catálogo operacional da loja.
- Adiciona comunicação privada com o proprietário e canais gerenciados por ele.
- Mantém mesas e comandas desabilitadas por padrão, com configuração por empresa.

## 0.53.9

- Corrige a região das Functions de senha de funcionários no emulador e em produção.

## 0.53.8

- Permite ao proprietário configurar e desativar senhas específicas da loja para funcionários.
- Adiciona login por credencial da loja com identidade isolada e limitação de tentativas.

## 0.53.7

- Corrige o login de funcionários por link e a seleção do estabelecimento autorizado.
- Disponibiliza o link da equipe e a recuperação de senha na tela de funcionários.

## 0.53.6

- Corrige cadastro de funcionários em empresas com segmento legado, alinhando módulos e permissões entre a área de trabalho e o comando.

## 0.53.5

- Corrige a seleção do tipo de desconto ao evitar a atualização antecipada do formulário durante o evento de entrada.

## 0.53.4

- Corrige o indicador de abertura dos cards recolhíveis, inclusive quando aninhados.

## 0.53.3

- Adiciona seleção e gerenciamento de motivos de entrada de mercadoria por empresa.

## 0.53.2

- Corrige a abertura de Empresas e filiais ao registrar o evento de sincronização após inicializar o callback.

## 0.53.1

- Corrige ajustes percentuais e preços finais por pagamento, com entrada decimal em vírgula ou ponto e conversão ao trocar o tipo.

## 0.53.0

- Preço original e descontos ativáveis por produto em cards separados.
- Catálogo de venda paginado com controles de quantidade e carrinho interativo.
- Quantidade de produtos por página configurável pela empresa.

## 0.52.2

- Exibe as formas de pagamento diretamente no produto, com desconto individual opcional.
- Mantém as quatro formas padrão para empresas sem configuração.

## 0.52.1

- Preços e descontos compactos dentro das unidades do produto.
- Formas de pagamento configuráveis por empresa.
- Conversão de preço entre embalagem e unidade-base.

## 0.52.0

- Preços por forma de pagamento e formas personalizadas por produto.
- Inventário inicial, conferência de estoque e consulta de auditoria.
- Correção da atribuição de permissões de gerente.

## [0.51.0] - 2026-12-17

### Added
- Add manual offline mode and resumable synchronization of queued operations.
- Prepare authorized workspace collections for offline access with progress and retry controls.

### Fixed
- Bound Firebase verification waits and open cached pages immediately when the server is unavailable.
- Project pending product sales and stock changes locally.

## [0.50.1] - 2026-12-17

### Fixed
- Update Vite to 6.4.6 and transitive semver to 6.3.2 to resolve npm audit advisories.

## [0.48.0] - 2026-12-15

### Added
- Add purchase receipts with optional invoices, unit cost calculations, receipt history and expense summaries.
- Add a collapsible sidebar, product category management and customizable icons.
- Add optional sounds for new suggestions, successful actions and errors.

### Improved
- Organize voice settings and product suggestions, including numeric normalization and voice recognition feedback.
- Synchronize profile photos between the sidebar and header.
- Improve purchase selection, stock valuation, navigation and feedback messages.
- Translate sponsor and login messages and adjust Firebase callable CORS for local use.

### Fixed
- Correct date validation for purchase receipts and property pricing samples.
- Improve workspace sales loading and Google login cancellation handling.

## [0.47.6] - 2026-12-13

### Improved
- Add checkboxes for selecting complete product suggestions individually or all at once.
- Add a bulk “Aceitar selecionadas” action and allow users to deselect suggestions before applying them.
- Remove accepted or dismissed suggestions from the bulk selection.

## [0.47.5] - 2026-12-13

### Improved
- Show an always-visible accept action beside each complete voice suggestion, including while its details are collapsed.
- Collapse all suggestion cards after acceptance; users can still expand individual cards with the disclosure arrow.
- Use the newest saved product as the voice example, with its product fields. Show the Coca-Cola sample only when the catalog has no products.

## [0.47.4] - 2026-12-13

### Improved
- Keep the Coca-Cola phrase only as a concrete example in the pending brand/family field tip; use generic field placeholders in the overall voice example.
- Append the other values currently present in the form to each pending-field tip, so accepted and manually entered values guide the next instruction.
- Display voice suggestions as a compact list of collapsed cards; automatically expand only the card currently being edited.

## [0.47.3] - 2026-12-13

### Improved
- Show the product icon selector during creation and start new products with the shopping cart icon.
- Group card icon, identification color, and product photo controls in a single visual setup panel.
- Replace the fixed Coca-Cola voice example with a generic example generated from the fields still missing or selected for dictation.

### Fixed
- Keep product photo upload and image search close to the card color and icon controls while creating a product.

## [0.47.2] - 2026-12-13

### Improved
- Update product field guidance from the values already entered, so the next voice tip reflects the product name, category, size, and brand.
- Refresh the remaining-field list as the form changes and remove a field immediately after its suggestion is accepted.
- Add an “Aceitar e preencher” action beside each complete voice suggestion in the corresponding missing-field tip.

### Fixed
- Read the current form values before recalculating missing fields after accepting a suggestion, preventing accepted values from appearing as still missing.

## [0.47.1] - 2026-12-13

### Improved
- Added guided voice enrollment with one consistent, phonetic-rich Portuguese phrase, three visible sample steps, capture countdown, model download progress, and microphone level validation.
- Added a persistent per-user device preference to enable or bypass speaker matching when the distributor does not require it. Turning the filter off skips local embedding checks for faster dictation.
- Added a mobile floating Orbit assistant panel with recent conversation, page context, and a quick return to the form on product and sales screens.

### Fixed
- Preserve the final spoken command when the user taps Stop; wait for final transcription and local speaker matching before releasing the microphone.
- Warm the local voice model before filtered dictation and display progress so model initialization does not appear as a stalled command.

### Notes
- Voice preference is stored on the current browser/device; the biometric profile continues to follow the user's separate device-only or cloud storage choice.
- Dictation helpers remain integrated with the existing product and sales suggestion flows. Other operation pages do not yet apply voice commands.

## [0.47.0] - 2026-12-13

### Added
- Added optional distributor policy to require employees to enroll a voice profile before using Orbit microphone commands; disabled by default and never blocks account sign-in.
- Added local on-device speaker-profile enrollment, command filtering, device-only or account-cloud storage selection, deletion and versioned terms acceptance records.
- Added a private account-profile photo control for every workspace user and reused the account photo as the default in the developer portfolio editor.

### Notes
- Voice matching runs locally with an experimental speaker model; voice samples are discarded and only the profile vectors are retained in the selected location. The first use downloads approximately 40 MB of model/runtime assets.
- Browser speech-to-text may use a browser provider according to its own settings. Voice matching is a best-effort filter, not authentication, and important actions still require review.

## [0.46.0] - 2026-12-13

### Added
- Added guided room capture with broker-confirmed length, width, and ceiling-height measurements, finish details, obstruction notes, and images for four walls, floor, and ceiling.
- Added an interactive, dimensioned 3D room model to published property pages, with room and surface selection.
- Added Portuguese, English, and Japanese copy for room capture and the public model.

### Fixed
- Scoped property media to its property and allowed active assigned brokers to upload and manage media for their listings.
- Preserved scoped property media in backup and restore flows.

### Notes
- Measurements are entered and confirmed by the broker. This browser flow does not automatically measure walls, remove furniture from photos, or produce a continuous walk-through reconstruction.

## [0.45.1] - 2026-12-12

### Fixed
- Improved mobile layout for the workspace header, navigation drawer, and property virtual-tour controls.
- Kept tour room selectors horizontally scrollable on small screens and added compact previous/next controls.

## [0.45.0] - 2026-12-12

### Added
- Added a guided 360° property tour with room-by-room panorama capture, image compression, map-pin association, and public navigation between captured areas.
- Added public panorama storage rules and metadata validation; tour points remain private until the listing is published and available.
- Added Portuguese, English, and Japanese copy for the tour flow and merged duplicate public translation namespaces so existing labels remain available.

### Notes
- This is a set of linked panoramic viewpoints, not a continuous reconstructed 3D model. Visitors rotate each panorama and jump between rooms.
- A panorama must already be captured in 360°/equirectangular format (about 2:1). The browser can open the phone camera or select a file, but cannot force a camera into 360° mode.
- The map pin links the tour to the property location; GPS does not measure interior walls. No room dimensions or 3D geometry are inferred.
- Panorama preparation runs in the browser. Images are compressed and stored in Firebase Storage; production storage and public bandwidth follow the project's Firebase usage and billing settings.
- The existing GLB model upload remains available as a separate feature. AI staging and automatic 3D reconstruction are not included in this tour workflow.

# Changelog

## [0.44.0] - 2026-12-12

### Added
- Added private property-tour video capture, a public GLB upload workflow, and interactive 3D viewing for published listings.
- Enabled large property media up to 200 MB and added a CPU-friendly local OpenDroneMap processing guide.

### Fixed
- Removed two React profile-state effects flagged by the zero-warning quality gate.

### Notes
- 3D reconstruction and AI staging are not performed by Órbita yet. The current flow uploads a phone video privately and publishes a manually processed GLB model.
- AI editing providers (OpenAI, Gemini, and a self-hosted ComfyUI endpoint) remain unconfigured; no image or 3D transformation is applied.
- The phone accessories segment is active with standard commerce modules; invoice issuance and repair orders remain future scope.


## [0.43.0] - 2026-12-12

### Added
- Enabled the phone accessories and repair segment with the existing commerce modules for products, sales, stock, customers, suppliers, team, finance, reports, and website.

### Notes
- This segment does not issue fiscal invoices or include a repair-order workflow yet; those require the shop's process and fiscal-provider details.

## [0.42.0] - 2026-12-12

### Added
- Expanded the property price study with built/land area selection and comparable filtering by property type and area basis.
- Added finish standard, floor type, property condition, and region details to help brokers review similarity without unsupported automatic price adjustments.

### Notes
- ImobiBrasil and CRECI integrations require the providers' authorized API documentation and credentials; they are not part of this release.

## [0.38.6] - 2026-12-11

### Fixed
- Added Portuguese translations for the quote simulator labels, descriptions, summaries, and proposal actions, removing English fallback from the plans page.
- Fixed department estimate summaries to use calculated values, preventing NaN monthly prices and page counts.
- Added quote simulator translations to the localization quality check.

## [0.38.5] - 2026-12-11

### Fixed
- Added complete Portuguese translations for the support center so the administrator view no longer falls back to English.
- Localized the remaining ticket-count and status-filter labels and extended i18n checks to support filters and ticket states in all three languages.

## [0.38.4] - 2026-12-11

### Fixed
- Localized the partner sign-in and registration form, role choices, helper text, and authentication feedback in Portuguese, English, and Japanese.
- Localized referral invitation notices and included the partner authentication flow in the localization quality check.

## [0.38.3] - 2026-12-11

### Fixed
- Localized the partner sign-in and registration navigation and partner introduction panel in Portuguese, English, and Japanese.
- Added partner sign-in panel translations to the localization quality check.

## [0.38.2] - 2026-12-11

### Fixed
- Localized the public home feature cards through the active language instead of fixed Portuguese labels.
- Added Portuguese translations for public plans, quotes, and partner catalogs to prevent English fallback in those pages.
- Extended localization checks to the public home, plans, partner landing, and public partner catalog.

## [0.38.1] - 2026-12-11

### Fixed
- Corrected Portuguese translations for the partner landing page and partner workspace navigation, labels, and catalog status.
- Repaired Portuguese and Japanese partner workspace entries that had been assigned to the wrong locale.

### Added
- Added a localization quality check for partner pages and made it part of the lint command.
- Added contributor guidance requiring localized strings in all supported languages for new partner interface work.

## [0.38.0] - 2026-12-10

### Added
- English and Japanese localization across public pages, customer-facing flows, partner profiles, and the supported business segments.
- Localized partner portal sections for developer access, sales, referrals, module catalog, proposals, alerts, earnings, payouts, and accessibility preferences.
- Language selection remains available throughout the interface; the browser language is used when no saved preference exists, with Portuguese as the development source language.

### Changed
- Expanded translation dictionaries while retaining Brazilian real (BRL) values and existing technical CLI/developer commands.
- Kept Portuguese copy as the fallback for newly localized partner portal content.

## [0.37.9] - 2026-12-10

### Fixed
- Mobile partner navigation scrolls away with page content and provides a return-to-top shortcut.
- English and Japanese now update the public home, sign-in introduction, and partner portal navigation and overview copy instead of only changing the saved preference.

### Notes
- Portuguese remains the source language; additional module-specific screens still require localization and review.

## [0.37.8] - 2026-12-10

### Added
- Persisted language selection for Portuguese, English, and Japanese, initially detected from the browser.
- Initial English and Japanese translations for shared navigation, common labels, and appearance preferences.

### Fixed
- Partner navigation on narrow screens now wraps into additional rows instead of clipping items in a horizontal strip.

### Notes
- Command-line tools, code, and developer diagnostics remain in their original language. Localization coverage is being expanded screen by screen.

# Changelog

## [0.37.7] - 2026-12-10

### Corrigido
- Evita consultar a caixa de entrada comercial antes de o sócio habilitar mensagens no Órbita.
- Permite concluir o cadastro de sócio iniciado pelo Google quando o provedor não informa telefone; o campo pode ser preenchido depois no perfil.
- Usa o telefone fornecido pelo Google quando estiver disponível.


## [0.37.6] - 2026-12-10

### Corrigido
- Associa corretamente os rótulos aos controles do componente compartilhado Field ao navegar pelas telas.
- Usa legenda de grupo acessível na configuração de tamanho do texto do perfil de sócio.


## [0.37.5] - 2026-12-10

### Corrigido
- Corrige as validações de acesso e origem das imagens de produtos nas funções do Firebase.
- Registra os ícones do seletor de produtos e elimina referências ausentes.
- Remove atualizações de estado em efeitos e leituras de referências durante a renderização da tela de produtos para manter o ESLint sem erros e avisos.


## [0.37.4] - 2026-12-10

### Adicionado
- Registra tamanho total e gzip do build, quantidade de arquivos, JavaScript, CSS e maiores assets na linha do tempo de qualidade DEV.
- Organiza a documentação do desenvolvedor em cards expansíveis, salva o progresso por perfil no navegador e inclui checklist pré-deploy.

### Alterado
- Divide o carregamento do aplicativo e das páginas públicas/parceiro em pacotes sob demanda e separa os SDKs Firebase em chunks menores.


## [0.37.3] - 2026-12-10

### Corrigido
- Carrega o histórico DEV diretamente da requisição assíncrona, evitando que o lint sinalize atualização síncrona de estado dentro do efeito.


## [0.37.2] - 2026-12-10

### Corrigido
- Evita a atualização síncrona de estado durante o carregamento inicial da linha do tempo DEV, mantendo o ESLint limpo na nova tela.


## [0.37.1] - 2026-12-10

### Corrigido
- Faz a nova linha do tempo responder com histórico vazio no emulador quando não há token GitHub local, sem exibir erro durante a validação offline.


## [0.37.0] - 2026-12-10

### Adicionado
- Cria publicação sequencial das Cloud Functions, validando os nomes exportados, parando no primeiro erro e permitindo deploy individual ou completo sem iniciar dezenas de revisões ao mesmo tempo.
- Adiciona histórico de ESLint, testes, build e vulnerabilidades do npm no GitHub Actions, com consulta restrita a perfis DEV ativos; prepara os campos de Sonar para ativação futura.


## [0.36.1] - 2026-12-10

### Documentado
- Esclarece que o projeto exige Node.js 22, não fixa uma versão própria do npm e usa o lockfile para instalar dependências reproduzíveis.


## [0.36.0] - 2026-12-10

### Adicionado
- Completa a documentação para sócios desenvolvedores aprovados com instalação local, configuração de arquivos de ambiente, uso dos emuladores e comandos de validação.
- Permite selecionar uma Cloud Function e gerar o comando de deploy individual; inclui consulta da lista publicada e destaca que produção exige autorização Firebase.


## [0.34.17] - 2026-12-10

### Melhorado
- Exibe nos cartões de produtos apenas o ícone no canto superior direito; mantém a cor cadastrada sem aplicá-la ao cartão.
- Destaca visualmente a opção ativa entre Cartões e Tabela.
- Reúne a busca digitada e a busca por voz em um único campo, com confirmação da frase sugerida pelo Órbit e pesquisa por todos os dados do produto.

## [0.34.16] - 2026-12-10

### Corrigido
- Aceita SVGs copiados de bibliotecas como Bootstrap Icons, removendo metadados como `<title>` e `<desc>` antes de validar e salvar.
- Remove a opção de ícone reserva e exige um SVG para criar ícones personalizados.

## [0.34.15] - 2026-12-10

### Corrigido
- Restringe as sugestões de voz aos campos realmente selecionados e remove da lista os campos fora do escopo ativo.
- Evita interpretar instruções de estoque mínimo e quantidade como nome do produto; mantém a quantidade falada em unidades, como 36, no campo de estoque mínimo.

## [0.34.14] - 2026-12-10

### Melhorado
- Exibe o valor atual do formulário e a sugestão como comparação “Antes/Depois” durante a edição.
- Adiciona microfone exclusivo por sugestão e controles para limpar, digitar ou ditar somente no campo editado, sem aplicar mudanças ao formulário antes da confirmação.
- A primeira fala substitui o valor proposto e as falas seguintes são acrescentadas; aceitar uma sugestão encerra a edição ativa.

## [0.34.13] - 2026-12-10

### Corrigido
- Corrige a seleção em lote de campos de voz, usando a consulta correta para o conjunto de campos rastreados.

## [0.34.12] - 2026-12-10

### Melhorado
- Permite criar ícones SVG por estabelecimento com colagem de marcação SVG ou envio de arquivo vetorial, aceitando exportações de bibliotecas como Bootstrap Icons e React Icons sem instalar dependências adicionais.
- Permite renomear ou remover cada ícone, inclusive os padrões do Órbita, com as alterações isoladas ao estabelecimento; mantém ao menos um ícone ativo.
- Valida SVGs no frontend e nas Functions, limitando elementos e atributos vetoriais seguros antes de salvá-los nas configurações do estabelecimento.
- Exibe os SVGs nos cartões de prévia e na lista de produtos.

## [0.34.11] - 2026-12-10

### Melhorado
- Adiciona caixas de seleção para marcar ou desmarcar em lote os campos obrigatórios e os opcionais/complementares para fala do Orbit.
- Ao alternar um grupo, limpa a fala atual, preserva as sugestões já feitas e mantém seleções de outros grupos.

## [0.34.10] - 2026-12-10

### Melhorado
- Permite editar uma sugestão de cor pelo nome ou hexadecimal e escolher diretamente na paleta.
- Renomeia SKU para “Código do produto”, adiciona exemplo de preenchimento e reconhece falas como “código SKU 10203” e “código do produto BEB-COC-ORG-350”.
- Mostra uma única mensagem de estado do Orbit e identifica no modo geral as cores faladas explicitamente.
- Altera o botão do modo individual para “Limpar filtros e campos selecionados”.

## [0.34.9] - 2026-12-10

### Corrigido
- Deixa o modo de voz geral como padrão; focar um campo não aplica mais um filtro silencioso.
- Adiciona controles explícitos para falar com todos os campos ou selecionar campos individualmente, limpando a fala atual ao trocar o modo sem apagar sugestões.
- Permite criar novamente sugestões de campos recusados ou apagados.
- Interpreta categorias no plural e quantidades faladas por extenso no estoque mínimo, incluindo a conversão de três pacotes para unidades-base.

## [0.34.8] - 2026-12-10

### Melhorado
- Interpreta comandos como “ajustar cor para amarelo” e converte cores populares, incluindo tons claros/escuros e azul ciano (inclusive a variação falada “azul siamês”), em hexadecimal.
- Amplia uma busca de imagem sem resultados para uma consulta mais simples por marca/nome e mantém os resultados por cinco minutos para reduzir chamadas repetidas.
- Permite abrir a câmera traseira em dispositivos móveis para fotografar o produto.
- Explica quando o produto não está no catálogo público e informa que a leitura da foto por IA continua opcional e ainda não está habilitada.

## [0.34.7] - 2026-12-10

### Corrigido
- Identifica a aplicação corretamente nas consultas ao Open Food Facts, reduzindo recusas da fonte pública.
- Diferencia falhas de conexão, limitação temporária (HTTP 429/503) e resposta inválida, com diagnóstico no log local sem registrar o termo pesquisado.

## [0.34.6] - 2026-12-09

### Melhorado
- Exibe os seletores de cor como amostras amplas com valor hexadecimal, incluindo os controles compartilhados de aparência e acessibilidade.
- Atualiza a prévia do cartão de produto em tempo real conforme nome, categoria, apresentação, ícone, cor, preço e demais campos são editados.
- Mantém “Editar com Órbita” focado no campo escolhido, encerra e limpa a fala anterior e apresenta um exemplo diferente para produto novo ou existente.

## [0.34.5] - 2026-12-09

### Melhorado
- Exibe uma prévia do cartão de produto com nome, apresentação, categoria, ícone, cor, estoque, preço e imagem selecionados.
- Adiciona “Editar com Órbita” aos campos já preenchidos; a ação encerra e limpa a fala anterior, seleciona somente o campo e apresenta um exemplo de comando de criação ou alteração conforme o produto.
- Melhora a amostra de cor em todos os formulários: o seletor fica visível, mostra a cor em uma área ampla e exibe seu código hexadecimal.
- Permite que a fala de edição reconheça comandos como “Alterar nome do produto...” e “Criar campo nome do produto...”.

## [0.34.4] - 2026-12-09

### Corrigido
- Ao aceitar uma sugestão, mantém as demais e limpa apenas a transcrição/conversa; “Nova tentativa de fala” também preserva sugestões e campos selecionados.
- Permite selecionar vários campos para voz, alternar a seleção individual e restringir as sugestões aos campos selecionados.
- Reposiciona o controle do microfone, orientações e exemplo antes da lista de campos pendentes e explica como usar a seleção.
- Exibe “Incluir arquivados na lista” somente quando já existem produtos.

## [0.34.3] - 2026-12-09

### Corrigido
- Ao aceitar uma sugestão de voz, aplica somente o campo escolhido e limpa a transcrição e as sugestões daquela tentativa, preparando o Orbit para uma nova fala.
- Quando o usuário seleciona um campo para falar, limita o resultado àquele campo; se a fala corresponder a outro, explica a divergência sem criar sugestões para os demais campos.

## [0.34.2] - 2026-12-09

### Corrigido
- Converte “estoque mínimo de 3 x fardo/caixa” em unidades-base, usando o fator confirmado do formulário ou uma sugestão pendente de quantidade por embalagem; quando usa uma sugestão pendente, informa a dependência para revisão.
- O bloqueio de salvamento explica quais campos obrigatórios ainda faltam e direciona o usuário ao primeiro deles.

### Melhorado
- Mantém campos vazios ocultos até o cliente selecioná-los na lista de pendências; campos preenchidos voltam a aparecer normalmente.
- Adiciona “Falar este campo” para direcionar o Orbit por áudio e mantém “Preencher manualmente” para abrir e focar o campo escolhido.
- Mostra as pendências obrigatórias primeiro e recolhe campos opcionais/complementares, sem esconder a possibilidade de preenchê-los.

## [0.34.1] - 2026-12-09

### Corrigido
- Mantém o aviso de campos pendentes visível até que o valor seja aplicado ou digitado no formulário; uma sugestão aguardando confirmação não oculta mais a pendência.
- Separa os campos obrigatórios dos opcionais, oferece acesso direto para preenchimento manual e mantém a orientação junto ao botão do microfone.
- Preserva o campo selecionado ao clicar em Ativar Orbit, para que a fala continue vinculada ao campo pretendido.
- Distingue sugestões iguais ao valor atual, divergentes, novas, salvas e alteradas durante a edição com cores e rótulos próprios.
- Evita repetir uma sugestão por campo e reavalia uma sugestão aceita quando a nova fala traz outro valor.

### Adicionado
- Permite editar o texto de uma sugestão antes de aceitá-la e limpar o valor do campo diretamente no card para falar ou preencher novamente.
- Ao editar um produto existente, identifica o valor salvo e sinaliza separadamente as alterações ainda não salvas.

## [0.34.0] - 2026-12-09

### Corrigido
- Reiniciar a escuta inicia uma transcrição nova e limpa o texto anterior, mantendo as sugestões ainda pendentes.
- Distingue a categoria ampla do produto da família/marca; impede que “Bebidas” seja sugerido como família e mostra orientação para cada campo vazio.

### Adicionado
- Sugere ícone e cor de cartão conforme a categoria reconhecida ou os dados de um produto encontrado.
- Inclui ícones padrão para bebidas/drinks, balas/doces, cigarros, embalagem, outros e vinho; o proprietário pode criar e remover ícones personalizados.
- Pesquisa produtos e imagens do Open Food Facts por descrição ou nome completo, com miniatura 64×64 e navegação anterior/próxima. Ao escolher um resultado, o Orbit propõe dados vazios para revisão antes de aceitar.
- Importa a imagem selecionada para o armazenamento do estabelecimento e mantém a atribuição à fonte no card do produto.

### Observação
- A pesquisa programática do Google não aceita novos clientes; a alternativa implementada usa o catálogo Open Food Facts, sujeito a limites de consulta e licença CC BY-SA. A geração de imagens por IA continua aguardando a configuração de provedor e chave no servidor.

## [0.33.0] - 2026-12-09

### Corrigido
- Mantém o Orbit no topo do formulário e destaca todos os campos ainda vazios, sem repetir nomes, com uma orientação curta para cada campo.
- Corrige a separação por voz entre categoria, preço de venda, custo de compra, descrição, nome na nota e código de barras.
- Garante que o botão de parar encerre a captura do microfone mesmo se o navegador não disparar o evento de finalização.
- Exibe uma única mensagem quando a lista de produtos estiver vazia e adiciona busca por voz com confirmação antes de aplicar o filtro.

### Adicionado
- Permite anexar uma imagem antes de salvar o produto e pesquisar imagens online usando a descrição preenchida.
- Salva o identificador da imagem junto com os dados do produto. A geração por IA continua aguardando a configuração de provedor e chave no servidor.

## [0.32.2] - 2026-12-09

### Corrigido
- Reconhece o tipo de embalagem quando o usuário responde com o nome do campo e seu valor, como “ainda falta informar tipo de embalagem: caixa”.
- Aceita também respostas diretas como “caixa” para sugerir o campo de embalagem.
- Dá uma orientação específica quando a fala não informa o valor, incluindo exemplos para tipo e quantidade por embalagem.

## [0.32.1] - 2026-12-09

### Corrigido
- Mantém as sugestões e a transcrição ao pausar e reativar o Orbit; adiciona uma ação “Nova fala” para reiniciar a escuta sem apagar as propostas existentes.
- Consolida as propostas em uma única sugestão por campo, com ações para aceitar ou recusar.
- Destaca os campos obrigatórios ainda ausentes para orientar a próxima fala.
- Remove a expressão “nome do produto” do conteúdo sugerido e evita sugerir a família do produto como duplicata automática do nome.

## [0.32.0] - 2026-12-09

### Corrigido
- O Orbit agora propõe valores para cada campo do cadastro de produtos; a pessoa aceita cada sugestão antes de qualquer alteração no formulário.
- A fala dirigida a outro campo é identificada e apresentada com o campo correspondente. Falas não compreendidas geram orientação sem preencher o campo Nome.
- Reconhece tipo/nome de embalagem e quantidade por embalagem em frases como “tipo de embalagem caixa”, “unidade por embalagem 12” e “12 unidades por embalagem”.
- Calcula estoque mínimo em unidades-base quando a embalagem e seu fator foram identificados, mantendo a confirmação manual.

### Observação
- Esta rodada cobre o cadastro de produtos do segmento Distribuidora. A ação de voz já existente em Vendas continua exigindo clique explícito em “Aplicar ao rascunho”; os demais módulos serão adaptados após validar este padrão.

## [0.31.0] - 2026-12-09

### Adicionado
- Direciona fala para o campo de texto selecionado enquanto o Orbit escuta, preserva a transcrição reconhecida e oferece uma sugestão opcional de formatação.
- Insere texto no ponto do cursor, converte fala em valores numéricos quando o campo exige e respeita os limites de caracteres.



## [0.30.1] - 2026-12-09

### Ajustado
- Inclui confirmação explícita do produto interpretado e bloqueia a confirmação enquanto o Orbit ainda está escutando.



## [0.30.0] - 2026-12-09

### Adicionado
- Mantém a escuta do Orbit ativa até o usuário parar, transcreve a fala continuamente e preenche os campos identificados no cadastro de produtos.
- Interpreta nome, categoria, apresentação, unidade-base, preço, custo, quantidade por embalagem e estoque mínimo; converte estoque de pacotes para unidades-base e mostra campos ausentes e interpretações para revisão.

### Segurança e limites
- O ditado usa a API de reconhecimento do navegador; não autentica o vendedor, não grava perfil de voz e não salva o produto sem confirmação.
- O reconhecimento contínuo e o preenchimento são uma prévia por regras. A conversa com IA e a validação segura de identidade permanecem sinalizadas como em implementação.

## [0.29.1] - 2026-12-09

### Corrigido
- Corrige a estrutura JSX do fluxo de ditado e inclusão de itens no rascunho de venda.

## [0.29.0] - 2026-12-09

### Adicionado
- Identidade visual de produto com ícone, cor, família e tamanho; catálogo em cartões com filtro por categoria e apresentação para diferenciar SKUs e estoques.
- Ditado opcional em português para preencher dados de produto e rascunhos de venda, sempre com revisão e confirmação manual.

### Corrigido
- Persiste os metadados do produto no backend Firebase em vez de descartar categoria, descrição, código de barras e identificação visual.

### Pendente
- Geração de fotos e conversa com IA ficam anotadas na interface como recursos em implementação para teste; o provedor será configurado depois, sem chamadas ou cobrança nesta versão.
- Reconhecimento seguro do vendedor, com proteção contra imitação/reprodução, está em implementação; a prévia de voz apenas dita e preenche rascunhos revisáveis.

## [0.28.0] - 2026-12-09

### Adicionado
- Inclui seleção de perfis de representante comercial e desenvolvedor no cadastro de sócios, com link direto para cada perfil a partir da consulta de planos.
- Registra por padrão a adesão ao modelo financeiro Órbita; permite optar por colaboração independente e exibe a lista de opt-outs na administração da plataforma.
- Permite atualizar os perfis e a preferência financeira depois do cadastro.

### Corrigido
- Mantém a mesma ordem de Hooks do React no PartnerPortal durante login e carregamento do perfil.

### Observações
- O opt-out registra a preferência, não altera cobrança automaticamente. O custo de consumo depende da configuração de uso da plataforma.
- A bonificação anual, comissões e repasses ainda não são calculados ou enviados automaticamente.

## [0.27.0] - 2026-12-09

### Adicionado
- Permite que sócios publiquem perfil de vendedor, escolham atendimento por WhatsApp, mensagens no Órbita e notificações push, e acompanhem consultas comerciais numa caixa de entrada.
- Acrescenta a consulta de valor na página de planos e mantém a simulação atual como estimativa; o representante pode registrar uma proposta mensal personalizada e conversar com o cliente no sistema.
- Registra a divisão comercial padrão de 50% para parceiros, 20% de reserva para bonificação e 30% de operação, com partilha configurável da parcela do parceiro; oferece também o modelo direto para desenvolvedor, sujeito a perfil ativo e custos de uso pagos pelo cliente.

### Observações
- O painel registra propostas e percentuais, mas não calcula comissão de forma financeira nem efetua pagamentos.
- A consulta interna exige uma conta Órbita autenticada. O WhatsApp pode ser usado sem entrar na conta.

## [Unreleased] - 2026-12-09

### Qualidade
- Corrige avisos no-unused-vars e diagnósticos React Hooks no código do frontend.
- Relatório ESLint executado no ambiente local em 08/12: 266 arquivos analisados, 0 erros e 0 avisos. A suíte geral de quality:report e Sonar não são declarados concluídos por esse resultado.

### Documentação
- Atualiza README, inventário do produto, índice documental e fluxo de autenticação; registra a divergência entre custom claim platformAdmin e o helper de autorização atualmente usado.

## [0.26.8] - 2026-12-07

### Corrigido
- Corrige os erros bloqueantes do ESLint e sincroniza a versão reportada pelo gerador de relatórios de qualidade.

## [0.26.7] - 2026-12-07

### Corrigido
- Ajusta o atalho/indicador de suporte para isolar o estado por usuário e manter o acesso ao suporte conforme a sessão.

## [0.26.6] - 2026-12-07

### Corrigido
- Adiciona inicialização segura dos emuladores no Windows e limpeza de emuladores Firebase órfãos reconhecidos pelo processo.
- Ajusta a identificação de host usada pelos emuladores locais.

## [0.26.5] - 2026-12-07

### Corrigido
- Permite que o administrador da plataforma chegue ao painel sem criar uma empresa.
- Fecha o painel de notificações ao clicar fora dele.

## [0.26.4] - 2026-12-07

### Ajustado
- Simplifica o primeiro acesso do administrador da plataforma, direcionando-o ao painel administrativo sem exigir cadastro empresarial.

## [0.26.3] - 2026-12-07

### Adicionado
- Organiza notificações da plataforma e chamados de suporte na navegação e nos controles do usuário.
- Isola lista/estado de chamados por conta autenticada.

## [0.26.2] - 2026-12-07

### Corrigido
- Aplica o conjunto de módulos operacionais correspondente ao tipo de organização ao selecionar Transporte coletivo, em vez de usar um conjunto fixo.

## [0.26.1] - 2026-12-07

### Corrigido
- Aceita a combinação completa de módulos ativos ao cadastrar empresas com vários segmentos.
- Registra falhas tratadas pelas operações Firebase e mantém um atalho flutuante de suporte, inclusive antes do primeiro estabelecimento.
- Permite abrir chamado manual com descrição quando nenhum log técnico foi capturado.

## [0.25.8] - 2026-12-07

### Segurança
- Atualiza a dependência transitiva node-forge para 1.4.4 por override, mantendo o SonarScanner v5 e corrigindo o alerta GHSA-w73w-hhm4-q25p.

## [0.25.7] - 2026-12-07

### Corrigido
- Corrige a execução do ESLint no relatório local em Windows quando o caminho do projeto contém espaços.


## [0.25.6] - 2026-12-07

### Corrigido
- Carrega os funcionários do transporte na tela Equipe quando o módulo `transport_staff` está habilitado.
- Normaliza listas retornadas pelas APIs de transporte e evita que uma resposta incompleta derrube a tela.
- Identifica no console qual página falhou ao renderizar e adiciona rótulos da navegação de transporte.
- Explicita extensões JSX nos imports dinâmicos das páginas para facilitar a resolução do Vite.


## [0.24.9] - 2026-12-05

### Segurança
- Atualiza `websocket-driver` de 0.8.2 para 0.8.3 nos lockfiles da aplicação e das Functions, corrigindo duas vulnerabilidades altas de negação de serviço.
- Mantém as versões corrigidas centralizadas via overrides para impedir que dependências transitivas tragam novamente as versões vulneráveis.
- Atualiza `minimatch` de 11.0.8 para 11.0.10 nas Functions, eliminando também um alerta de baixa severidade encontrado na auditoria do lockfile.
- Atualiza o teste do catálogo: Barbearia permanece selecionável e Clínica continua bloqueada enquanto está em desenvolvimento.


## [0.24.8] - 2026-12-05

### Corrigido
- Implementa acesso GitHub limitado à branch pessoal com rulesets que bloqueiam criação, edição e exclusão de outras branches.
- Protege `main` com pull request, revisão do code owner e nova aprovação após o último push; gravação ampla não permite ignorar essa proteção.
- Só envia convite após regras configuradas; informa incompatibilidade de plano e falta de permissão do token.
- Adiciona testes de política e documenta os requisitos do GitHub Pro e os cuidados ao usar token real no emulador.


## [0.24.3] - 2026-12-04

### Ajustado
- Explica no guia DEV que `gh` é o GitHub CLI, diferente de `git`, e que a autenticação precisa ocorrer antes de configurar o Git.
- Inclui verificação `gh --version`, orientação para reabrir o terminal após instalação e alternativa de autenticação com Git Credential Manager.


## [0.24.2] - 2026-12-04

### Adicionado
- Inclui no perfil DEV do sócio um guia pós-aprovação com pendências do convite GitHub, pré-requisitos e instalação para Windows, macOS e Linux.
- Gera os comandos com a branch pessoal do desenvolvedor para autenticar, clonar, atualizar, instalar dependências e iniciar o modo emulador em dois terminais.
- Identifica quando a aprovação é apenas simulada e informa que ela não libera clone nem cria branch no GitHub.


## [0.24.1] - 2026-12-04

### Corrigido
- A aprovação cria a branch pessoal sem sobrescrever uma existente e, quando o administrador escolhe escrita ampla, envia convite real ao repositório pela API do GitHub.
- Exibe no perfil e na administração o status confirmado, simulado, convite pendente ou revogado; permite sincronizar novamente um perfil já aprovado.
- A desativação remove o convite ou o acesso GitHub real antes de encerrar o perfil.
- Impede aprovar escopo limitado a branch enquanto não houver mecanismo compatível para impor essa restrição.

### Observação
- Sem secret GitHub no emulador, a aprovação é apenas simulada. Convites reais exigem configurar GITHUB_DEVELOPER_ADMIN_TOKEN; escrita ampla também concede leitura do repositório privado.


## [0.24.0] - 2026-12-04

### Adicionado
- Permite ao administrador escolher na aprovação DEV entre escrita limitada à branch pessoal (opção padrão) ou escrita ampla no repositório.
- Registra a política escolhida; a exigência de PR para main e revisão administrativa só fica efetiva quando as proteções correspondentes forem configuradas no GitHub.
- Explicita quando a aprovação é apenas do perfil Órbita e quando o acesso GitHub ainda depende de integração e regras do repositório.


## [0.23.2] - 2026-12-04

### Ajustado
- Exibe a versão atual com link para Atualizações no rodapé da navegação do perfil de sócio, abaixo de Encerrar sessão.


## [0.23.1] - 2026-12-04

### Corrigido
- Encaminha a seção Desenvolvedores do administrador ao painel de solicitações, aprovação e rejeição.
- Traduz o título e o subtítulo da nova seção administrativa.
- Corrige o padrão HTML do usuário GitHub para aceitar hífen em navegadores que validam expressões com o modo Unicode.

## [0.23.0] - 2026-12-04

### Adicionado
- Cria a área de Desenvolvimento Órbita para sócios, com vínculo GitHub simulado apenas no emulador, solicitação pendente, aprovação administrativa e opção de desativação pelo próprio desenvolvedor.
- Inclui no painel da plataforma a análise de solicitações e a gestão de desenvolvedores ativos.
- Exibe desenvolvedores ativos na página de atualizações e permite que perfis DEV ativos consultem detalhes de commits privados dentro do Órbita.

### Observação
- A integração GitHub real e a criação/concessão de acesso a branches dependem da configuração OAuth/GitHub App. A branch exibida no perfil é uma referência; não é criada nem compartilhada automaticamente.


## [0.22.5] - 2026-12-03

### Corrigido
- Evita erro em Nova venda quando Produtos ou Vendas ainda não foram carregados.
- Permite vender serviços da barbearia usando os nomes e valores salvos no catálogo, com validação do preço no backend.
- Registra pagamentos, baixa de estoque para produtos e lembretes de retorno após vendas de serviços.
- Encaminha o proprietário ao cadastro de serviços quando não há valores prontos para venda.
- Exibe os segmentos ativos do estabelecimento acima do menu lateral.

## [0.22.4] - 2026-12-03

### Corrigido
- Mantém o formulário de login antes da apresentação em telas menores nos acessos de cliente e sócios/parceiros.
- Mantém a apresentação antes do formulário em telas grandes.

## [0.22.3] - 2026-12-03

### Ajustado
- Alinha os nomes de Serviços e Cartão de fidelidade no menu e na configuração da barbearia.
- Apresenta os dois módulos lado a lado como opções independentes nos fluxos de criação e edição.
- Deixa Serviços e Cartão de fidelidade desativados por padrão para novas barbearias, mantendo as escolhas existentes ao editar empresas.

## [0.22.2] - 2026-12-03

### Corrigido
- Isola regras, registro de visitas e resgates de fidelidade em uma página e componente próprios.
- Remove o registro automático de fidelidade da operação de Serviços; somente a página de Fidelidade altera cartões.
- Mantém a criação de nova venda segura quando Produtos, Clientes, vendas ou extrato não estão carregados.

## [0.22.1] - 2026-12-03

### Corrigido
- Carrega as vendas ao abrir a tela de Vendas e trata listas ausentes no resumo da conta.
- Explicita nas configurações que Serviços e Fidelidade são módulos independentes, cada um com sua própria página.

## [0.22.0] - 2026-12-03

### Adicionado
- Separa as páginas de Serviços e Fidelidade e mantém a ativação de cada módulo independente nas configurações.
- Permite registrar visitas do cartão de fidelidade quando Serviços está desativado.

### Corrigido
- Coloca o formulário antes das informações de apresentação nos logins do cliente e do sócio em telas estreitas.
- Permite digitar preços com teclado decimal, excluir serviços e identifica os preços iniciais pendentes.
- Evita erro ao iniciar uma venda quando o estabelecimento ainda não tem produtos ou clientes carregados.

## [0.21.1] - 2026-12-03

### Corrigido
- Evita falha no relatório quando o estabelecimento ainda não possui produtos cadastrados.
- Inclui atendimentos e agendamentos habilitados nos dados dos relatórios da barbearia.

## [0.21.0] - 2026-12-02

### Adicionado
- Habilita Barbearia como segmento configurável, com serviços, clientes, vendas, financeiro, relatórios, site e fidelidade sugeridos.
- Permite ativar equipe, produtos, estoque, fornecedores e agendamentos conforme a rotina do estabelecimento.
- Adiciona cadastro de cortes, barba, combos e preços, registro de atendimentos, cartão eletrônico por visitas, recompensas e lista de retornos com contato iniciado pelo barbeiro no WhatsApp.
- Exibe o menu público de serviços e valores no site da barbearia; as publicações e fotos continuam opcionais e personalizáveis nas configurações do site.
- Inclui serviços, agenda e fidelidade no catálogo e simulador de planos para parceiros.

## [0.20.29] - 2026-12-02

### Corrigido
- Executa a inicialização do bootstrap em função assíncrona, evitando top-level await incompatível com o alvo do build do Vite.


## [0.20.28] - 2026-12-02

### Corrigido
- Carrega o bootstrap pelo pipeline de módulos do Vite para garantir que o build de produção sirva JavaScript compilado, evitando resposta JSX com MIME incompatível.
- Mantém a limpeza de service workers locais antigos antes de iniciar o aplicativo.

## [0.20.27] - 2026-12-02

### Corrigido
- Encerra as validações e assinaturas do workspace ao sair da conta ou desmontar o painel, evitando chamadas autenticadas com sessão encerrada.
- Bloqueia leituras e validações do workspace sem usuário autenticado, inclusive quando uma leitura de cache termina depois do logout.

## [0.20.26] - 2026-12-02

### Corrigido
- Mantém a assinatura de vendas em cache após abrir Vendas, evitando reconectar o listener ao sair e voltar durante a mesma sessão.
- Mantém o splash até carregar as configurações iniciais do estabelecimento e do menu, mostrando o aplicativo assim que os dados em cache ficam prontos.
- Desativa o service worker no modo Firebase Emulator e limpa registros locais antigos antes de carregar os módulos do Vite.

## [0.20.25] - 2026-12-02

### Corrigido
- Mantém a configuração do estabelecimento disponível durante o carregamento de uma página sem cache, evitando que o menu desapareça e que a página ativa seja desmontada.

## [0.20.24] - 2026-12-02

### Corrigido
- Remove a recarga forçada do navegador ao limpar service workers antigos no desenvolvimento local, evitando recriar a navegação/menu ao entrar e alternar entre telas.

## [0.20.23] - 2026-12-02

### Corrigido
- Prepara a limpeza de service workers antigos antes de carregar o módulo de entrada no desenvolvimento local.
- Mantém em memória páginas já visitadas, incluindo formulários e posição de rolagem, ao alternar telas dentro do mesmo estabelecimento e sessão.

## [0.20.22] - 2026-12-02

### Corrigido
- Isola falhas ao carregar páginas internas para manter o menu e o cabeçalho disponíveis.

## [0.20.21] - 2026-12-02

### Corrigido
- Evita cabeçalhos duplicados nas telas de login e cadastro do cliente: o layout de autenticação mantém sua navegação própria sem renderizar também a navegação do site institucional.


## [0.20.20] - 2026-12-02

### Corrigido
- Preserva a página, o menu e os dados em memória ao sair e entrar novamente com a mesma conta.
- Mantém o contexto da página durante atualizações em segundo plano e faz o botão Atualizar validar revisões sem apagar o cache local.
- Reaproveita por cinco minutos o status da conexão Instagram ao reabrir Site da loja e evita consultas automáticas repetidas ao recuperar foco.
- Recarrega uma vez o ambiente local quando remove um service worker antigo que poderia responder HTML no lugar de módulos JavaScript.


## [0.20.19] - 2026-12-02

### Revertido
- Restaura o comportamento de cache e navegação da versão 0.20.17 após o aumento de requisições e o splash continuar piscando na 0.20.18.


## [0.20.18] - 2026-12-02

### Corrigido
- Reaproveita a página e as associações já carregadas quando a mesma conta entra novamente, sem mostrar o splash se o contexto está em cache.
- Atualiza as associações em segundo plano e mantém os caches separados por UID.
- Reforça a limpeza de service workers antigos no modo local e renova o cache do shell para descartar scripts obsoletos.


## [0.20.17] - 2026-12-02

### Melhorado
- Mantém o cache IndexedDB de cada usuário entre logout e novo login, sem misturar contas.
- Salva logos, imagens e anexos consultados em cache local limitado, reduzindo novas leituras do Firebase Storage.
- Solicita persistência do armazenamento sob ação do usuário e avisa quando o espaço local está baixo; o app segue funcionando sem gravar novos itens no cache.


## [0.20.16] - 2026-12-02

### Corrigido
- Mantém o shell do workspace visível ao trocar de página e mostra o carregamento somente na área dinâmica.
- Evita falha no relatório financeiro quando vendas ou lançamentos ainda não foram carregados.
- Limpa todos os caches locais de service worker no modo de desenvolvimento para evitar scripts antigos ou respostas HTML servidas como módulos.


## [0.20.15] - 2026-12-02

### Melhorado
- Preserva em memória os dados já carregados por página e busca somente o contexto ativo.
- Exibe a hora da última atualização do contexto e alerta após 30 segundos sem conseguir verificá-lo; tenta novamente em intervalos de 30 segundos durante falhas.
- Mantém o botão Voltar nos submódulos e remove o histórico em pilha da navegação principal.


## [0.20.14] - 2026-12-02

### Corrigido
- Evita falha em Contatos quando listas de clientes, fornecedores ou dados auxiliares ainda estão sendo carregados.


## [0.20.13] - 2026-12-02

### Corrigido
- Evita erro de renderização quando as configurações da empresa ainda não chegaram do cache ou do Firebase.

## [0.20.12] - 2026-12-02

### Melhorado
- Dados de cada workspace ficam persistidos localmente por usuário, empresa e página; uma verificação leve a cada cinco minutos busca o conteúdo da página somente quando a revisão muda.
- Vendas em Vendas e Relatórios sincronizam em tempo real pelo Firestore persistente; a visão geral acompanha apenas as oito vendas mais recentes.
- A lista de empresas reaproveita o cache local entre sessões e valida sua revisão com uma consulta pequena.

## [0.20.11] - 2026-12-02

### Corrigido
- Empresas e filiais reutiliza o cache recente ao abrir a página, iniciar edição ou exibir o cadastro; as alterações continuam atualizando a lista após serem salvas.

## [0.20.10] - 2026-12-02

### Melhorado
- O workspace busca somente as coleções necessárias à página ativa; áreas de backup carregam os dados completos apenas quando abertas.
- Adicionado cache em memória por usuário, empresa e página, com validade curta e invalidação após gravações e atualização manual.
- Reduzidas chamadas repetidas em Empresas e filiais, Qualidade e preços do módulo Uso.
- Adicionado indicador de conexão: verde após verificação recente, amarelo quando a conexão não pôde ser confirmada e vermelho quando o navegador informa ausência de rede.

## [0.20.9] - 2026-12-02

### Corrigido
- O módulo Qualidade deixa de ser habilitado automaticamente em todas as empresas; ele só aparece na navegação quando selecionado nas configurações da empresa.
- A rota da página de Qualidade permanece protegida pelo estado de módulos do workspace, e a Cloud Function continua validando a habilitação no servidor.


## [0.20.8] - 2026-12-02

### Corrigido
- Reduz o limite padrão de instâncias paralelas das Cloud Functions de 10 para 2 e alinha os limites específicos de Instagram, notificações e histórico de atualizações para reduzir picos na cota regional de CPU do Cloud Run.
- Documenta o uso do Firebase Emulator Suite com o projeto `demo-orbita-local`, evitando chamadas de desenvolvimento ao projeto de produção.

## [0.20.7] - 2026-12-02

### Corrigido
- Declara o shim da `DOMException` nativa como dependência direta e o referencia no `fetch-blob`, evitando que `npm ls` classifique o override local como inválido.

## [0.20.6] - 2026-12-02

### Corrigido
- Remove o aviso de depreciação do `node-domexception` no ambiente Node.js 22 das Cloud Functions usando a API DOMException nativa, preservando o módulo CommonJS esperado pela dependência.

## [0.20.5] - 2026-12-02

### Segurança
- Atualiza `glob` para 14.0.6 e `minimatch` para 11.0.8, com a dependência `@isaacs/nonrecursive-glob-match` alinhada, corrigindo os alertas moderado e alto do `npm audit` nas Cloud Functions.

## [0.20.4] - 2026-12-02

### Corrigido
- Alinha `websocket-extensions` em 0.3.0 no lockfile das Cloud Functions para atender à versão corrigida de `websocket-driver` e permitir `npm ci`.

## [0.20.3] - 2026-12-02

### Segurança
- Atualiza as dependências transitivas `websocket-driver` para 0.8.2 e `fast-xml-parser` para 5.12.1, corrigindo vulnerabilidades apontadas na instalação das Cloud Functions.

## [0.20.2] - 2026-12-02

### Corrigido
- Corrige a classificação dos perfis usados no registro de notificações para consultar o índice de empresas do usuário, sem depender de uma consulta de grupo de membros que pode falhar por falta de índice.
- Registra detalhes técnicos sem token ou dados sensíveis quando a Cloud Function falha ao registrar um dispositivo.

## [0.20.1] - 2026-12-02

### Corrigido
- Invalida o cache antigo do service worker e impede que respostas HTML do fallback da SPA sejam armazenadas como arquivos JavaScript, CSS ou mídia.
- Configura a revalidação do HTML e do service worker e o cache imutável dos assets versionados no Render e no Netlify.

## [0.20.0] - 2026-12-02

### Adicionado
- Facilita a troca entre os perfis de cliente Órbita e sócio, indicando acesso existente ou início de uso conforme o cadastro.
- Exibe uma tela de carregamento animada durante a identificação da sessão, das empresas e do perfil de sócio; usa a logo da empresa quando já está disponível.

### Corrigido
- Evita mostrar por instantes o primeiro acesso enquanto as associações do usuário ou o cadastro de sócio ainda estão sendo consultados.

## [0.19.1] - 2026-12-02

### Corrigido
- Corrige a composição JSX da tela Empresas e filiais para que o build de produção seja concluído.

## [0.19.0] - 2026-12-02

### Alterado
- Separa a aparência e acessibilidade da empresa em uma página própria no perfil de cliente.
- Reorganiza Empresas e filiais: o formulário de cadastro fica antes da lista, e a edição oculta a lista até voltar.

## [0.18.9] - 2026-12-02

### Segurança
- Atualiza `fast-xml-parser` de 5.12.0 para 5.12.1 e alinha suas dependências transitivas, corrigindo a vulnerabilidade moderada de ReDoS apontada pelo `npm audit`.

## [0.18.8] - 2026-12-02

### Corrigido
- Preserva o acesso à área de cliente quando o login é iniciado como cliente, mesmo que a conta também esteja cadastrada como sócia; o redirecionamento automático para o portal de sócios fica restrito à entrada pela página inicial.

## [0.18.7] - 2026-12-02

### Corrigido
- Exibe a data e o horário da PR mais recente integrada à `main` no formato `dd/MM/aaaa HH:mm`, no fuso de Brasília.

## [0.18.6] - 2026-12-01

### Segurança
- Atualiza `websocket-driver` para 0.8.2, corrigindo a vulnerabilidade crítica identificada por `npm audit` na dependência transitiva do Firebase Realtime Database.

## [0.18.5] - 2026-12-01

### Alterado
- Exibe a versão como “latest” com o horário da PR mais recente integrada à main, no fuso de Brasília.

## [0.18.4] - 2026-12-01

### Corrigido
- Corrige metadados inconsistentes de dependências Firebase e do React Refresh no lockfile, removendo avisos ERESOLVE durante o npm ci sem alterar as dependências diretas.

## [0.18.3] - 2026-12-01

### Corrigido
- Amplia a página de atualizações para acompanhar a largura padrão das demais telas em computadores.

## [0.18.2] - 2026-12-01

### Adicionado
- Inclui a visão Todos para combinar PRs integradas à main e commits em uma linha do tempo única, com quantitativos por filtro.

## [0.18.1] - 2026-12-01

### Corrigido
- Adiciona fallback para manter o histórico de commits visível quando a função publicada ainda não retorna PRs.
- Orienta a atualização da função para habilitar a consulta de PRs integradas à main.

## [0.18.0] - 2026-12-01

### Adicionado
- Separadas as entregas de PRs integradas à `main` do histórico técnico de commits, com filtros por visão e indicadores quantitativos.
- Adicionado crédito público opcional e explícito para contribuidores no modelo de pull request; contribuições sem autorização usam identificação genérica.
- Incluída na home a entrada do ecossistema Órbita para clientes, sócios comerciais e pessoas interessadas em aprender e contribuir com desenvolvimento.
- A função de histórico passou a consultar PRs integradas e commits por páginas, com cache separado por página.

## 0.17.1

- Corrige a página de atualizações para consultar o histórico do repositório privado por uma Cloud Function autenticada, sem expor o token do GitHub no navegador.
- Armazena em cache as páginas de commits na função e exibe mensagens claras quando o token está ausente ou sem permissão de leitura.


## 0.17.0

- Adiciona uma página pública de atualizações baseada no histórico de commits da branch `main`, agrupada por mês e dia, com horário de Brasília, descrições e identificação automática dos segmentos alterados.
- Destaca a versão atual com o rótulo `latest`, permite carregar períodos anteriores e inclui acesso às Releases e aos commits no GitHub.
- Torna a versão exibida no site e nos perfis autenticados um link para o histórico público.


## 0.16.0

- Unifica a página administrativa de planos com o simulador público por segmento, departamento, módulo, página e componente.
- Permite à administração configurar os valores mensais por página e por componente; a página pública e os orçamentos passam a usar os mesmos valores salvos.
- Mantém R$ 1,00 por página e R$ 0,01 por componente como valores iniciais, com itens obrigatórios preservados na simulação.


## 0.15.13

- Corrige a navegação do administrador da plataforma importando explicitamente o componente `Fragment`, evitando a falha `React is not defined` ao renderizar o sidebar.

## 0.15.12

- Ajusta os filtros da central de suporte para acompanhar o tema escuro.
- Organiza a navegação do administrador da plataforma em páginas separadas para estabelecimentos, sugestões, planos, cobrança, consumo, pagamentos e notificações, mantendo Empresas e filiais acessível.
- Identifica a área administrativa no seletor lateral e abre sua visão geral após o login do operador.

## 0.15.11

- Simplifica a consulta de status de notificações durante o login, removendo leituras de papéis e filtros compostos que não são necessários para carregar as preferências.
- Registra detalhes técnicos não sensíveis no log da Cloud Function para facilitar o diagnóstico de falhas futuras.

## 0.15.10

- Adiciona os índices do Firestore usados pela consulta de papéis dos usuários e pelo status dos dispositivos de notificação, corrigindo o erro interno ao carregar as preferências após o login.

## 0.15.9

- Corrige a configuração de CORS do Firebase Storage para permitir os endereços locais do Vite usados no desenvolvimento e na prévia.
- Fixa a Cloud Function `paymentAdministration` na região `southamerica-east1`, alinhada às funções em São Paulo.
- Atualiza a versão exibida no site público e na área autenticada.


## 0.10.4

- Corrige os links da vitrine pública para manter a rota da corretora no hash da aplicação ao navegar entre Imóveis, Notícias, Contato e demais seções.
- Rola até a seção selecionada sem transformar a URL em uma rota de servidor independente.
- Adiciona testes para a geração dos links internos e validação de rota/seção.

## 0.10.3

- Corrige a navegação da vitrine pública para manter a página da corretora ativa ao acessar as seções Imóveis, Notícias e Contato e localização pelos links internos.
- Mantém a compatibilidade com endereços antigos que utilizam a rota da vitrine no hash e adiciona testes automatizados para os cenários de navegação.

## 0.10.2

- Consolida o módulo financeiro (despesas, atalhos de custos, fornecedores, classificação e histórico) com a gestão imobiliária e a vitrine pública.
- Inclui a criação de fornecedores em modal com retorno do identificador pela Cloud Function, além das correções de mapa, wizard e mensagem de interesse no WhatsApp.
- Adiciona a cobertura automatizada combinada e alinha a versão do aplicativo para 0.10.2.

## 0.10.1

- Organiza o cadastro de fornecedores em modal, com chamada de primeiro cadastro quando ainda não existem fornecedores.
- Retorna o identificador do fornecedor criado pela Cloud Function para permitir vinculá-lo imediatamente ao lançamento.

## 0.10.0

- Reorganiza o lançamento de despesas com atalhos para custos comuns, preenchendo descrição e classificação de custos fixos ou variáveis.
- Permite cadastrar fornecedores diretamente no Financeiro e vinculá-los aos lançamentos, mantendo o vínculo e o nome do fornecedor no histórico.
- Amplia a identificação dos lançamentos com fornecedor e classificação na listagem financeira.


## 0.9.3

- Personaliza a mensagem do botão “Tenho interesse” no catálogo público de imóveis com identificação, situação comercial, finalidade, localização, valores e características disponíveis no anúncio.
- Mantém o contato geral pelo WhatsApp com a mensagem institucional e adiciona testes para conferir os dados incluídos e a ausência de informações não cadastradas.

## 0.9.2

- Corrige a finalização do wizard de captação: preço de venda/aluguel deixa de ser obrigatório para registrar o imóvel, permitindo salvar antes da avaliação comercial.
- Mantém a validação de identificação do imóvel e a autorização obrigatória quando a publicação no site é solicitada, exibindo mensagem clara e direcionando para a etapa correspondente.
- Define explicitamente o botão final como envio do formulário e adiciona testes automatizados para as regras de validação.

## 0.9.1

- Corrige a identificação do município no mapa, priorizando município/cidade sobre localidades e bairros (ex.: Jucu dentro de Vila Velha).
- Identifica a UF pelo código ISO ou pelo nome do estado, incluindo Espírito Santo → ES.
- Preserva campos não retornados pelo geocodificador e só preenche o número quando o provedor informa o número do imóvel.
- Adiciona testes automatizados para normalização de cidade, bairro, UF e número.

## 0.9.0

- Reorganiza a gestão imobiliária em áreas separadas: Carteira, Arquivados e Conteúdo do site, mantendo indicadores e filtros contextuais.
- Torna a recuperação de captações arquivadas mais evidente, com contador próprio, orientação e ação "Restaurar na carteira".
- Preserva integralmente a jornada de captação em quatro etapas, o mapa interativo, a localização por CEP/GPS, os rascunhos e o gerenciamento de fotos, documentos e contratos.
- Ajusta o endereço local do servidor Vite/HMR para IPv4, evitando divergência entre `localhost` e `127.0.0.1`.

## 0.8.0

- Adiciona salvamento de captações como rascunho, permitindo continuar depois sem concluir os campos obrigatórios.
- Inclui localização por CEP, localização atual com permissão do navegador e mapa interativo para marcar o ponto exato do imóvel.
- Destaca o envio e a visualização de fotos do imóvel, armazenadas no Firebase Storage junto aos documentos e contratos.
- Amplia o limite individual de mídias para 20 MB no aplicativo, nas validações do backend e nas regras do Firebase Storage.

## 0.7.0

- Redesenha a carteira de imóveis em cards responsivos, com indicadores, filtros por finalidade/etapa e formulário de captação aberto sob demanda.

- Transforma o cadastro de imóveis em uma jornada guiada de captação, com dados do proprietário, finalidade dinâmica (venda, locação ou ambas), avaliação, etapa da captação e conferência.
- Permite anexar fotos, documentos e contratos privados aos imóveis, com limite de 30 arquivos de até 20 MB e permissões específicas.
- Adiciona indicadores e filtros à carteira de clientes da corretora, com alertas configuráveis no navegador para contatos sem interação recente.
- Corrige o texto inicial do WhatsApp para evitar o caractere de substituição e altera a ação após o início do relacionamento para “Abrir conversa no WhatsApp”.

## 0.6.0

- Adiciona acompanhamento de clientes para os segmentos Imobiliária e Corretor(a), com etapas da carteira, histórico manual de conversas e anexos privados.
- Inclui mensagem inicial de apresentação para Vanessa Laudisse, aberta no WhatsApp por link público com o número e o texto preenchidos; o envio permanece sob confirmação da corretora.
- Restringe a carteira dos usuários com perfil Corretor aos clientes atribuídos a eles e adiciona permissões específicas para acompanhamento e anexos.

## 0.5.3

- Reorganiza Empresas e filiais: a lista de empresas gerenciadas aparece primeiro e o cadastro é aberto sob demanda por um botão.
- Centraliza a confirmação visual “Dados registrados com sucesso” após operações concluídas de gravação.
- Corrige o fluxo de edição de empresas para usar a orquestração comum de gravação e atualizar a lista após salvar.
- Oculta a política de estoque negativo quando o módulo de estoque não está habilitado.

## 0.5.2

- Segmentação de módulos por setor, com isolamento dos recursos comerciais para imobiliárias e corretores; estoque opcional para corretor e segmento Construtora com controle de estoque.
- Gestão de imóveis, permissões específicas de corretores e vitrine pública de imóveis publicados.
- Ajustes no fluxo de equipe, permissões e compatibilidade dos módulos de vales.
- Exibição da versão da Órbita no rodapé do site e na navegação autenticada.
- Saudação contextual pelo horário, identificando a pessoa conectada no cabeçalho.
- Navegação para o Programa de Parceiros inicia a página no topo, inclusive em dispositivos móveis.

## 0.4.1

- Evita exibir o cadastro de estabelecimento enquanto as associações do usuário ainda estão sendo carregadas; contas com empresa existente seguem diretamente para o painel.
- Melhora a acessibilidade e a apresentação do cadastro de condições por fornecedor na tela de Compras, com cabeçalho visual, descrição e indicador animado de expansão.

## 0.3.0 — proposta neste PR

- Restaurar backup reconhece o JSON do sistema antigo e abre a prévia de migração da empresa selecionada, sem erro genérico de formato e sem substituir configurações.


- Tela temporária local para exportar produtos/clientes/vendas do Firebase antigo com configuração web separada e sessão em memória.
- Leitura paginada, progresso e JSON do importador completo; sem gravação de documentos/regras na produção antiga.
- Mapeamento de e-mail/telefone direto e aliases de IDs antigos para preservar vínculos.


- Módulo Backup e restauração exclusivo do dono: JSON, CSV tabular e ZIP seletivo com mídias binárias, sem base64.
- Restauração validada e conferida por nome da unidade; credenciais/plano/proprietário não são restaurados, funcionários exigem nova senha.
- Exclusão ou arquivamento de produtos/clientes/fornecedores, com consulta e reativação de arquivados e histórico preservado.


- Importação por empresa centralizada em Empresas e filiais, reunindo produtos, clientes e vendas com validação integral e remapeamento de IDs.
- Exportador inclui vendas; histórico consultável sem reaplicar estoque, caixa ou dívida. Recebimentos posteriores ocorrem na conta do cliente.
- Fornecedores, equipe e credenciais de usuários não fazem parte dessa migração.


- Estoque mínimo por produto e alertas operacionais, com relatórios de inventário/reposição e vendas por mercadoria exportáveis em CSV.
- Importador local por empresa com prévia, permissões, validação integral, ID de origem e saldos iniciais de clientes sem caixa.
- Exportador somente leitura do Firestore antigo e roteiro Windows; dados reais ainda não exportados/importados.


- Catálogo Free + Básico R$ 49,90 + Profissional R$ 99,90 + Premium IA R$ 149,90 por mês, sem cobrança real.
- Planos de teste por proprietário, com capacidade de unidades/funcionários ativos validada no adaptador local e downgrades sem perda de dados.
- Financeiro gratuito com resumo visual; pagos com evolução diária/anual, filtros e tabela de dados.
- Assistente IA e reconhecimento de voz do Premium explicitamente planejados; sem coleta de voz ou execução de IA.


- Cabeçalho fixo com Voltar contextual em etapas, detalhes, contas, cadastros e módulos.
- Saudação por horário local e nome do usuário conectado, com identificador ao lado de atualizar.


- Vendas reorganizadas por tarefa: lista, nova venda guiada e detalhe sem formulários simultâneos.
- Etapas Cliente e produtos → Pagamento → Conferência, com rascunho temporário por usuário/loja e descarte confirmado.
- Recebimentos, complementos e aprovação exigem abrir a ação e conferir antes de gravar.
- Clientes com lista/cadastro/conta separados, abas de compras e movimentações, ajustes em opções secundárias.
- Situação financeira explícita: A receber ou Quitada, separada de aprovação pendente.


- Detalhe de compra acessível no extrato e em vendas; títulos distinguem movimentações e compras.
- Nova venda com cliente preenchido a partir da lista, extrato e detalhe.
- Complementos de produtos sem alterar itens anteriores; recebimentos vinculados à compra com permissões e idempotência.


- Carrinho com vários produtos, unidades/fardos e pagamentos mistos Pix, dinheiro e cartões.
- Conta do cliente com compras, pagamentos parciais, fiado, crédito, extrato e ajustes justificados.
- Recebimentos e recebíveis reconciliados sem duplicar caixa; aprovação preserva estoque e saldo.
- Preserva vendas locais antigas; importação de produção fica para etapa posterior.


- Home pública com vantagens, módulos, planos, criação de conta e entrada.
- Cadastro local de proprietário com primeira empresa Free, sem administração geral.
- Empresas e filiais com vínculo à matriz, checagem de propriedade e dados separados por unidade.
- Correção do funcionário legado sem senha: campo inicial obrigatório, estado de acesso e confirmação de salvamento.
- Configuração da senha administrativa separada do fluxo de entrada do cliente; sem senha padrão.

- Acesso local por e-mail, telefone ou username + senha; opções definidas pelo proprietário.
- Credenciais PBKDF2 com sal aleatório, senha inicial e redefinição administrativa.
- Bootstrap local do operador `lincomdistribuidora@gmail.com`, sem promoção por e-mail no frontend Firebase.
- Painel global separado da administração do estabelecimento.
- Arquivos locais no IndexedDB com escopo, tipos, limites e permissão própria.
- Migração dos cadastros da v0.2.0 sem apagar dados; antiga sessão sem senha é encerrada.
- Seletor de personas somente mediante opção explícita de depuração.
- Firebase Auth/Storage para os novos identificadores e anexos ficam para integração futura.

## 0.2.0

- Primeira versão: cadastros, estoque por embalagens, vendas com aprovação, equipe e permissões.
- Financeiro inicial, métricas parciais, modo escuro e internacionalização pt-BR.


Lançamentos antigos somente com pagamentos são aceitos como histórico sem mercadorias, com aviso. O formulário legado permite esse caso. As listas de produtos e pagamentos são preservadas; nenhum produto é inventado e saldo/caixa/estoque não são reaplicados. Registros sem itens e sem pagamento positivo continuam bloqueados. O backup nativo também preserva esses registros históricos.


Conta do cliente: compras agrupadas por ano e mês expansíveis, totais por período, pagamentos e diferença assinada (verde/vermelho), com explicação para não confundir com saldo atual. Período recente aberto, expandir/recolher todos e acesso ao detalhe preservados; apresentação móvel com valores visíveis sem rolagem horizontal. Movimentações também mostram valores e saldo com cores e sinais.


Vendas: filtro padrão no dia local vigente, escolha de um dia ou período inclusivo com data inicial/final e atalho Hoje. Busca e situação combinam com o período. Faixas incompletas/invertidas não exibem registros e mostram orientação; padrão acompanha a virada do dia.

## Evolução de catálogo, acesso e abastecimento (0.3.0 em revisão)

- Login do dono sem seletor de empresa; rota local dinâmica por loja para funcionários, slugs editáveis e únicos. Homônimas de donos diferentes preservadas, duplicatas novas na mesma conta recusadas. Arquivamento reversível de unidade com confirmação, escopo do dono e reativação sujeita ao plano.
- Busca na nova venda e sugestões sem duplicados (cinco favoritos do cliente + cinco recentes da loja).
- Catálogo paginado, busca/categoria/reposição, formulário por tarefa, descrição, nome da nota/comercial, código de barras, upload de foto por empresa e câmera quando o navegador suporta.
- Entrada manual por nota com fornecedor, fator da embalagem, conferência, estoque/custo/despesa e prevenção de duplicação. Condições por fornecedor e estimativa de reposição/custo unitário comparável.
- Relatório comercial mensal por unidade incluindo histórico, separado do caixa; custos fixos/variáveis já disponíveis.
- Fundo personalizável, mais largura no desktop e ajuste A−/A+.
- IA de imagens permanece explicitamente indisponível até integrar servidor/provedor/cotas. Não há geração/cobrança nem importação fiscal automática. Guia: docs/OPERACAO_COMERCIAL_LOCAL.md.

- Autocomplete compartilhado por teclado/texto nos cadastros extensos, com envio de ID e validação da seleção; sugestões de produtos mantidas na venda.
- Estoque atual com alerta acionável, busca, filtros, paginação e colunas ordenáveis. Zerados sem mínimo aparecem também no planejamento; arquivados ficam fora.
- Histórico de estoque recolhido por ano/mês/dia, com variação assinada e ordenação por colunas. Ordenação também no catálogo de produtos.

- Rascunhos vazios deixam de gerar aviso; rascunho com conteúdo ganha resumo e ação direta de retomar.
- Mesas/comandas habilitáveis pelo dono/gerente autorizado, com apelido, itens servidos, pagamentos identificados e conferência por operação. Fechamento exige rateio integral do restante a clientes devedores, respeitando aprovação.
- Uma venda global por mesa; estoque/caixa sem reaplicação no fechamento, parcelas na conta de cada cliente e recebimentos posteriores conciliados separadamente. Mesas acompanham backup e comandos locais usam revisão/idempotência e Web Locks quando disponível. Firebase permanece bloqueado.


- Importação do legado centralizada em Backup e restauração; atalhos removidos de Produtos, Clientes e Empresas e filiais. Exportador preservado e oculto no sidebar por padrão.
- Acesso por loja inexistente no armazenamento local explica separação de janela privada/perfis/origens, permite verificar novamente e evita pedir senha ou configuração inicial de administrador nesse destino. Login do funcionário existente no perfil original continua funcionando.

## [0.43.0] - 2026-12-12

### Added
- Enabled the phone accessories and repair segment with the existing commerce modules for products, sales, stock, customers, suppliers, team, finance, reports, and website.

### Notes
- This segment does not issue fiscal invoices or include a repair-order workflow yet; those require the shop's process and fiscal-provider details.

## [0.42.0] - 2026-12-12

### Added
- Expanded the property price study with built/land area selection and comparable filtering by property type and area basis.
- Added finish standard, floor type, property condition, and region details to help brokers review similarity without unsupported automatic price adjustments.

### Notes
- ImobiBrasil and CRECI integrations require the providers' authorized API documentation and credentials; they are not part of this release.

## [0.38.6] - 2026-12-11

### Fixed
- Added Portuguese translations for the quote simulator labels, descriptions, summaries, and proposal actions, removing English fallback from the plans page.
- Fixed department estimate summaries to use calculated values, preventing NaN monthly prices and page counts.
- Added quote simulator translations to the localization quality check.

## [0.38.5] - 2026-12-11

### Fixed
- Added complete Portuguese translations for the support center so the administrator view no longer falls back to English.
- Localized the remaining ticket-count and status-filter labels and extended i18n checks to support filters and ticket states in all three languages.

## [0.38.4] - 2026-12-11

### Fixed
- Localized the partner sign-in and registration form, role choices, helper text, and authentication feedback in Portuguese, English, and Japanese.
- Localized referral invitation notices and included the partner authentication flow in the localization quality check.

## [0.38.3] - 2026-12-11

### Fixed
- Localized the partner sign-in and registration navigation and partner introduction panel in Portuguese, English, and Japanese.
- Added partner sign-in panel translations to the localization quality check.

## [0.38.2] - 2026-12-11

### Fixed
- Localized the public home feature cards through the active language instead of fixed Portuguese labels.
- Added Portuguese translations for public plans, quotes, and partner catalogs to prevent English fallback in those pages.
- Extended localization checks to the public home, plans, partner landing, and public partner catalog.

## [0.38.1] - 2026-12-11

### Fixed
- Corrected Portuguese translations for the partner landing page and partner workspace navigation, labels, and catalog status.
- Repaired Portuguese and Japanese partner workspace entries that had been assigned to the wrong locale.

### Added
- Added a localization quality check for partner pages and made it part of the lint command.
- Added contributor guidance requiring localized strings in all supported languages for new partner interface work.

## [0.38.0] - 2026-12-10

### Added
- English and Japanese localization across public pages, customer-facing flows, partner profiles, and the supported business segments.
- Localized partner portal sections for developer access, sales, referrals, module catalog, proposals, alerts, earnings, payouts, and accessibility preferences.
- Language selection remains available throughout the interface; the browser language is used when no saved preference exists, with Portuguese as the development source language.

### Changed
- Expanded translation dictionaries while retaining Brazilian real (BRL) values and existing technical CLI/developer commands.
- Kept Portuguese copy as the fallback for newly localized partner portal content.

## [0.37.9] - 2026-12-10

### Fixed
- Mobile partner navigation scrolls away with page content and provides a return-to-top shortcut.
- English and Japanese now update the public home, sign-in introduction, and partner portal navigation and overview copy instead of only changing the saved preference.

### Notes
- Portuguese remains the source language; additional module-specific screens still require localization and review.

## [0.37.8] - 2026-12-10

### Added
- Persisted language selection for Portuguese, English, and Japanese, initially detected from the browser.
- Initial English and Japanese translations for shared navigation, common labels, and appearance preferences.

### Fixed
- Partner navigation on narrow screens now wraps into additional rows instead of clipping items in a horizontal strip.

### Notes
- Command-line tools, code, and developer diagnostics remain in their original language. Localization coverage is being expanded screen by screen.

# Changelog

## [0.37.7] - 2026-12-10

### Corrigido
- Evita consultar a caixa de entrada comercial antes de o sócio habilitar mensagens no Órbita.
- Permite concluir o cadastro de sócio iniciado pelo Google quando o provedor não informa telefone; o campo pode ser preenchido depois no perfil.
- Usa o telefone fornecido pelo Google quando estiver disponível.


## [0.37.6] - 2026-12-10

### Corrigido
- Associa corretamente os rótulos aos controles do componente compartilhado Field ao navegar pelas telas.
- Usa legenda de grupo acessível na configuração de tamanho do texto do perfil de sócio.


## [0.37.5] - 2026-12-10

### Corrigido
- Corrige as validações de acesso e origem das imagens de produtos nas funções do Firebase.
- Registra os ícones do seletor de produtos e elimina referências ausentes.
- Remove atualizações de estado em efeitos e leituras de referências durante a renderização da tela de produtos para manter o ESLint sem erros e avisos.


## [0.37.4] - 2026-12-10

### Adicionado
- Registra tamanho total e gzip do build, quantidade de arquivos, JavaScript, CSS e maiores assets na linha do tempo de qualidade DEV.
- Organiza a documentação do desenvolvedor em cards expansíveis, salva o progresso por perfil no navegador e inclui checklist pré-deploy.

### Alterado
- Divide o carregamento do aplicativo e das páginas públicas/parceiro em pacotes sob demanda e separa os SDKs Firebase em chunks menores.


## [0.37.3] - 2026-12-10

### Corrigido
- Carrega o histórico DEV diretamente da requisição assíncrona, evitando que o lint sinalize atualização síncrona de estado dentro do efeito.


## [0.37.2] - 2026-12-10

### Corrigido
- Evita a atualização síncrona de estado durante o carregamento inicial da linha do tempo DEV, mantendo o ESLint limpo na nova tela.


## [0.37.1] - 2026-12-10

### Corrigido
- Faz a nova linha do tempo responder com histórico vazio no emulador quando não há token GitHub local, sem exibir erro durante a validação offline.


## [0.37.0] - 2026-12-10

### Adicionado
- Cria publicação sequencial das Cloud Functions, validando os nomes exportados, parando no primeiro erro e permitindo deploy individual ou completo sem iniciar dezenas de revisões ao mesmo tempo.
- Adiciona histórico de ESLint, testes, build e vulnerabilidades do npm no GitHub Actions, com consulta restrita a perfis DEV ativos; prepara os campos de Sonar para ativação futura.


## [0.36.1] - 2026-12-10

### Documentado
- Esclarece que o projeto exige Node.js 22, não fixa uma versão própria do npm e usa o lockfile para instalar dependências reproduzíveis.


## [0.36.0] - 2026-12-10

### Adicionado
- Completa a documentação para sócios desenvolvedores aprovados com instalação local, configuração de arquivos de ambiente, uso dos emuladores e comandos de validação.
- Permite selecionar uma Cloud Function e gerar o comando de deploy individual; inclui consulta da lista publicada e destaca que produção exige autorização Firebase.


## [0.34.17] - 2026-12-10

### Melhorado
- Exibe nos cartões de produtos apenas o ícone no canto superior direito; mantém a cor cadastrada sem aplicá-la ao cartão.
- Destaca visualmente a opção ativa entre Cartões e Tabela.
- Reúne a busca digitada e a busca por voz em um único campo, com confirmação da frase sugerida pelo Órbit e pesquisa por todos os dados do produto.

## [0.34.16] - 2026-12-10

### Corrigido
- Aceita SVGs copiados de bibliotecas como Bootstrap Icons, removendo metadados como `<title>` e `<desc>` antes de validar e salvar.
- Remove a opção de ícone reserva e exige um SVG para criar ícones personalizados.

## [0.34.15] - 2026-12-10

### Corrigido
- Restringe as sugestões de voz aos campos realmente selecionados e remove da lista os campos fora do escopo ativo.
- Evita interpretar instruções de estoque mínimo e quantidade como nome do produto; mantém a quantidade falada em unidades, como 36, no campo de estoque mínimo.

## [0.34.14] - 2026-12-10

### Melhorado
- Exibe o valor atual do formulário e a sugestão como comparação “Antes/Depois” durante a edição.
- Adiciona microfone exclusivo por sugestão e controles para limpar, digitar ou ditar somente no campo editado, sem aplicar mudanças ao formulário antes da confirmação.
- A primeira fala substitui o valor proposto e as falas seguintes são acrescentadas; aceitar uma sugestão encerra a edição ativa.

## [0.34.13] - 2026-12-10

### Corrigido
- Corrige a seleção em lote de campos de voz, usando a consulta correta para o conjunto de campos rastreados.

## [0.34.12] - 2026-12-10

### Melhorado
- Permite criar ícones SVG por estabelecimento com colagem de marcação SVG ou envio de arquivo vetorial, aceitando exportações de bibliotecas como Bootstrap Icons e React Icons sem instalar dependências adicionais.
- Permite renomear ou remover cada ícone, inclusive os padrões do Órbita, com as alterações isoladas ao estabelecimento; mantém ao menos um ícone ativo.
- Valida SVGs no frontend e nas Functions, limitando elementos e atributos vetoriais seguros antes de salvá-los nas configurações do estabelecimento.
- Exibe os SVGs nos cartões de prévia e na lista de produtos.

## [0.34.11] - 2026-12-10

### Melhorado
- Adiciona caixas de seleção para marcar ou desmarcar em lote os campos obrigatórios e os opcionais/complementares para fala do Orbit.
- Ao alternar um grupo, limpa a fala atual, preserva as sugestões já feitas e mantém seleções de outros grupos.

## [0.34.10] - 2026-12-10

### Melhorado
- Permite editar uma sugestão de cor pelo nome ou hexadecimal e escolher diretamente na paleta.
- Renomeia SKU para “Código do produto”, adiciona exemplo de preenchimento e reconhece falas como “código SKU 10203” e “código do produto BEB-COC-ORG-350”.
- Mostra uma única mensagem de estado do Orbit e identifica no modo geral as cores faladas explicitamente.
- Altera o botão do modo individual para “Limpar filtros e campos selecionados”.

## [0.34.9] - 2026-12-10

### Corrigido
- Deixa o modo de voz geral como padrão; focar um campo não aplica mais um filtro silencioso.
- Adiciona controles explícitos para falar com todos os campos ou selecionar campos individualmente, limpando a fala atual ao trocar o modo sem apagar sugestões.
- Permite criar novamente sugestões de campos recusados ou apagados.
- Interpreta categorias no plural e quantidades faladas por extenso no estoque mínimo, incluindo a conversão de três pacotes para unidades-base.

## [0.34.8] - 2026-12-10

### Melhorado
- Interpreta comandos como “ajustar cor para amarelo” e converte cores populares, incluindo tons claros/escuros e azul ciano (inclusive a variação falada “azul siamês”), em hexadecimal.
- Amplia uma busca de imagem sem resultados para uma consulta mais simples por marca/nome e mantém os resultados por cinco minutos para reduzir chamadas repetidas.
- Permite abrir a câmera traseira em dispositivos móveis para fotografar o produto.
- Explica quando o produto não está no catálogo público e informa que a leitura da foto por IA continua opcional e ainda não está habilitada.

## [0.34.7] - 2026-12-10

### Corrigido
- Identifica a aplicação corretamente nas consultas ao Open Food Facts, reduzindo recusas da fonte pública.
- Diferencia falhas de conexão, limitação temporária (HTTP 429/503) e resposta inválida, com diagnóstico no log local sem registrar o termo pesquisado.

## [0.34.6] - 2026-12-09

### Melhorado
- Exibe os seletores de cor como amostras amplas com valor hexadecimal, incluindo os controles compartilhados de aparência e acessibilidade.
- Atualiza a prévia do cartão de produto em tempo real conforme nome, categoria, apresentação, ícone, cor, preço e demais campos são editados.
- Mantém “Editar com Órbita” focado no campo escolhido, encerra e limpa a fala anterior e apresenta um exemplo diferente para produto novo ou existente.

## [0.34.5] - 2026-12-09

### Melhorado
- Exibe uma prévia do cartão de produto com nome, apresentação, categoria, ícone, cor, estoque, preço e imagem selecionados.
- Adiciona “Editar com Órbita” aos campos já preenchidos; a ação encerra e limpa a fala anterior, seleciona somente o campo e apresenta um exemplo de comando de criação ou alteração conforme o produto.
- Melhora a amostra de cor em todos os formulários: o seletor fica visível, mostra a cor em uma área ampla e exibe seu código hexadecimal.
- Permite que a fala de edição reconheça comandos como “Alterar nome do produto...” e “Criar campo nome do produto...”.

## [0.34.4] - 2026-12-09

### Corrigido
- Ao aceitar uma sugestão, mantém as demais e limpa apenas a transcrição/conversa; “Nova tentativa de fala” também preserva sugestões e campos selecionados.
- Permite selecionar vários campos para voz, alternar a seleção individual e restringir as sugestões aos campos selecionados.
- Reposiciona o controle do microfone, orientações e exemplo antes da lista de campos pendentes e explica como usar a seleção.
- Exibe “Incluir arquivados na lista” somente quando já existem produtos.

## [0.34.3] - 2026-12-09

### Corrigido
- Ao aceitar uma sugestão de voz, aplica somente o campo escolhido e limpa a transcrição e as sugestões daquela tentativa, preparando o Orbit para uma nova fala.
- Quando o usuário seleciona um campo para falar, limita o resultado àquele campo; se a fala corresponder a outro, explica a divergência sem criar sugestões para os demais campos.

## [0.34.2] - 2026-12-09

### Corrigido
- Converte “estoque mínimo de 3 x fardo/caixa” em unidades-base, usando o fator confirmado do formulário ou uma sugestão pendente de quantidade por embalagem; quando usa uma sugestão pendente, informa a dependência para revisão.
- O bloqueio de salvamento explica quais campos obrigatórios ainda faltam e direciona o usuário ao primeiro deles.

### Melhorado
- Mantém campos vazios ocultos até o cliente selecioná-los na lista de pendências; campos preenchidos voltam a aparecer normalmente.
- Adiciona “Falar este campo” para direcionar o Orbit por áudio e mantém “Preencher manualmente” para abrir e focar o campo escolhido.
- Mostra as pendências obrigatórias primeiro e recolhe campos opcionais/complementares, sem esconder a possibilidade de preenchê-los.

## [0.34.1] - 2026-12-09

### Corrigido
- Mantém o aviso de campos pendentes visível até que o valor seja aplicado ou digitado no formulário; uma sugestão aguardando confirmação não oculta mais a pendência.
- Separa os campos obrigatórios dos opcionais, oferece acesso direto para preenchimento manual e mantém a orientação junto ao botão do microfone.
- Preserva o campo selecionado ao clicar em Ativar Orbit, para que a fala continue vinculada ao campo pretendido.
- Distingue sugestões iguais ao valor atual, divergentes, novas, salvas e alteradas durante a edição com cores e rótulos próprios.
- Evita repetir uma sugestão por campo e reavalia uma sugestão aceita quando a nova fala traz outro valor.

### Adicionado
- Permite editar o texto de uma sugestão antes de aceitá-la e limpar o valor do campo diretamente no card para falar ou preencher novamente.
- Ao editar um produto existente, identifica o valor salvo e sinaliza separadamente as alterações ainda não salvas.

## [0.34.0] - 2026-12-09

### Corrigido
- Reiniciar a escuta inicia uma transcrição nova e limpa o texto anterior, mantendo as sugestões ainda pendentes.
- Distingue a categoria ampla do produto da família/marca; impede que “Bebidas” seja sugerido como família e mostra orientação para cada campo vazio.

### Adicionado
- Sugere ícone e cor de cartão conforme a categoria reconhecida ou os dados de um produto encontrado.
- Inclui ícones padrão para bebidas/drinks, balas/doces, cigarros, embalagem, outros e vinho; o proprietário pode criar e remover ícones personalizados.
- Pesquisa produtos e imagens do Open Food Facts por descrição ou nome completo, com miniatura 64×64 e navegação anterior/próxima. Ao escolher um resultado, o Orbit propõe dados vazios para revisão antes de aceitar.
- Importa a imagem selecionada para o armazenamento do estabelecimento e mantém a atribuição à fonte no card do produto.

### Observação
- A pesquisa programática do Google não aceita novos clientes; a alternativa implementada usa o catálogo Open Food Facts, sujeito a limites de consulta e licença CC BY-SA. A geração de imagens por IA continua aguardando a configuração de provedor e chave no servidor.

## [0.33.0] - 2026-12-09

### Corrigido
- Mantém o Orbit no topo do formulário e destaca todos os campos ainda vazios, sem repetir nomes, com uma orientação curta para cada campo.
- Corrige a separação por voz entre categoria, preço de venda, custo de compra, descrição, nome na nota e código de barras.
- Garante que o botão de parar encerre a captura do microfone mesmo se o navegador não disparar o evento de finalização.
- Exibe uma única mensagem quando a lista de produtos estiver vazia e adiciona busca por voz com confirmação antes de aplicar o filtro.

### Adicionado
- Permite anexar uma imagem antes de salvar o produto e pesquisar imagens online usando a descrição preenchida.
- Salva o identificador da imagem junto com os dados do produto. A geração por IA continua aguardando a configuração de provedor e chave no servidor.

## [0.32.2] - 2026-12-09

### Corrigido
- Reconhece o tipo de embalagem quando o usuário responde com o nome do campo e seu valor, como “ainda falta informar tipo de embalagem: caixa”.
- Aceita também respostas diretas como “caixa” para sugerir o campo de embalagem.
- Dá uma orientação específica quando a fala não informa o valor, incluindo exemplos para tipo e quantidade por embalagem.

## [0.32.1] - 2026-12-09

### Corrigido
- Mantém as sugestões e a transcrição ao pausar e reativar o Orbit; adiciona uma ação “Nova fala” para reiniciar a escuta sem apagar as propostas existentes.
- Consolida as propostas em uma única sugestão por campo, com ações para aceitar ou recusar.
- Destaca os campos obrigatórios ainda ausentes para orientar a próxima fala.
- Remove a expressão “nome do produto” do conteúdo sugerido e evita sugerir a família do produto como duplicata automática do nome.

## [0.32.0] - 2026-12-09

### Corrigido
- O Orbit agora propõe valores para cada campo do cadastro de produtos; a pessoa aceita cada sugestão antes de qualquer alteração no formulário.
- A fala dirigida a outro campo é identificada e apresentada com o campo correspondente. Falas não compreendidas geram orientação sem preencher o campo Nome.
- Reconhece tipo/nome de embalagem e quantidade por embalagem em frases como “tipo de embalagem caixa”, “unidade por embalagem 12” e “12 unidades por embalagem”.
- Calcula estoque mínimo em unidades-base quando a embalagem e seu fator foram identificados, mantendo a confirmação manual.

### Observação
- Esta rodada cobre o cadastro de produtos do segmento Distribuidora. A ação de voz já existente em Vendas continua exigindo clique explícito em “Aplicar ao rascunho”; os demais módulos serão adaptados após validar este padrão.

## [0.31.0] - 2026-12-09

### Adicionado
- Direciona fala para o campo de texto selecionado enquanto o Orbit escuta, preserva a transcrição reconhecida e oferece uma sugestão opcional de formatação.
- Insere texto no ponto do cursor, converte fala em valores numéricos quando o campo exige e respeita os limites de caracteres.



## [0.30.1] - 2026-12-09

### Ajustado
- Inclui confirmação explícita do produto interpretado e bloqueia a confirmação enquanto o Orbit ainda está escutando.



## [0.30.0] - 2026-12-09

### Adicionado
- Mantém a escuta do Orbit ativa até o usuário parar, transcreve a fala continuamente e preenche os campos identificados no cadastro de produtos.
- Interpreta nome, categoria, apresentação, unidade-base, preço, custo, quantidade por embalagem e estoque mínimo; converte estoque de pacotes para unidades-base e mostra campos ausentes e interpretações para revisão.

### Segurança e limites
- O ditado usa a API de reconhecimento do navegador; não autentica o vendedor, não grava perfil de voz e não salva o produto sem confirmação.
- O reconhecimento contínuo e o preenchimento são uma prévia por regras. A conversa com IA e a validação segura de identidade permanecem sinalizadas como em implementação.

## [0.29.1] - 2026-12-09

### Corrigido
- Corrige a estrutura JSX do fluxo de ditado e inclusão de itens no rascunho de venda.

## [0.29.0] - 2026-12-09

### Adicionado
- Identidade visual de produto com ícone, cor, família e tamanho; catálogo em cartões com filtro por categoria e apresentação para diferenciar SKUs e estoques.
- Ditado opcional em português para preencher dados de produto e rascunhos de venda, sempre com revisão e confirmação manual.

### Corrigido
- Persiste os metadados do produto no backend Firebase em vez de descartar categoria, descrição, código de barras e identificação visual.

### Pendente
- Geração de fotos e conversa com IA ficam anotadas na interface como recursos em implementação para teste; o provedor será configurado depois, sem chamadas ou cobrança nesta versão.
- Reconhecimento seguro do vendedor, com proteção contra imitação/reprodução, está em implementação; a prévia de voz apenas dita e preenche rascunhos revisáveis.

## [0.28.0] - 2026-12-09

### Adicionado
- Inclui seleção de perfis de representante comercial e desenvolvedor no cadastro de sócios, com link direto para cada perfil a partir da consulta de planos.
- Registra por padrão a adesão ao modelo financeiro Órbita; permite optar por colaboração independente e exibe a lista de opt-outs na administração da plataforma.
- Permite atualizar os perfis e a preferência financeira depois do cadastro.

### Corrigido
- Mantém a mesma ordem de Hooks do React no PartnerPortal durante login e carregamento do perfil.

### Observações
- O opt-out registra a preferência, não altera cobrança automaticamente. O custo de consumo depende da configuração de uso da plataforma.
- A bonificação anual, comissões e repasses ainda não são calculados ou enviados automaticamente.

## [0.27.0] - 2026-12-09

### Adicionado
- Permite que sócios publiquem perfil de vendedor, escolham atendimento por WhatsApp, mensagens no Órbita e notificações push, e acompanhem consultas comerciais numa caixa de entrada.
- Acrescenta a consulta de valor na página de planos e mantém a simulação atual como estimativa; o representante pode registrar uma proposta mensal personalizada e conversar com o cliente no sistema.
- Registra a divisão comercial padrão de 50% para parceiros, 20% de reserva para bonificação e 30% de operação, com partilha configurável da parcela do parceiro; oferece também o modelo direto para desenvolvedor, sujeito a perfil ativo e custos de uso pagos pelo cliente.

### Observações
- O painel registra propostas e percentuais, mas não calcula comissão de forma financeira nem efetua pagamentos.
- A consulta interna exige uma conta Órbita autenticada. O WhatsApp pode ser usado sem entrar na conta.

## [Unreleased] - 2026-12-09

### Qualidade
- Corrige avisos no-unused-vars e diagnósticos React Hooks no código do frontend.
- Relatório ESLint executado no ambiente local em 08/12: 266 arquivos analisados, 0 erros e 0 avisos. A suíte geral de quality:report e Sonar não são declarados concluídos por esse resultado.

### Documentação
- Atualiza README, inventário do produto, índice documental e fluxo de autenticação; registra a divergência entre custom claim platformAdmin e o helper de autorização atualmente usado.

## [0.26.8] - 2026-12-07

### Corrigido
- Corrige os erros bloqueantes do ESLint e sincroniza a versão reportada pelo gerador de relatórios de qualidade.

## [0.26.7] - 2026-12-07

### Corrigido
- Ajusta o atalho/indicador de suporte para isolar o estado por usuário e manter o acesso ao suporte conforme a sessão.

## [0.26.6] - 2026-12-07

### Corrigido
- Adiciona inicialização segura dos emuladores no Windows e limpeza de emuladores Firebase órfãos reconhecidos pelo processo.
- Ajusta a identificação de host usada pelos emuladores locais.

## [0.26.5] - 2026-12-07

### Corrigido
- Permite que o administrador da plataforma chegue ao painel sem criar uma empresa.
- Fecha o painel de notificações ao clicar fora dele.

## [0.26.4] - 2026-12-07

### Ajustado
- Simplifica o primeiro acesso do administrador da plataforma, direcionando-o ao painel administrativo sem exigir cadastro empresarial.

## [0.26.3] - 2026-12-07

### Adicionado
- Organiza notificações da plataforma e chamados de suporte na navegação e nos controles do usuário.
- Isola lista/estado de chamados por conta autenticada.

## [0.26.2] - 2026-12-07

### Corrigido
- Aplica o conjunto de módulos operacionais correspondente ao tipo de organização ao selecionar Transporte coletivo, em vez de usar um conjunto fixo.

## [0.26.1] - 2026-12-07

### Corrigido
- Aceita a combinação completa de módulos ativos ao cadastrar empresas com vários segmentos.
- Registra falhas tratadas pelas operações Firebase e mantém um atalho flutuante de suporte, inclusive antes do primeiro estabelecimento.
- Permite abrir chamado manual com descrição quando nenhum log técnico foi capturado.

## [0.25.8] - 2026-12-07

### Segurança
- Atualiza a dependência transitiva node-forge para 1.4.4 por override, mantendo o SonarScanner v5 e corrigindo o alerta GHSA-w73w-hhm4-q25p.

## [0.25.7] - 2026-12-07

### Corrigido
- Corrige a execução do ESLint no relatório local em Windows quando o caminho do projeto contém espaços.


## [0.25.6] - 2026-12-07

### Corrigido
- Carrega os funcionários do transporte na tela Equipe quando o módulo `transport_staff` está habilitado.
- Normaliza listas retornadas pelas APIs de transporte e evita que uma resposta incompleta derrube a tela.
- Identifica no console qual página falhou ao renderizar e adiciona rótulos da navegação de transporte.
- Explicita extensões JSX nos imports dinâmicos das páginas para facilitar a resolução do Vite.


## [0.24.9] - 2026-12-05

### Segurança
- Atualiza `websocket-driver` de 0.8.2 para 0.8.3 nos lockfiles da aplicação e das Functions, corrigindo duas vulnerabilidades altas de negação de serviço.
- Mantém as versões corrigidas centralizadas via overrides para impedir que dependências transitivas tragam novamente as versões vulneráveis.
- Atualiza `minimatch` de 11.0.8 para 11.0.10 nas Functions, eliminando também um alerta de baixa severidade encontrado na auditoria do lockfile.
- Atualiza o teste do catálogo: Barbearia permanece selecionável e Clínica continua bloqueada enquanto está em desenvolvimento.


## [0.24.8] - 2026-12-05

### Corrigido
- Implementa acesso GitHub limitado à branch pessoal com rulesets que bloqueiam criação, edição e exclusão de outras branches.
- Protege `main` com pull request, revisão do code owner e nova aprovação após o último push; gravação ampla não permite ignorar essa proteção.
- Só envia convite após regras configuradas; informa incompatibilidade de plano e falta de permissão do token.
- Adiciona testes de política e documenta os requisitos do GitHub Pro e os cuidados ao usar token real no emulador.


## [0.24.3] - 2026-12-04

### Ajustado
- Explica no guia DEV que `gh` é o GitHub CLI, diferente de `git`, e que a autenticação precisa ocorrer antes de configurar o Git.
- Inclui verificação `gh --version`, orientação para reabrir o terminal após instalação e alternativa de autenticação com Git Credential Manager.


## [0.24.2] - 2026-12-04

### Adicionado
- Inclui no perfil DEV do sócio um guia pós-aprovação com pendências do convite GitHub, pré-requisitos e instalação para Windows, macOS e Linux.
- Gera os comandos com a branch pessoal do desenvolvedor para autenticar, clonar, atualizar, instalar dependências e iniciar o modo emulador em dois terminais.
- Identifica quando a aprovação é apenas simulada e informa que ela não libera clone nem cria branch no GitHub.


## [0.24.1] - 2026-12-04

### Corrigido
- A aprovação cria a branch pessoal sem sobrescrever uma existente e, quando o administrador escolhe escrita ampla, envia convite real ao repositório pela API do GitHub.
- Exibe no perfil e na administração o status confirmado, simulado, convite pendente ou revogado; permite sincronizar novamente um perfil já aprovado.
- A desativação remove o convite ou o acesso GitHub real antes de encerrar o perfil.
- Impede aprovar escopo limitado a branch enquanto não houver mecanismo compatível para impor essa restrição.

### Observação
- Sem secret GitHub no emulador, a aprovação é apenas simulada. Convites reais exigem configurar GITHUB_DEVELOPER_ADMIN_TOKEN; escrita ampla também concede leitura do repositório privado.


## [0.24.0] - 2026-12-04

### Adicionado
- Permite ao administrador escolher na aprovação DEV entre escrita limitada à branch pessoal (opção padrão) ou escrita ampla no repositório.
- Registra a política escolhida; a exigência de PR para main e revisão administrativa só fica efetiva quando as proteções correspondentes forem configuradas no GitHub.
- Explicita quando a aprovação é apenas do perfil Órbita e quando o acesso GitHub ainda depende de integração e regras do repositório.


## [0.23.2] - 2026-12-04

### Ajustado
- Exibe a versão atual com link para Atualizações no rodapé da navegação do perfil de sócio, abaixo de Encerrar sessão.


## [0.23.1] - 2026-12-04

### Corrigido
- Encaminha a seção Desenvolvedores do administrador ao painel de solicitações, aprovação e rejeição.
- Traduz o título e o subtítulo da nova seção administrativa.
- Corrige o padrão HTML do usuário GitHub para aceitar hífen em navegadores que validam expressões com o modo Unicode.

## [0.23.0] - 2026-12-04

### Adicionado
- Cria a área de Desenvolvimento Órbita para sócios, com vínculo GitHub simulado apenas no emulador, solicitação pendente, aprovação administrativa e opção de desativação pelo próprio desenvolvedor.
- Inclui no painel da plataforma a análise de solicitações e a gestão de desenvolvedores ativos.
- Exibe desenvolvedores ativos na página de atualizações e permite que perfis DEV ativos consultem detalhes de commits privados dentro do Órbita.

### Observação
- A integração GitHub real e a criação/concessão de acesso a branches dependem da configuração OAuth/GitHub App. A branch exibida no perfil é uma referência; não é criada nem compartilhada automaticamente.


## [0.22.5] - 2026-12-03

### Corrigido
- Evita erro em Nova venda quando Produtos ou Vendas ainda não foram carregados.
- Permite vender serviços da barbearia usando os nomes e valores salvos no catálogo, com validação do preço no backend.
- Registra pagamentos, baixa de estoque para produtos e lembretes de retorno após vendas de serviços.
- Encaminha o proprietário ao cadastro de serviços quando não há valores prontos para venda.
- Exibe os segmentos ativos do estabelecimento acima do menu lateral.

## [0.22.4] - 2026-12-03

### Corrigido
- Mantém o formulário de login antes da apresentação em telas menores nos acessos de cliente e sócios/parceiros.
- Mantém a apresentação antes do formulário em telas grandes.

## [0.22.3] - 2026-12-03

### Ajustado
- Alinha os nomes de Serviços e Cartão de fidelidade no menu e na configuração da barbearia.
- Apresenta os dois módulos lado a lado como opções independentes nos fluxos de criação e edição.
- Deixa Serviços e Cartão de fidelidade desativados por padrão para novas barbearias, mantendo as escolhas existentes ao editar empresas.

## [0.22.2] - 2026-12-03

### Corrigido
- Isola regras, registro de visitas e resgates de fidelidade em uma página e componente próprios.
- Remove o registro automático de fidelidade da operação de Serviços; somente a página de Fidelidade altera cartões.
- Mantém a criação de nova venda segura quando Produtos, Clientes, vendas ou extrato não estão carregados.

## [0.22.1] - 2026-12-03

### Corrigido
- Carrega as vendas ao abrir a tela de Vendas e trata listas ausentes no resumo da conta.
- Explicita nas configurações que Serviços e Fidelidade são módulos independentes, cada um com sua própria página.

## [0.22.0] - 2026-12-03

### Adicionado
- Separa as páginas de Serviços e Fidelidade e mantém a ativação de cada módulo independente nas configurações.
- Permite registrar visitas do cartão de fidelidade quando Serviços está desativado.

### Corrigido
- Coloca o formulário antes das informações de apresentação nos logins do cliente e do sócio em telas estreitas.
- Permite digitar preços com teclado decimal, excluir serviços e identifica os preços iniciais pendentes.
- Evita erro ao iniciar uma venda quando o estabelecimento ainda não tem produtos ou clientes carregados.

## [0.21.1] - 2026-12-03

### Corrigido
- Evita falha no relatório quando o estabelecimento ainda não possui produtos cadastrados.
- Inclui atendimentos e agendamentos habilitados nos dados dos relatórios da barbearia.

## [0.21.0] - 2026-12-02

### Adicionado
- Habilita Barbearia como segmento configurável, com serviços, clientes, vendas, financeiro, relatórios, site e fidelidade sugeridos.
- Permite ativar equipe, produtos, estoque, fornecedores e agendamentos conforme a rotina do estabelecimento.
- Adiciona cadastro de cortes, barba, combos e preços, registro de atendimentos, cartão eletrônico por visitas, recompensas e lista de retornos com contato iniciado pelo barbeiro no WhatsApp.
- Exibe o menu público de serviços e valores no site da barbearia; as publicações e fotos continuam opcionais e personalizáveis nas configurações do site.
- Inclui serviços, agenda e fidelidade no catálogo e simulador de planos para parceiros.

## [0.20.29] - 2026-12-02

### Corrigido
- Executa a inicialização do bootstrap em função assíncrona, evitando top-level await incompatível com o alvo do build do Vite.


## [0.20.28] - 2026-12-02

### Corrigido
- Carrega o bootstrap pelo pipeline de módulos do Vite para garantir que o build de produção sirva JavaScript compilado, evitando resposta JSX com MIME incompatível.
- Mantém a limpeza de service workers locais antigos antes de iniciar o aplicativo.

## [0.20.27] - 2026-12-02

### Corrigido
- Encerra as validações e assinaturas do workspace ao sair da conta ou desmontar o painel, evitando chamadas autenticadas com sessão encerrada.
- Bloqueia leituras e validações do workspace sem usuário autenticado, inclusive quando uma leitura de cache termina depois do logout.

## [0.20.26] - 2026-12-02

### Corrigido
- Mantém a assinatura de vendas em cache após abrir Vendas, evitando reconectar o listener ao sair e voltar durante a mesma sessão.
- Mantém o splash até carregar as configurações iniciais do estabelecimento e do menu, mostrando o aplicativo assim que os dados em cache ficam prontos.
- Desativa o service worker no modo Firebase Emulator e limpa registros locais antigos antes de carregar os módulos do Vite.

## [0.20.25] - 2026-12-02

### Corrigido
- Mantém a configuração do estabelecimento disponível durante o carregamento de uma página sem cache, evitando que o menu desapareça e que a página ativa seja desmontada.

## [0.20.24] - 2026-12-02

### Corrigido
- Remove a recarga forçada do navegador ao limpar service workers antigos no desenvolvimento local, evitando recriar a navegação/menu ao entrar e alternar entre telas.

## [0.20.23] - 2026-12-02

### Corrigido
- Prepara a limpeza de service workers antigos antes de carregar o módulo de entrada no desenvolvimento local.
- Mantém em memória páginas já visitadas, incluindo formulários e posição de rolagem, ao alternar telas dentro do mesmo estabelecimento e sessão.

## [0.20.22] - 2026-12-02

### Corrigido
- Isola falhas ao carregar páginas internas para manter o menu e o cabeçalho disponíveis.

## [0.20.21] - 2026-12-02

### Corrigido
- Evita cabeçalhos duplicados nas telas de login e cadastro do cliente: o layout de autenticação mantém sua navegação própria sem renderizar também a navegação do site institucional.


## [0.20.20] - 2026-12-02

### Corrigido
- Preserva a página, o menu e os dados em memória ao sair e entrar novamente com a mesma conta.
- Mantém o contexto da página durante atualizações em segundo plano e faz o botão Atualizar validar revisões sem apagar o cache local.
- Reaproveita por cinco minutos o status da conexão Instagram ao reabrir Site da loja e evita consultas automáticas repetidas ao recuperar foco.
- Recarrega uma vez o ambiente local quando remove um service worker antigo que poderia responder HTML no lugar de módulos JavaScript.


## [0.20.19] - 2026-12-02

### Revertido
- Restaura o comportamento de cache e navegação da versão 0.20.17 após o aumento de requisições e o splash continuar piscando na 0.20.18.


## [0.20.18] - 2026-12-02

### Corrigido
- Reaproveita a página e as associações já carregadas quando a mesma conta entra novamente, sem mostrar o splash se o contexto está em cache.
- Atualiza as associações em segundo plano e mantém os caches separados por UID.
- Reforça a limpeza de service workers antigos no modo local e renova o cache do shell para descartar scripts obsoletos.


## [0.20.17] - 2026-12-02

### Melhorado
- Mantém o cache IndexedDB de cada usuário entre logout e novo login, sem misturar contas.
- Salva logos, imagens e anexos consultados em cache local limitado, reduzindo novas leituras do Firebase Storage.
- Solicita persistência do armazenamento sob ação do usuário e avisa quando o espaço local está baixo; o app segue funcionando sem gravar novos itens no cache.


## [0.20.16] - 2026-12-02

### Corrigido
- Mantém o shell do workspace visível ao trocar de página e mostra o carregamento somente na área dinâmica.
- Evita falha no relatório financeiro quando vendas ou lançamentos ainda não foram carregados.
- Limpa todos os caches locais de service worker no modo de desenvolvimento para evitar scripts antigos ou respostas HTML servidas como módulos.


## [0.20.15] - 2026-12-02

### Melhorado
- Preserva em memória os dados já carregados por página e busca somente o contexto ativo.
- Exibe a hora da última atualização do contexto e alerta após 30 segundos sem conseguir verificá-lo; tenta novamente em intervalos de 30 segundos durante falhas.
- Mantém o botão Voltar nos submódulos e remove o histórico em pilha da navegação principal.


## [0.20.14] - 2026-12-02

### Corrigido
- Evita falha em Contatos quando listas de clientes, fornecedores ou dados auxiliares ainda estão sendo carregados.


## [0.20.13] - 2026-12-02

### Corrigido
- Evita erro de renderização quando as configurações da empresa ainda não chegaram do cache ou do Firebase.

## [0.20.12] - 2026-12-02

### Melhorado
- Dados de cada workspace ficam persistidos localmente por usuário, empresa e página; uma verificação leve a cada cinco minutos busca o conteúdo da página somente quando a revisão muda.
- Vendas em Vendas e Relatórios sincronizam em tempo real pelo Firestore persistente; a visão geral acompanha apenas as oito vendas mais recentes.
- A lista de empresas reaproveita o cache local entre sessões e valida sua revisão com uma consulta pequena.

## [0.20.11] - 2026-12-02

### Corrigido
- Empresas e filiais reutiliza o cache recente ao abrir a página, iniciar edição ou exibir o cadastro; as alterações continuam atualizando a lista após serem salvas.

## [0.20.10] - 2026-12-02

### Melhorado
- O workspace busca somente as coleções necessárias à página ativa; áreas de backup carregam os dados completos apenas quando abertas.
- Adicionado cache em memória por usuário, empresa e página, com validade curta e invalidação após gravações e atualização manual.
- Reduzidas chamadas repetidas em Empresas e filiais, Qualidade e preços do módulo Uso.
- Adicionado indicador de conexão: verde após verificação recente, amarelo quando a conexão não pôde ser confirmada e vermelho quando o navegador informa ausência de rede.

## [0.20.9] - 2026-12-02

### Corrigido
- O módulo Qualidade deixa de ser habilitado automaticamente em todas as empresas; ele só aparece na navegação quando selecionado nas configurações da empresa.
- A rota da página de Qualidade permanece protegida pelo estado de módulos do workspace, e a Cloud Function continua validando a habilitação no servidor.


## [0.20.8] - 2026-12-02

### Corrigido
- Reduz o limite padrão de instâncias paralelas das Cloud Functions de 10 para 2 e alinha os limites específicos de Instagram, notificações e histórico de atualizações para reduzir picos na cota regional de CPU do Cloud Run.
- Documenta o uso do Firebase Emulator Suite com o projeto `demo-orbita-local`, evitando chamadas de desenvolvimento ao projeto de produção.

## [0.20.7] - 2026-12-02

### Corrigido
- Declara o shim da `DOMException` nativa como dependência direta e o referencia no `fetch-blob`, evitando que `npm ls` classifique o override local como inválido.

## [0.20.6] - 2026-12-02

### Corrigido
- Remove o aviso de depreciação do `node-domexception` no ambiente Node.js 22 das Cloud Functions usando a API DOMException nativa, preservando o módulo CommonJS esperado pela dependência.

## [0.20.5] - 2026-12-02

### Segurança
- Atualiza `glob` para 14.0.6 e `minimatch` para 11.0.8, com a dependência `@isaacs/nonrecursive-glob-match` alinhada, corrigindo os alertas moderado e alto do `npm audit` nas Cloud Functions.

## [0.20.4] - 2026-12-02

### Corrigido
- Alinha `websocket-extensions` em 0.3.0 no lockfile das Cloud Functions para atender à versão corrigida de `websocket-driver` e permitir `npm ci`.

## [0.20.3] - 2026-12-02

### Segurança
- Atualiza as dependências transitivas `websocket-driver` para 0.8.2 e `fast-xml-parser` para 5.12.1, corrigindo vulnerabilidades apontadas na instalação das Cloud Functions.

## [0.20.2] - 2026-12-02

### Corrigido
- Corrige a classificação dos perfis usados no registro de notificações para consultar o índice de empresas do usuário, sem depender de uma consulta de grupo de membros que pode falhar por falta de índice.
- Registra detalhes técnicos sem token ou dados sensíveis quando a Cloud Function falha ao registrar um dispositivo.

## [0.20.1] - 2026-12-02

### Corrigido
- Invalida o cache antigo do service worker e impede que respostas HTML do fallback da SPA sejam armazenadas como arquivos JavaScript, CSS ou mídia.
- Configura a revalidação do HTML e do service worker e o cache imutável dos assets versionados no Render e no Netlify.

## [0.20.0] - 2026-12-02

### Adicionado
- Facilita a troca entre os perfis de cliente Órbita e sócio, indicando acesso existente ou início de uso conforme o cadastro.
- Exibe uma tela de carregamento animada durante a identificação da sessão, das empresas e do perfil de sócio; usa a logo da empresa quando já está disponível.

### Corrigido
- Evita mostrar por instantes o primeiro acesso enquanto as associações do usuário ou o cadastro de sócio ainda estão sendo consultados.

## [0.19.1] - 2026-12-02

### Corrigido
- Corrige a composição JSX da tela Empresas e filiais para que o build de produção seja concluído.

## [0.19.0] - 2026-12-02

### Alterado
- Separa a aparência e acessibilidade da empresa em uma página própria no perfil de cliente.
- Reorganiza Empresas e filiais: o formulário de cadastro fica antes da lista, e a edição oculta a lista até voltar.

## [0.18.9] - 2026-12-02

### Segurança
- Atualiza `fast-xml-parser` de 5.12.0 para 5.12.1 e alinha suas dependências transitivas, corrigindo a vulnerabilidade moderada de ReDoS apontada pelo `npm audit`.

## [0.18.8] - 2026-12-02

### Corrigido
- Preserva o acesso à área de cliente quando o login é iniciado como cliente, mesmo que a conta também esteja cadastrada como sócia; o redirecionamento automático para o portal de sócios fica restrito à entrada pela página inicial.

## [0.18.7] - 2026-12-02

### Corrigido
- Exibe a data e o horário da PR mais recente integrada à `main` no formato `dd/MM/aaaa HH:mm`, no fuso de Brasília.

## [0.18.6] - 2026-12-01

### Segurança
- Atualiza `websocket-driver` para 0.8.2, corrigindo a vulnerabilidade crítica identificada por `npm audit` na dependência transitiva do Firebase Realtime Database.

## [0.18.5] - 2026-12-01

### Alterado
- Exibe a versão como “latest” com o horário da PR mais recente integrada à main, no fuso de Brasília.

## [0.18.4] - 2026-12-01

### Corrigido
- Corrige metadados inconsistentes de dependências Firebase e do React Refresh no lockfile, removendo avisos ERESOLVE durante o npm ci sem alterar as dependências diretas.

## [0.18.3] - 2026-12-01

### Corrigido
- Amplia a página de atualizações para acompanhar a largura padrão das demais telas em computadores.

## [0.18.2] - 2026-12-01

### Adicionado
- Inclui a visão Todos para combinar PRs integradas à main e commits em uma linha do tempo única, com quantitativos por filtro.

## [0.18.1] - 2026-12-01

### Corrigido
- Adiciona fallback para manter o histórico de commits visível quando a função publicada ainda não retorna PRs.
- Orienta a atualização da função para habilitar a consulta de PRs integradas à main.

## [0.18.0] - 2026-12-01

### Adicionado
- Separadas as entregas de PRs integradas à `main` do histórico técnico de commits, com filtros por visão e indicadores quantitativos.
- Adicionado crédito público opcional e explícito para contribuidores no modelo de pull request; contribuições sem autorização usam identificação genérica.
- Incluída na home a entrada do ecossistema Órbita para clientes, sócios comerciais e pessoas interessadas em aprender e contribuir com desenvolvimento.
- A função de histórico passou a consultar PRs integradas e commits por páginas, com cache separado por página.

## 0.17.1

- Corrige a página de atualizações para consultar o histórico do repositório privado por uma Cloud Function autenticada, sem expor o token do GitHub no navegador.
- Armazena em cache as páginas de commits na função e exibe mensagens claras quando o token está ausente ou sem permissão de leitura.


## 0.17.0

- Adiciona uma página pública de atualizações baseada no histórico de commits da branch `main`, agrupada por mês e dia, com horário de Brasília, descrições e identificação automática dos segmentos alterados.
- Destaca a versão atual com o rótulo `latest`, permite carregar períodos anteriores e inclui acesso às Releases e aos commits no GitHub.
- Torna a versão exibida no site e nos perfis autenticados um link para o histórico público.


## 0.16.0

- Unifica a página administrativa de planos com o simulador público por segmento, departamento, módulo, página e componente.
- Permite à administração configurar os valores mensais por página e por componente; a página pública e os orçamentos passam a usar os mesmos valores salvos.
- Mantém R$ 1,00 por página e R$ 0,01 por componente como valores iniciais, com itens obrigatórios preservados na simulação.


## 0.15.13

- Corrige a navegação do administrador da plataforma importando explicitamente o componente `Fragment`, evitando a falha `React is not defined` ao renderizar o sidebar.

## 0.15.12

- Ajusta os filtros da central de suporte para acompanhar o tema escuro.
- Organiza a navegação do administrador da plataforma em páginas separadas para estabelecimentos, sugestões, planos, cobrança, consumo, pagamentos e notificações, mantendo Empresas e filiais acessível.
- Identifica a área administrativa no seletor lateral e abre sua visão geral após o login do operador.

## 0.15.11

- Simplifica a consulta de status de notificações durante o login, removendo leituras de papéis e filtros compostos que não são necessários para carregar as preferências.
- Registra detalhes técnicos não sensíveis no log da Cloud Function para facilitar o diagnóstico de falhas futuras.

## 0.15.10

- Adiciona os índices do Firestore usados pela consulta de papéis dos usuários e pelo status dos dispositivos de notificação, corrigindo o erro interno ao carregar as preferências após o login.

## 0.15.9

- Corrige a configuração de CORS do Firebase Storage para permitir os endereços locais do Vite usados no desenvolvimento e na prévia.
- Fixa a Cloud Function `paymentAdministration` na região `southamerica-east1`, alinhada às funções em São Paulo.
- Atualiza a versão exibida no site público e na área autenticada.


## 0.10.4

- Corrige os links da vitrine pública para manter a rota da corretora no hash da aplicação ao navegar entre Imóveis, Notícias, Contato e demais seções.
- Rola até a seção selecionada sem transformar a URL em uma rota de servidor independente.
- Adiciona testes para a geração dos links internos e validação de rota/seção.

## 0.10.3

- Corrige a navegação da vitrine pública para manter a página da corretora ativa ao acessar as seções Imóveis, Notícias e Contato e localização pelos links internos.
- Mantém a compatibilidade com endereços antigos que utilizam a rota da vitrine no hash e adiciona testes automatizados para os cenários de navegação.

## 0.10.2

- Consolida o módulo financeiro (despesas, atalhos de custos, fornecedores, classificação e histórico) com a gestão imobiliária e a vitrine pública.
- Inclui a criação de fornecedores em modal com retorno do identificador pela Cloud Function, além das correções de mapa, wizard e mensagem de interesse no WhatsApp.
- Adiciona a cobertura automatizada combinada e alinha a versão do aplicativo para 0.10.2.

## 0.10.1

- Organiza o cadastro de fornecedores em modal, com chamada de primeiro cadastro quando ainda não existem fornecedores.
- Retorna o identificador do fornecedor criado pela Cloud Function para permitir vinculá-lo imediatamente ao lançamento.

## 0.10.0

- Reorganiza o lançamento de despesas com atalhos para custos comuns, preenchendo descrição e classificação de custos fixos ou variáveis.
- Permite cadastrar fornecedores diretamente no Financeiro e vinculá-los aos lançamentos, mantendo o vínculo e o nome do fornecedor no histórico.
- Amplia a identificação dos lançamentos com fornecedor e classificação na listagem financeira.


## 0.9.3

- Personaliza a mensagem do botão “Tenho interesse” no catálogo público de imóveis com identificação, situação comercial, finalidade, localização, valores e características disponíveis no anúncio.
- Mantém o contato geral pelo WhatsApp com a mensagem institucional e adiciona testes para conferir os dados incluídos e a ausência de informações não cadastradas.

## 0.9.2

- Corrige a finalização do wizard de captação: preço de venda/aluguel deixa de ser obrigatório para registrar o imóvel, permitindo salvar antes da avaliação comercial.
- Mantém a validação de identificação do imóvel e a autorização obrigatória quando a publicação no site é solicitada, exibindo mensagem clara e direcionando para a etapa correspondente.
- Define explicitamente o botão final como envio do formulário e adiciona testes automatizados para as regras de validação.

## 0.9.1

- Corrige a identificação do município no mapa, priorizando município/cidade sobre localidades e bairros (ex.: Jucu dentro de Vila Velha).
- Identifica a UF pelo código ISO ou pelo nome do estado, incluindo Espírito Santo → ES.
- Preserva campos não retornados pelo geocodificador e só preenche o número quando o provedor informa o número do imóvel.
- Adiciona testes automatizados para normalização de cidade, bairro, UF e número.

## 0.9.0

- Reorganiza a gestão imobiliária em áreas separadas: Carteira, Arquivados e Conteúdo do site, mantendo indicadores e filtros contextuais.
- Torna a recuperação de captações arquivadas mais evidente, com contador próprio, orientação e ação "Restaurar na carteira".
- Preserva integralmente a jornada de captação em quatro etapas, o mapa interativo, a localização por CEP/GPS, os rascunhos e o gerenciamento de fotos, documentos e contratos.
- Ajusta o endereço local do servidor Vite/HMR para IPv4, evitando divergência entre `localhost` e `127.0.0.1`.

## 0.8.0

- Adiciona salvamento de captações como rascunho, permitindo continuar depois sem concluir os campos obrigatórios.
- Inclui localização por CEP, localização atual com permissão do navegador e mapa interativo para marcar o ponto exato do imóvel.
- Destaca o envio e a visualização de fotos do imóvel, armazenadas no Firebase Storage junto aos documentos e contratos.
- Amplia o limite individual de mídias para 20 MB no aplicativo, nas validações do backend e nas regras do Firebase Storage.

## 0.7.0

- Redesenha a carteira de imóveis em cards responsivos, com indicadores, filtros por finalidade/etapa e formulário de captação aberto sob demanda.

- Transforma o cadastro de imóveis em uma jornada guiada de captação, com dados do proprietário, finalidade dinâmica (venda, locação ou ambas), avaliação, etapa da captação e conferência.
- Permite anexar fotos, documentos e contratos privados aos imóveis, com limite de 30 arquivos de até 20 MB e permissões específicas.
- Adiciona indicadores e filtros à carteira de clientes da corretora, com alertas configuráveis no navegador para contatos sem interação recente.
- Corrige o texto inicial do WhatsApp para evitar o caractere de substituição e altera a ação após o início do relacionamento para “Abrir conversa no WhatsApp”.

## 0.6.0

- Adiciona acompanhamento de clientes para os segmentos Imobiliária e Corretor(a), com etapas da carteira, histórico manual de conversas e anexos privados.
- Inclui mensagem inicial de apresentação para Vanessa Laudisse, aberta no WhatsApp por link público com o número e o texto preenchidos; o envio permanece sob confirmação da corretora.
- Restringe a carteira dos usuários com perfil Corretor aos clientes atribuídos a eles e adiciona permissões específicas para acompanhamento e anexos.

## 0.5.3

- Reorganiza Empresas e filiais: a lista de empresas gerenciadas aparece primeiro e o cadastro é aberto sob demanda por um botão.
- Centraliza a confirmação visual “Dados registrados com sucesso” após operações concluídas de gravação.
- Corrige o fluxo de edição de empresas para usar a orquestração comum de gravação e atualizar a lista após salvar.
- Oculta a política de estoque negativo quando o módulo de estoque não está habilitado.

## 0.5.2

- Segmentação de módulos por setor, com isolamento dos recursos comerciais para imobiliárias e corretores; estoque opcional para corretor e segmento Construtora com controle de estoque.
- Gestão de imóveis, permissões específicas de corretores e vitrine pública de imóveis publicados.
- Ajustes no fluxo de equipe, permissões e compatibilidade dos módulos de vales.
- Exibição da versão da Órbita no rodapé do site e na navegação autenticada.
- Saudação contextual pelo horário, identificando a pessoa conectada no cabeçalho.
- Navegação para o Programa de Parceiros inicia a página no topo, inclusive em dispositivos móveis.

## 0.4.1

- Evita exibir o cadastro de estabelecimento enquanto as associações do usuário ainda estão sendo carregadas; contas com empresa existente seguem diretamente para o painel.
- Melhora a acessibilidade e a apresentação do cadastro de condições por fornecedor na tela de Compras, com cabeçalho visual, descrição e indicador animado de expansão.

## 0.3.0 — proposta neste PR

- Restaurar backup reconhece o JSON do sistema antigo e abre a prévia de migração da empresa selecionada, sem erro genérico de formato e sem substituir configurações.


- Tela temporária local para exportar produtos/clientes/vendas do Firebase antigo com configuração web separada e sessão em memória.
- Leitura paginada, progresso e JSON do importador completo; sem gravação de documentos/regras na produção antiga.
- Mapeamento de e-mail/telefone direto e aliases de IDs antigos para preservar vínculos.


- Módulo Backup e restauração exclusivo do dono: JSON, CSV tabular e ZIP seletivo com mídias binárias, sem base64.
- Restauração validada e conferida por nome da unidade; credenciais/plano/proprietário não são restaurados, funcionários exigem nova senha.
- Exclusão ou arquivamento de produtos/clientes/fornecedores, com consulta e reativação de arquivados e histórico preservado.


- Importação por empresa centralizada em Empresas e filiais, reunindo produtos, clientes e vendas com validação integral e remapeamento de IDs.
- Exportador inclui vendas; histórico consultável sem reaplicar estoque, caixa ou dívida. Recebimentos posteriores ocorrem na conta do cliente.
- Fornecedores, equipe e credenciais de usuários não fazem parte dessa migração.


- Estoque mínimo por produto e alertas operacionais, com relatórios de inventário/reposição e vendas por mercadoria exportáveis em CSV.
- Importador local por empresa com prévia, permissões, validação integral, ID de origem e saldos iniciais de clientes sem caixa.
- Exportador somente leitura do Firestore antigo e roteiro Windows; dados reais ainda não exportados/importados.


- Catálogo Free + Básico R$ 49,90 + Profissional R$ 99,90 + Premium IA R$ 149,90 por mês, sem cobrança real.
- Planos de teste por proprietário, com capacidade de unidades/funcionários ativos validada no adaptador local e downgrades sem perda de dados.
- Financeiro gratuito com resumo visual; pagos com evolução diária/anual, filtros e tabela de dados.
- Assistente IA e reconhecimento de voz do Premium explicitamente planejados; sem coleta de voz ou execução de IA.


- Cabeçalho fixo com Voltar contextual em etapas, detalhes, contas, cadastros e módulos.
- Saudação por horário local e nome do usuário conectado, com identificador ao lado de atualizar.


- Vendas reorganizadas por tarefa: lista, nova venda guiada e detalhe sem formulários simultâneos.
- Etapas Cliente e produtos → Pagamento → Conferência, com rascunho temporário por usuário/loja e descarte confirmado.
- Recebimentos, complementos e aprovação exigem abrir a ação e conferir antes de gravar.
- Clientes com lista/cadastro/conta separados, abas de compras e movimentações, ajustes em opções secundárias.
- Situação financeira explícita: A receber ou Quitada, separada de aprovação pendente.


- Detalhe de compra acessível no extrato e em vendas; títulos distinguem movimentações e compras.
- Nova venda com cliente preenchido a partir da lista, extrato e detalhe.
- Complementos de produtos sem alterar itens anteriores; recebimentos vinculados à compra com permissões e idempotência.


- Carrinho com vários produtos, unidades/fardos e pagamentos mistos Pix, dinheiro e cartões.
- Conta do cliente com compras, pagamentos parciais, fiado, crédito, extrato e ajustes justificados.
- Recebimentos e recebíveis reconciliados sem duplicar caixa; aprovação preserva estoque e saldo.
- Preserva vendas locais antigas; importação de produção fica para etapa posterior.


- Home pública com vantagens, módulos, planos, criação de conta e entrada.
- Cadastro local de proprietário com primeira empresa Free, sem administração geral.
- Empresas e filiais com vínculo à matriz, checagem de propriedade e dados separados por unidade.
- Correção do funcionário legado sem senha: campo inicial obrigatório, estado de acesso e confirmação de salvamento.
- Configuração da senha administrativa separada do fluxo de entrada do cliente; sem senha padrão.

- Acesso local por e-mail, telefone ou username + senha; opções definidas pelo proprietário.
- Credenciais PBKDF2 com sal aleatório, senha inicial e redefinição administrativa.
- Bootstrap local do operador `lincomdistribuidora@gmail.com`, sem promoção por e-mail no frontend Firebase.
- Painel global separado da administração do estabelecimento.
- Arquivos locais no IndexedDB com escopo, tipos, limites e permissão própria.
- Migração dos cadastros da v0.2.0 sem apagar dados; antiga sessão sem senha é encerrada.
- Seletor de personas somente mediante opção explícita de depuração.
- Firebase Auth/Storage para os novos identificadores e anexos ficam para integração futura.

## 0.2.0

- Primeira versão: cadastros, estoque por embalagens, vendas com aprovação, equipe e permissões.
- Financeiro inicial, métricas parciais, modo escuro e internacionalização pt-BR.


Lançamentos antigos somente com pagamentos são aceitos como histórico sem mercadorias, com aviso. O formulário legado permite esse caso. As listas de produtos e pagamentos são preservadas; nenhum produto é inventado e saldo/caixa/estoque não são reaplicados. Registros sem itens e sem pagamento positivo continuam bloqueados. O backup nativo também preserva esses registros históricos.


Conta do cliente: compras agrupadas por ano e mês expansíveis, totais por período, pagamentos e diferença assinada (verde/vermelho), com explicação para não confundir com saldo atual. Período recente aberto, expandir/recolher todos e acesso ao detalhe preservados; apresentação móvel com valores visíveis sem rolagem horizontal. Movimentações também mostram valores e saldo com cores e sinais.


Vendas: filtro padrão no dia local vigente, escolha de um dia ou período inclusivo com data inicial/final e atalho Hoje. Busca e situação combinam com o período. Faixas incompletas/invertidas não exibem registros e mostram orientação; padrão acompanha a virada do dia.

## Evolução de catálogo, acesso e abastecimento (0.3.0 em revisão)

- Login do dono sem seletor de empresa; rota local dinâmica por loja para funcionários, slugs editáveis e únicos. Homônimas de donos diferentes preservadas, duplicatas novas na mesma conta recusadas. Arquivamento reversível de unidade com confirmação, escopo do dono e reativação sujeita ao plano.
- Busca na nova venda e sugestões sem duplicados (cinco favoritos do cliente + cinco recentes da loja).
- Catálogo paginado, busca/categoria/reposição, formulário por tarefa, descrição, nome da nota/comercial, código de barras, upload de foto por empresa e câmera quando o navegador suporta.
- Entrada manual por nota com fornecedor, fator da embalagem, conferência, estoque/custo/despesa e prevenção de duplicação. Condições por fornecedor e estimativa de reposição/custo unitário comparável.
- Relatório comercial mensal por unidade incluindo histórico, separado do caixa; custos fixos/variáveis já disponíveis.
- Fundo personalizável, mais largura no desktop e ajuste A−/A+.
- IA de imagens permanece explicitamente indisponível até integrar servidor/provedor/cotas. Não há geração/cobrança nem importação fiscal automática. Guia: docs/OPERACAO_COMERCIAL_LOCAL.md.

- Autocomplete compartilhado por teclado/texto nos cadastros extensos, com envio de ID e validação da seleção; sugestões de produtos mantidas na venda.
- Estoque atual com alerta acionável, busca, filtros, paginação e colunas ordenáveis. Zerados sem mínimo aparecem também no planejamento; arquivados ficam fora.
- Histórico de estoque recolhido por ano/mês/dia, com variação assinada e ordenação por colunas. Ordenação também no catálogo de produtos.

- Rascunhos vazios deixam de gerar aviso; rascunho com conteúdo ganha resumo e ação direta de retomar.
- Mesas/comandas habilitáveis pelo dono/gerente autorizado, com apelido, itens servidos, pagamentos identificados e conferência por operação. Fechamento exige rateio integral do restante a clientes devedores, respeitando aprovação.
- Uma venda global por mesa; estoque/caixa sem reaplicação no fechamento, parcelas na conta de cada cliente e recebimentos posteriores conciliados separadamente. Mesas acompanham backup e comandos locais usam revisão/idempotência e Web Locks quando disponível. Firebase permanece bloqueado.


- Importação do legado centralizada em Backup e restauração; atalhos removidos de Produtos, Clientes e Empresas e filiais. Exportador preservado e oculto no sidebar por padrão.
- Acesso por loja inexistente no armazenamento local explica separação de janela privada/perfis/origens, permite verificar novamente e evita pedir senha ou configuração inicial de administrador nesse destino. Login do funcionário existente no perfil original continua funcionando.

