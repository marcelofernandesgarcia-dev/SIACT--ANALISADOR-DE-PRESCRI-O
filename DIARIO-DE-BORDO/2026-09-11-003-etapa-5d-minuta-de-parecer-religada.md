---
id: 2026-09-11-003
data: 2026-09-11
titulo: "Etapa 5d: botão 'Gerar Minuta de Parecer' religado no Analisador"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Continuação do plano de 9 etapas de restabelecimento do Analisador de
Prescrição conforme o vídeo de referência. As Etapas 5b e 5c (mesmo
dia, entradas [2026-09-11-001](2026-09-11-001-etapa-5b-adicionar-evento-manual-e-timeline-religados.md)
e [2026-09-11-002](2026-09-11-002-etapa-5c-resultado-da-analise-religado.md))
já tinham religado a Linha do Tempo e a coluna "Resultado da Análise".
Faltava o botão "Gerar Minuta de Parecer", último elemento antes das
etapas de exportação e comparação de dashboard. O usuário aprovou
seguir direto para esta etapa.

## O que foi feito

- Nova rota `POST /api/generate-opinion`
  (`server/routes/generateOpinion.ts`) chamando
  `analysisRouter.generateOpinion` (já existente desde a Etapa 3,
  nunca antes tinha UI conectada).
- Botão "Gerar Minuta de Parecer" adicionado em `Analyzer.tsx`, abaixo
  dos 4 cards de resultado da Etapa 5c. Ao gerar com sucesso, o texto
  aparece numa caixa monoespaçada (`whitespace-pre-wrap break-words`,
  mesmo padrão visual usado no app original).
- `aiParecer` preservado entre recálculos da análise determinística: o
  `useEffect` debounced da Etapa 5c recalcula
  admissibilidade/prescrição/validação/BAP a cada mudança de campo, mas
  agora carrega o `aiParecer` do estado anterior adiante em vez de
  descartá-lo — replicando o comportamento do app original
  (`_legacy-siact/App.tsx`, linha ~159: `aiParecer: prev?.aiParecer`).

## Decisões tomadas

- **REST (`/api/generate-opinion`) em vez de
  `trpc.analysis.generateOpinion` direto do cliente**: confirmado que o
  achado da Etapa 5b (`trpc.analysis.*` inteiro quebra a inferência de
  tipo do lado do cliente via `createTRPCReact<AppRouter>()`) se repete
  aqui também — resolvido do mesmo jeito, sem re-investigar a causa
  raiz agora (mesma suspeita registrada: complexidade/tamanho do
  `analysisRouter`).
- **Botões de exportação (DOCX/XLSX/PDF) não incluídos nesta etapa**:
  ficam para a Etapa 6, que também trava a exportação até o checklist
  BAP estar 100% validado (regra exata do vídeo de referência) — fora
  do escopo desta etapa, que era só religar a geração e exibição do
  texto.

## Arquivos afetados

- `client/src/pages/Analyzer.tsx` — botão "Gerar Minuta de Parecer",
  estado `isGeneratingOpinion`/`opinionError`, `handleGenerateOpinion`,
  e correção do `useEffect` de análise para preservar `aiParecer`.
- `server/routes/generateOpinion.ts` (novo) — rota REST para
  `analysis.generateOpinion`.
- `server/_core/index.ts` — rota `generateOpinionRouter` montada em
  `/api`.
- `CLAUDE.md` — Etapa 5d documentada.

## Pendências / próximos passos

- Etapa 6: exportação (DOCX/XLSX/PDF via `skill-exportacao`), travada
  até o checklist BAP estar validado.
- Etapa 7: comparar `/dashboard` atual com o antigo
  `ProcessDashboard.tsx` ("Frota").
- Etapa 8: verificação visual completa desktop+mobile comparando com
  os frames do vídeo — **precisa incluir a reconfirmação desta Etapa
  5d no mobile**, que não foi possível nesta sessão: o painel do
  navegador ficou oculto no meio da checagem e o estado da página
  (React, client-side) se perdeu ao trocar de viewport antes de tirar
  o screenshot da caixa da minuta em 375px. O teste em desktop foi
  concluído com sucesso (`POST /api/generate-opinion` retornou `200
  OK`, parecer em modo offline formatado corretamente, `pnpm run
  check` limpo) — só a confirmação visual mobile específica desta
  etapa ficou pendente, não a funcionalidade em si (usa a mesma classe
  CSS já comprovada segura nos cards da Etapa 5c).
- Etapa 9: atualizar `CLAUDE.md` fechando a lacuna e registrar o marco
  consolidado.
