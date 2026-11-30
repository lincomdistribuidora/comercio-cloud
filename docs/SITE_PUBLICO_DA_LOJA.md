# Identidade visual e site da loja

Configurações → Identidade visual oferece paletas, fundo/destaque e quatro famílias locais de fontes. O tema cobre painel e sidebar. Texto é escolhido pelo contraste WCAG entre branco/preto, e superfícies são derivadas para preservar contraste de pelo menos 4,5:1; destaque ilegível usa o texto de alto contraste. Fundo padrão permite continuar usando claro/escuro. Fontes não carregam serviços externos.

## Publicar

Site da loja → preencha apresentação, endereço público, telefone/WhatsApp com país e DDD e mensagem → habilite Publicar site da loja → Salvar. Endereço automático `/<conta>/<loja>/home` acompanha os slugs em Configurações; o campo Website mostra esse endereço. Compartilhe o link após publicar. Acesso da equipe permanece em `/<conta>/<loja>/login`.

Proprietário mantém acesso. Capacidade `website.manage` permite delegar a edição do site; novos gerentes a recebem, funcionários antigos precisam de concessão em Equipe e acessos. Isso não concede alterações gerais das configurações/identidade da empresa.

Telefone abre `tel:`, WhatsApp usa `wa.me` com texto codificado. Endereço gera Google Maps (ou usa o link da localização já cadastrado) e link `geo:` para o aplicativo instalado; o seletor depende do aparelho. Não consulta nem verifica a ficha Google da loja e não precisa de chave Maps.

## Redes e notícias

Até dez redes/links HTTPS com rótulo e habilitação; até vinte publicações com título, resumo, data, link original e imagem HTTPS opcional, vinculadas a uma rede. Só itens habilitados de redes habilitadas aparecem; ordem decrescente de data. Carrossel permite anterior/próxima e pausar/reproduzir, pausa na interação e respeita preferência de movimento reduzido. Imagens externas são carregadas diretamente do endereço informado, sem envio de cookies de autenticação da plataforma e sem proxy/arbitrary server fetch. Links externos usam proteção de nova janela; texto é renderizado sem HTML arbitrário.

Validação de formato/domínio não confirma titularidade nem visibilidade pública. O administrador confere o link em janela sem login e habilita. Posts e Stories do Instagram podem ser conectados pelo fluxo autorizado descrito abaixo; redes e notícias manuais continuam independentes. Facebook feed automático fora da conexão Instagram não é oferecido. Não implementa scraping, não solicita senha das redes e não guarda tokens em VITE ou no cadastro público. Referências: documentação oficial Meta em https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/ e https://developers.facebook.com/docs/features-reference/page-public-content-access/; coleção oficial Meta https://www.postman.com/meta/instagram/overview.

## Privacidade, logo e modo local

O endpoint público projeta explicitamente nome, aparência, logo e conteúdo publicado. Não retorna usuários, e-mails de proprietários, clientes, equipe, credenciais, estoque ou vendas. Loja arquivada/despublicada retorna indisponível. Dados públicos usam lista permitida também para visitantes já autenticados.

No Vite dev compartilhado, ao enviar/trocar uma logo ou salvar/publicar o site na janela onde a imagem está disponível, uma cópia binária da logo atual é salva em `.orbita-local/media/` e servida apenas para loja publicada e logo vinculada, sem base64. O endpoint de envio exige sessão e propriedade ou website.manage; formato, assinatura e tamanho são validados. Logo pública funciona em InPrivate no mesmo servidor. Essa pasta é privada para o Vite/Git, tal como o banco local. Trocar a referência/despublicar bloqueia o arquivo antigo pela rota pública. Arquivos de produtos continuam no modelo anterior por navegador. Após restaurar uma logo de ZIP em outra base local, salve o site novamente para sincronizá-la.

No modo local compartilhado, o site só fica disponível na rede de desenvolvimento e não faz deploy; build/preview mantém o modelo por navegador. No adaptador Firebase, site, cardápios, imagens públicas e logo usam Cloud Functions/Storage e podem ser servidos pela hospedagem configurada. Rotas diretas exigem rewrite para `index.html`. O backup local mantém as configurações do site; incluir mídias no ZIP preserva os bytes da logo.

A home foi reorganizada e ganhou cardápios opcionais selecionados, com agenda, estoque opcional e imagens. O mesmo endpoint de mídia protege as imagens dos cardápios; detalhes em CARDAPIOS_PUBLICOS.md.

## Testar link e feed (servidor local)

Em cada rede ou link, **Testar link e feed** faz uma consulta sob demanda, sem salvar configurações nem publicar conteúdo. Exibe horário, resposta HTTP, título e descrição quando disponíveis. Procura até três feeds RSS/Atom anunciados na página ou aceita diretamente a URL de um feed. Mostra a quantidade de itens **retornados por cada feed** e até 20 prévias com título, descrição e link. Essa quantidade não representa o histórico completo da conta. Não tenta adivinhar endpoints de redes sociais.

Instagram/Facebook não estão conectados à API oficial: uma página acessível pode ser apenas uma tela de login. O diagnóstico não confirma o perfil nem sua titularidade e explica a necessidade de autorização para consultar publicações. HTTP 403/429, falha de rede, ausência de feed e HTTP 404/410 têm resultados distintos; ausência de feed não significa zero publicações. O carrossel permanece com seleção manual.

Consulta autenticada exige `website.manage` na unidade; não existe proxy público. Apenas HTTPS sem credenciais/porta, DNS IPv4 público verificado e fixado ao socket, redirecionamentos revalidados, máximo de 1 MB por resposta e prazo total de 15 segundos. Não acessa endereços privados/loopback/metadados, não envia cookies ou credenciais da rede e não executa HTML. XML rejeita DTD/entidades; conteúdo retornado vira texto React. Desenvolvimento com servidor compartilhado apenas; botão explica indisponibilidade em modo por navegador, build estático e Firebase até serviço equivalente.

## Conexão autorizada do Instagram

A seção **Conectar Instagram da loja** autoriza uma conta por unidade, consulta posts/Stories e permite escolher o que exibir publicamente. No Firebase, usa o Unified Login e contas atribuídas diretamente; o guia do servidor local legado descreve o fluxo antigo com Facebook Login. É necessário configurar o aplicativo Meta no servidor e obter as permissões/revisões exigidas para uso externo. Notícias manuais e teste de URL continuam independentes. Ver diferenças, limites e tratamento de tokens em [INSTAGRAM_POR_LOJA.md](INSTAGRAM_POR_LOJA.md).
