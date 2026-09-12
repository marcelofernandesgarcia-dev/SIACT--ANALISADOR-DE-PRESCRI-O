import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { z } from "zod";
import { nanoid } from "nanoid";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { sdk } from "./_core/sdk";
import { hashPassword, verifyPassword } from "./_core/password";
import { createLocalUser, getUserByEmail } from "./db";
import { analysisRouter } from "./routers/analysis";
import { dashboardRouter } from "./routers/dashboard";
import { uploadRouter } from "./routers/upload";
import { quesitosRouter } from "./routers/quesitos";
import { chatRouter } from "./routers/chat";
import { auditRouter } from "./routers/audit";

const INVALID_CREDENTIALS_MSG = "E-mail ou senha inválidos.";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    /**
     * Login local (12/09/2026) -- troca do OAuth Manus, que exigia
     * credenciais de um app registrado na plataforma Manus que o
     * usuário não tem (ver CLAUDE.md). Mensagem de erro genérica em
     * qualquer falha -- nunca revelar se o e-mail existe ou não.
     */
    register: publicProcedure
      .input(
        z.object({
          email: z.string().email("E-mail inválido"),
          password: z.string().min(8, "A senha precisa ter ao menos 8 caracteres"),
          name: z.string().min(1, "Nome é obrigatório"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const existing = await getUserByEmail(input.email);
        if (existing) {
          return { success: false, error: "Este e-mail já está cadastrado." } as const;
        }

        const openId = nanoid();
        await createLocalUser({
          openId,
          email: input.email,
          passwordHash: hashPassword(input.password),
          name: input.name,
        });

        const sessionToken = await sdk.createSessionToken(openId, {
          name: input.name,
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return { success: true } as const;
      }),
    login: publicProcedure
      .input(
        z.object({
          email: z.string().email("E-mail inválido"),
          password: z.string().min(1, "Senha é obrigatória"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const user = await getUserByEmail(input.email);
        if (!user || !user.passwordHash || !verifyPassword(input.password, user.passwordHash)) {
          return { success: false, error: INVALID_CREDENTIALS_MSG } as const;
        }

        const sessionToken = await sdk.createSessionToken(user.openId, {
          name: user.name || "",
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return { success: true } as const;
      }),
  }),
  analysis: analysisRouter,
  dashboard: dashboardRouter,
  upload: uploadRouter,
  quesitos: quesitosRouter,
  chat: chatRouter,
  audit: auditRouter,
});

export type AppRouter = typeof appRouter;

