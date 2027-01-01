# Largura adaptativa e tamanho da fonte (0.98.3)

- Administração da plataforma, portal de sócio e páginas públicas usam toda a área disponível, respeitando o espaçamento de borda. Textos longos, formulários de autenticação e conteúdo de leitura deliberadamente mantêm larguras confortáveis.
- O tamanho da fonte é uma preferência local do dispositivo/navegador, compartilhada entre perfis e páginas públicas. Começa em 100%, ajustável de 25% a 200% em incrementos de 5%. O controle deslizante possui prévia imediata, teclado e restauração de 100%; não altera a empresa nem o perfil de acesso. Preferências salvas acima de 200% são limitadas a 200% na primeira abertura.
- A escala é aplicada à tipografia, sem modificar a unidade rem raiz, as larguras da sidebar ou os breakpoints. O zoom nativo do navegador continua independente. Com escala de 175% ou superior, as grades identificadas refluem em uma coluna e o cabeçalho público passa a usar o menu compacto. Tabelas operacionais extensas podem exigir rolagem interna.
- O atalho flutuante permanece estável e disponível mesmo com sidebar fechada ou sem login. O usuário também pode ajustar pela sidebar expandida ou aparência. Evite criar controles independentes: reutilize FontScaleControl e os tamanhos tipográficos Tailwind.
- Use orbita-fluid em contêineres de página e orbita-adaptive-grid em grades de cards responsivos. Não aplique a classe a calendários de sete colunas ou grades que representem dados estruturados.

## Roteiro de homologação
1. Abrir home, planos, agenda, atualizações, suporte, login, sócio e administrador; verificar larguras em tela ampla, notebook e celular.
2. Alterar a fonte para 25%, 100%, 175% e 200%. Confirmar prévia, teclado, restauração, persistência após recarga e continuidade da preferência ao trocar de perfil.
3. Variar também o zoom nativo do navegador e abrir/recolher o menu. O controle de recuperação deve continuar alcançável; conferir menus, cabeçalhos, formulários e rolagem interna das tabelas.
4. Verificar claro/escuro, três idiomas e empresa em simulação. Validar com leitor de tela e teclado quando disponível. A faixa de 25–200% não substitui auditoria WCAG nem significa certificação de todos os fluxos em cada extremo.
