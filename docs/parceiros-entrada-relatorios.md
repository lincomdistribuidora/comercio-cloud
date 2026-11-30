# Programa de parceiros, comissões e conciliação

## Regra comercial vigente

As faixas antigas de 5%, 10%, 15% e 20% foram descontinuadas. A participação ordinária do parceiro é de **50% da receita líquida efetivamente recebida** dos clientes que ele indicou, de forma recorrente enquanto permanecer elegível ao programa.

A tarifa do meio de pagamento é descontada primeiro. Sobre o líquido, cada pagamento confirmado é alocado assim:

- 50%: comissão do parceiro indicado;
- 20%: reserva interna para bonificação anual;
- 30%: operação Órbita.

Exemplo: pagamento bruto de R$ 100,00, tarifa de R$ 4,00, líquido de R$ 96,00. Parceiro: R$ 48,00; reserva: R$ 19,20; operação: R$ 28,80.

A reserva de 20% não é um terceiro recebedor do split externo. É uma destinação contábil interna dentro da parcela da Órbita. A parcela de operação corresponde aos outros 30% do líquido.

## Ranking e bonificação anual

O ranking usa o resultado líquido gerado por clientes indicados e efetivamente pagantes, não a quantidade de parceiros recrutados. A primeira metade do ranking recebe peso 2; a segunda metade recebe peso 1. A reserva anual é distribuída proporcionalmente à soma dos pesos elegíveis, com arredondamento em centavos preservando o total.

A implementação de domínio calcula o ranking e distribui uma reserva já apurada. Isso não autoriza pagamento automático. Antes de fechar ou pagar o exercício, ainda são necessários: definição formal do período e data de pagamento; custos diretos e compartilhados conciliados; tributos, créditos e estornos; regras de elegibilidade, suspensão e cancelamento; regulamento versionado e aceite; revisão jurídica e contábil; aprovação de operador autorizado.

## Entrada e portal de parceiros

O formulário comum de lojista e parceiro solicita primeiro o e-mail. accountEntry consulta o Firebase Auth e devolve apenas existência, depois solicita senha de entrada ou criação. O e-mail existente recebe mensagem explícita e não é cadastrado novamente. As contas e UIDs existentes são preservados.

A consulta pública usa limite transacional de 20 tentativas por IP em dez minutos, com hash do IP e sem e-mails no documento de controle. Não desabilita a proteção de enumeração do Firebase; não usa fetchSignInMethodsForEmail. O limite não substitui proteção de borda contra ataques distribuídos.

O portal tem navegação própria para visão geral, clientes indicados, ganhos e bonificação, link/contato, catálogo público e configurações/dados de recebimento. O layout recente também reorganiza ferramentas de venda e apresentação do parceiro; não concede permissões de loja. Acesso a loja continua uma escolha separada e depende das permissões existentes.

partnerReport exige autenticação e cadastro de parceiro, filtra partnerReferrals pelo UID autenticado e só devolve ID da loja, status e data da indicação. Não recebe UID de terceiros. Limite de 500 registros; excesso gera erro explícito, não totais truncados. O status ativo ainda não é sincronizado por confirmação de cobrança nesta entrega.

## Catálogo público do parceiro

O portal permite montar uma apresentação com título, descrição e até oito recursos selecionados. A publicação é opcional, usa rota pública por código do parceiro e pode ser desativada pelo próprio parceiro. O telefone só aparece após autorização explícita no campo de consentimento; o padrão é oculto. O endpoint público não exige login, mas retorna somente o catálogo publicado, os campos de contato autorizados e os recursos permitidos. A URL do catálogo não substitui o link de indicação.

O portal também oferece prévia local de desenvolvimento, armazenada no navegador. Essa prévia não publica dados no Firebase nem deve ser tratada como validação do endpoint público em produção.

## Mercado Pago e pagamentos

A fundação de cálculo líquido e reversão está implementada e testada. A integração real ainda depende de credenciais de aplicação, OAuth/conta recebedora do parceiro, aprovação do produto marketplace/split pelo Mercado Pago e confirmação do fluxo suportado para cada método de pagamento.

Não considerar uma chave Pix isolada como prova de que o parceiro pode receber split. A conexão autorizada da conta recebedora e a validação do provedor são condições separadas. Não armazenar dados completos de cartão; usar tokenização ou checkout hospedado pelo gateway.

