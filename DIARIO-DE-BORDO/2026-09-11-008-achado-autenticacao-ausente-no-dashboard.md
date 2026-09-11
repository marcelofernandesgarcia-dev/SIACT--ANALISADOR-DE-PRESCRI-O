---
id: 2026-09-11-008
data: 2026-09-11
titulo: "Achado: /dashboard também barrado por autenticação indisponível neste ambiente"
tipo: documentacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Com o plano de 9 etapas de restabelecimento do Analisador já fechado
(entrada [007](2026-09-11-007-etapa-9-fechamento-do-plano-de-restabelecimento.md)),
o usuário pediu para testar o processo completo ponta a ponta na aba
`/dashboard`. Este é trabalho novo, fora do plano de reconciliação —
uma verificação solicitada diretamente sobre uma página já existente
antes da unificação.

## O que foi feito

Tentativa de acessar `/dashboard` no navegador (ambiente de
desenvolvimento local, servidor rodando via `pnpm run dev`). A página
mostrou "Acesso Restrito — Você precisa estar autenticado para acessar
o Dashboard", com um botão "Fazer Login".

Investigado o que o botão realmente faz: `useAuth()`
(`client/src/_core/hooks/useAuth.ts`) expõe `isAuthenticated`, e o
botão chama `getLoginUrl()` (`client/src/const.ts`). Essa função checa
`import.meta.env.VITE_OAUTH_PORTAL_URL` e `VITE_APP_ID` antes de montar
a URL de autenticação — se qualquer uma estiver ausente, **não tenta
montar URL nenhuma**: retorna `'/'` (a própria home) e só loga um aviso
no console (`"[auth] VITE_OAUTH_PORTAL_URL/VITE_APP_ID não configuradas
-- login indisponível nesta instância."`). Conferido que nenhuma das
duas variáveis está definida no `.env` deste ambiente de
desenvolvimento (só `NODE_ENV` está setado).

No servidor, `dashboardRouter` (`server/routers/dashboard.ts`) usa
`protectedProcedure` em todas as suas procedures — a barreira existe
nos dois lados, cliente e servidor, não é só uma checagem visual
client-side contornável.

## Decisões tomadas

- **Achado documentado, nenhuma tentativa de contornar a
  autenticação**: não é apropriado simular ou burlar um portão de
  autenticação real para "testar mesmo assim" — mesmo sendo um
  ambiente de desenvolvimento, a barreira existe por design
  (`protectedProcedure`) e a ausência de configuração de OAuth é um
  estado real deste ambiente, não um bug a ser contornado.
- **Registrado como complemento ao achado da Etapa 7**, não como
  entrada nova isolada de menor importância: o `/dashboard` agora tem
  **dois motivos independentes** documentados para não ser testável
  ponta a ponta neste ambiente — falta de autenticação configurada
  (este achado) e falta de persistência de análises
  (`createAnalysis` nunca chamado, achado da Etapa 7).

## Arquivos afetados

- `CLAUDE.md` — novo item na seção "Lacunas conhecidas", logo após o
  achado do `/dashboard` desconectado (Etapa 7), mesma seção, mesmo
  agrupamento temático.

## Pendências / próximos passos

- Reabrir quando `VITE_OAUTH_PORTAL_URL`/`VITE_APP_ID` forem
  configuradas num ambiente com um provedor de OAuth real — só então
  o teste ponta a ponta do `/dashboard` (autenticação + persistência
  de análises) poderá ser concluído de verdade.
