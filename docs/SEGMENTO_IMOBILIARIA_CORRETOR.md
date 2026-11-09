# Segmentos de imobiliária e corretor

## Objetivo
Habilitar os segmentos **Imobiliária** (`real_estate`) e **Corretor(a)** (`real_estate_agent`) para testes, compartilhando a carteira de imóveis e as rotinas iniciais de venda e locação.

## Configuração da empresa
Ao selecionar qualquer um dos dois segmentos, o cadastro sugere o módulo **Imóveis, vendas e locações** e mantém disponíveis os módulos comuns selecionados pelo proprietário. Os segmentos podem ser combinados com outros segmentos no mesmo estabelecimento.

## Módulo de imóveis
O módulo permite:
- cadastrar casa, apartamento, terreno, lote, imóvel comercial, rural ou outro;
- indicar finalidade: venda, locação ou venda e locação;
- registrar código interno, título, descrição e endereço;
- informar preço de venda, aluguel mensal, condomínio e IPTU;
- registrar área, quartos, banheiros e vagas;
- acompanhar situação: disponível, reservado, em negociação, vendido ou alugado;
- editar e arquivar/reativar imóveis;
- atribuir um imóvel a um corretor ativo da equipe.

Os valores monetários são armazenados em centavos no backend. O acesso ao cadastro é validado no servidor pela permissão `properties.manage`; corretores funcionários só podem alterar os imóveis atribuídos a eles.

## Equipe
O proprietário pode cadastrar funcionários com o perfil **Corretor** quando o estabelecimento tiver um dos segmentos imobiliários e o módulo imobiliário habilitado. Esse perfil recebe, por padrão, as permissões de lançar vendas e gerenciar imóveis. O proprietário pode ajustar as permissões na tela de equipe.

## Limitações desta primeira etapa
Esta entrega é uma base funcional para testar carteira e operação inicial. Ainda não inclui:
- publicação automática de anúncios em portais imobiliários;
- upload/galeria de fotos dos imóveis;
- contratos digitais, assinatura, vistoria ou gestão documental;
- cálculo e pagamento automático de comissão;
- integração com cartórios, CRECI, bancos ou plataformas de anúncios;
- funil completo de leads, visitas, propostas e análise de crédito;
- gestão de repasses, inadimplência e cobrança recorrente de locações.

Esses itens devem permanecer fora do fluxo ativo até serem implementados e testados. O módulo não deve ser apresentado como um sistema imobiliário completo nesta etapa.

## Validação
Executar localmente:
```powershell
npm test
npm run build
cd functions
npm test
```

Não executar deploy Firebase para validar esta branch. O projeto Firebase `comercio-cloud` é o ambiente de produção.
