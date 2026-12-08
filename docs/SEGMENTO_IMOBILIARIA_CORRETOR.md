# Segmentos de imobiliária e corretor

## Objetivo
Habilitar os segmentos **Imobiliária** (`real_estate`), **Corretor(a)** (`real_estate_agent`) e **Construtora** (`construction_company`), compartilhando a carteira de imóveis e as rotinas iniciais de venda e locação.

## Configuração da empresa
Ao selecionar **Imobiliária** ou **Corretor(a)**, o sistema recomenda clientes, equipe, financeiro, relatórios, site institucional e gestão de imóveis. Para **Corretor(a)**, o módulo **Estoque e compras** também fica disponível como opção, mas permanece desmarcado por padrão; só é habilitado se o proprietário optar por ele. Assim, uma corretora que também atua como construtora pode ativar o controle de estoque sem obrigar os demais corretores a utilizá-lo.

O segmento **Construtora** combina os módulos de produtos, vendas, estoque, fornecedores, clientes, equipe, financeiro, relatórios, site institucional e gestão de imóveis. Cardápios e vales não são incluídos nesse segmento.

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
O proprietário pode cadastrar funcionários com o perfil **Corretor** quando o estabelecimento tiver um dos segmentos imobiliários e o módulo imobiliário habilitado. Esse perfil recebe, por padrão, somente a permissão de gerenciar os imóveis atribuídos a ele. O proprietário pode conceder outras permissões apenas quando elas fizerem parte dos módulos habilitados para a empresa; o backend rejeita permissões incompatíveis.

## Isolamento de módulos e permissões\nA navegação, a visão geral e o snapshot do workspace são filtrados pelos módulos habilitados e compatíveis com os segmentos. O backend também rejeita gravações de módulos incompatíveis e valida as permissões dos funcionários. Empresas comerciais antigas mantêm a compatibilidade do módulo de vales.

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
npm run build -- --mode emulator
cd functions
npm test
```

Validar a branch `dev` localmente com emuladores ou projeto Firebase isolado. Não executar deploy nem apontar o app local para o projeto de produção `comercio-cloud` durante os testes.

## Catálogo público, notícias e captação

- O relatório do segmento imobiliário é específico: **Captação de imóveis**, com totais por situação, corretor responsável, visibilidade no site e exportação CSV. O relatório de estoque continua reservado aos segmentos comerciais.
- Cada imóvel possui a opção explícita **Publicar este imóvel no site**. Apenas imóveis publicados, não arquivados e com situação disponível entram no catálogo público.
- O catálogo público exibe descrição, finalidade, preço, bairro/cidade/UF, área, quartos, banheiros e vagas.
- Visitantes podem filtrar por compra/locação, região (bairro/cidade/UF), quantidade mínima de quartos e existência de garagem.
- A projeção pública usa lista permitida de campos; UID do corretor e demais dados internos não são expostos.
- O proprietário e os corretores podem criar notícias próprias diretamente na tela de gestão imobiliária, com título, conteúdo, data e imagem HTTPS opcional. A ação do backend exige acesso ao módulo de imóveis. Notícias só aparecem no site quando marcadas para publicação.
- O cadastro inicial da empresa começa vazio; o e-mail do usuário não é mais usado para preencher automaticamente o nome.

### Limites atuais
- O catálogo não inclui upload de fotos dos imóveis; a imagem opcional disponível nesta etapa é para notícias.
- Não há formulário de proposta/visita integrado nem captação automática de leads nesta entrega.
- A consulta pública carrega até 100 imóveis publicados por site.
