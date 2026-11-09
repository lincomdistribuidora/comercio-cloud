# Atendimento de clientes para corretoras

O segmento Imobiliária/Corretor(a) oferece uma área de acompanhamento individual dos clientes.

## Primeiro contato pelo WhatsApp

O botão **Enviar primeira mensagem** aparece quando há um telefone válido e ainda não existe uma interação de WhatsApp registrada. Depois do primeiro registro, o botão passa a abrir a conversa existente. Ele abre o link público `https://wa.me/` com o número normalizado e uma apresentação preenchida para Vanessa Laudisse.

O WhatsApp exige que a corretora revise e envie a mensagem. A integração pública de link não permite enviar mensagens automaticamente nem ler o histórico da conversa.

## Histórico de atendimento

Depois de conversar com o cliente, a corretora registra manualmente o canal, um resumo do que foi tratado e os arquivos relevantes. O histórico fica associado ao cadastro do cliente e pode conter até 100 registros, com até 10 anexos por registro.

Os anexos aceitos são PNG, JPEG, WebP, PDF e TXT, com limite de 5 MB por arquivo. No Firebase, são armazenados em caminho privado próprio e protegidos pela permissão `customers.manage`.

## Etapas da carteira

- Novo contato
- Primeiro contato realizado
- Em atendimento
- Visita agendada
- Proposta enviada
- Cliente convertido
- Sem interesse no momento

O primeiro registro de conversa pelo WhatsApp avança automaticamente um cliente que ainda esteja em **Novo contato** para **Primeiro contato realizado**.


## Documentos e contratos

Cada registro do histórico pode incluir anexos classificados como contrato, documento pessoal, documento do imóvel ou outro arquivo. São aceitos PDF, PNG, JPEG, WebP, TXT, Word e Excel, com até 5 MB por arquivo e 10 anexos por registro. Os arquivos permanecem privados e vinculados ao estabelecimento e ao cliente. O sistema guarda os arquivos e seus metadados; não interpreta nem valida juridicamente contratos.

## Retornos e alertas

A corretora pode programar uma data e uma observação para o próximo contato de cada cliente. A carteira destaca retornos vencidos ou previstos para hoje e permite filtrar clientes com ou sem retorno programado. Ao registrar uma nova conversa ou observação, o alerta anterior é encerrado automaticamente. Os alertas aparecem dentro da tela de Clientes; nesta versão não há envio de notificações push, e-mail ou WhatsApp automático.

## Indicadores e filtros

A carteira apresenta total de clientes, novos contatos, clientes em atendimento, convertidos e retornos pendentes. Os filtros permitem combinar busca por nome/telefone/e-mail, etapa do atendimento e situação do retorno.

## Regras de abordagem

A mensagem inicial do WhatsApp só é oferecida enquanto o cliente estiver em Novo contato e ainda não houver conversa de WhatsApp registrada. Ao avançar para outra etapa, a ação de primeira mensagem desaparece. Se já houver conversa registrada, permanece disponível o atalho para abrir o WhatsApp. O link não envia mensagens automaticamente e não sincroniza o histórico.
