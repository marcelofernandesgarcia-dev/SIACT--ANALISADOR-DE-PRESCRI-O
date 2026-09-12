# CLAUDE.md — SIACT: Analisador de Prescrição

Diretrizes operacionais persistentes para quem (ou qual IA) trabalhar
neste repositório. Isto documenta **como o trabalho é feito aqui**, não
o que o sistema faz (ver `README.md`) nem o histórico do que já foi
feito (ver `DIARIO-DE-BORDO/`).

## Origem: unificação de dois repositórios (09/2026)

Este repositório nasceu da unificação de dois projetos até então
separados sobre o mesmo tema (prescrição em processos do TCU, Banco de
Arquivamentos por Prescrição — BAP): o `tcu-bap-landing` (landing
institucional, com um analisador completo embutido e depois desligado do
roteamento) e o `SIACT--ANALISADOR-DE-PRESCRI-O` original (app gerado via
Google AI Studio, nome que este repositório manteve). Os dois históricos
de Git foram preservados via `git subtree` — todos os commits originais
de ambos continuam rastreáveis via `git log`. Ver `DIARIO-DE-BORDO/README.md`
para o detalhamento completo e `_import-tcu-bap-landing/CLAUDE.md` (se
ainda presente) para o `CLAUDE.md` original do lado tcu-bap-landing.

**Não presumir que a unificação eliminou toda duplicação ou lacuna** —
várias decisões de reconciliação (qual UI vence, qual lógica é canônica)
foram tomadas etapa por etapa e estão registradas no Diário de Bordo de
09/2026 em diante; consultar antes de "corrigir" algo que pareça
inconsistente sem checar se já foi uma decisão deliberada.

## Stack (referência rápida)

React 19 + Vite 7 + Express + tRPC + Drizzle ORM + MySQL2, gerenciador de
pacotes **pnpm** (não npm — `package-lock.json` não é mais gerado).
Entrypoint único do servidor: `server/_core/index.ts` (Vite em modo
middleware no mesmo processo — não há mais split frontend/backend em
processos separados). IA: Google Gemini (`@google/generative-ai`),
chamada **só a partir do servidor** desde a unificação (analysis, chat e
geração de quesitos técnicos). OCR: Tesseract.js no navegador via
`client/src/skills/skill-pdf/`, com cache local (IndexedDB) e validação
contra as normas do TCU.

## Regra de ouro: nunca fabricar dado

Prazos de prescrição, valores/limites de BAP e qualquer indicador exibido
vêm de cálculo real (`client/src/skills/skill-prescricao/`,
`client/src/skills/analisadorPrescricao.ts`) ou de extração real via
Gemini — nunca de suposição. Se um campo não foi calculado ainda pelo
pipeline real, dizer isso explicitamente na tela (ver exemplo em
`client/src/lib/conclusionExtractor.ts`, que rotula a elegibilidade BAP
como "estimativa preliminar" em vez de uma resposta definitiva que o
sistema não calcula de verdade ainda).

## Dado sensível — LGPD é o núcleo da funcionalidade, não um detalhe

Este projeto processa documentos reais de Tomada de Contas Especial (TCE)
e mascara dado sensível antes de qualquer envio a serviço externo
(Gemini). A implementação canônica de mascaramento é
`server/src/middleware/dataMasking.ts::sanitizeText` (usada por
`server/routers/analysis.ts`) — não reintroduzir uma segunda
implementação de regex de mascaramento; se precisar ajustar a lógica,
ajustar ali. Mudança nessa lógica exige cuidado redobrado — testar com
documento de exemplo antes de considerar pronto, nunca assumir que o
mascaramento está correto sem conferir (ver Fase 4 da skill
`verificacao-pre-commit`).

## Restabelecimento do Analisador conforme vídeo de referência (10-11/09/2026) — CONCLUÍDO

O app ao vivo estava bem mais raso que o demonstrado num vídeo de
referência (`SIACT- ANALISADOR DE PRESCRIÇÃO (BAP).webm`) que mostra o
app original `SIACT--ANALISADOR-DE-PRESCRI-O`, cujo código-fonte inteiro
sobrevive em `client/src/_legacy-siact/App.tsx` (excluído da build).
Plano de reconciliação de 9 etapas (1-4 backend, 5a-5d Analyzer.tsx,
6 exportação, 7 comparação de dashboard, 8/8b verificação visual +
gaps) **concluído em 11/09/2026** — ver `DIARIO-DE-BORDO/` para o
detalhamento de cada etapa (entradas de 10/09 e 11/09/2026) e a lista
abaixo para o resumo técnico de cada uma.

