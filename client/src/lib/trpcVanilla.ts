/**
 * Cliente tRPC vanilla (fora de componentes React) -- necessário para
 * classes de domínio puro como AuditManager
 * (client/src/skills/skill-audit/audit-core.ts), que não podem usar os
 * hooks de client/src/lib/trpc.ts (createTRPCReact). Mesma configuração
 * de link/transformer/credenciais do client React em main.tsx, pra não
 * ter dois comportamentos de rede divergentes no mesmo app.
 */

import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";

export const trpcVanilla = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});
