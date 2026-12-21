/**
 * O Google recusa login dentro do navegador embutido de apps como Instagram e
 * TikTok — justamente onde os cliques de anúncio abrem.
 */
export function isInAppBrowser(ua: string): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Line\/|; wv\)/i.test(ua)
}

/** No Android dá para pular direto para o Chrome; no iPhone só pelo menu do app. */
export function chromeIntentUrl(ua: string, href: string): string | null {
  if (!/Android/i.test(ua)) return null
  const { host, pathname, search } = new URL(href)
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;end`
}
