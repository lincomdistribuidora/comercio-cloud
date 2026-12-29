# Simulação isolada de cliente e testes no navegador — v0.85.4

## Acesso administrativo
A simulação de empresas próprias já existente continua inalterada e **opera sobre os dados reais do ambiente escolhido**. Para diagnosticar uma empresa de cliente, use Administração → Estabelecimentos → Simular empresa do cliente. O link abre a fila de chamados filtrada pelo estabelecimento, nunca concede associação à empresa.

O proprietário abre um chamado vinculado à empresa e, no Suporte assistido, autoriza explicitamente **Simulação com dados do Firebase (sem alterar a empresa)**. Escolhe Produtos e/ou Vendas, duração (15/30/60 min) e confirma. O operador poderá consultar perfis ativos, selecionar proprietário (Produtos ou Vendas) ou vendedor (Vendas) e clicar em **Carregar dados do Firebase**. A autorização pode ser revogada, vence automaticamente e é verificada pelo servidor a cada consulta. O painel consulta a validade em intervalos de 15 segundos; o relógio local oculta a cópia no vencimento. A sessão mantém auditoria de acessos, sem armazenar a cópia do catálogo.

O servidor consulta a empresa exclusivamente a partir do chamado autorizado; não aceita trocar de tenant no payload, alterar vínculos, autenticar como funcionário, obter token de cliente ou gravar dados comerciais. Usa a projeção de catálogo e permissões do vendedor, inclusive módulos, estoque, arquivamento, paginação, caixa e preços. O painel indica a data/hora da consulta, a revisão e as contagens de itens reais no banco (ativos, arquivados, com estoque e elegíveis no PDV). Conta todos os registros no limite explícito de 2.000 produtos (acima disso recusa a consulta, sem mostrar contagem parcial como total). A lista limita a 200 vínculos ativos. Apenas Produto/Vendas são contemplados nesta versão.

- Produtos: editor simplificado de cópia local, com inclusão, edição de nome/categoria/preço/estoque e exclusão. Não abre o módulo administrativo real da empresa.
- Vendas: reaproveita o componente do PDV, com pesquisa, filtros, cálculo, quantidade, pagamentos e confirmação local. Uma venda simulada reduz somente a quantidade na cópia. Nenhuma venda/baixa de estoque real é feita.
- O perfil selecionado é o vínculo real da empresa. Não são carregados fotos, clientes, histórico de vendas, caixa financeiro, senhas, custos de compra ou documentos de RH. As preferências locais do dispositivo remoto, o cache protegido e a fila offline não podem ser reproduzidos pelo servidor. Não há persistência da cópia em IndexedDB/localStorage/sessionStorage nem transmissão de operações. Encerrar, trocar perfil/tela, consultar novamente ou revogar descarta a cópia. Não há acesso ao mouse ou ao teclado remoto.
- Cadastro que está somente na fila offline do proprietário não será contado no Firebase. Se o banco tiver 4 itens, o problema deverá ser tratado no dispositivo do proprietário (revisar a fila, baixar backup antes de mexer). Se houver >20, comparar os ativos do banco com a visão real do vendedor e o limite de paginação/filtro; enviar também os diagnósticos do dispositivo.

## Testes funcionais automatizados
Pré-requisitos: Node 22, Firebase CLI compatível com o Java instalado (CI usa 15.1.0 e Java 21), dependências do frontend e Functions, Chromium do Playwright. Os testes **nunca** devem usar produção, credenciais reais nem dados reais. Usam exclusivamente o projeto fictício `demo-orbita-e2e` e o servidor Vite em 127.0.0.1:4178. Os fixtures validam projeto e endereços locais dos emuladores antes de inicializar o Admin SDK; o navegador bloqueia requisições externas. O projeto não importa nem exporta dados do seu emulador habitual. O executor também isola a configuração da Firebase CLI e usa uma credencial ADC descartável, gerada apenas para o projeto fictício. Se a CLI exibir o aviso genérico sobre ADC, a credencial usada pelo executor é fictícia; nunca informe credenciais de produção nos testes.

Com todas as instâncias de Vite/Emulator relevantes encerradas:
```powershell
npm ci
npm ci --prefix functions
npx playwright install chromium
npm run quality:e2e
```

O comando inicia Auth, Firestore, Functions e Storage emuladores, compila um bundle isolado em `temp/e2e-dist` (sem carregar dotenv local), sobe o Vite Preview no modo e2e e o Playwright executa os cenários no Chromium. O bundle não substitui `dist/` e não deve ser publicado. Encerra os processos ao final. Porta 8080 ocupada indica outro Firestore Emulator aberto; pare-o normalmente em vez de apagar seus dados. Para ver os resultados:
```powershell
npx playwright show-report temp/e2e-report
```
São gerados relatório HTML, JSON e artefatos de falha locais em `temp/` (já ignorado no Git). Em caso de falha no login, o relatório também inclui um diagnóstico com URL, texto da tela e erros do navegador. Apenas dados fictícios; revise antes de compartilhar. O workflow de navegador é independente da evidência `quality:integration` (que continua executando testes de integração Firestore). Executa em Linux a cada push para dev e também em Windows quando uma PR para main é aberta/atualizada ou o workflow é acionado manualmente. Pode ser exigido na proteção de branch depois de rodar e validar a primeira execução.

Cenários de regressão iniciais: autenticação real emulada, consentimento e revogação entre sessões, perfil restrito, 24 produtos na base (dois arquivados e quatro ativos zerados), busca para além dos 4 primeiros, filtro de estoque, calculadora preservando valores, alteração/exclusão/inclusão somente na cópia, venda simulada, checagem dos dados reais após a venda, atualização manual do catálogo do vendedor. São testes ponta a ponta de fluxos críticos, não uma cobertura completa de todas as telas, todos os segmentos, browsers e dispositivos. A proteção de cache/disco e os fluxos de produção precisam ser testados no próprio ambiente do cliente.

## Deploy
Após homologar e incorporar a PR dev → main conforme fluxo do Órbita, publicar a Function **supportTickets** e o frontend correspondente. Nenhuma mudança nas regras/índices Firebase nem em Functions de venda, estoque ou workspace. Não é preciso importar a base real para o emulador. Não use chaves administrativas de produção para executar os testes.
