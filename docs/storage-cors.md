# CORS do Firebase Storage

O frontend acessa o bucket Firebase Storage a partir de duas origens:
- produção: `https://comercio-cloud.onrender.com`
- desenvolvimento Vite: `http://localhost:5173`

As regras de segurança em `storage.rules` controlam autorização; elas não configuram CORS. O arquivo `storage.cors.json` define as origens e métodos HTTP que o bucket pode aceitar no navegador.

## Aplicar a configuração no bucket

Pré-requisitos: Google Cloud CLI (`gcloud`) instalado e autenticado em uma conta com permissão para atualizar a configuração CORS do bucket.

Na raiz do repositório, execute:

```powershell
gcloud storage buckets update gs://comercio-cloud.firebasestorage.app --cors-file=storage.cors.json
```

Esse comando altera somente a configuração CORS do bucket. Não publica Functions nem altera `storage.rules`.

Para conferir a configuração aplicada:

```powershell
gcloud storage buckets describe gs://comercio-cloud.firebasestorage.app --format="json(cors_config)"
```

A configuração do bucket é independente de `firebase deploy --only storage`; publicar regras Firebase não aplica este arquivo automaticamente.

## Teste

Depois de aplicar a configuração, feche e reabra a página (ou faça um hard refresh) e teste a visualização da logo no painel. Se continuar falhando, registre a URL da requisição e o status HTTP no DevTools > Network, sem compartilhar tokens ou URLs que contenham credenciais.
