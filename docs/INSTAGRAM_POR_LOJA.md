# Instagram por loja — conexão autorizada

> **Firebase/Render:** ver [FIREBASE_INSTAGRAM_E_CONSUMO.md](FIREBASE_INSTAGRAM_E_CONSUMO.md). O fluxo abaixo documenta o servidor local legado com Facebook Login; no Firebase esta branch usa Unified Login/SUAT e contas atribuídas diretamente.

## O que está implementado

Site da loja → **Conectar Instagram** abre a autorização da Meta em outra aba. Dono ou gerente com `website.manage` autoriza a conta e, ao voltar, escolhe uma Página do Facebook com Instagram profissional vinculado. É um aplicativo da plataforma atendendo várias lojas, com autorização e preferências independentes por unidade. Autorizar uma conta não modifica as redes cadastradas manualmente e não publica conteúdo por padrão.

O caminho escolhido é **Instagram API com Facebook Login**, para ler tanto posts quanto Stories. Não usa a API antiga Basic Display, senha do Instagram, scraping nem o login interno do Órbita. A conexão social não cria usuário ou altera o login da equipe.

Após escolher a conta:

1. Consultar até 25 posts e 25 Stories retornados pela Meta.
2. Habilitar cada seção no website e escolher itens específicos ou incluir os recentes automaticamente.
3. Salvar **exibição do Instagram**, separadamente de **Salvar site da loja**.
4. Publicar o site normalmente. Visitante vê até 12 posts e 12 Stories permitidos, sem credenciais, dados operacionais ou mídias de outra loja.

A consulta utiliza os campos disponíveis, com legendas quando retornadas. Stories podem não ter legenda; textos desenhados na imagem não são extraídos. Vídeos têm controles e não reproduzem automaticamente. Álbuns usam a mídia principal retornada, sem navegador interno de todas as imagens.

Stories expirados (timestamp + 24 horas) são filtrados no servidor e no componente público. A Meta pode omitir mídias, restringir contas ou não retornar campos. Quantidades são do lote consultado, não do histórico completo. Não há acesso a arquivos de Stories expirados ou destaques nesta implementação.

## Configurar o aplicativo da plataforma

Sem credenciais o botão fica desabilitado e explica a pendência. O código não cria ou aprova um aplicativo Meta automaticamente.

O responsável pela plataforma precisa criar/configurar o aplicativo Business na Meta e habilitar Instagram API com Facebook Login. Para esta implementação são solicitadas somente permissões de leitura: `pages_show_list`, `pages_read_engagement` e `instagram_basic`. Não solicita publicar posts, gerenciar comentários ou mensagens.

No arquivo local `.env.local`, preencher:

```dotenv
META_APP_ID=ID_DO_APLICATIVO
META_APP_SECRET=SEGREDO_DO_APLICATIVO
META_GRAPH_VERSION=VERSAO_HABILITADA_NO_APLICATIVO
META_REDIRECT_URI=http://localhost:5173/__orbita-instagram/callback
```

A versão deve ser no formato `vN.0`, conforme o painel e a versão suportada no aplicativo. Cadastrar **exatamente** o mesmo retorno em URLs válidas de redirecionamento OAuth do Facebook Login. Habilitar os domínios, produto e configurações de login exigidos no painel Meta. Reiniciar `npm run dev` após mudar essas variáveis. Nunca usar prefixo `VITE_` para esses valores e nunca enviar o segredo em prints, commits ou mensagens.

O endereço HTTP local só funcionará se for aceito na configuração de desenvolvimento da Meta. Se a Meta exigir HTTPS para o caso configurado, será necessário preparar um retorno HTTPS correspondente antes de testar; o botão sozinho não contorna essa exigência. O serviço continua restrito a conexões loopback e não foi implantado na internet. Não expor o servidor de desenvolvimento como ambiente de produção.

