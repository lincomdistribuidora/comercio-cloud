# Agenda da plataforma

O endereço público é `/#/agenda`. A solicitação dispensa login e exige nome,
mensagem, pelo menos um contato e um meio de resposta correspondente.
O visitante pode autorizar a publicação do nome, assunto e mensagem. Os contatos
permanecem privados. Convites autorizados aparecem como pendentes até a decisão.
Convites antigos que autorizavam apenas a publicação após aceite mantêm essa condição.

O servidor valida a antecedência mínima de uma hora usando o fuso
`America/Sao_Paulo`. A interface recomenda 24 horas. Os horários disponíveis
duram 30 minutos e são oferecidos em intervalos de 30 minutos, até 90 dias
à frente. Convites pendentes e aceitos bloqueiam horários. A solicitação reserva o horário
de forma transacional e a recusa libera a reserva.

O administrador da plataforma abre a Agenda no painel administrativo, aceita
ou recusa com uma mensagem e pode abrir o aplicativo de e-mail ou WhatsApp
com a resposta preparada, incluindo nome, data, horário, assunto, mensagem e nota
adicional. O envio por esses canais é manual. O visitante
também pode consultar a decisão usando o comprovante privado exibido após
o envio. Guarde esse comprovante em local seguro.

A agenda pública mostra sete dias antes e sete dias depois de hoje por padrão.
O filtro é aplicado ao sair de uma data alterada e permite períodos de até 90 dias,
com páginas de dez registros e cache temporário de até 5 segundos. A disponibilidade é consultada sem cache.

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
