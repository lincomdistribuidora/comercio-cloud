# Internacionalização

O Órbita oferece Português (Brasil), English e 日本語. O idioma salvo pela pessoa usuária tem prioridade; quando não houver preferência, a aplicação detecta o idioma do navegador e usa Português (Brasil) como padrão.

## Regras para novas telas e componentes

1. Todo texto visível deve vir de uma chave do i18next: títulos, navegação, botões, campos, ajuda, mensagens de validação, estados vazios, notificações, diálogos e atributos de acessibilidade.
2. Adicione a mesma chave e tradução revisada em `src/locales/pt-BR.json`, `src/locales/en.json` e `src/locales/ja.json` no mesmo commit.
3. Use `useTranslation()` e chaves agrupadas por tela/funcionalidade. Não use texto fixo como fallback e não copie textos de um idioma para outro.
4. Ao criar uma tela, inclua seu arquivo na lista `files` em `scripts/check-i18n.mjs`. O verificador confirma que todas as chaves literais usadas existem nos três idiomas.
5. Rode `npm run i18n:check` e `npm run lint` antes de enviar a alteração. Para conferir traduções, altere o seletor de idioma sem recarregar a página e revise a tela inteira, inclusive menus, diálogos e mensagens.

## Idioma e formatação

A configuração central fica em `src/i18n.js`. Salve a preferência através do seletor existente; não crie estados de idioma independentes por tela. Use `Intl.NumberFormat`, `Intl.DateTimeFormat` e recursos do i18next para formatar datas, números e mensagens de acordo com o idioma atual. Valores monetários existentes permanecem em reais até que a regra comercial seja alterada.
