# Exportação temporária pelo navegador

Tela local da Órbita para gerar o mesmo JSON aceito por **Backup e restauração → Restaurar backup**, sem instalar gcloud ou gerar chave administrativa.

## Configuração

Atualize a branch, instale dependências se necessário e crie/edite `.env.local` na raiz do projeto novo. Preserve outras variáveis existentes; acrescente as do legado e mantenha o adaptador local:

```env
VITE_DATA_ADAPTER=demo
VITE_ENABLE_LEGACY_EXPORT=true
# Somente para reexibir a ferramenta em manutenção futura:
VITE_SHOW_LEGACY_EXPORT_MENU=true
VITE_LEGACY_FIREBASE_PROJECT_ID=distribuidora-play-boy
VITE_LEGACY_FIREBASE_API_KEY=COLE_A_API_KEY_WEB_DO_PROJETO_ANTIGO
VITE_LEGACY_FIREBASE_AUTH_DOMAIN=distribuidora-play-boy.firebaseapp.com
# Opcional: appId da configuração web antiga
VITE_LEGACY_FIREBASE_APP_ID=
```

A configuração web é a mesma usada no frontend antigo. Não use a API key do projeto `comercio-cloud` nesses campos. Variáveis `VITE_FIREBASE_*` do sistema novo ficam separadas. O exportador bloqueia outro ID de origem.

**Não coloque senha, token ou JSON de service account em nenhuma variável `VITE_*`.** Variáveis VITE são entregues ao navegador. E-mail e senha são digitados na tela; não envie essas credenciais no chat. `.env.local` já está ignorado pelo Git.

Reinicie o servidor após editar o ambiente:

```bat
npm run dev
```

Abra `http://localhost:5173` (ou a porta indicada pelo Vite). A opção só aparece com `npm run dev`, flag habilitada, adaptador local e hostname localhost/127.0.0.1/IPv6 local. Não fica disponível no build de produção, em domínio publicado ou no adaptador Firebase novo.

## Uso

1. Entre como dono de uma unidade da Órbita local.
2. No sidebar abra **Exportar sistema antigo**.
3. Faça login com **o usuário que acessa o aplicativo antigo**, com permissão de leitura em `produtos`, `clientes` e `vendas`. A conta do Console Firebase não é necessariamente um usuário Firebase Auth com senha no aplicativo.
4. Clique **Ler produtos, clientes e vendas**. Confira as contagens das três tabelas.
5. Quando terminar, clique **Baixar arquivo para importar**. O arquivo é `orbita-legacy-v1`, com as três coleções e ID `distribuidora-play-boy`.
6. Desconecte do legado. Selecione a empresa de teste na Órbita e abra **Backup e restauração → Restaurar backup**. Use o JSON baixado.

Não é preciso trocar o adaptador da Órbita para Firebase nem inicializar `comercio-cloud` para esse teste. A conexão do legado usa uma aplicação Firebase nomeada separada, autenticação só em memória e cache Firestore em memória. Sair da tela encerra a conexão. A tela não usa o componente de login/cadastro antigo, não cria usuário, não chama Functions e não grava documentos ou altera regras.

## Permissões e consistência

O SDK cliente respeita integralmente as regras Firestore e a autenticação do projeto antigo. Erro de permissão exige conferir a conta já autorizada no aplicativo antigo; não afrouxe as regras para permitir a exportação. A chave web não é autorização de leitura por si só. Falha de login, rede, permissão, cancelamento ou limite impede liberar um arquivo parcial.

As leituras são feitas no servidor em páginas de 500, por ID de documento. O ID real prevalece sobre um campo id embutido; esse campo é preservado como alias para remapear vínculos. Aliases ambíguos não são resolvidos automaticamente. Clientes com e-mail/telefone direto também são preservados.

Para um teste, pode usar o retrato atual. Para a migração definitiva, pause temporariamente lançamentos/edições no legado durante leitura e conferência: as páginas não formam um snapshot transacional único. Mantenha a produção antiga como referência até validar estoque, saldos e histórico na unidade de teste.

Limites iguais ao importador completo: 20.000 registros por tabela e arquivo até 10 MB. Se exceder, a tela informa e não trunca dados; os limites/estratégia devem ser adaptados. Mídias, usuários/senhas, equipe e fornecedores não fazem parte desta exportação.

Depois do teste, altere `VITE_ENABLE_LEGACY_EXPORT=false` e reinicie o Vite para ocultar a tela. As configurações reais e o acesso à produção ainda devem ser validados no computador do proprietário; os testes automatizados não conectaram ao Firestore de produção.
