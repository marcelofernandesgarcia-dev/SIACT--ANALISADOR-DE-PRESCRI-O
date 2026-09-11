---
id: 2026-09-11-002
data: 2026-09-11
titulo: "Etapa 5c: coluna 'Resultado da Análise' religada no Analisador"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Continuação do plano de 9 etapas de restabelecimento do Analisador de
Prescrição conforme o vídeo de referência. A Etapa 5b (mesmo dia,
entrada [2026-09-11-001](2026-09-11-001-etapa-5b-adicionar-evento-manual-e-timeline-religados.md))
tinha religado "2. Adicionar Evento Manual" e a Linha do Tempo de
verdade; a coluna "Resultado da Análise" ainda era placeholder. O
usuário aprovou seguir direto para esta etapa.

## O que foi feito

- Religada a coluna "Resultado da Análise" em `Analyzer.tsx`: um
  `useEffect` debounced (500ms, mesmo padrão do app original) roda
  `runFullAnalysis` de `client/src/skills/analisadorPrescricao.ts`
  sempre que `processNumber`/`debtValue`/`dateOfFact`/
  `prescriptionStartDate`/`events` mudam — cálculo 100% local e
  determinístico, sem chamar IA.
- Renderizados 4 cards de resultado — "1. Admissibilidade", "2.
  Prescrição", "3. Análise e Validação" (só se presente) e "4. BAP
  (Baixo Valor)" — mais um botão de reset (mesmo padrão do app
  original).
- Religados `BAPPanel` e `BAPChecklist` (condicionados a
  `data.bapData` existir), com `handleToggleBAPValidation` portado do
  app original para marcar itens do checklist como validados.

## Decisões tomadas

- **Componente `AnalysisResultCard.tsx` criado do zero, não migrado**:
  `_legacy-siact/App.tsx` importa `./components/AnalysisResultCard`,
  mas esse arquivo **nunca existiu neste repositório** em nenhum
  commit original (confirmado via busca em todo o histórico e árvore
  de arquivos) — provavelmente um arquivo perdido do app AI Studio
  antes da unificação, ou nunca commitado pelo gerador original. Em
  vez de tentar "recuperar" algo que não existe, recriei o componente
  do zero em `client/src/components/AnalysisResultCard.tsx`, usando os
  primitivos visuais (Tailwind, paleta de cores) já estabelecidos em
  `Analyzer.tsx`, não o CSS customizado (`siact-btn-*`) do app legado.
- **`BAPPanel`/`BAPChecklist` religados mas não verificados de
  ponta a ponta**: dependem de `data.bapData`, que só é preenchido
  quando `analysis.extractFull` extrai um documento real via Gemini —
  sem `GEMINI_API_KEY` configurada neste ambiente de desenvolvimento,
  não há como popular esse campo para testar visualmente. O cálculo
  determinístico (`runFullAnalysis`), que não depende de IA, foi
  testado de ponta a ponta com sucesso.

## Arquivos afetados

- `client/src/pages/Analyzer.tsx` — coluna "Resultado da Análise"
  religada; estado `analysis` e `useEffect` debounced adicionados;
  `handleToggleBAPValidation` adicionado.
- `client/src/components/AnalysisResultCard.tsx` (novo) — card de
  resultado de etapa de análise.
- `CLAUDE.md` — Etapa 5c documentada, achado do componente ausente
  registrado.

## Pendências / próximos passos

- Etapa 5d: botão "Gerar Minuta de Parecer" religado a
  `analysis.generateOpinion` — usar rota REST desde o início (mesmo
  achado da Etapa 5b: `trpc.analysis.*` quebra a inferência de tipo do
  cliente).
- Verificado ponta a ponta no navegador (desktop 1280px e mobile
  375px): preenchendo Número do Processo, Valor Atualizado e Data do
  Fato Gerador manualmente, os 4 cards aparecem corretos e coerentes
  entre si (Admissibilidade aprovada, Prescrição não prescrita,
  Validação pendente, BAP rejeitado por falta de paralisação de 5
  anos). Sem erros de console. `pnpm run check` limpo.
- `BAPPanel`/`BAPChecklist` seguem sem verificação visual real — testar
  assim que houver uma chave Gemini disponível e um documento de
  exemplo processado com sucesso via `analysis.extractFull`.
