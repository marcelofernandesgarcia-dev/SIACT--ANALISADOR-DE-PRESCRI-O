---
id: 2026-10-03-001
data: 2026-10-03
titulo: "Skills diario-de-bordo e verificacao-pre-commit passam a núcleo geral com parâmetros locais"
tipo: documentacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

As skills `diario-de-bordo` e `verificacao-pre-commit` existiam como cópias divergentes em 5 repositórios (SHA-256 todos diferentes). O usuário aprovou a proposta de núcleo comum com parâmetros mantidos em cada projeto ("EXECUTE AS PENDÊNCIAS", "PROSSIGA EM TODAS AS ETAPAS", 03/10/2026).

## O que foi feito

- Núcleo comum (versão 2.0.0, modelo de 6 blocos) instalado em `~/.claude/skills/`; versionado no repositório privado `claude-skills-transversais`.
- Cópias locais `SKILL.md` retiradas (continuam no histórico do Git; a pré-commit local estava na 2.0.0).
- O que era próprio deste repositório foi para `projeto.md`: `pnpm run check` e `pnpm test`, configuração `siact-unificado`, mobile sempre com viés positivo, conferência de OCR/extração/prescrição/mascaramento, limite conhecido da prescrição intercorrente e os achados operacionais (aba reaproveitada, upload por script Node, medida de mobile).

## Decisões tomadas

- Troca em um único passo, para não haver duas versões com o mesmo nome ativas ao mesmo tempo.
- Todos os achados operacionais da pré-commit 2.0.0 local foram preservados no `projeto.md`; a medida robusta de rolagem horizontal virou regra do núcleo para todos os repositórios.

## Arquivos afetados

- `.claude/skills/diario-de-bordo/SKILL.md` — removido (núcleo geral)
- `.claude/skills/diario-de-bordo/projeto.md` — novo
- `.claude/skills/verificacao-pre-commit/SKILL.md` — removido (núcleo geral)
- `.claude/skills/verificacao-pre-commit/projeto.md` — novo

## Pendências / próximos passos

Na próxima sessão neste repositório, confirmar que as duas skills gerais leem o `projeto.md` daqui.
