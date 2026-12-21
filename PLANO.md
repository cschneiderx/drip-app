# DRIP — plano

> Documento de controle do app. O autopilot de sexta segue os **Próximos passos** de cima para baixo e atualiza este arquivo e o [Quadro](https://claude.ai/artifact/WpyogTkWDUC6g69p36vD7Y) a cada tarefa.
> **Rascunho de 20/12/2026**, feito pelo Claude a partir do código e de `docs/superpowers/specs/2026-12-04-lancamento-design.md`. Itens marcados *(a confirmar)* não foram conferidos rodando o app.

## O que é

App de descobrir looks no estilo swipe (passar, curtir, salvar, seguir e postar), feito para lançar como site e depois ir para as lojas. Versão 100% grátis desde 17/12 (plano Spark do Firebase).

## Feito

- Versão grátis das fases 1 a 5 do design de lançamento *(a confirmar item a item na tarefa 2)*:
  - regras do Firestore com testes (`tests/rules.test.ts`);
  - feed, looks e perfis sem login; curtir, salvar, seguir e postar pedem login e concluem a ação depois (`features/auth/LoginPrompt.tsx`);
  - fotos comprimidas no aparelho e guardadas no Firestore (`lib/photos.ts`);
  - avisos dentro do app (`features/notifications`), seguir pessoas (`features/social`);
  - medição com consentimento e UTM (`lib/analytics.ts`, `lib/utm.ts`);
  - páginas legais (`features/legal`), denúncias em `reports/`, conta (`features/account`);
  - convite para instalar na tela inicial (`lib/install.ts`).
- Fase 6 (lojas) fica para depois, porque tem custo.

## Fazendo

Nada no momento.

## Próximos passos

O Claude faz sozinho, nesta ordem:

1. [ ] **Conferir a base.** `npm ci`, `npm run lint`, `npm test` e `npm run build` passando; corrigir o que falhar. *Pronto:* os quatro comandos verdes, com a saída resumida no PR.
2. [ ] **Conferir o "Feito" no código.** Para cada item das fases 1 a 5 do design (versão grátis), achar onde está no código e se tem teste; atualizar a seção "Feito" com o arquivo de cada item e listar em "Próximos passos" o que faltar. *Pronto:* nenhum item *(a confirmar)* restante.
3. [ ] **Teste do caminho do visitante.** Teste de componente: visitante curte → convite de login → depois do login a curtida aparece. *Pronto:* teste passando no `npm test`.
4. [ ] **Fotos prontas para trocar de lugar.** Deixar todo acesso a fotos atrás de uma interface única em `lib/photos.ts`, com testes, **sem mudar onde as fotos ficam** (o destino é decisão sua). *Pronto:* trocar o armazenamento exigiria mexer só em um arquivo, com testes cobrindo a interface.

## Precisa de você

- **Onde anunciar:** Meta/Instagram, TikTok ou os dois (define quais pixels entram).
- **Conteúdo inicial:** de onde vêm os primeiros looks, quantos, e se vocês têm direito de usar as imagens.
- **Domínio:** próprio (ex.: `drip.app.br`, tem custo) ou o grátis do Firebase no começo.
- **Fotos fora do Firestore antes de anunciar:** o README avisa que o plano grátis aguenta só testes com amigos. Mudar o armazenamento pode ter custo.
- **Lojas (fase 6):** Mac para compilar iOS, conta Apple (US$ 99/ano) e Google (US$ 25).
- **Nome:** "DRIP" ainda é provisório.
- **Publicar** (`npm run deploy`) é sempre com você.
