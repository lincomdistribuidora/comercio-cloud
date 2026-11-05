# Entrada e portal de parceiros

## Entrega para teste

O formulário comum de lojista e parceiro solicita primeiro o e-mail. accountEntry consulta o Firebase Auth e devolve apenas existência, depois solicita senha de entrada ou criação. O e-mail existente recebe mensagem explícita e não é cadastrado novamente. As contas e UIDs existentes são preservados. Não há migração de senhas.

Esta decisão de produto revela existência de conta. A consulta pública usa limite transacional de 20 tentativas por IP em dez minutos, com hash do IP e sem e-mails no documento de controle. Não desabilita a proteção de enumeração do Firebase; não usa fetchSignInMethodsForEmail. O limite não substitui proteção de borda contra ataques distribuídos. A coleção authEntryLimits permanece inacessível ao navegador pelas regras atuais.

O portal usa navegação própria: visão geral, clientes indicados, ganhos e bonificação, link/contato, configurações. Cores persistem por parceiro. Não concede permissões de loja. Acesso a loja continua uma escolha separada e depende das permissões existentes.

partnerReport exige autenticação e cadastro de parceiro, filtra partnerReferrals pelo UID autenticado e só devolve ID da loja, status e data da indicação. Não recebe UID de terceiros. Limite de 500 registros; excesso gera erro explícito, não totais truncados. Datas de filtro usam o dia UTC do registro. Status ativo é atual, não histórico. Não há atualização automática de status pelo Mercado Pago nesta entrega.

Faixas existentes preservadas: 1–9 = 5%, 10–14 = 10%, 15–20 = 15%, acima de 20 = 20%. Nenhuma alteração retroativa de comissões.

## Bonificação anual: decisões do proprietário, não ativada

- Fundo de 10% do resultado líquido anual positivo da Órbita, dividido igualmente.
- Elegibilidade: pelo menos uma loja indicada pagante no período; validade de cinco anos a partir da criação da conta.
- Bonificação separada da comissão por indicação.
- Sem pagamentos fictícios, saldo inventado, cobrança ou repasse automático.

Antes de ativar: definir exercício e data de pagamento; quais custos, tributos, estornos e comissões deduzir; tratamento de prejuízos; marco exato de criação da conta (Auth ou adesão como parceiro); entrada/saída durante exercício; situação de suspensão/cancelamento; elegibilidade na data de fechamento; arredondamento e sobras de centavos. Não gerar obrigação contratual antes destas definições.

## Aceite e contabilidade ainda pendentes

Preparar regulamento versionado separado dos planos, com fórmula auditável, vigência, pagamentos, contestação, cancelamento e tratamento de dados. Registrar versão/hash do texto aceito, UID, data e documento acessível ao parceiro. Mudanças materiais precisam de novo aceite e não devem modificar períodos já fechados. Ainda não há coleta deste aceite nesta entrega.

Revisão jurídica/contábil deverá definir natureza e tributação de comissões e bonificações, documentos fiscais e retenções. Split não equivale a isenção tributária. Não há promessa de rendimento garantido nem distribuição executada.

## Dependências financeiras

Faltam Mercado Pago sandbox/OAuth, recebimentos, webhooks autenticados e idempotentes, estornos, razão financeira por parceiro, custos e fechamento anual auditável. Por isso o painel mostra apuração não integrada em vez de R$ 0 como se fosse um saldo verificado. Ganhos por período e repasses só podem ser habilitados após esses registros reais.

## Implantação e roteiro

Implantar accountEntry, partnerReport e partnerEnrollment em southamerica-east1 antes de iniciar o novo front-end. Não há mudança de regras do Firestore.

Testar e-mail existente, novo, senha incorreta, recuperação, alteração de e-mail e cadastro concorrente. Testar parceiro sem loja, lojista, filtros sem resultados/data invertida, cores após novo login e dois parceiros distintos (não podem ver indicações uns dos outros). Confirmar que o usuário comum não acessa configurações de plataforma.

## Custos por empresa antes da bonificação

Decisão adicional: descontar os custos gerados pelas empresas antes de formar o fundo. O código atual de usage.js registra consumo operacional PARCIAL por tenant e mês, não valores da fatura. Não converter durationMs em custo de CPU nem responseBytes em tráfego faturado sem medição adequada.

Implementação pendente: exportação detalhada do Cloud Billing para BigQuery e conciliação mensal por serviço/SKU, créditos e ajustes. Em um Firestore compartilhado, o tenant da aplicação não é automaticamente uma dimensão de faturamento; custo por empresa exige instrumentação interna e uma política explícita de alocação. Exibir separadamente custo direto atribuível, custo compartilhado rateado, valor não atribuído e cobertura da medição.

Antes do fechamento anual, reconciliar a soma dos custos atribuídos e compartilhados com a despesa consolidada. Não subtrair a mesma fatura uma vez por loja e novamente no total da plataforma. Custos de lojas Free, infraestrutura ociosa, parceiros, autenticação, observabilidade e demais despesas da plataforma também precisam entrar. Custos não conciliados bloqueiam a aprovação para pagamento; ausência de medição não significa custo zero.

Base proposta: recebimentos confirmados menos estornos, taxas, tributos aplicáveis, comissões ordinárias e despesas operacionais conciliadas. Fundo = 10% do resultado positivo ANTES da própria bonificação; resultado não positivo não gera fundo. Política de custos, créditos promocionais e critérios de rateio exigem definição e versão antes da ativação. Somente operadores da plataforma podem aprovar o fechamento. Parceiros veem sua participação, não os custos detalhados de outras empresas.

Referência técnica: https://cloud.google.com/billing/docs/how-to/export-data-bigquery