Ainda precisam ser integrados e testados contra sandbox: checkout de cartão, Pix e boleto; recorrência; webhooks autenticados e idempotentes; confirmação, falha e cancelamento; estornos parciais e totais; repasse e conciliação com extrato do provedor. Nenhuma transferência real deve ser simulada ou marcada como concluída sem confirmação do gateway.

## Consumo por estabelecimento

usage.js registra contadores operacionais parciais por tenant e mês. Os preços por métrica podem ser configurados por operador, e o painel calcula uma estimativa com base nessa tabela. A tarifa de emissão de boleto é discriminada e só é incluída quando o método selecionado é boleto.

Essa medição não é a fatura completa do Google Cloud. Não converter durationMs em custo de CPU nem responseBytes em tráfego faturado sem conciliação. A emissão de cobrança por consumo deve permanecer bloqueada enquanto houver métricas sem preço, cobertura incompleta ou custos não conciliados.

Falta exportação detalhada do Cloud Billing para BigQuery e conciliação mensal por serviço/SKU, créditos e ajustes. Em Firestore compartilhado, tenant não é automaticamente dimensão da fatura. Exibir separadamente custo direto atribuível, custo compartilhado rateado, valor não atribuído e cobertura da medição. A soma dos custos atribuídos e compartilhados deve reconciliar com a despesa consolidada, sem dupla contagem.

### Patrocínio e divulgação da empresa

A página de patrocínio usa Pix criado pela API Orders do Mercado Pago. O backend valida a sessão/e-mail verificado, valor e modalidade, registra o pagamento por ambiente e valida a assinatura do webhook e os dados consultados ao provedor. O QR Code e o copia-e-cola são apresentados enquanto o pagamento aguarda confirmação. A confirmação do provedor é necessária para registrar o pagamento como aprovado.

Há pagamento único e modalidade mensal com renovação manual por novo Pix. A modalidade mensal dá 30 dias de validade e mais 3 dias de tolerância; ao fim da tolerância, o patrocínio expira. Não é uma cobrança recorrente automática. Pagamento aprovado pode habilitar elegibilidade de divulgação por 30 dias, mas não publica empresa automaticamente: o proprietário também precisa optar pelo carrossel em Empresas e manter uma logo. Credenciais de teste/produção são separadas no Secret Manager. A implementação no código não confirma que credenciais, webhook ou funções já estejam implantados/validados no ambiente real.

## Segurança e implantação

Dados financeiros privados devem ser acessados somente pelas Cloud Functions, após validação da identidade e do escopo. Credenciais do gateway ficam no Secret Manager e nunca no frontend, no repositório ou em mensagens. Tokens OAuth individuais devem ser protegidos separadamente do segredo global da aplicação.

A integração de pagamentos deve ser testada primeiro em sandbox e com contas de teste. A ativação de cobranças ou repasses reais depende de aprovação do provedor, credenciais configuradas, regras comerciais versionadas e validação jurídica/contábil.

## Chave Pix e proteção de dados do parceiro

O portal permite cadastrar a chave Pix de titularidade do parceiro. O backend valida o tipo, mascara o valor exibido e cifra a chave com AES-256-GCM antes de persistir os dados privados. O navegador nunca recebe o valor original após o salvamento.

A Cloud Function partnerEnrollment depende do segredo `PARTNER_DATA_ENCRYPTION_KEY`, uma chave hexadecimal de 64 caracteres (32 bytes). Configure-a pelo Firebase Secret Manager antes de implantar a função. Para emuladores, use `functions/.secret.local`, arquivo ignorado pelo Git. Não reutilize essa chave em outro ambiente e mantenha backup seguro; perder a chave impede descriptografar os dados existentes.

O cadastro da chave Pix não confirma titularidade nem substitui OAuth. A conta Mercado Pago do parceiro continua precisando ser conectada e aprovada antes de qualquer split ou repasse.

## Chamados de suporte

A central de suporte permite abrir chamados de problema/ajuste de funcionalidade existente ou solicitação de novo módulo, acompanhar respostas e anexar arquivos permitidos de até 20 MB. O usuário consulta somente seus chamados; operadores autorizados podem consultar a fila, responder e alterar status. Anexos ficam em caminhos privados por UID, e a administração recebe links assinados temporários pela Cloud Function.
