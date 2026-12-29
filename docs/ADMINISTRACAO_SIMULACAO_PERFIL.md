# Administração, simulação e preferências — 0.81.0

## Comportamento implementado

- A claim administrativa entra no painel verde, sem escopo de tenant, mesmo com associações existentes. Menus de estabelecimentos, sugestões, desenvolvedores, transporte, planos, cobrança, consumo, pagamentos, notificações, agenda e estúdio independem de empresa.
- O seletor de simulação mostra somente vínculos de proprietário. Ao iniciar, o aplicativo usa o estabelecimento e o tema normais. Voltar à administração remove o ID efetivo de empresa. Reentrar na conta inicia na administração. A simulação não é uma conta de cliente fictícia nem altera claims; operações são reais no ambiente escolhido. Use emuladores para testes.
- Cadastro inicial em formulário único, com nome editável e sugestões de site opcionais; a organização de transporte usa o mesmo nome, sem preenchimento repetido. O tipo de cliente exige aprovação. Solicitações pendentes não são sobrescritas. Matriz de filial deve ser própria, ativa e do mesmo perfil. Configurar empresa existente não converte segmento ou tipo de cliente de transporte sem aprovação.
- Catálogo de módulos: preserva escolhas compatíveis quando segmentos mudam, permite desmarcar vales após gravação explícita (preserva padrão legado), suporte coerente para acessórios de celular, mantém acesso-base de transporte sem cobrança duplicada. O orçamento conta páginas e componentes previstos de cada módulo; não é auditoria de DOM nem fatura.
- Sócios: sidebar recolhível, busca, menu móvel, temas Preto, Branco, Azul confiança, Âmbar parceria e Violeta inovação. Paleta anterior continua até escolher outra; preferência de modo claro/escuro separada. O simulador de orçamento inclui Transcol; publicação de novos módulos no catálogo público de sócio permanece para revisão específica.
- Preferências pessoais opcionais para contas pessoais (não logins de funcionários): data de nascimento, gênero e até cinco cores. Consentimento separado; editar/excluir em Meu perfil, inclusive sócio/admin. A Function personalPreferences restringe leitura/escrita ao UID, não aceita UID no payload; deny-all existente protege a coleção userPersonalPreferences de acesso direto. Administração recebe somente agregados, grupos inferiores a cinco suprimidos, consulta limitada a 5.000 registros com aviso. Não há uso para preço, acesso, ranking ou contratação. Não é uma avaliação jurídica de LGPD; validar política de privacidade e retenção antes de produção.

## Homologação local (Windows)
1. Reiniciar emuladores sem dados de produção; entrar como operador da plataforma sem empresas. Verificar todos os menus e busca. Aprovar uma solicitação de desenvolvedor e uma de transporte.
2. Criar uma distribuidora e uma empresa de transporte (Santa Paula/Serrana de teste). Aprovar pelo menu Transporte coletivo · solicitações. Confirmar que o painel permanece verde e que o seletor se atualiza.
3. Simular cada empresa; verificar sidebar, módulos realmente ativados, tema próprio e retorno. Testar logout/login; nenhum cliente pode acessar menu global. Testar vínculo de funcionário não elegível à simulação.
4. Apagar e editar o nome, trocar segmentos, remover módulo, salvar/reabrir; orçamento deve refletir escolhas, sem incluir duas vezes o acesso-base. Testar acessórios de celulares e RH.
5. Sócio: recolher menu, busca, mobile, aplicar cada paleta, recarregar. Confirmar que o tema de uma empresa não altera a administração.
6. Perfil: cadastro sem dados, dados com consentimento, edição e exclusão, tentativa de leitura de outro UID, resumo com grupos pequenos. Testar registro por senha e Google (preferências depois do login).
7. Executar testes, i18n, build e quality:report. Esta revisão foi verificada por testes de domínio e sintaxe; teste completo de emulador e navegador ainda é necessário.

## Pendências
- Revisão visual em telas pequenas, traduções integrais dos novos textos e acessibilidade.
- A consulta de estabelecimentos da plataforma continua limitada a 500; paginação/agregação server-side é uma revisão futura.
- Validação das páginas/componentes previstos no orçamento contra processos reais; catálogo público do sócio e preços contratuais não foram alterados.
- Convenção rodoviária, arquivos Pontual/KML reais, modelos VBA, integrações Globus/Tacom/WinCeturb, apuração financeira, distribuição automática e demais pendências constam nos documentos específicos do Transcol.

