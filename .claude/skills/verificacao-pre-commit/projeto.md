# Parâmetros da Verificação Pré-Commit — SIACT: Analisador de Prescrição

Lido pela skill geral `verificacao-pre-commit` (núcleo comum, `~/.claude/skills/`). Só vale neste repositório. Herdado da skill local 2.0.0.

- **Build/type-check:** `pnpm run check` (`tsc --noEmit`). Zero erros. `client/src/_legacy-siact/` é excluído de propósito (ver `tsconfig.json`).
- **Testes:** `pnpm test` (Vitest) se a mudança tocar código com cobertura existente. Teste quebrado bloqueia.
- **Servir:** `preview_start` com a configuração `siact-unificado` (definida no `.claude/launch.json` da raiz de PRODUÇÃO, fora deste repositório), ou `pnpm run dev-vite` se só o frontend for necessário (o proxy de `vite.config.ts` leva `/api/*` para `localhost:3000`). Servidor completo: `pnpm run dev` (`server/_core/index.ts` via `tsx watch`, porta 3000).
- **Mobile:** **sempre** para mudança de UI, com **viés positivo** (componente `.tsx` que renderiza algo conta como UI, mesmo regra do SIACT-MROSC).
- **Conferências específicas:**
  - *OCR / extração / prescrição / mascaramento LGPD* — gatilho: a mudança toca essa lógica? Rodar contra documento de exemplo (ver `scripts/dev-tests/test-ocr-*.mjs`) e conferir o campo extraído/mascarado/calculado contra as normas citadas no `CLAUDE.md`. Prescrição intercorrente: limite conhecido documentado em `client/src/skills/skill-prescricao/validator.ts` — não afirmar que está completo sem checar.
- **Achados operacionais:**
  - `read_console_messages` numa aba reaproveitada pode devolver erros já corrigidos (histórico da aba): fechar e abrir aba nova, não confiar em reload.
  - Upload por `<input type="file">` não é testável pelas ferramentas de navegador (`form_input` não seta arquivo). Testar a rota no servidor com script Node (`fetch` + `FormData` + `Blob`, caminho absoluto Windows); `curl -F` falha silenciosamente neste ambiente (HTTP 000).
  - Medida de mobile: `scrollWidth`/`clientWidth` podem ficar inconsistentes logo após resize/navigate; usar `window.scrollBy(500, 0)` + `window.scrollX === 0`, ou aguardar o layout assentar.