Em desenvolvimento, testar com contas/pessoas habilitadas nos papéis de teste do aplicativo e com a Página acessível ao usuário autorizador. Uso por clientes externos depende da configuração de produção da Meta: permissões com acesso avançado/revisão, verificação empresarial quando exigida e requisitos de política de privacidade, desautorização e exclusão de dados. Esses cadastros e a aprovação não foram realizados nesta entrega. A plataforma precisará disponibilizar os endpoints/políticas exigidos na implantação de produção; não existe callback de desautorização/exclusão da Meta no servidor local atual.

Fontes de referência:
- https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api
- https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow/
- https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/
- https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/stories

## Atualização e desconexão

**Atualizar publicações e Stories** faz nova leitura autenticada. Quando há exibição habilitada, acessos à home pública renovam o cache após cinco minutos, sem tarefa agendada. Sem visitas não há atualização contínua. A home relê sua projeção a cada 30 segundos/retorno de foco. Conteúdo sem consulta bem-sucedida há mais de uma hora não é exibido. Se uma consulta de mídia falha, aquela seção é esvaziada; erro de autorização invalida ambas. Não se deve interpretar falha como conta sem publicações.

Page Access Tokens podem expirar ou ser revogados. O sistema indica necessidade de reconectar; não promete sessão permanente e não implementa renovação agendada. Não utiliza links arbitrários de paginação da API: consulta até 100 Páginas por cursores reconstruídos e até 25 mídias de cada tipo. Se a Página desejada não aparecer, revisar permissões e acessos na Meta.

**Desconectar desta loja** remove os tokens/cache locais e retira o conteúdo do website, sem alterar produtos, estoque, vendas ou notícias manuais. A concessão do aplicativo na Meta pode ser removida pelo próprio usuário nas configurações da rede. Não revogamos globalmente a concessão ao desconectar uma unidade, pois o mesmo autorizador pode atender outras unidades.

## Isolamento e segredos

Tokens e cache ficam cifrados com AES-256-GCM em `.orbita-local/instagram.enc`, chave aleatória em `.orbita-local/instagram.key`, arquivos privados e ignorados pelo Git/bloqueados pelo Vite. A chave e o cofre juntos permitem recuperar a integração: a cifra não protege contra o administrador do próprio computador. Estão separados de `workspace.json`, exportação/backup por loja e armazenamento do navegador. Copiar/restaurar backup de loja não transfere a conexão Instagram.

Estado OAuth aleatório, uso único, validade de 10 minutos, vínculo a cookie HttpOnly/SameSite=Lax, sessão, identidade e unidade. Login/logout invalida pendências. Permissão atual é revalidada antes e após a troca de código e em cada operação. Estado/cookie adulterado, replay, sessão trocada e vendedor sem permissão são recusados. O cookie local principal continua SameSite=Strict.

Código é trocado no servidor por token de usuário e depois token de maior duração; somente token de Página selecionada é persistido. Tokens nunca são devolvidos na API ou incluídos no HTML/URL de autorização. Requisições Graph usam hosts fixos, prazo/limite de resposta e prova HMAC do aplicativo nas chamadas autenticadas. O frontend recebe somente metadados e conteúdos projetados por lista permitida. URLs de imagem/vídeo são limitadas a domínios CDN da Meta; links de publicação ao Instagram.

## Validação e limites da entrega

Testes automatizados usam respostas Meta simuladas: estados/cookies/replay, sessão/permissão, escolha de Página, segregação de unidades, cifra e reinicialização, opt-in/seleção, expiração/revogação e projeção pública condicionada à publicação. Não houve autorização real da conta Play Bebidas: faltam aplicativo e credenciais configurados pelo responsável.

Disponível em Vite dev com servidor compartilhado. Build estático, adaptador Firebase e hospedagem pública ainda precisam do backend equivalente, armazenamento seguro de segredos/tokens, tarefas de renovação e callbacks/políticas de produção. O banco do sistema continua local e não requer Firebase para esses testes.
