# Diretrizes de produto — configurações, módulos e operação offline

> Documento de diretrizes de produto e operação offline. Distingue recursos implementados, comportamento específico da branch `homologacao` e propostas ainda não homologadas (revisão de 30/11/2026).

## 1. Princípio de configuração por estabelecimento

O proprietário deve escolher as políticas operacionais da própria loja. A configuração precisa ser persistida no tenant, apresentada aos operadores quando afetar uma ação e aplicada no backend — nunca somente por esconder ou habilitar botões no frontend.

### 1.1 Venda com estoque insuficiente

**Status:** política de estoque sem saldo insuficiente está implementada no frontend, Cloud Functions e adaptador local. A validação de homologação e de experiência continua sob responsabilidade do produto.

Configuração já adicionada em Configurações da loja:

- **Bloquear venda sem estoque:** ao tentar adicionar/confirmar item sem saldo suficiente, informar que a loja configurou o bloqueio e indicar o saldo disponível.
- **Permitir venda com alerta:** permitir que o operador prossiga após visualizar o saldo insuficiente e confirmar a decisão. A baixa gera movimentação vinculada à venda, registrando quantidade, saldo anterior, saldo resultante, data e usuário.
- O padrão inicial é conservador (bloquear). O proprietário pode ativar a permissão para saldo negativo. A confirmação da venda apresenta alerta com saldo atual e saldo projetado.

Regras obrigatórias independentemente da opção:
- A venda confirmada deve gerar exatamente uma movimentação de estoque.
- Saldo negativo deve ser explícito, auditável e aparecer nos relatórios.
- Estoque mínimo deve continuar gerando a relação de reposição; produtos com saldo negativo devem receber destaque.
- Reenvio da mesma operação após timeout/reconexão não pode duplicar venda, baixa ou lançamento financeiro (idempotência).
- A política deve ser validada no backend no momento da confirmação, considerando vendas simultâneas.

**Decisão ainda aberta:** a primeira implementação aplica uma política geral do estabelecimento. Permissão por usuário/perfil ou por produto pode ser avaliada em uma próxima etapa.

### 1.2 Financeiro e meios de pagamento

A loja deve configurar quais formas de pagamento aceita e quais geram:
- recebimento imediato no caixa;
- valor a receber / conta do cliente;
- lançamento futuro ou condição parcelada;
- taxas ou observações, quando aplicável.

A escolha de forma de pagamento precisa determinar o lançamento correspondente. Não registrar automaticamente como dinheiro recebido uma venda a prazo. Não tratar essa configuração como integração bancária, adquirente ou conciliação.

**Ponto de produto para confirmar:** quais opções devem ser configuráveis: Pix, dinheiro, débito, crédito, transferência, boleto, fiado/conta do cliente e outras? É necessário definir também se cartão será somente registro manual até existir integração com adquirente.

## 2. PWA e instalação em dispositivos

Na versão atual do repositório, há manifesto PWA, service worker no build de produção e botão de instalação na home pública. O manifesto declara ícones PNG de 192×192 e 512×512 para cumprir os critérios de instalação do Chrome. Na branch `homologacao`, o evento de instalação é capturado desde a entrada da aplicação; o botão usa o prompt nativo quando disponível, oferece instruções nos demais navegadores e, quando aberto em modo instalado, informa isso e leva à tela inicial. A detecção em uma aba comum depende do suporte do navegador; o service worker guarda somente o shell e recursos estáticos.

Compatibilidade esperada:
- **Android:** instalar pelo prompt de navegador compatível ou menu do navegador.
- **iPhone/iPad:** Safari → Compartilhar → Adicionar à Tela de Início.
- **Windows/Linux:** Chrome, Edge e outros navegadores desktop compatíveis podem oferecer “Instalar aplicativo”.
- A disponibilidade real depende do navegador, versão, HTTPS, ícones e critérios de instalação.

### Limite de segurança do cache atual

