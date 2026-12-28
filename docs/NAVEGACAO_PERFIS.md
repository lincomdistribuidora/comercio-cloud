# Navegação dos perfis — 0.83.0 (28/12/2026)

## Padrão para desenvolvedores

- `SidebarSection` delimita grupos com linha discreta e título; no modo compacto, a linha e o rótulo acessível permanecem.
- `groupSidebarPages` recebe somente páginas já autorizadas. Preserva todas as entradas, inclusive novas páginas que ainda não tenham classificação. Não altera permissões, módulos, cobrança ou regras do backend.
- `SidebarToggle`, `sidebarPanelClass`, `SidebarBackdrop` e `SidebarMeta` padronizam a barra lateral nos perfis de empresa, administrador e sócio.
- Os grupos de empresa são área de trabalho, módulos operacionais, gestão da empresa, serviços da Órbita, ajuda e preferências de uso. Backup, exportação, uso, configurações e aparência não se misturam aos módulos operacionais.
- Administrador: administração, desenvolvimento e solicitações, financeiro, ferramentas, conta e configurações. A preferência de recolhimento é independente da empresa. O tema verde permanece.
- Sócio: atividade, financeiro, desenvolvimento e conta. Busca considera acentos e idioma.
- Vendedor: gaveta lateral aberta pelo menu, evitando reduzir o espaço da tela de vendas.
- Idioma e versão ficam no grupo de preferências; seletor por ícone no modo compacto. Versão é a do pacote instalado. Data da última integração à main, quando disponível, aparece no título acessível do link; a versão não implica deploy.
- Os textos de navegação e o painel administrativo inicial/lista de estabelecimentos foram localizados em pt-BR, en e ja. Módulos que ainda têm textos próprios em português precisam de revisão de i18n separada.
- O agrupamento não adiciona nenhuma Function nem modifica regras de acesso. Não há necessidade de deploy Firebase para esta versão.

## Homologação

1. Entrar como administrador em emulador vazio. Expandir/recolher, localizar idioma/versão, mudar para inglês e japonês, recarregar, cadastrar e simular uma empresa.
2. Como proprietário, conferir separação imediatamente antes de Backup e após Aparência, menu de suporte e opções de sócio/patrocínio; desativar módulos e conferir ausência no menu e busca.
3. Como sócio, validar grupos, busca, recolhimento, idioma, versão, logout e retorno ao cliente.
4. Como colaborador de diferentes módulos e vendedor, verificar somente páginas liberadas; abrir/fechar a gaveta do vendedor com idioma, versão e troca de tema.
5. Testar nos três idiomas, modo claro/escuro, zoom 90%, 100%, 150%, viewport móvel e desktop; alternar tamanho da janela e verificar fechamento do menu pela sobreposição e Escape.
6. Executar npm test, npm run i18n:check, npm run build -- --mode emulator e npm run quality:report. A homologação visual no projeto completo ainda deve ser realizada.
