---
id: 2026-09-12-001
data: 2026-09-12
titulo: "Login local (e-mail + senha) substitui o OAuth da Manus"
tipo: codificacao
autor: Marcelo Fernandes Garcia
vinculo: Servidor público — DTPAR/MGI
commits: []
---

## Contexto

Com o plano de 9 etapas de restabelecimento do Analisador já fechado
(11/09/2026), o usuário pediu para testar o processo completo ponta a
ponta na aba `/dashboard`. Essa tentativa revelou que o login de
`/dashboard` dependia do OAuth da **plataforma Manus**
(`server/_core/sdk.ts`, `webdev.v1.WebDevAuthPublicService`) — a mesma
infraestrutura que este projeto já tinha confirmado abandonada em
outros pontos (proxy Forge morto, link "Portal BAP" morto). Ver
[2026-09-11-008](2026-09-11-008-achado-autenticacao-ausente-no-dashboard.md)
para o achado original. O usuário não tem credenciais de um app
registrado na Manus e decidiu **trocar o provedor de autenticação**
por um login local simples de e-mail e senha, em vez de tentar
reativar essa dependência.

Um plano formal foi apresentado e aprovado (`EnterPlanMode`/
`ExitPlanMode`) antes de qualquer alteração de código, dado que a
mudança toca schema de banco (com dado real) e todo o mecanismo de
autenticação.

## O que foi feito

- **`drizzle/schema.ts`**: novo campo `passwordHash` (nullable —
  contas antigas via Manus, se existirem, não têm senha) na tabela
  `users`, e índice único em `email` (chave de busca no login).
  `openId` continua sendo a chave interna da sessão, mas agora é
  gerado via `nanoid()` no registro em vez de vir do callback OAuth.
- **`server/_core/password.ts`** (novo): hashing de senha via
  `crypto.scryptSync` do Node — built-in, sem adicionar dependência
  nova (bcrypt/argon2). Salt aleatório por usuário, formato
  `salt:hash` em hex, comparação em tempo constante
  (`crypto.timingSafeEqual`) no login.
- **`server/routers.ts`**: novas mutations `auth.register` e
  `auth.login` no router `auth` já existente (que já tinha `me` e
  `logout`). Mensagem de erro genérica ("E-mail ou senha inválidos.")
  em qualquer falha de login — nunca revela se o e-mail está
  cadastrado ou não. Reaproveitam o mecanismo de cookie/sessão JWT já
  existente (`sdk.signSession`/`createSessionToken`, via `jose`), que
  nunca foi específico da Manus — só a etapa de obter o `openId`
  (antes vinha do fluxo `code`→`token`→`userInfo` da Manus) foi
  trocada por credencial local verificada direto no banco.
- **`server/db.ts`**: novas funções `getUserByEmail` e
  `createLocalUser`, mesmo padrão de `getUserByOpenId`/`upsertUser` já
  existentes.
- **`server/_core/sdk.ts::authenticateRequest`**: simplificado —
  removido o fallback "sincronizar do servidor OAuth" quando o usuário
  do cookie não está no banco. Fazia sentido pra Manus (usuário podia
  logar em outro lugar e nunca ter passado pelo backend antes); não
  faz sentido pra login local, onde o usuário já é criado no banco no
  momento do registro. `getUserInfoWithJwt` fica órfão a partir de
  agora.
- **`client/src/pages/Login.tsx`** (novo) + rota `/login`
  (`client/src/App.tsx`): formulário único com alternância
  "Entrar"/"Criar conta".
- **`client/src/const.ts::getLoginUrl`**: simplificada — antes montava
  uma URL do portal OAuth da Manus checando
  `VITE_OAUTH_PORTAL_URL`/`VITE_APP_ID`; agora só retorna `/login`, sem
  depender de nenhuma variável de ambiente.

## Decisões tomadas

- **Código OAuth Manus mantido no repositório, não removido**:
  `server/_core/oauth.ts` (rota `/api/oauth/callback`) e a parte de
  `sdk.ts` ligada à Manus (`exchangeCodeForToken`, `getUserInfo`,
  `getUserInfoWithJwt`) continuam no repo, dormentes — já degradavam
  graciosamente antes desta mudança (sem `VITE_APP_ID`, nem tentavam
  montar URL) e removê-los agora seria risco sem ganho real. Mesmo
  tratamento já dado a `server/_core/llm.ts` (proxy Forge confirmado
  morto).
- **Sem nova dependência para hashing de senha**: `crypto.scryptSync`
  do Node resolve a necessidade sem adicionar bcrypt/argon2 ao
  `package.json`.

## Arquivos afetados

- `drizzle/schema.ts` — campo `passwordHash` + índice único em `email`.
- `server/_core/password.ts` (novo) — hash/verificação de senha.
- `server/routers.ts` — `auth.register`/`auth.login`.
- `server/db.ts` — `getUserByEmail`/`createLocalUser`.
- `server/_core/sdk.ts` — `authenticateRequest` simplificado.
- `client/src/pages/Login.tsx` (novo) — página de login/cadastro.
- `client/src/App.tsx` — rota `/login`.
- `client/src/const.ts` — `getLoginUrl` simplificada.
- `CLAUDE.md` — achado da Etapa 7/documentação do `/dashboard` atualizado
  com o fechamento desta lacuna.

## Pendências / próximos passos

- Verificado no navegador: `pnpm run check` limpo; `trpc.auth.login`/
  `register` funcionam via tRPC direto, sem precisar do padrão REST
  usado nas Etapas 5b/5d/8b (o router `auth` é pequeno e já funcionava
  normalmente pra `me`/`logout` antes desta mudança — não sofre do
  mesmo problema de inferência de tipo do `analysisRouter`/`chatRouter`).
  Login com senha errada retorna a mensagem genérica corretamente;
  cadastro tenta a escrita real no banco e falha de forma limpa
  ("Banco de dados não disponível", sem crash). Mobile sem overflow em
  375px.
- **Pendência real, não resolvida por esta entrada**: este ambiente de
  desenvolvimento nunca teve `DATABASE_URL` configurada (limitação já
  documentada antes desta mudança, não uma regressão) — por isso:
  - `pnpm run db:push` (necessário pra aplicar a coluna `passwordHash`
    e o índice único em `email`) **ainda não foi rodado nem pode ser
    testado aqui**. Exige confirmação explícita separada do usuário no
    momento de rodar, mesmo já tendo aprovado o plano — regra já
    registrada no `CLAUDE.md` (banco tem dado real).
  - Cadastro e login reais (criar conta → sessão → acessar
    `/dashboard` → logout) só serão testáveis ponta a ponta quando
    houver um ambiente com banco disponível.
  - O achado da Etapa 7 (`createAnalysis` nunca persiste nada) segue
    de pé — mesmo com login funcionando de verdade, `/dashboard`
    ficaria vazio por esse motivo, separado deste.
