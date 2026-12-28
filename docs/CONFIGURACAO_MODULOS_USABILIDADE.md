# Configuração de módulos e usabilidade — 0.82.0

A seleção de segmentos recomenda módulos, mas não obriga a empresa a operar todos eles. O catálogo de domínio é compartilhado entre interface e Firebase. Caixa, Despesas, Financeiro, Estoque, Compras e Comunicação têm escolhas próprias. Compras depende de Estoque; desativar estoque também retira compras. O orçamento estima páginas/componentes, sem repetir a página de compras no estoque ou de despesas no financeiro.

## Compatibilidade e segurança

- Empresas legadas (versão 0/1 de seleção) mantêm Comunicação, Caixa e Despesas quando aplicável, e Compras quando Estoque estava ativo. Ao salvar a seleção, grava-se versão 2, que respeita as escolhas explícitas.
- Desativar módulos não apaga registros. Feche qualquer caixa aberto antes de desativar Caixa. A política de caixa deixa de exigir sessão enquanto o módulo estiver desabilitado; alterações invalidam a versão da política no PDV.
- Menus administrativos essenciais (empresa, visão geral, perfil, configurações, aparência, backup, uso e suporte) não são módulos comerciais. No transporte existe um acesso-base, exigido para os perfis operacionais.
- Permissões do colaborador continuam necessárias. A seleção não concede acesso a uma empresa ou perfil que o usuário não possui.
- O orçamento representa o catálogo estimado, não uma fatura automática.

## Homologação local

1. Iniciar Firebase Emulator e Vite em terminais separados. Testar administrador da plataforma sem empresa e simular uma empresa própria.
2. Criar distribuidora, desmarcar Caixa, Despesas e Comunicação, conservar Financeiro; conferir sidebar, atualizar navegador e editar aparência sem restaurar módulos.
3. Ativar Caixa, abrir sessão, tentar desativar (deve bloquear), fechar, desativar e testar PDV com configuração atualizada. Reativar e confirmar histórico.
4. Desativar Compras com Estoque ativo; testar a navegação. Desativar Estoque e confirmar que Compras também é desmarcado.
5. Repetir com RH, restaurante, barbearia, corretor, construtora e transporte (solicitação/aprovação). Conferir módulos, permissões, orçamento, menus de colaborador, modo claro/escuro e regressões.
6. Sócio: expandir/recolher menu, buscar, verificar a lateral em zoom 90%, 100% e celular; fechar menu pelo fundo ou Escape. Abrir Aparência, selecionar tema, editar variantes, fonte, contraste e salvar. Confirmar persistência.
7. Cadastro e edição: recolher cards, conferir vermelho para pendências obrigatórias e amarelo para opções; preferências pessoais são opcionais, com consentimento e exclusão.

## Pendências

Homologar em navegador e Firebase Emulator com massa real; verificar adaptadores locais/offline, i18n completa, regras de dependência adicionais de cada segmento, e funcionalidades do Transcol com os arquivos operacionais reais. Não substitui a aprovação de produção.