O service worker guarda apenas recursos estáticos da aplicação e o shell HTML. Não guarda chamadas Firebase, autenticação, vendas, estoque, clientes ou dados financeiros. Portanto, **esta entrega não declara que o sistema comercial funciona offline**. O botão PWA e a abertura do shell instalado são uma etapa separada da sincronização segura dos dados.

## 3. Portal de sócios, catálogo e alertas

O portal de sócios permite conhecer os módulos ativos organizados por departamentos, compor o catálogo público e montar um orçamento inicial predefinido por segmento. A composição pode ser simulada com seleção de módulos, páginas e componentes. O cálculo é R$ 1,00 mensais por página selecionada mais R$ 0,01 por cada componente selecionado naquela página (rótulo, campo, lista, botão e demais itens). Itens marcados como obrigatórios ficam travados na composição. O catálogo mostra a contagem usada em cada página e o total muda imediatamente com as seleções; a simulação não contrata nem gera cobrança. A solicitação de novo módulo usa a mesma Central de suporte dos clientes e fica identificada como perfil de sócio no chamado.

Cada usuário configura as categorias de alertas e a permissão separadamente em cada dispositivo. A administração da plataforma pode consultar somente usuários que permitiram notificações e enviar alertas para todos, clientes ou sócios, respeitando as preferências salvas. Para o envio real, configure `VITE_FIREBASE_VAPID_KEY`, ative Web Push no Firebase, implante `notificationCenter` e valide em HTTPS. No iPhone/iPad, instale pela Tela de Início e abra pelo ícone antes de solicitar a permissão. Compatibilidade e fluxo podem variar conforme sistema e navegador; valide em dispositivos reais.

## 4. Estratégia de funcionamento offline e sincronização

O requisito do produto é que, depois do primeiro carregamento, a aplicação reduza buscas repetidas e mantenha dados locais para tolerar quedas de internet. Em múltiplos dispositivos, as alterações precisam convergir sem perda nem duplicidade.

### Etapas propostas

1. **Cache de leitura:** persistir localmente dados permitidos e versionados por tenant/usuário, com data da última sincronização. Nunca misturar cache de empresas diferentes.
2. **Fila de comandos offline:** gravar comandos pendentes com UUID idempotente, tenant, usuário, horário do dispositivo, versão base e payload mínimo.
3. **Reconexão:** enviar a fila ao backend em ordem segura, obter confirmação individual e reconciliar o estado canônico retornado pelo servidor.
4. **Conflitos:** definir regras por entidade. Estoque e dinheiro não podem usar “última gravação vence” sem controle transacional.
5. **Visibilidade:** exibir status online/offline, quantidade de operações pendentes, última sincronização e falhas que exigem intervenção.
6. **Expiração e logout:** limpar ou invalidar dados sensíveis conforme política; bloquear acesso ao cache depois de logout ou troca de conta.
7. **Auditoria:** registrar autor, dispositivo, horário local e horário do servidor, identificador idempotente e resultado da sincronização.

### Rede local sem internet

Dois navegadores em aparelhos diferentes não compartilham automaticamente o IndexedDB ou o cache PWA, mesmo conectados ao mesmo Wi-Fi. Para vender em um dispositivo e atualizar outro sem internet, seria necessário um componente local de sincronização (por exemplo, serviço/servidor local na rede), com descoberta de dispositivos, autenticação, criptografia, firewall/portas, eleição de fonte de verdade e resolução de conflitos.

Isso deve ser tratado como projeto separado e opcional. Primeiro é necessário validar o modo offline individual com fila idempotente e sincronização com a nuvem; depois avaliar o servidor local/LAN.

## 4. Módulos por segmento — propostas para prototipação e feedback

Os itens abaixo são ideias de escopo, não funcionalidades disponíveis. Devem ser liberados por módulo somente depois de implementar regras, permissões, relatórios e testes.

