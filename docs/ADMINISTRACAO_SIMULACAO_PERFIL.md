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
