# RelatÃ³rio temporÃ¡rio para anÃ¡lise

- Data: 2026-11-06 22:10:11
- Projeto: comercio-cloud
- DiretÃ³rio: D:\Area de trabalho nvme\LINCOM\comercio-cloud
- Este relatÃ³rio nÃ£o deve conter arquivos .env ou credenciais.

## Git - branch atual

```text
main
```

## Git - Ãºltimo commit

```text
068deac Merge pull request #12 from lincomdistribuidora/feat/production-migration-homologation
```

## Git - situaÃ§Ã£o da Ã¡rvore de trabalho

```text
?? gerar-log-ia-gpt.ps1
?? log-ia-gpt-temp.md
```

## Git - resumo das alteraÃ§Ãµes

```text
(sem saÃ­da)
```

## VersÃ£o do Node.js

```text
v22.23.4
```

## VersÃ£o do npm

```text
10.9.9
```

## VersÃ£o do Firebase CLI

```text
15.34.2
```

## ConfiguraÃ§Ã£o do Firebase (sem arquivos de ambiente)

```text
{
  "functions": [
    {
      "source": "functions",
      "codebase": "orbita",
      "predeploy": [
        "npm --prefix \"$RESOURCE_DIR\" run check"
      ]
    }
  ],
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "storage": {
    "rules": "storage.rules"
  },
  "emulators": {
    "auth": {
      "port": 9099
    },
    "firestore": {
      "port": 8080
    },
    "functions": {
      "port": 5001
    },
    "ui": {
      "enabled": true
    },
    "singleProjectMode": true,
    "storage": {
      "port": 9199
    }
  }
}
```

## Scripts do package.json das Functions

```text
{
  "name": "orbita-functions",
  "engines": {
    "node": "22"
  },
  "scripts": {
    "check": "node scripts/check.mjs",
    "test": "node --test test/*.test.js"
  }
}
```

## VerificaÃ§Ã£o estÃ¡tica das Functions

```text

> check
> node scripts/check.mjs
```

## Final dos logs do Firebase CLI

Nenhum firebase-debug.log encontrado nos locais verificados.
