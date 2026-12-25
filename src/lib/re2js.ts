/** Fica no lugar do pacote re2js (veja vite.config.ts). Falha alto se um dia alguém usar regex em pipelines. */
export const RE2JS = {
  compile(): never {
    throw new Error('Regex do Firestore desligada: tire o alias re2js do vite.config.ts')
  },
}
