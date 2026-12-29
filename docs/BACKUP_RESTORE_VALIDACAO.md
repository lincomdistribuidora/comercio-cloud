# Validação do backup e restauração — Órbita
## Escopo e formatos
- JSON manual e ZIP contendo JSON no Firebase: dados comuns de todas as coleções, sem filtrar módulos desativados, configurações e grupos especializados (RH/recrutamento com currículos e histórico de desenvolvimento; transporte com cadastro, itinerários/geometrias, escala, histórico, operação, vídeo, jurídico e comunicação interna; qualidade; canais e mensagens da própria unidade).
- ZIP com seleção de mídias: lê os arquivos originais atuais do Storage, não a cópia local potencialmente desatualizada. Se um download falhar ou o arquivo exceder os limites, a exportação falha em vez de afirmar que a cópia é completa.
- XLSX e ZIP exclusivamente CSV: relatórios dos dados comuns, não são formatos de restauração. A cópia automática para pasta/cache continua operacional e não inclui os grupos privados especializados; não substitui o backup manual.
- Credenciais, vínculos de login, tokens, consentimento de voz, plano/faturamento, rotas públicas globais, limites de candidatura, auditoria de plataforma e comunicações regionais compartilhadas não são incluídos. A exportação especializada só é executada mediante pedido manual autorizado do proprietário. O arquivo pode conter currículo, CPF, dados trabalhistas, comunicação e outros dados pessoais; mantenha-o protegido e não o envie a terceiros sem autorização.
- A exportação comum confere revisão da unidade antes e depois. A leitura especializada percorre vários grupos em sequência, sem garantia de atomicidade entre grupos; recomenda-se realizar o backup sem cadastros/alterações simultâneas. Não há captura de operações pendentes exclusivamente em outro dispositivo.
- Limites explícitos: 20.000 registros por coleção comum; 20.000 registros/5 MB por grupo especializado; JSON 20 MB; ZIP 70 MB e 150 entradas; 100 arquivos de mídia. Se exceder, solicite exportação assistida; nunca se deve considerar uma cópia parcial como válida.
## Matriz de validação
Os testes percorrem automaticamente todos os segmentos ativos do catálogo (RH, distribuidora, restaurante, lanchonete, tabacaria, vendedor independente, imobiliária, corretor, construtora, barbearia, acessórios/assistência de celulares e transporte coletivo). Validam JSON, ZIP, configurações e restauração no adaptador local das coleções comuns; o teste multi-segmento conserva módulos personalizados e dados desativados. Os testes específicos do backend conferem caminhos aninhados, PDF binário, isolamento entre empresas, exclusão de dados não autorizados e proprietário exclusivo. O teste Playwright usa o Firebase emulado para baixar JSON e verificar a prévia de dados especializados, sem gravações.
## Restauração
A restauração comum do adaptador **local** valida antes de gravar, verifica revisão, compensa mídias em erro, gera novas identidades locais e remapeia referências comuns de funcionários. Não utiliza credenciais antigas. O teste não representa uma restauração produtiva dos módulos especializados.
**Restauração Firebase continua deliberadamente bloqueada, inclusive no modo local quando o arquivo declara origem Firebase.** Não é suficiente remover o bloqueio do botão: a restauração produtiva precisa de plano de impacto, ponto de recuperação, transação/retomada, concorrência, preservação de Auth, rotas públicas, dados compartilhados, proteção de mídias e testes reais de falhas. O backup manual já preserva os registros especializados para futura recuperação assistida, mas não oferece restauração automática em produção.
Antes de uma atualização:
```powershell
npm test
npm test --prefix functions
npm run quality:e2e
```
Nenhum teste utiliza base ou credencial de produção.
