# Administração delegada e atalhos por empresa — 0.98.1

## Estagiários e supervisão
1. O estagiário entra na área DEV, vincula o GitHub, solicita acesso e aceita o convite.
2. O administrador principal aprova o DEV com **somente branch pessoal**. Se o status ainda for "Convite enviado", depois que o convidado aceitar, use **Salvar e configurar GitHub** para atualizar a confirmação.
3. O estagiário abre Administração da plataforma (`/#/administracao/login`), escolhe a conta e solicita a delegação.
4. O administrador principal abre **Desenvolvedores Órbita → Administradores delegados · Estagiários**, aprova ou revoga.
5. O delegado pode abrir a documentação DEV e revisar pedidos de outros DEVs já ativos destinados à própria branch. O candidato solicita usando o GitHub do delegado. A entrega é por PR da branch do candidato à branch pessoal do delegado; esta aprovação não concede convite GitHub nem permissão de escrita adicional.
6. As ações globais continuam restritas ao administrador principal. Revogar/desativar o DEV ou alterar sua política de branch invalida a delegação; a Function verifica esses vínculos a cada ação protegida. O acesso ao GitHub e aos PRs segue os rulesets existentes, não as aprovações de colaboração do Órbita.

## Atalhos instaláveis
- Abra o menu lateral do proprietário ou o **Menu do vendedor** → **Aplicativos** → **Instalar ADM** ou **Instalar VENDAS**. Se já estiver na janela dedicada e o navegador disponibilizar a instalação nativa, o clique abre a confirmação diretamente. Fora dela, a janela dedicada inicia o fluxo de instalação: clique em **Instalar agora** quando disponível e confirme no navegador. Instalação silenciosa não é permitida.
- O aplicativo ADM compartilha a sessão Firebase principal do navegador; VENDAS usa uma instância Firebase nomeada separada. No primeiro acesso, autentique o vendedor na janela de Vendas (senha de loja ou Google, conforme a conta autorizada). Não há credenciais nos atalhos.
- A empresa e a função são validadas contra as associações de cada conta. Uma conta sem associação correspondente precisa trocar de conta, em vez de abrir outra empresa.
- **Abrir ADM/VENDAS** permite alternar entre as janelas. Um link explícito de login em uma janela normal oferece a escolha de continuar com a conta atual ou entrar com outra.
- Para instalar, use Chrome/Edge com HTTPS ou localhost; em iOS, Safari → Adicionar à Tela de Início. O SO pode abreviar o nome. Se houver uma instalação antiga genérica, ela pode ser removida separadamente.
- Localmente, com os emuladores de `demo-orbita-local` ativos e a configuração `.env.emulator.local` validada, compile com `$env:VITE_ENABLE_OFFLINE_SHELL='true'; npm run build -- --mode emulator` e abra com `npm run preview -- --host 127.0.0.1 --port 4173`. Execute o teste com a mesma origem (hostname/porta) para ambos os perfis. No Vite dev em localhost também é possível testar a instalação: somente as janelas dedicadas usam um worker de rede sem cache; módulos, HMR e dados permanecem fora dele. A compilação continua necessária para testar o shell offline real.
- Antes de voltar ao Vite dev, finalize o preview. A limpeza automática remove workers incompatíveis e caches de shell antigos, preservando o worker de instalação durante o Vite dev e o shell de produção durante o preview offline.

## Deploy
A nova Function `platformDelegation` usa a região `southamerica-east1`. Não há novas permissões de cliente nas regras Firestore; as coleções administrativas são acessadas exclusivamente pela Function e já estão cobertas pela regra padrão de negação. Após homologar e integrar o código, deploy granular desta função.