**Não presumir que "concluído" significa "sem lacunas"** — várias
decisões de escopo foram tomadas deliberadamente ao longo do caminho
(ver "Fora de escopo" ao final desta seção e a seção "Lacunas
conhecidas" logo abaixo); e pelo menos 3 pontos seguem **não
verificados contra o Gemini real** neste ambiente por falta de
`GEMINI_API_KEY` (extração rica, geração de parecer, classificação de
evento, chat — testar contra a IA de verdade assim que houver uma
chave disponível, antes de confiar no formato exato das respostas de
cada um).

**Achado relevante para quem continuar esse trabalho**: existe um
SEGUNDO pipeline de análise, paralelo e nunca conectado a nenhuma rota,
em `server/src/services/{geminiService,analyzeService}.ts` e
`server/src/utils/prescriptionAnalyzer.ts` — usa `shared/analyzer-types.ts`
(também não usado em lugar nenhum antes dessa reconciliação) e já mascara
via `maskProcessData`/`sanitizeText` de `server/src/middleware/dataMasking.ts`
(esse arquivo SIM é usado — é onde `sanitizeText` vive, importado por
`analysis.ts`/`chat.ts`/`quesitos.ts` via `../src/middleware/dataMasking`).
`geminiService.ts::generateLegalOpinion` já era quase exatamente o que a
Etapa 3 (Minuta de Parecer) precisava — religado em 10/09/2026, ver
entrada abaixo. `analyzeService.ts::extractProcessData` é regex simples (bem mais fraco
que a extração via IA que a Etapa 2 portou) — não reutilizar essa parte.
`prescriptionAnalyzer.ts::checkPrescription` tem o mesmo bug que
`skill-prescricao/validator.ts` tinha antes de ser corrigido nesta sessão
(só verifica o hiato até o último evento, não todos os hiatos) — não
promover esse arquivo como fonte de verdade de cálculo sem corrigir
primeiro, ou melhor, reusar `client/src/skills/analisadorPrescricao.ts::
checkPrescription` (já correto) como referência.

- **`analysis.extractFull` (Etapa 2, 10/09/2026)**: nova procedure em
  `server/routers/analysis.ts`, porta `parseProcessFromPDFText` de
  `_legacy-siact/services/geminiService.ts` — extração rica (fase,
  premissa/data de início da prescrição, `validationFlags`, checklist
  BAP de 12 itens, timeline de eventos) numa chamada só ao Gemini
  (`responseSchema` estruturado via `SchemaType`), `sanitizeText()`
  aplicado ao texto antes de qualquer chamada. **Simplificação
  consciente**: o original fazia chunking em múltiplas requisições
  sequenciais (com retry/backoff agressivo) para documentos muito
  grandes — aqui, documentos grandes são amostrados (início + fim,
  40k caracteres cada) numa única chamada, sem o chunking completo.
  Reabrir se documentos muito volumosos (processos de TCE de vários
  anos/volumes) precisarem de cobertura completa do texto. **Não
  verificado contra Gemini real** — sem `GEMINI_API_KEY` configurada
  neste ambiente de desenvolvimento, só a degradação graciosa (retorna
  erro claro, não quebra) foi testada; testar a extração de verdade
  contra um documento de exemplo assim que houver uma chave disponível,
  antes de confiar no formato exato da resposta.
- **`analysis.generateOpinion` (Etapa 3, 10/09/2026) — Minuta de
  Parecer, prioridade máxima do usuário**: nova procedure em
  `server/routers/analysis.ts`, religa
  `server/src/services/geminiService.ts::processAnalysis` (já escrito,
  nunca conectado a rota nenhuma antes disso). Corrigido `model:
  'gemini-pro'` (descontinuado) → `'gemini-2.0-flash'`. Cai em parecer
  offline (texto gerado localmente, sem IA) se `GEMINI_API_KEY` não
  estiver configurada ou a chamada falhar — nunca quebra o fluxo.
  **Bug real achado e corrigido no smoke test**: `maskEventDescription`
  em `server/src/middleware/dataMasking.ts` mascarava QUALQUER palavra
  capitalizada como `[NOME]` (regex `[A-Z][a-z]+` isolado), incluindo
  início comum de frase em português ("Fato gerador" virava "[NOME]
  gerador") — seguro do ponto de vista LGPD (só over-masking, nunca
  vazamento) mas destruía a legibilidade do texto enviado ao Gemini.
  Corrigido para exigir 2+ palavras capitalizadas consecutivas (só
  nomes completos tipo "João Silva"), verificado via requisição real
  (modo offline, já que não há `GEMINI_API_KEY` neste ambiente) antes e
  depois da correção. A geração de parecer via IA de verdade (não o
  fallback offline) ainda não foi verificada contra o Gemini real pelo
  mesmo motivo.
- **`analysis.classifyEvent` (Etapa 4, 10/09/2026)**: nova procedure em
  `server/routers/analysis.ts`, porta `analyzeEventNature` de
  `_legacy-siact/services/geminiService.ts` — classifica a descrição de
  um evento manual em `EventType` (INSTRUCAO_TECNICA, CITACAO,
  DECISAO_CONDENATORIA, MERO_EXPEDIENTE ou OUTRO_MARCO) e se é
  interruptivo (`isInterruptive = type !== 'MERO_EXPEDIENTE'`), usada
  por "2. Adicionar Evento Manual". Diferente do original (chamava o
  Gemini direto do navegador, sem mascaramento), a descrição passa por
  `sanitizeText()` antes de qualquer chamada. Verificado via requisição
  real (degradação graciosa sem `GEMINI_API_KEY` confirmada); a
  classificação de verdade contra o Gemini real segue como a mesma
  pendência das duas procedures anteriores.
- **`client/src/pages/Analyzer.tsx` reconstruído (Etapa 5a, 10/09/2026)**:
  layout de 3 colunas do vídeo ("1. Dados do Processo" | "Linha do Tempo"
  | "Resultado da Análise"), substituindo o fluxo simples de
  upload-e-mostra-resultado. Nova rota `POST /api/extract-process`
  (`server/routes/extractProcess.ts`, mesmo padrão de `/api/analyze` e
  `/api/analyze-batch`) liga o botão "Extrair de PDF" a
  `analysis.extractFull`. Verificado de ponta a ponta via upload
  simulado (arquivo real + evento `change` real no input, não mock) —
  confirmado que o erro de `GEMINI_API_KEY` ausente chega corretamente
  até a tela. Mobile conferido, sem overflow real. **Componentes que
  ficaram órfãos por esta mudança** (não deletados, só não usados mais
  em `Analyzer.tsx`): `AnalysisUploader.tsx`, `AnalysisResults.tsx`,
  `AnalysisConclusions.tsx`, `analysisMapper.ts`,
  `conclusionExtractor.ts` — mesma decisão já tomada antes nesta
  reconciliação (Timeline/BAPPanel/etc. promovidos mas órfãos até serem
  religados). "2. Adicionar Evento Manual", a Linha do Tempo de verdade
  e o "Resultado da Análise" de verdade são placeholders — Etapas
  5b/5c/5d.
- **Etapa 5b (11/09/2026)**: "2. Adicionar Evento Manual" (coluna
  esquerda, abaixo de "1.") e `Timeline.tsx` de verdade na coluna
  central, substituindo os dois placeholders. Tipos de `Analyzer.tsx`
  trocados de `@shared/analyzer-types` para `@/_legacy-siact/types` —
  mesmo módulo que `Timeline.tsx` e `@/skills/analisadorPrescricao`
  (canônico) já usavam; shapes idênticos, mas enums TS não são
  estruturalmente compatíveis entre módulos diferentes, então unificar
  evitava um cast em toda leitura/escrita de evento. **Achado real
  nesta etapa**: `trpc.analysis.*` inteiro (não só `classifyEvent`)
  quebra a inferência de tipo do lado do cliente via
  `createTRPCReact<AppRouter>()` — toda propriedade resolve pro
  fallback genérico `DecorateRouterRecord<...>` sem achar nada, mesmo
  com o tipo do `AppRouter` do servidor íntegro (`trpc.dashboard.*`
  funciona normalmente). Nunca tinha aparecido porque nenhum componente
  cliente chamava `trpc.analysis.*` antes desta etapa. Contornado com
  `POST /api/classify-event` (`server/routes/classifyEvent.ts`, mesmo
  padrão REST+caller de `/api/extract-process`) em vez de investigar a
  causa raiz no tRPC — **mesmo problema vai aparecer em
  `analysis.generateOpinion` na Etapa 5d**, resolver do mesmo jeito
  (REST) até alguém ter tempo de isolar a causa raiz (suspeita: a
  complexidade/tamanho do `analysisRouter` de 707 linhas).
- **Etapa 5c (11/09/2026)**: coluna "Resultado da Análise" religada —
  `runFullAnalysis` (`@/skills/analisadorPrescricao`, cálculo 100%
  local/determinístico, sem IA) roda debounced sempre que
  processNumber/debtValue/dateOfFact/prescriptionStartDate/events
  mudam. Cards de Admissibilidade/Prescrição/Análise e Validação/BAP
  renderizados via `client/src/components/AnalysisResultCard.tsx`
  (**novo, não migrado** — `_legacy-siact/App.tsx` importa um
  componente de mesmo nome que nunca existiu neste repositório em
  nenhum commit original, provavelmente um arquivo perdido do app
  antes da unificação; recriado do zero com os primitivos visuais já
  usados em `Analyzer.tsx`, não o CSS customizado do legado).
  `BAPPanel`/`BAPChecklist` religados para quando `data.bapData` vier
  preenchido por `analysis.extractFull` — **não verificável neste
  ambiente sem `GEMINI_API_KEY`**, só o cálculo determinístico local
  foi testado de ponta a ponta (desktop + mobile, preenchendo
  Número do Processo/Valor/Data manualmente, sem depender de IA).
  Botão "Gerar Minuta de Parecer" continua placeholder — Etapa 5d.
- **Etapa 5d (11/09/2026)**: botão "Gerar Minuta de Parecer" religado a
  `analysis.generateOpinion` via `POST /api/generate-opinion`
  (`server/routes/generateOpinion.ts`, mesmo motivo REST-em-vez-de-trpc
  da Etapa 5b — confirmado que se repete aqui). Texto gerado exibido
  numa caixa monoespaçada abaixo dos cards de resultado; `aiParecer`
  preservado entre recálculos da análise determinística (o `useEffect`
  da Etapa 5c só recalcula admissibilidade/prescrição/validação/BAP,
  nunca apaga a minuta já gerada — mesmo padrão do app original).
  Verificado de ponta a ponta no navegador (desktop): `POST
  /api/generate-opinion` retornou `200 OK` com o parecer em modo
  offline ("Modo Offline - Sem IA", sem `GEMINI_API_KEY` neste
  ambiente), formatado corretamente. **Checagem visual de mobile não
  repetida** após esse teste (a caixa da minuta usa a mesma classe
  `whitespace-pre-wrap break-words` já comprovada segura nos cards da
  Etapa 5c) — reconferir se algo parecer estranho no mobile. Botões de
  exportação (DOCX/XLSX/PDF) continuam placeholder — Etapa 6.
- **Etapa 6 (11/09/2026)**: exportação DOCX/XLSX/PDF religada via
  `@/skills/skill-exportacao` (`ExportManager`/`DOCXExporter`/
  `ExcelExporter`/`PDFExporter`, todos client-side — gera o `Blob` no
  navegador e baixa direto, sem rota de servidor). Botões aparecem
  junto da Minuta de Parecer, travados por padrão
  (`data.bapData.checklist.every(i => i.isValidated)`) — sem
  `data.bapData` (extração via Gemini indisponível neste ambiente),
  ficam sempre desabilitados, comportamento seguro por padrão.
  **Verificado de ponta a ponta de verdade**: testado temporariamente
  com o travamento forçado (`bapValidated = true`, revertido antes do
  commit) — os 3 formatos geraram e baixaram sem nenhum erro de
  console (`✅ Exportação registrada` × 3), confirmando que
  `docx`/`xlsx`/`jspdf` funcionam corretamente neste bundle. Estado
  desabilitado confirmado via inspeção direta (`button.disabled ===
  true` nos 3 botões) quando `data.bapData` está ausente — esse é o
  caso comum neste ambiente. **Checagem visual de mobile não
  concluída** (painel do navegador ficou oculto no meio do teste,
  fora de controle) — mesma pendência já registrada na Etapa 5d,
  reconferir as duas juntas na Etapa 8.
- **Etapa 8 (11/09/2026) — verificação visual completa**: vídeo de
  referência baixado localmente pelo usuário (o player do SharePoint
  não carregava no navegador automatizado) e mapeado frame a frame via
  OpenCV (`py -m pip install opencv-python-headless`, sem `ffmpeg`
  disponível). Reconfirmadas as Etapas 5d e 6 no mobile (screenshot
  real em 375px, sem overflow). **Nota de versão**: o vídeo mostra
  "v7.9.3" no rodapé; `_legacy-siact/App.tsx` é v7.9.6 (mais recente)
  — onde os dois divergem (ex.: vídeo mostra exportação
  "TXT/DOCX/PDF", código final usa "DOCX/XLSX/PDF"), o código
  prevalece. A comparação achou peças do app original nunca portadas
  ao plano de 9 etapas — religadas na Etapa 8b (ver abaixo).
- **Etapa 8b (11/09/2026) — gaps da Etapa 8 religados**: usuário pediu
  para implementar tudo. Achado que reduziu bastante o trabalho: três
  componentes que a UI original usava —
  `client/src/components/BAPGuideCard.tsx`, `AIChatBox.tsx` e
  `InfoModal.tsx` (653 linhas, guia completo com todo o conteúdo
  normativo do vídeo) — **já existiam prontos e completos**, órfãos
  desde a unificação; e o `chatRouter`
  (`server/routers/chat.ts`, já mascarado LGPD) só nunca tinha sido
  ligado a nenhuma tela. Nada disso foi recriado do zero.
  - Barra de navegação (Análise Técnica | Chat Assistente | Nova
    Análise | Guia e Informações) no header de `Analyzer.tsx`.
    **Fora do escopo** (decisões já tomadas antes, ou sem equivalente
    atual): aba "Frota" (decisão da Etapa 7), link "Portal BAP"
    (domínio Manus morto), aba/fluxo "Administrador" (decisão já
    registrada acima), botão "Reprocessar IA" (dependeria de manter o
    texto bruto do PDF em cache, estado que a Etapa 2 decidiu
    conscientemente não manter).
  - Chat Assistente religado via novo `POST /api/chat`
    (`server/routes/chat.ts`) — REST em vez de `trpc.chat.sendMessage`
    direto, aplicado **proativamente** (não só depois de reproduzir o
    erro): `chatRouter` já era exportado com `as any` no próprio
    arquivo, sinal do mesmo problema de inferência de tipo da Etapa 5b.
  - `BAPGuideCard` religado na coluna esquerda, `InfoModal` religado ao
    botão "Guia e Informações" e ao `BAPGuideCard`.
  - "Auditoria de Integridade (IA)" (badges de `data.validationFlags`)
    e "Análise de Arquivos e Processos" (`data.documentSummary`) —
    campos que a extração via IA já retornava mas a tela nunca
    mostrava. **Simplificação assumida**: `pdfMetadata` completo
    (tabela de título/páginas por arquivo, extraída no cliente pelo
    app original) não foi portado — nossa extração é server-side e não
    gera esse metadado; mostra só o nome do arquivo enviado.
  - **Verificado de ponta a ponta**: `pnpm run check` limpo; no
    navegador, `InfoModal` abre com o conteúdo real completo, Chat
    Assistente troca de tela e `POST /api/chat` retorna `200` com
    degradação graciosa ("GEMINI_API_KEY não configurada no
    servidor" — mesmo padrão das outras 4 features de IA), "Nova
    Análise" reseta tudo, `BAPGuideCard` aparece. `validationFlags`/
    `documentSummary` testados com o mesmo truque de valor temporário
    da Etapa 6 (setado, confirmado via inspeção de classes CSS reais —
    badge verde/âmbar corresponde exatamente ao valor do campo,
    revertido antes do commit). Mobile reconferido (nav em grade 2x2,
    chat e `InfoModal` sem overflow em 375px).

**Fora de escopo desta reconciliação (decisões explícitas do usuário,
não esquecimento)** — não implementar sem antes confirmar que a
decisão mudou de verdade:
- Aba "Frota" / persistência de análises no `/dashboard` (achado e
  decisão da Etapa 7 — ver "Lacunas conhecidas" abaixo).
- Painel de administrador (`AdminAuth`/`AdminPanel`) e aba
  "Administrador" na nav.
- Link externo "Portal BAP" (aponta pra um domínio Manus morto).
- Botão "Reprocessar IA" (dependeria de manter o texto bruto do PDF em
  cache entre chamadas — decisão consciente da Etapa 2 de não manter
  esse estado).
- `pdfMetadata` completo (tabela de título/nº de páginas por arquivo
  extraída no cliente pelo app original) — nossa extração é
  server-side e não gera esse metadado; só o nome do arquivo é
  mostrado.

## Lacunas conhecidas (não presumir que estão resolvidas)

- **`/dashboard` desconectado do Analisador (achado na Etapa 7,
  11/09/2026)**: comparado com o "Frota" do vídeo de referência
  (`ProcessDashboard.tsx`, componente que **nunca existiu de fato
  neste repositório** — mesmo caso do `AnalysisResultCard`, só uma
  referência perdida em `_legacy-siact/App.tsx`). O `/dashboard` atual
  (`client/src/pages/Dashboard.tsx`, 480 linhas) é estruturalmente bem
  mais completo — KPIs, alertas de prescrição, busca/filtros, tabela
  paginada, estatísticas por órgão, tudo consultando banco real via
  `dashboard.getAnalyses`/`getPrescriptionAlerts`/`getOrganizationStats`
  (`server/routers/dashboard.ts` → `server/db/analyses.ts`). **Mas**
  `createAnalysis` (`server/db/analyses.ts`), a função que grava uma
  análise na tabela `analyses`, **nunca é chamada em lugar nenhum do
  código** — nenhuma análise feita em `/analisador`
  (`extractFull`/`generateOpinion`/`classifyEvent`) persiste nada, então
  `/dashboard` mostra "Nenhuma análise encontrada" na prática, mesmo
  com toda a infraestrutura pronta. O botão de ação (⋮) de cada linha
  da tabela também não tem `onClick` — não reabre o processo em lugar
  nenhum, diferente do `onSelectProcess` do Frota original. **Decisão
  do usuário (11/09/2026)**: não revivo o Frota antigo (seria um passo
  atrás — ele só usava `localStorage`) nem mexo nisso agora — só
  documentar e seguir. Reabrir se algum dia a persistência de análises
  virar prioridade.
- **`/dashboard` barrado por autenticação indisponível — RESOLVIDO em
  12/09/2026 (achado original de 11/09/2026)**: `/dashboard` exige
  login (`protectedProcedure` em todo o `dashboardRouter`), e o botão
  "Fazer Login" dependia do OAuth da **plataforma Manus**
  (`server/_core/sdk.ts`, `webdev.v1.WebDevAuthPublicService`) — a
  mesma infraestrutura já confirmada abandonada em outros pontos deste
  projeto (proxy Forge morto, link "Portal BAP" morto). O usuário não
  tinha credenciais de um app registrado na Manus, e a função
  `getLoginUrl()` nem tentava montar URL nenhuma sem
  `VITE_OAUTH_PORTAL_URL`/`VITE_APP_ID` configuradas — login era um
  no-op. **Decisão do usuário: trocar o provedor por login local
  (e-mail + senha)**, em vez de tentar reativar a dependência da Manus.
  - `drizzle/schema.ts::users` ganhou `passwordHash` (nullable, hash
    `crypto.scryptSync` salt+hash em `server/_core/password.ts`, sem
    dependência nova) e índice único em `email` (chave de login;
    `openId` continua sendo a chave interna da sessão, agora gerado
    via `nanoid()` no registro em vez de vir do callback OAuth).
  - Novas mutations `auth.register`/`auth.login`
    (`server/routers.ts`) — mensagem de erro genérica em qualquer
    falha de login, nunca revela se o e-mail existe. Reaproveitam o
    mecanismo de cookie/sessão já existente
    (`sdk.signSession`/`createSessionToken`, JWT via `jose`), que
    nunca foi específico da Manus — só a etapa de obter o `openId` (via
    `code`→`token`→`userInfo` da Manus) foi trocada por credencial
    local verificada direto no banco.
  - `sdk.ts::authenticateRequest` simplificado: removido o fallback
    "sincronizar do OAuth" quando usuário não está no banco (fazia
    sentido pra Manus, não faz sentido pra login local, onde o usuário
    já existe desde o registro) — `getUserInfoWithJwt` fica órfão,
    mesmo tratamento que `server/_core/llm.ts`.
  - Nova página `client/src/pages/Login.tsx` (rota `/login`,
    `client/src/App.tsx`) com alternância Entrar/Criar conta.
    `getLoginUrl()` simplificada — só retorna `/login`, não depende
    mais de nenhuma variável de ambiente.
  - **`server/_core/oauth.ts` (rota `/api/oauth/callback`) e o restante
    de `sdk.ts` ligado à Manus foram mantidos no repositório,
    intocados** — decisão consciente de não remover código que já
    degrada graciosamente, documentado como dormente.
  - **Verificado no navegador**: `trpc.auth.login`/`register` funcionam
    direto (sem precisar do padrão REST das Etapas 5b/5d/8b — router
    `auth` é pequeno e já funcionava pra `me`/`logout` antes desta
    mudança); login com credencial errada retorna a mensagem genérica
    corretamente; cadastro tenta a escrita real no banco e falha com
    `"Banco de dados não disponível"` de forma clara (sem crash) —
    **este ambiente de desenvolvimento não tem `DATABASE_URL`
    configurada** (nem antes, nem depois desta mudança), então o
    cadastro/login reais (e a migração `pnpm run db:push` que este
    schema novo exige) **seguem não verificáveis ponta a ponta aqui**,
    mesma limitação de sempre — não uma regressão desta mudança.
    Mobile conferido sem overflow em 375px.
- **`security-review`**: rodado pela primeira vez em 10/09/2026 — achou
  2 vulnerabilidades reais de mascaramento LGPD ausente (`chat.ts` e
  `gemini-service.ts`), corrigidas no mesmo dia. Não é uma execução
  única e definitiva — rodar de novo a cada mudança relevante em
  chamadas de IA ou fluxo de dado sensível, não só antes de deploy.
- **`myComputerRouter` desativado (10/09/2026)**: o audit encontrou
  `processLocalPDF`/`processBatchPDFs`/`processComplete` como
  `publicProcedure` (sem autenticação) aceitando `filePath`/`folderPath`
  livre, repassado sem validação pra `fs.existsSync`/`fs.readdirSync` em
  `server/services/localOCRService.ts` — leitura arbitrária de arquivo do
  servidor, sem nenhum consumidor no frontend. Router removido de
  `server/routers.ts`; `mycomputerSyncService.ts` também parou de
  disparar `startAutoSync()` sozinho ao ser importado (rodava um
  `setInterval` infinito com fallback pra um domínio Manus órfão). Os
  arquivos (`routers/mycomputer.ts`, `mycomputerSyncService.ts`,
  `geminiDesktopService.ts`, `localOCRService.ts`) continuam no repo,
  mas inalcançáveis — não remontar sem antes corrigir a falta de
  autenticação e validar/restringir os paths aceitos.
- **`server/_core/llm.ts` (`invokeLLM`, proxy Manus Forge) — confirmado
  morto em 10/09/2026**: busca por `from ['"].*llm['"]` no repo inteiro
  não achou nenhum import do arquivo (as duas únicas menções a
  `invokeLLM` fora dele são comentários históricos em `analysis.ts` e
  `AIChatBox.tsx`, não chamadas reais). Arquivo mantido no repositório
  (não hardcoda segredo, só lê `ENV.BUILT_IN_FORGE_API_URL`/`_API_KEY`),
  mas confirmado sem nenhuma rota o chamando.
- **`xlsx@0.18.5`**: vulnerabilidade alta conhecida, sem correção
  disponível no npm registry. Neste repositório o uso é só de escrita
  (`client/src/skills/skill-exportacao/excel-exporter.ts` gera arquivo de
  saída, nunca lê upload de planilha de usuário) — risco avaliado como
  baixo por esse motivo. Reabrir como urgente se o uso mudar.
- **Upload em lote → análise — conectado em 10/09/2026**: nova rota
  `POST /api/analyze-batch` (`server/routes/analyzeBatch.ts`) trata cada
  arquivo do lote como um processo independente (extrai texto, mascara
  LGPD, chama `analysisRouter.analyze` uma vez por arquivo — diferente de
  passar múltiplos `texts` nessa procedure, que combina tudo numa análise
  só, pensado pra várias páginas de UM processo). Extração de texto por
  tipo de arquivo centralizada em `server/_core/textExtraction.ts`,
  compartilhada com `/api/analyze`. `BatchAnalysisPage` renderiza um
  `AnalysisResults` por arquivo. Verificado via requisição real
  multipart (Node `fetch`/`FormData` — `curl` com anexo de arquivo falha
  neste ambiente de sandbox, achado operacional novo, ver skill
  `verificacao-pre-commit`); upload real via seletor nativo de arquivo
  não é automatizável pelas ferramentas de browser disponíveis.
- **Trilha de auditoria institucional — schema desenhado em 10/09/2026,
  `db:push` PENDENTE**: `AuditManager` (`skill-audit/audit-core.ts`)
  ainda guarda a trilha em memória da instância (perdida a cada reload)
  E agora também tenta persistir cada evento via `audit.logEvent`
  (`server/routers/audit.ts`, best-effort — se a chamada falhar, só loga
  aviso, não quebra a análise). A tabela `audit_logs`
  (`drizzle/schema.ts`) **ainda não existe no banco real** — falta rodar
  `pnpm run db:push` pra aplicar. Só rodar com confirmação explícita do
  usuário (ver regra abaixo); até lá, `createAuditLog` cai no fallback
  "Banco não disponível" mesmo com `DATABASE_URL` configurada (a conexão
  existe, a tabela não). Nenhum componente do frontend usa
  `AuditManager` hoje (skill órfã, só `client/src/_legacy-siact/` a
  referencia, fora do build) — persistência fica pronta pra quando a
  skill for conectada a alguma tela.

## Banco de dados — credenciais reais, dado real

O `DATABASE_URL` deste projeto (quando configurado) aponta para um banco
com dado real, não um ambiente de teste. Qualquer migração de schema
(`pnpm run db:push`, que roda `drizzle-kit generate && drizzle-kit
migrate`) é tratada como potencialmente destrutiva — nunca rodar sem
confirmação explícita do usuário a cada vez, mesmo que pareça óbvio.
`server/db.ts` já trata a ausência de `DATABASE_URL` graciosamente (modo
degradado) — não é preciso banco real pra rodar o app localmente.

## Antes de investigar um relato de bug/ajuste

Rodar a Skill `registro-de-solicitacoes` (transversal, em
`~/.claude/skills/`) **antes** de começar a investigar qualquer relato de
"não ficou como pedi", print de erro, ou pedido de ajuste em algo que já
foi mexido antes — evita reinvestigar do zero um problema já resolvido.

## Diário de bordo é obrigatório

Todo marco (análise de necessidade, design, codificação, teste,
documentação) combinado com o usuário precisa de uma entrada em
`DIARIO-DE-BORDO/` — não é preciso registrar todo commit pequeno. Regras
completas em `DIARIO-DE-BORDO/README.md`; use a Skill `diario-de-bordo`
para criar a entrada, atualizar o índice e (quando o usuário já validou o
conteúdo) commitar.

## Antes de commitar

Rodar a Skill `verificacao-pre-commit` (`pnpm run check`, `pnpm test`
quando aplicável, checagem visual em aba nova do navegador — mobile
sempre obrigatório pra mudança de UI).

## Ações que exigem confirmação explícita separada

Peça validação explícita do usuário antes de, mesmo que pareça óbvio:

- Rodar `pnpm run db:push` — migração de schema, banco com dado real,
  pode ser destrutiva.
- Qualquer mudança na lógica de mascaramento LGPD ou nos campos
  extraídos de documento de TCE — dado sensível real pode estar em jogo.
- Arquivar, reativar rota, ou mudar a decisão já tomada de qual UI/lógica
  é canônica entre as reconciliadas na unificação (ver Diário de Bordo de
  09/2026) sem antes confirmar que a decisão mudou de verdade.
- "Limpar" os arquivos de documentação solta na raiz herdados do
  `tcu-bap-landing` (`ANALISE_*.md`, `GUIA_*.md`, `PROPOSTA_*.md`, etc.) —
  são artefatos de trabalho anterior, não lixo por padrão.
- Planos de várias etapas: reportar e pedir "prossiga" a cada etapa, não
  encadear tudo de uma vez, salvo instrução explícita em contrário.

## Convenções de commit

- Mensagem objetiva sobre o "porquê", trailer `Co-Authored-By: Claude
  Sonnet 5 <noreply@anthropic.com>`.
- Nunca `--no-verify`, nunca `git add -A`/`git add .` sem revisar o que
  entrou — listar arquivos explicitamente quando possível.
- Nunca commitar sem o usuário ter validado a mudança em si.

## Cofre Obsidian "Cerebro"

Nota própria criada em 11/09/2026 em `Projetos/siact-analisador-prescricao/`
(fora deste repositório, no cofre Obsidian "Cerebro" do usuário), mesmo
padrão de `consultoria-bolso-mrosc-siact` e `GESTAO-DE-PARCERIAS-TRANSFEREGOV`:
`00 - Mapa do Projeto.md`, `01 - Estado Atual.md` (sobrescrita, não
histórico), `02 - Pendências.md` (checklist vivo) e `03 - Linha do Tempo.md`
(log compacto por marco, linkando o Diário de Bordo deste repo no GitHub).
Protocolo de manutenção: ao concluir um marco relevante (etapa do plano de
reconciliação, achado de segurança, decisão importante), atualizar
`01 - Estado Atual.md` e adicionar entrada em `03 - Linha do Tempo.md`;
marcar itens resolvidos em `02 - Pendências.md` com `[x]` (nunca apagar a
linha). Não confundir com `Projetos/siact-hub/` (app diferente, sem
relação de tema) no mesmo cofre.
