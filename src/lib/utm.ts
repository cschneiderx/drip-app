export interface Acquisition {
  source: string | null
  medium: string | null
  campaign: string | null
  content: string | null
}

/** Lê utm_source, utm_medium, utm_campaign e utm_content do link do anúncio. */
export function parseUtm(search: string): Acquisition | null {
  const params = new URLSearchParams(search)
  const get = (key: string) => params.get(`utm_${key}`)?.slice(0, 200) || null
  const utm = { source: get('source'), medium: get('medium'), campaign: get('campaign'), content: get('content') }
  return Object.values(utm).some(Boolean) ? utm : null
}
