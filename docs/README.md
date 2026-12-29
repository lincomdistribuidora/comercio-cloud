# Documentação do Órbita

**Revisão:** 08/12/2026 · código de referência: branch `dev`, pacote `0.26.8`. O inventário principal é [ESTADO_ATUAL_2026-12-08.md](ESTADO_ATUAL_2026-12-08.md). Ele separa recursos presentes no código, diferenças entre adaptadores e pendências de validação externa. A documentação não confirma deploy, credenciais nem configuração de serviços de terceiros.

## Atualização — 28/12/2026 · 0.85.0

[Simulação de cliente e testes funcionais no navegador](SIMULACAO_CLIENTE_E_TESTES_NAVEGADOR.md) — consulta autorizada e cópia comercial isolada, Playwright e emuladores dedicados.

## Atualização — 28/12/2026 · 0.83.1

[Qualidade de código e relatório com integração emulada](QUALITY_CHECKS.md) — zero avisos ESLint, auditorias de dependências e homologação isolada antes da PR.

## Atualização — 28/12/2026 · 0.83.0

[Padronização da navegação lateral](NAVEGACAO_PERFIS.md) — grupos, modos responsivos, idioma, versão e roteiro de homologação.

## Atualização — 28/12/2026 · 0.82.0

[Configuração de módulos e usabilidade](CONFIGURACAO_MODULOS_USABILIDADE.md) — opções por empresa, compatibilidade, cards e roteiro de validação.

## Atualização — 28/12/2026 · 0.81.0

[Administração, simulação e preferências](ADMINISTRACAO_SIMULACAO_PERFIL.md) — painel independente de empresa, cadastro, catálogo de orçamento, sócios, preferências e homologação.

## Comece por aqui

| Documento | Quando consultar |
| --- | --- |
| [Estado atual e pendências](ESTADO_ATUAL_2026-12-08.md) | Visão geral do produto, módulos, ambientes, testes conhecidos e itens em aberto. |
| [Autenticação e segurança](AUTENTICACAO_E_SEGURANCA.md) | Login, credenciais, sessão, tokens, autorização de administrador e limites dos modos local/Firebase. |
| [README do projeto](../README.md) | Instalação rápida, seleção de modo e comandos de qualidade. |
| [Changelog](../CHANGELOG.md) | Alterações agrupadas por versão. |
| [Qualidade de código e relatórios](QUALITY_CHECKS.md) | ESLint, testes, Functions, build, Sonar e coleta de logs. |

## Guias por fluxo

| Documento | Escopo |
| --- | --- |
| [Acesso local compartilhado](ACESSO_LOCAL_COMPARTILHADO.md) | Sessão e dados no servidor local Vite. |
| [Backup e restauração](BACKUP_RESTAURACAO.md) | Formatos, limites, exportação e recuperação. |
| [Migração do legado](MIGRACAO_LEGADO.md) | Formato e preparação de dados legados. |
| [Homologação da migração Firebase](PRODUCAO_HOMOLOGACAO_MIGRACAO.md) | Procedimento legado e riscos de usar uma base real; leia o aviso no próprio guia antes de seguir. |
| [Firebase, Instagram e consumo](FIREBASE_INSTAGRAM_E_CONSUMO.md) | Configuração e validação do adaptador Firebase e da integração Meta. |
| [Instagram por loja](INSTAGRAM_POR_LOJA.md) | Fluxo local legado e diferenças em relação a Firebase/Meta. |
| [Site público da loja](SITE_PUBLICO_DA_LOJA.md) | Identidade, site, notícias e conteúdo público. |
| [Cardápios públicos](CARDAPIOS_PUBLICOS.md) | Vitrines, publicação, imagens e permissões. |
| [Logo da empresa](LOGO_DA_EMPRESA.md) | Upload e exibição da logo. |
| [Programa de parceiros](parceiros-entrada-relatorios.md) | Catálogo, comissões, patrocínio, pagamentos e limites. |
| [Integração GitHub para desenvolvedores](INTEGRACAO_GITHUB_DESENVOLVEDORES.md) | Solicitações, convites, tokens e restrições de branch. |
| [Diretrizes de módulos e offline](ROADMAP_CONFIGURACAO_OFFLINE_SEGMENTOS.md) | Propostas e limites de operação offline; não é promessa de recurso já implantado. |
| [Transporte coletivo — Transcol](SEGMENTO_TRANSCOL.md) | Inventário específico de 28/12/2026: itinerários Pontual, regras por vigência, colaboradores, planejamento de escala e CCT. |
| [Escala Transcol — passo a passo](TRANSCOL_ESCALA.md) | Criação manual, importação de um dia do Pontual, OSOs, tabelas, jornadas, carro extra, equipe e roteiro de testes. |
| [Operação, imagens e jurídico Transcol](TRANSCOL_OPERACAO.md) | Configuração de empresas, prefixos, procedimentos, perfis, eventos diários, solicitações de imagens, casos e homologação. |
| [Segmentos imobiliários](SEGMENTO_IMOBILIARIA_CORRETOR.md) | Módulos de imóveis e perfis imobiliários. |
| [Fluxo de captação de imóveis](FLUXO_CAPTACAO_IMOVEIS.md) | Captação, avaliação, documentos e contato. |
| [Atendimento de clientes de corretora](ATENDIMENTO_CLIENTES_CORRETORA.md) | Histórico de relacionamento e atendimento. |
| [Ajuda passo a passo](GUIA_PASSO_A_PASSO.md) | Tour contextual da interface. |
| [Exportação temporária](EXPORTACAO_TEMPORARIA.md) | Exportação local de leitura do Firebase legado. |
| [CORS do Storage](storage-cors.md) | Origens permitidas no Firebase Storage. |

## Inventários anteriores

- [Inventário de 30/11/2026](ESTADO_ATUAL_E_ROTEIRO_EXECUCAO_2026-11-30.md): arquivado; foi baseado em `main` de novembro e não representa `dev` atual.
- [Inventário de 23/11/2026](ESTADO_ATUAL_E_ROTEIRO_EXECUCAO_2026-11-23.md): histórico arquivado.

Guias especializados descrevem apenas seu fluxo e podem conter comandos históricos. Quando um guia divergir do inventário de 08/12 ou do código de `dev`, não use instruções de branch, projeto Firebase ou deploy sem antes confirmar o ambiente e revisar o guia.

- [Acessibilidade e largura adaptativa](ACESSIBILIDADE_LAYOUT.md)
