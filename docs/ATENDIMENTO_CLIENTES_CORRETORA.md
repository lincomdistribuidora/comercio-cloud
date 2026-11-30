# Atendimento de clientes para corretoras

O segmento Imobiliária/Corretor(a) oferece uma área de acompanhamento individual dos clientes.

## Primeiro contato pelo WhatsApp

O botão **Enviar primeira mensagem** aparece quando há um telefone válido e ainda não existe uma interação de WhatsApp registrada. Depois do primeiro registro, o botão passa a abrir a conversa existente. Ele abre o link público `https://wa.me/` com o número normalizado e uma apresentação preenchida para Vanessa Laudisse.

O WhatsApp exige que a corretora revise e envie a mensagem. A integração pública de link não permite enviar mensagens automaticamente nem ler o histórico da conversa.

## Histórico de atendimento

Depois de conversar com o cliente, a corretora registra manualmente o canal, um resumo do que foi tratado e os arquivos relevantes. O histórico fica associado ao cadastro do cliente e pode conter até 100 registros, com até 10 anexos por registro.

Os anexos aceitos são PNG, JPEG, WebP, PDF, TXT, DOC e DOCX, com limite de 20 MB por arquivo. No Firebase, ficam no Storage em caminho privado da empresa e são protegidos pela permissão `customers.manage`.

## Etapas da carteira

- Novo contato
- Primeiro contato realizado
- Em atendimento
- Visita agendada
- Proposta enviada
- Cliente convertido
- Sem interesse no momento

O primeiro registro de conversa pelo WhatsApp avança automaticamente um cliente que ainda esteja em **Novo contato** para **Primeiro contato realizado**.


## Indicadores e alertas

A carteira mostra totais por etapa, permite filtrar por status e identificar clientes sem interação recente. O prazo de alerta pode ser configurado em 3, 7, 14 ou 30 dias. Essa preferência fica salva no navegador utilizado; não envia push/e-mail e não é sincronizada entre dispositivos.

Os registros de atendimento aceitam imagens PNG/JPEG/WebP, PDF, TXT, DOC e DOCX (até 20 MB por arquivo). O histórico continua sendo manual: não há leitura ou sincronização automática das conversas do WhatsApp.