## 0.88.0 — Laboratório de suporte de empresas de clientes

**Ambientes diferentes:** Minhas empresas e filiais mantém os vínculos próprios e executa operações no ambiente selecionado (em produção, operações reais). O novo card **Simular empresas de clientes por ID** é um laboratório isolado para atendimento; não muda o tenant ativo, não copia a empresa para os vínculos do administrador e não modifica os dados do cliente.

1. Entre como administrador da plataforma; acesse Minhas empresas de teste ou Estabelecimentos cadastrados. Cole o ID completo (não o nome nem o prefixo do veículo) e consulte. Também é possível preencher pelo botão junto ao estabelecimento cadastrado. A consulta por ID não depende da lista global de 500 registros.
2. Confira o nome e ID, escolha chamado aberto do proprietário ou informe o motivo para enviar uma solicitação dedicada. A solicitação cria/reabre somente um chamado de suporte real, com autor administrativo e proprietário como destinatário. Solicitações repetidas não criam duplicatas. O proprietário pode autorizar, ignorar ou revogar.
3. O proprietário abre o chamado na Central de suporte e seleciona Simulação, telas e duração de 15, 30 ou 60 minutos; confirma o consentimento. O administrador aguarda o estado autorizado. Nenhum registro operacional é carregado previamente.
4. Escolha a tela e o perfil autorizado, depois Carregar dados do Firebase. Produtos e Estoque (catálogo e saldo) permitem edição, inclusão e exclusão locais; Vendas reproduz o PDV com proprietário ou vendedor ativo e estoque da cópia. Transporte permite consultar e editar localmente campos operacionais selecionados de linhas, tipos de dia, departamentos, tipos de veículo, veículos, colaboradores, cabeçalhos de modelos de escala e turnos conforme módulos habilitados.
5. Atualizar cópia do Firebase descarta o teste atual após confirmação e consulta o estado real novamente. Restaurar cópia inicial reverte apenas o estado local, sem nova consulta. Encerrar, trocar tela, trocar empresa, sair, revogar ou expirar descarta o laboratório.
6. Registro de suporte e auditoria são reais, mas nenhuma operação do laboratório é enviada a command, workspace, transportManagement, filas offline, pagamentos ou integrações. Não há exportação, sincronização ou importação da cópia de teste para a empresa.
7. Limites: até 200 perfis elegíveis (proprietários/vendedores, não toda a equipe), 2.000 produtos ou registros por cadastro de transporte; limite adicional de tamanho do cadastro. Não é uma duplicação integral do estabelecimento: não cobre todos os módulos, regras completas de escala, integração externa, vendas históricas, dados de clientes, fotos, documentos, salários, contatos de colaboradores, dados do dispositivo e fila/cache. Novos escopos exigem consentimento explícito atualizado. Para reproduzir o cache/fila, use o diagnóstico consentido do dispositivo.

### Homologação obrigatória
- Emulador: crie duas empresas com proprietários distintos, e uma empresa própria de teste; crie dados distintos. Consulte cada ID; confirme que usuário comum não consegue consultar o diretório e que empresa arquivada não está disponível.
- Solicite autorização para empresa sem chamado, tente carregar antes da autorização, confira duplicidade e o autor. Entre com o proprietário em navegador separado, selecione somente uma tela e prazo; aguarde o estado ativo.
- Inclua, edite e exclua registros no laboratório, faça venda simulada. Em outra sessão, confirme que original e estoque permanecem iguais. Edite o original de teste e atualize a cópia; confirme a mudança real e descarte da edição simulada. Teste uma tela não autorizada, módulos desabilitados, revogação e troca de empresa.
- Teste Transcol com mais de 200 vínculos operacionais e colaboradores com matrícula iniciada por zero. Confirme ausência de contatos/salário/GPS e limite de 2.000 registros. Verifique traduções, layout e sidebar.
- Testes automatizados: `node --test tests/client-simulation-office.test.js tests/customer-simulation.test.js tests/support-assistance.test.js`. Após PR aprovada e main sincronizada, executar `npm run functions:inventory -- --deploy supportTickets`, revalidar inventário e publicar frontend correspondente. Nenhuma alteração em regras Firebase.
