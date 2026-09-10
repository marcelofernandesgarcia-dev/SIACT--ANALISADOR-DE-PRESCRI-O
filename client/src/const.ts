export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Generate login URL at runtime so redirect URI reflects the current origin.
//
// Etapa 10 da unificação: useAuth() chama getLoginUrl() incondicionalmente
// via valor padrão de parâmetro (redirectPath = getLoginUrl()), então
// qualquer página que use useAuth() derrubava com "TypeError: Invalid URL"
// sempre que VITE_OAUTH_PORTAL_URL não estivesse configurada -- inclusive
// em uso normal sem nenhum redirect de fato acontecer. Corrigido pra
// nunca lançar: se a configuração de OAuth estiver ausente, retorna '/'
// em vez de construir uma URL inválida.
export const getLoginUrl = () => {
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;

  if (!oauthPortalUrl || !appId) {
    console.warn(
      "[auth] VITE_OAUTH_PORTAL_URL/VITE_APP_ID não configuradas -- login indisponível nesta instância."
    );
    return "/";
  }

  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const state = btoa(redirectUri);

  const url = new URL(`${oauthPortalUrl}/app-auth`);
  url.searchParams.set("appId", appId);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  return url.toString();
};
