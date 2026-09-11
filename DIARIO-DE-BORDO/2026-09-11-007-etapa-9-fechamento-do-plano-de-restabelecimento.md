---
id: 2026-09-11-007
data: 2026-09-11
titulo: "Etapa 9 (marco): plano de restabelecimento do Analisador — fechado"
tipo: marco
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Em 10/09/2026, logo após a unificação dos dois repositórios, o usuário
enviou um vídeo de referência (`SIACT- ANALISADOR DE PRESCRIÇÃO
(BAP).webm`) mostrando, quadro a quadro, o app original AI Studio
pré-unificação — bem mais rico que a UI simples herdada do
`tcu-bap-landing`, que tinha ficado como canônica na unificação. O
usuário definiu que **o Analisador é o produto principal** do
repositório e pediu para restabelecer/fortalecer o uso conforme esse
vídeo. Um plano de 9 etapas foi definido e executado com aprovação
explícita a cada etapa, ao longo de 10 e 11/09/2026. Esta entrada
consolida o fechamento do plano inteiro — o detalhamento técnico de
cada etapa já está registrado nas entradas individuais listadas
abaixo, não repetido aqui.

## O que foi feito (resumo consolidado)

1. **Etapa 1** (10/09) — link/CTA para `/analisador` na landing
   institucional (não existia caminho nenhum da home até o produto
   principal).
2. **Etapa 2** (10/09) — `analysis.extractFull`: extração rica de
   dados do processo via Gemini (fase, premissa/data de início da
   prescrição, flags de auditoria, checklist BAP, timeline de
   eventos).
3. **Etapa 3** (10/09) — `analysis.generateOpinion`: Minuta de Parecer
   via IA, com fallback offline quando `GEMINI_API_KEY` não está
   configurada.
4. **Etapa 4** (10/09) — `analysis.classifyEvent`: classificação de
   evento manual por IA.
5. **Etapas 5a-5d** (11/09,
   [001](2026-09-11-001-etapa-5b-adicionar-evento-manual-e-timeline-religados.md),
   [002](2026-09-11-002-etapa-5c-resultado-da-analise-religado.md),
   [003](2026-09-11-003-etapa-5d-minuta-de-parecer-religada.md)) —
   `Analyzer.tsx` reconstruído no layout de 3 colunas do vídeo: "1.
   Dados do Processo" + "2. Adicionar Evento Manual" (esquerda),
   `Timeline.tsx` de verdade (centro), cards de
   Admissibilidade/Prescrição/Validação/BAP e Minuta de Parecer
   (direita).
6. **Etapa 6** (11/09,
   [004](2026-09-11-004-etapa-6-exportacao-religada.md)) — exportação
   DOCX/XLSX/PDF via `@/skills/skill-exportacao` (client-side), travada
   até o checklist BAP estar validado.
7. **Etapa 7** (11/09,
   [005](2026-09-11-005-etapa-7-comparacao-dashboard-frota.md)) —
   comparação entre `/dashboard` atual e o "Frota" do vídeo; achado
   real (persistência de análises ausente) documentado, sem alteração
   de código.
8. **Etapas 8 e 8b** (11/09,
   [006](2026-09-11-006-etapa-8-e-8b-verificacao-visual-e-gaps-religados.md))
   — verificação visual completa contra o vídeo (baixado localmente
   pelo usuário e mapeado frame a frame via OpenCV, já que o player do
   SharePoint não carregava no navegador automatizado); gaps
   encontrados (barra de navegação, Chat Assistente, Guia Prático BAP,
   Auditoria de Integridade, Análise de Arquivos) religados a pedido
   do usuário.
9. **Etapa 9** (esta) — `CLAUDE.md` fechado: seção renomeada para
   "CONCLUÍDO", lista consolidada do que ficou fora de escopo por
   decisão explícita, nota sobre os pontos ainda não verificados
   contra o Gemini real. Cofre Obsidian ("Cerebro",
   `Projetos/siact-analisador-prescricao/`) atualizado — Pendências e
   Estado Atual marcados como concluídos, com a lista de pendências
   reais que sobrevivem ao fechamento.

## Decisões e achados que atravessam várias etapas

- **`trpc.analysis.*`/`trpc.chat.*` quebram a inferência de tipo do
  lado do cliente** via `createTRPCReact<AppRouter>()` (achado da
  Etapa 5b, confirmado repetido nas Etapas 5d e 8b) — contornado
  sempre com rotas REST (`/api/classify-event`,
  `/api/generate-opinion`, `/api/chat`), nunca investigada a causa
  raiz no tRPC em si.
- **Componentes referenciados pelo app legado que nunca existiram de
  fato neste repositório**: `AnalysisResultCard` (Etapa 5c) e
  `ProcessDashboard`/"Frota" (Etapa 7) — recriado do zero no primeiro
  caso, decidido não reviver no segundo.
- **Componentes órfãos que já existiam prontos e só precisaram ser
  religados, não recriados**: `Timeline.tsx`, `BAPPanel.tsx`,
  `BAPChecklist.tsx` (Etapas 5b/5c) e, na Etapa 8b,
  `BAPGuideCard.tsx`, `AIChatBox.tsx`, `InfoModal.tsx` e o `chatRouter`
  do servidor.

## Fora de escopo desta reconciliação (decisões explícitas, não esquecimento)

- Painel de administrador (`AdminAuth`/`AdminPanel`) e aba
  "Administrador".
- Aba "Frota" e persistência de análises no `/dashboard` (Etapa 7).
- Link externo "Portal BAP" (domínio Manus morto).
- Botão "Reprocessar IA" (exigiria manter texto bruto do PDF em cache
  entre chamadas — decisão consciente da Etapa 2 de não manter esse
  estado).
- `pdfMetadata` completo por arquivo (tabela de título/páginas
  extraída no cliente pelo app original) — nossa extração é
  server-side e não gera esse metadado.

Nenhum desses é definitivo — todos podem ser reabertos se a
prioridade mudar, mas não devem ser reimplementados "por engano"
achando que foram esquecidos.

## Pendências reais que sobrevivem ao fechamento do plano

- Extração rica, geração de parecer, classificação de evento e chat —
  **nenhum verificado contra o Gemini real** neste ambiente de
  desenvolvimento (sem `GEMINI_API_KEY`); só a degradação graciosa foi
  testada em todos os casos. Testar contra a IA de verdade assim que
  houver uma chave disponível, antes de confiar no formato exato de
  cada resposta.
- `/dashboard` desconectado do Analisador (achado da Etapa 7) —
  `createAnalysis` nunca chamado, nenhuma análise persiste.
- Trilha de auditoria institucional — schema pronto, `pnpm run
  db:push` pendente (exige confirmação explícita, banco com dado
  real).
- `xlsx@0.18.5` — vulnerabilidade conhecida, sem correção disponível,
  risco avaliado como baixo (uso só de escrita).

## Arquivos afetados nesta entrada

- `CLAUDE.md` — seção de restabelecimento fechada, lista de fora de
  escopo consolidada.
- Cofre Obsidian "Cerebro" (`Projetos/siact-analisador-prescricao/`) —
  `01 - Estado Atual.md`, `02 - Pendências.md` e
  `03 - Linha do Tempo.md` atualizados para refletir o fechamento.

## Pendências / próximos passos

Nenhuma etapa do plano de restabelecimento continua em aberto. Trabalho
novo no Analisador a partir daqui é demanda nova, não continuação
deste plano — tratar como tal (nova entrada de Diário de Bordo própria,
sem presumir que herda o contexto das 9 etapas sem checar).
