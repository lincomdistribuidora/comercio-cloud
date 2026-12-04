# Integração GitHub dos desenvolvedores Órbita

## Emulador local

Sem credencial, a aprovação é simulada: não cria branch nem convite e não libera o repositório. O perfil mostra explicitamente esse estado.

Para testar um convite real, configure um token fine-grained do GitHub limitado ao repositório `lincomdistribuidora/comercio-cloud`, com permissão de repositório **Administration: read/write** e **Contents: read/write**. Não cole o token no chat nem no código.

No Firebase Emulator, crie `functions/.secret.local` com uma linha:

```env
GITHUB_DEVELOPER_ADMIN_TOKEN=seu_token
```

Reinicie os emuladores. Ao sincronizar um desenvolvedor, selecione **Escrita em todo o repositório** e confirme a ação: isso cria a branch pessoal a partir de `main` (se ainda não existir) e envia convite de colaborador com permissão Write. O convidado precisa aceitar o convite do GitHub. Essa opção permite leitura do repositório privado inteiro.

Sem o token, deixe `functions/.secret.local` ausente e use o emulador normalmente; o estado ficará como simulado.

## Produção

Cadastre o segredo pelo Firebase CLI e associe a secret à função, conforme já feito no código:

```bash
firebase functions:secrets:set GITHUB_DEVELOPER_ADMIN_TOKEN --project SEU_PROJETO
firebase deploy --only functions:orbita:developerContributions --project SEU_PROJETO
```

## Escopo por branch

A opção **Somente branch pessoal** ainda não é aplicada nem validada automaticamente pelo Órbita. O fluxo falha em modo real em vez de enviar convite amplo sob uma permissão enganosa. Em repositórios privados, regras de branch dependem do plano do GitHub; sem proteção de main, escrita ampla pode permitir push direto para main.
