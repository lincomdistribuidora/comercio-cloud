# Orbi: ajuda passo a passo

Botão **Ajuda passo a passo** no rodapé do sidebar. Abre um guia da página atual, com o mascote vetorial original Orbi, um robô lojista com avental verde e antena em órbita. Funciona no modo claro, escuro e em telas móveis.

O guia explica o módulo, a empresa selecionada, a pesquisa/autocomplete, o formulário presente, a consulta e a navegação. Somente controles existentes e visíveis entram na sequência; formulários de criação que não estão abertos não são apresentados como se estivessem. No celular, o menu fecha para liberar a tela e a etapa do seletor escondido é omitida.

Anterior/Próximo permitem revisar; Concluir, X ou Esc encerram. O diálogo anuncia conteúdo, mantém o foco no guia e torna a aplicação de fundo inerte para evitar cliques acidentais. O guia não abre cadastros, não aciona botões de negócio, não salva progresso nem executa comandos; reabrir começa novamente. Trocar de página/empresa encerra a apresentação.

Conteúdo por módulo em `src/domain/helpTour.js`; âncoras estáveis `data-help-*` no shell. `HelpTour.jsx` controla seleção de alvos, destaque, rolagem, modal e teclado. `OrbiAvatar.jsx` desenha o mascote em SVG, sem imagem remota, biblioteca adicional, IA ou envio de dados. Para novos passos, associe a âncora a um elemento real e mantenha textos consistentes com as permissões e capacidades implementadas.

Não é atendimento por IA nem um tour que executa uma venda fictícia: orienta a tela já aberta pelo usuário, preservando os dados.
