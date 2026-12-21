import { describe, expect, it } from 'vitest'
import { groupNotifications, groupText, type AppNotification } from '../features/notifications/group'
import { chromeIntentUrl, isInAppBrowser } from './inAppBrowser'
import { parseUtm } from './utm'

describe('parseUtm', () => {
  it('lê a campanha e ignora visitas sem campanha', () => {
    expect(parseUtm('?utm_source=tiktok&utm_campaign=verao')).toEqual({
      source: 'tiktok',
      medium: null,
      campaign: 'verao',
      content: null,
    })
    expect(parseUtm('?estilo=street')).toBeNull()
  })
})

describe('navegador embutido', () => {
  const instagram = 'Mozilla/5.0 (Linux; Android 14; wv) Chrome/120 Mobile Safari/537.36 Instagram 300.0'
  const chrome = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
  const iphoneTikTok = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 musical_ly_33 BytedanceWebview'

  it('reconhece Instagram e TikTok, mas não o Chrome', () => {
    expect([instagram, iphoneTikTok, chrome].map(isInAppBrowser)).toEqual([true, true, false])
  })
  it('oferece atalho para o Chrome só no Android, mantendo a campanha', () => {
    expect(chromeIntentUrl(instagram, 'https://x.app/feed?utm_source=ig')).toContain('intent://x.app/feed?utm_source=ig#')
    expect(chromeIntentUrl(iphoneTikTok, 'https://x.app/feed')).toBeNull()
  })
})

describe('groupNotifications', () => {
  const n = (id: string, actorId: string, over: Partial<AppNotification> = {}): AppNotification => ({
    id,
    type: 'like',
    outfitId: 'o1',
    actorId,
    actorUsername: actorId,
    actorPhotoURL: null,
    createdAt: 1,
    read: true,
    ...over,
  })

  it('junta curtidas do mesmo look e esconde bloqueados', () => {
    const groups = groupNotifications(
      [n('1', 'ana'), n('2', 'bia', { read: false }), n('3', 'caio'), n('4', 'duda', { type: 'follow', outfitId: null })],
      new Set(['caio']),
    )
    expect(groups.map(groupText)).toEqual([
      '@ana e mais 1 pessoa curtiram seu look',
      '@duda começou a seguir você',
    ])
    expect(groups[0]?.unread).toBe(true)
  })
})
