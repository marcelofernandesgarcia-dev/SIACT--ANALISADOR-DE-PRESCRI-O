---
id: 2026-09-11-001
data: 2026-09-11
titulo: "Etapa 5b: 'Adicionar Evento Manual' e Timeline religados no Analisador"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Continuação do plano de 9 etapas de restabelecimento do Analisador de
Prescrição conforme o vídeo de referência (iniciado em 10/09/2026). A
Etapa 5a (10/09) já tinha reconstruído `Analyzer.tsx` no layout de 3
colunas do vídeo, com a coluna "1. Dados do Processo" funcional; a
coluna central "Linha do Tempo" e a seção "2. Adicionar Evento Manual"
ainda eram placeholders. Nesta sessão, antes de avançar, o usuário
pediu para verificar se o app estava publicado no Supabase ou no
Firebase (achado registrado separadamente no cofre Obsidian) e só
então autorizou prosseguir para a Etapa 5b.

## O que foi feito

- Religada a seção "2. Adicionar Evento Manual" na coluna esquerda do
  `Analyzer.tsx` (abaixo de "1. Dados do Processo"): campos de data,
  descrição, Doc. SEI, página, tipo de evento (`EVENT_LABELS`), checkbox
  de marco interruptivo, botão "Classificar com IA" e botão "Adicionar
  à Linha do Tempo" — réplica fiel do formulário do app original
  (`client/src/_legacy-siact/App.tsx`, linhas ~994-1102).
- Religado o componente `Timeline.tsx` (órfão desde a unificação) na
  coluna central, substituindo o placeholder estático. Mostra os
  eventos ordenados cronologicamente, ícones por tipo, hiatos entre
  eventos e alertas de risco (prescrição principal >5 anos, intercorrente
  >3 anos) usando a lógica canônica já corrigida em
  `client/src/skills/analisadorPrescricao.ts`.
- Nova rota `POST /api/classify-event`
  (`server/routes/classifyEvent.ts`) ligando o botão "Classificar com
  IA" a `analysisRouter.classifyEvent` (mascaramento LGPD via
  `sanitizeText()` já embutido no procedure, reaproveitado sem
  alteração).

## Decisões tomadas

- **Tipos de `Analyzer.tsx` trocados de `@shared/analyzer-types` para
  `@/_legacy-siact/types`**: `Timeline.tsx` e
  `@/skills/analisadorPrescricao` (a lógica de cálculo já corrigida)
  usam `_legacy-siact/types`; os shapes de `ProcessEvent`/`EventType`
  são idênticos entre os dois módulos, mas enums TypeScript não são
  estruturalmente compatíveis entre módulos diferentes. Unificar no
  módulo que os dois consumidores já esperavam evitou introduzir casts
  em toda leitura/escrita de evento.
- **`POST /api/classify-event` em vez de `trpc.analysis.classifyEvent`
  direto do cliente**: ao tentar `trpc.analysis.classifyEvent.useMutation()`,
  `pnpm run check` falhou com a propriedade não existindo no tipo
  inferido. Isolado via arquivo de diagnóstico descartável: **todo o
  `analysisRouter`** (não um procedure específico) quebra a inferência
  de tipo do lado do cliente via `createTRPCReact<AppRouter>()` —
  resolve para o fallback genérico `DecorateRouterRecord<...>` sem
  achar nenhuma propriedade, enquanto `trpc.dashboard.*` funciona
  normalmente no mesmo arquivo de teste. Nunca detectado antes porque
  nenhum componente cliente chamava `trpc.analysis.*` até esta etapa
  (as procedures anteriores — `extractFull`, `generateOpinion` — só
  eram chamadas via rotas REST, mas por um motivo diferente: upload de
  arquivo multipart, não este bug). Contornado com o mesmo padrão
  REST+caller já usado por `/api/extract-process`, em vez de investigar
  a causa raiz do tRPC agora (suspeita registrada no `CLAUDE.md`:
  complexidade/tamanho do router de 707 linhas). **Vai reaparecer na
  Etapa 5d** (`analysis.generateOpinion` para a Minuta de Parecer) —
  resolver do mesmo jeito desde o início.

## Arquivos afetados

- `client/src/pages/Analyzer.tsx` — seção "2. Adicionar Evento Manual"
  e `Timeline.tsx` religados; tipos trocados para `@/_legacy-siact/types`.
- `server/routes/classifyEvent.ts` (novo) — rota REST para
  `analysis.classifyEvent`.
- `server/_core/index.ts` — rota `classifyEventRouter` montada em
  `/api`.
- `CLAUDE.md` — achado do `trpc.analysis.*` documentado na seção de
  restabelecimento do Analisador.

## Pendências / próximos passos

- Etapa 5c: coluna "Resultado da Análise" (admissibilidade/prescrição/
  BAP), reaproveitando `analisadorPrescricao.ts`.
- Etapa 5d: botão "Gerar Minuta de Parecer" religado a
  `analysis.generateOpinion` — usar REST desde o início (ver achado
  acima).
- Verificado ponta a ponta no navegador (desktop 1280px e mobile
  375px): evento classificado com degradação graciosa (sem
  `GEMINI_API_KEY` no ambiente), adicionado à timeline, hiato de "3
  anos, 4 meses e 1 dia" e alerta "INTERCORRENTE (>3A)" calculados
  corretamente. Sem erros de console. `pnpm run check` limpo.
