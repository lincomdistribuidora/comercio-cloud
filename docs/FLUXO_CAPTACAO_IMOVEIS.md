# Fluxo de captação de imóveis

A gestão imobiliária usa uma jornada em quatro etapas:

1. **Proprietário e identificação:** dados de contato do proprietário, identificação do imóvel, tipo e corretor responsável.
2. **Finalidade e avaliação:** venda, locação ou ambas; valores aplicáveis, avaliação de mercado, valor pretendido, observações, exclusividade e etapa da captação.
3. **Características e localização:** metragem, quartos, banheiros, vagas, endereço e descrição.
4. **Conferência:** situação comercial e autorização para publicação no site.

Após salvar, abra a captação para anexar fotos, matrícula, documentos do proprietário, autorização de venda/locação, propostas e contratos. Os anexos são privados, aceitam PNG/JPEG/WebP/PDF/TXT/DOC/DOCX, têm limite de 20 MB por arquivo e até 30 arquivos por imóvel. No Firebase, ficam no Storage privado da empresa e as operações validam a permissão imobiliária.

## Indicadores e alertas da carteira de clientes

A tela de clientes para imobiliária/corretor apresenta totais por etapa, pesquisa e filtro de etapa. O alerta de ausência de interação usa a última conversa registrada ou a última atualização do cadastro. O prazo (3, 7, 14 ou 30 dias) é uma preferência salva no navegador atual; não é uma notificação push/e-mail e não é sincronizada entre dispositivos.

## WhatsApp

O link público wa.me abre o aplicativo com a primeira mensagem preenchida somente para um novo contato. A mensagem não é enviada automaticamente nem sincronizada. Quando a etapa deixa de ser “Novo contato” ou existe conversa WhatsApp registrada, a ação passa a ser “Abrir conversa no WhatsApp”, sem texto inicial.

## Limites e próximos levantamentos

A integração atual não lê o histórico do WhatsApp. Assinatura eletrônica, OCR de matrícula/contratos, agenda sincronizada, comissões, avaliação automatizada e alertas por e-mail/push dependem de requisitos e integrações adicionais.