import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { analysisRouter } from "./routers/analysis";
import { dashboardRouter } from "./routers/dashboard";
import { myComputerRouter } from "./routers/mycomputer";
import { uploadRouter } from "./routers/upload";
import { uploadChunkedRouter } from "./routers/uploadChunked";
import { batchRouter } from "./routers/batch";
import { quesitosRouter } from "./routers/quesitos";
import { chatRouter } from "./routers/chat";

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
  }),
  analysis: analysisRouter,
  dashboard: dashboardRouter,
  mycomputer: myComputerRouter,
  upload: uploadRouter,
  uploadChunked: uploadChunkedRouter,
  batch: batchRouter,
  quesitos: quesitosRouter,
  chat: chatRouter,
});

export type AppRouter = typeof appRouter;

