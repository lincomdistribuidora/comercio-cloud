# Migração de dados Firebase legados — inventário e validação segura

> **Atualizado em 08/12/2026.** Este documento substitui o procedimento antigo que orientava executar a homologação usando o projeto Firebase de produção. Não use o projeto de produção para testes ou ensaios de migração. A branch `dev` não cria um ambiente de staging.

Consulte também [estado atual do Órbita](ESTADO_ATUAL_2026-12-08.md), [autenticação e segurança](AUTENTICACAO_E_SEGURANCA.md) e [checagens de qualidade](QUALITY_CHECKS.md).

## Escopo implementado

O repositório contém um fluxo de exportação/importação para dados legados:

- exportação de leitura das coleções legadas `produtos`, `clientes` e `vendas`, com paginação e limite documentado no código;
- arquivo versionado `orbita-legacy-v1`, validado no backend;
- importação de produtos e estoque atual, clientes e saldos atuais e vendas como histórico;
- validação integral do arquivo antes das escritas, destino vazio, moeda BRL, tamanho e limites por documento;
- lotes e cursor persistidos para permitir retomar com o mesmo arquivo;
- vendas históricas não reaplicam estoque, caixa ou dívida.

Essas características descrevem o código, não certificam uma migração real em produção. O fluxo não migra usuários/senhas, fotos, cardápios, anexos nem todos os dados dos módulos locais. Não há rollback automático; falhas devem ser tratadas com o mesmo arquivo e pelo fluxo de retomada previsto.

## Segurança e pré-requisitos

1. Use os Firebase Emulators ou um projeto dedicado de teste, com IDs claramente distintos dos projetos reais.
2. Confirme `firebase use`, `firebase.json` e as variáveis `VITE_FIREBASE_*` antes de iniciar; pare se qualquer configuração apontar para produção.
3. Não use dados pessoais ou comerciais reais em teste. Para testar importação, use arquivo sintético e tenant descartável vazio.
4. Não altere regras do projeto legado para contornar `permission-denied`.
5. O helper atual de operador de plataforma usa e-mail verificado numa lista fixa; a custom claim `platformAdmin` definida por scripts não é consultada por esse helper. Esta divergência está pendente de correção no código. Não considere a claim, sozinha, prova de autorização.
6. Não faça deploy, crie secrets, altere regras ou inicie importação em projetos remotos como parte da validação local.

## Validação local na branch `dev`

No PowerShell, a partir da raiz do repositório:

```powershell
git switch dev
git pull --ff-only origin dev
npm ci
npm --prefix functions ci
npm test
npm --prefix functions test
npm --prefix functions run check
npm run build -- --mode emulator
```

Para exercitar Firebase localmente, confira primeiro as portas e o projeto configurados e inicie apenas os emuladores definidos pelo repositório. Rode a aplicação em outra janela usando o modo emulator. Verifique no Emulator UI os dados de teste e descarte o tenant sintético ao finalizar.

## Checklist para uma migração real futura

Uma migração real só deve ser planejada depois de: (a) corrigir e testar a autorização de operador; (b) aprovar um projeto de destino isolado; (c) validar backup e plano de recuperação; (d) reconciliar totais de produtos, clientes, saldos e vendas; (e) obter autorização explícita para operações remotas. A versão atual deste guia não fornece instruções para executar a migração em produção.