### Distribuidora / atacado
- catálogo com unidade, embalagem e fator de conversão;
- preço por tabela/cliente e quantidade mínima;
- estoque por depósito/local;
- pedido, separação, conferência e expedição;
- compras, entrada parcial, custo e reposição;
- limite de crédito e conta do cliente;
- venda com saldo insuficiente conforme política do proprietário.

### Mercado / mercearia
- PDV rápido e busca por código de barras;
- itens pesáveis e unidades fracionadas quando aplicável;
- operador, abertura/fechamento de caixa, sangria e suprimento;
- cancelamento/devolução com autorização;
- alerta de validade e lote como etapa própria;
- reposição e inventário.

### Padaria / açougue
- produtos por peso/unidade;
- produção e ficha técnica/insumos;
- perdas, validade e lote;
- encomendas e retirada;
- PDV e fechamento de caixa.

### Restaurante / lanchonete
- mesas/comandas e pedidos por mesa;
- salão, balcão, retirada e delivery;
- impressão/monitor de preparo por setor;
- adicionais, observações e combos;
- fechamento parcial e divisão de conta;
- ficha técnica e baixa de insumos;
- taxa de serviço e entregas configuráveis.

### Tabacaria / loja especializada
- catálogo e variações;
- controle de estoque e alertas;
- preço promocional e combos;
- venda rápida e cadastro opcional de cliente;
- restrições legais e de idade devem ser avaliadas antes de qualquer implementação de fluxo de venda.

### Barbearia / salão
- cadastro de profissionais e serviços;
- agenda, duração, intervalo e bloqueios;
- confirmação, cancelamento e fila de espera;
- comissão por serviço/profissional;
- histórico do cliente e preferências;
- pacotes e fidelidade como módulos posteriores.

### Vendedor independente
- catálogo pessoal;
- lista de clientes e pedidos;
- tabela de preço e margem;
- registro de recebimentos e pendências;
- compartilhamento de catálogo/link público;
- acompanhamento de entrega/retirada.

### Outros segmentos

Imobiliária, clínica, farmácia, petshop, advocacia e engenharia exigem levantamento específico. Não habilitar esses segmentos apenas por adicionar uma opção ao cadastro: cada um tem entidades, permissões, documentos, agenda e regras próprias.

## 5. Critérios de aceite para os próximos ciclos

- [ ] Proprietário consegue configurar a política de venda sem estoque.
- [ ] Operador recebe mensagem clara antes de prosseguir ou ao ser bloqueado.
- [ ] Backend aplica a política e impede bypass por chamada direta.
- [ ] Venda, baixa de estoque e financeiro são atômicos/idempotentes.
- [ ] Estoque negativo e estoque mínimo aparecem corretamente nos relatórios.
- [ ] Proprietário configura meios de pagamento e respectivos destinos financeiros.
- [ ] PWA pode ser instalado nos navegadores/dispositivos suportados.
- [ ] Instalação abre a aplicação em modo standalone e mantém rotas hash.
- [ ] Shell estático abre após uma primeira visita sem rede, sem prometer operações comerciais offline.
- [ ] Cache é invalidado no logout/troca de conta quando houver cache de dados em ciclos futuros.
- [ ] Fluxo offline posterior tem fila, idempotência, conflitos e telemetria.
- [ ] Cada módulo vertical tem casos de teste próprios antes de ser habilitado.

## 6. O que precisa ser decidido pelo produto

1. A permissão de vender sem estoque será geral, por perfil, por produto ou configurável nos três níveis?
2. Quais meios de pagamento e quais destinos financeiros devem existir inicialmente?
3. No modo offline, quais ações podem ser enfileiradas (venda, recebimento, ajuste, compra) e quais devem ser bloqueadas?
4. A operação em rede local sem internet é requisito obrigatório ou uma evolução opcional após sincronização nuvem?
5. Quais segmentos devem ser prototipados primeiro depois da base SaaS: distribuidora, mercado, restaurante, barbearia ou vendedor independente?
