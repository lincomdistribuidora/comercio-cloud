# Integração GitHub dos desenvolvedores Órbita

## Política de acesso

A função `developerContributions` usa o token administrativo do GitHub para criar a branch pessoal e aplicar rulesets antes de enviar convite de colaborador.

- **Somente branch pessoal**: o desenvolvedor recebe permissão de escrita, mas rulesets bloqueiam a criação, alteração e exclusão de outras branches. A branch pessoal `dev-orbita-{usuario_github}` fica liberada somente para aquele desenvolvedor e para a administração do repositório.
- **Escrita em todo o repositório**: libera gravação nas branches gerais, preservando as branches pessoais exclusivas. A `main` continua exigindo pull request, aprovação de code owner e aprovação após o último push.
- O arquivo `CODEOWNERS` define `@lincomdistribuidora` como responsável por revisão de todos os arquivos.
- Repositórios privados precisam de GitHub Pro, Team ou Enterprise para usar rulesets. O PAT precisa estar limitado a `lincomdistribuidora/comercio-cloud` e ter **Administration: write**, **Contents: write** e **Pull requests: read/write**.
- Cada branch-only ativo consome um ruleset próprio; a implementação respeita o limite de 75 rulesets por repositório e recusa ativar mais perfis do que o limite permite.

A aprovação e a sincronização falham sem enviar convite se o GitHub não aceitar a configuração das regras. Corrija o plano, escopo ou permissões indicados pela mensagem e sincronize o perfil novamente.

## Emulador local

Sem um token em `functions/.secret.local`, a aprovação é simulada e não altera o GitHub. Se colocar um token real nesse arquivo, as chamadas do emulador podem criar branches, alterar rulesets e enviar convites no repositório real. Não use o PAT de produção para testes locais que não devam alterar o GitHub.

Para executar os testes unitários das regras:

```powershell
cd functions
npm test
npm run check
```

## Produção

Depois de validar o commit na `dev`, cadastre ou atualize o segredo e publique somente a função:

```powershell
firebase functions:secrets:set GITHUB_DEVELOPER_ADMIN_TOKEN --project comercio-cloud
firebase deploy --only functions:orbita:developerContributions --project comercio-cloud
```

Ao atualizar o segredo, se o Firebase perguntar se deve reimplantar automaticamente, responda **N** e execute o deploy específico acima. Não é necessário build do frontend para alterações somente na função.
