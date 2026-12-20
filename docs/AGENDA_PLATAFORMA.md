# Agenda da plataforma

O endereço público é `/#/agenda`. A solicitação dispensa login e exige nome,
mensagem, pelo menos um contato e um meio de resposta correspondente.
O visitante pode autorizar a publicação do nome e da mensagem. Os contatos
permanecem privados. Somente convites aceitos e autorizados aparecem na lista.

O servidor valida a antecedência mínima de uma hora usando o fuso
`America/Sao_Paulo`. A interface recomenda 24 horas. Os horários disponíveis
duram 30 minutos e são oferecidos em intervalos de 30 minutos, até 90 dias
à frente. Convites pendentes não bloqueiam horários. A primeira aprovação
reserva o horário de forma transacional.

O administrador da plataforma abre a Agenda no painel administrativo, aceita
ou recusa com uma mensagem e pode abrir o aplicativo de e-mail ou WhatsApp
com a resposta preparada. O envio por esses canais é manual. O visitante
também pode consultar a decisão usando o comprovante privado exibido após
o envio. Guarde esse comprovante em local seguro.

A agenda pública mostra os últimos sete dias por padrão. O filtro permite
consultar períodos de até 90 dias, com páginas de dez registros e cache
temporário de até 30 segundos. A disponibilidade é consultada sem cache.

## Teste local

Use o Firebase Emulator Suite com Auth, Firestore e Functions. No modo
Firebase, o administrador precisa usar uma conta verificada reconhecida por
`isPlatformOperator`. Os dados da agenda são acessados exclusivamente pela
Function `platformAgenda`. As regras existentes negam acesso direto às novas
coleções.

Em produção, publique a Function antes de disponibilizar a página no site.
O campo `expiresAt` dos contadores de limite pode ser configurado como
política TTL no Firestore para limpeza automática. A validação do limite
independe dessa política.
