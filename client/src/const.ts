export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Login local (12/09/2026) -- troca do OAuth Manus, que exigia
// credenciais de um app registrado na plataforma Manus que o usuário
// não tem (a mesma infraestrutura já confirmada abandonada em outros
// pontos: proxy Forge morto, link "Portal BAP" morto -- ver
// CLAUDE.md). getLoginUrl() agora só aponta pra página de login
// interna; não depende mais de VITE_OAUTH_PORTAL_URL/VITE_APP_ID.
export const getLoginUrl = (redirectPath?: string) => {
  if (!redirectPath || redirectPath === "/login") return "/login";
  return `/login?redirect=${encodeURIComponent(redirectPath)}`;
};
