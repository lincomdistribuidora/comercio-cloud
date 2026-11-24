# Teste local compartilhado

`npm run dev` inicia também uma base local, sem Firebase. Requer Node 22 ou superior. Dados são gravados em `.orbita-local/workspace.json`, ignorado pelo Git e bloqueado no servidor de arquivos do Vite. Guarde essa pasta: ela contém os cadastros e senhas derivadas; não a publique. Sessões HttpOnly independentes por navegador; reiniciar o servidor exige login novamente, sem perder cadastros. Acesso apenas pelo próprio computador.

## Primeira transferência

1. Abra `http://localhost:5173/#/login` no mesmo perfil, endereço e porta onde cadastrou o dono e Gabriel. Não limpe os dados do navegador.
2. Clique **Transferir meus cadastros para o servidor local**. O botão aparece somente se há uma base antiga no navegador e o servidor ainda está vazio. Preserva as senhas derivadas e todos os cadastros operacionais; não transfere uma sessão autenticada nem apaga a cópia original.
3. Entre como dono com o e-mail e a senha local já cadastrados. Não use a senha do Gmail, salvo se escolheu a mesma para teste.
4. Abra uma janela InPrivate no link da loja informado em Configurações. Gabriel usa seu identificador e a senha definidos em Equipe e acessos. O dono continua logado na janela normal.

O servidor já preenchido recusa outra transferência, evitando substituir dados por uma cópia antiga. Não recrie a conta para recuperar acesso. Senhas desconhecidas não são redefinidas automaticamente; o dono autenticado pode definir uma nova senha do funcionário.

## Limites desta etapa

Arquivos e imagens ainda ficam no IndexedDB de cada navegador: a transferência compartilha cadastros, estoque, vendas, mesas e credenciais, mas não copia arquivos. Backups de mídia devem ser feitos na janela original. Rascunhos continuam por aba. Use Atualizar para consultar alterações feitas em outra sessão. Não há sincronização em tempo real nem acesso entre computadores. O servidor serializa operações e grava dados atomicamente; sessões não são persistidas no arquivo.

O middleware só existe em `vite dev`; não é backend de produção. Build/preview mantém o modo de navegador. `VITE_LOCAL_SERVER=false` também permite retornar ao adaptador antigo para diagnóstico. Nenhum serviço Firebase é acionado quando `VITE_DATA_ADAPTER=demo`.

Exceção de mídia: a logo do site público pode ser sincronizada para o servidor local pelo módulo Site da loja. Fotos e anexos gerais continuam no navegador.
