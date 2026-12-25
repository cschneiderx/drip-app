# DRIP — plano

> Documento de controle do app. O autopilot de sexta segue os **Próximos passos** de cima para baixo e atualiza este arquivo e o [Quadro](https://claude.ai/artifact/WpyogTkWDUC6g69p36vD7Y) a cada tarefa.
> **Rascunho de 20/12/2026**, feito pelo Claude a partir do código e de `docs/superpowers/specs/2026-12-04-lancamento-design.md`.

## O que é

App de descobrir looks no estilo swipe (passar, curtir, salvar, seguir e postar), feito para lançar como site e depois ir para as lojas. Versão 100% grátis desde 17/12 (plano Spark do Firebase).

## Feito

Conferido no código em 23/12/2026 (leitura do código e dos testes; as telas não foram clicadas uma a uma). ✅ = tem teste automático; ⚠️ = teste cobre só uma parte; ❌ = existe, mas sem teste. Atualizado em 24/12 depois das tarefas 3 a 17.

**Fase 1: base segura**
- ✅ Regras do Firestore: `firestore.rules`, com testes em `tests/rules.test.ts`.
- ✅ Migração das contas antigas: `src/features/profile/api.ts`, testada em `tests/app.test.ts`.
- Git e site no ar em `ohyeah-8adf6.web.app` (`firebase.json`); o endereço respondeu em 23/12.

**Fase 2: ver antes de logar**
- ✅ Feed, looks e perfis sem login: `src/app/router.tsx` e `src/features/auth/RequireAuth.tsx`. A leitura pública tem teste nas regras; feed, look e perfil têm teste em `src/features/auth/visitor.test.tsx`.
- ✅ Convite de login que conclui curtir, salvar e seguir: `src/features/auth/LoginPrompt.tsx`, testado em `src/features/auth/visitor.test.tsx`.
- ✅ Looks que o visitante passou continuam escondidos depois do login: `src/features/feed/usePassed.ts`.
- ✅ Aviso para sair do navegador do Instagram/TikTok: `src/lib/inAppBrowser.ts`, testado em `src/lib/growth.test.ts`.
- ⚠️ Compartilhar look e perfil: `src/lib/share.ts`. O perfil tem teste; o botão do look, não.
- ❌ Prévia de link única para o site todo: `index.html` e `public/og.png`.

**Fase 3: medição**
- ✅ Aviso de consentimento: `src/components/ConsentBanner.tsx` e `src/lib/analytics.ts`, testados em `src/lib/analytics.test.tsx`.
- ✅ Google Analytics (configurado) e pixels da Meta e do TikTok (prontos, desligados até ter os IDs): `src/lib/analytics.ts`.
- ⚠️ Os 10 eventos do design, mais `follow`: `src/lib/analytics.ts`. Têm teste os que saem do convite de login, o cadastro e o compartilhar. Curtir já logado, na página do look, não é contado.
- ✅ Campanha de origem (UTM): `src/lib/utm.ts` e a gravação no cadastro em `src/features/profile/api.ts`.

**Fase 4: requisitos de lançamento**
- ✅ Postar com fotos no Firestore: `src/features/outfits/api.ts` e `src/lib/photos.ts`, testados em `tests/app.test.ts` e `src/lib/photos.test.ts`. A tela de postar tem teste em `src/features/outfits/UploadPage.test.tsx` (arquivo errado, foto ilegível, fotos demais, envio que falha, ordem da capa). ⚠️ Compressão: `src/lib/image.ts` (têm teste o cálculo do tamanho e o aviso de foto ilegível; a redução de verdade, não).
- ❌ Termos e privacidade: `src/features/legal/LegalPage.tsx`. Falta o e-mail de contato.
- ✅ Excluir conta: `src/features/account/api.ts`, testado em `tests/deleteAccount.test.ts` (varre o banco inteiro). Se parar no meio, o app oferece terminar: `src/features/account/FinishDeletion.tsx`.
- ✅ Denunciar e bloquear: `src/features/social/api.ts` e `src/features/social/SafetyMenu.tsx`. Esconder bloqueados tem teste nos avisos e no feed.
- Conteúdo inicial: ainda não, ver "Precisa de você".
- ✅ Salvos: `src/features/saved/SavedPage.tsx`, testado em `src/features/saved/SavedPage.test.tsx`.
- ✅ Editar perfil e trocar o username: `src/features/profile/EditProfilePage.tsx`, testado em `src/features/profile/EditProfilePage.test.tsx`.

**Fase 5: trazer de volta**
- ✅ Avisos dentro do app, agrupados: `src/features/notifications`.
- ✅ Seguir pessoas, contadores e aba "seguindo": `src/features/social` e `src/features/feed/FeedPage.tsx`. Limite atual: a aba mostra looks só das 30 pessoas seguidas mais recentemente.
- ✅ Convite para instalar na tela inicial: `src/lib/install.ts`, `src/features/profile/InstallButton.tsx` (testado) e ícones em `public/`.

Ficou de fora por ter custo: push, prévia por look e a fase 6 (lojas).

## Fazendo

Nada no momento.

## Próximos passos

O Claude faz sozinho, nesta ordem:

1. [x] **Conferir a base.** `npm ci`, `npm run lint`, `npm test` e `npm run build` passando; corrigir o que falhar. *Pronto:* os quatro comandos verdes, com a saída resumida no PR. **Feito em 23/12/2026**, numa cópia limpa e sem precisar corrigir nada: instalação ok, lint sem erros, 18 testes e build passando; `npm run test:rules` também (24 testes, já com as mudanças pendentes em `firestore.rules`). Ainda sem PR.
2. [x] **Conferir o "Feito" no código.** Para cada item das fases 1 a 5 do design (versão grátis), achar onde está no código e se tem teste; atualizar a seção "Feito" com o arquivo de cada item e listar em "Próximos passos" o que faltar. *Pronto:* nenhum item *(a confirmar)* restante. **Feito em 23/12/2026.**
3. [x] **Teste do caminho do visitante.** Teste de componente: visitante curte → convite de login → depois do login a curtida aparece. *Pronto:* teste passando no `npm test`. **Feito em 23/12/2026** em `src/features/auth/visitor.test.tsx` (feed e página do look). O teste achou um defeito, já corrigido em `LoginPrompt.tsx`: depois do login o número de curtidas do look não mudava. A correção ainda não foi publicada.
4. [x] **Fotos prontas para trocar de lugar.** Deixar todo acesso a fotos atrás de uma interface única em `lib/photos.ts`, com testes, **sem mudar onde as fotos ficam** (o destino é decisão sua). *Pronto:* trocar o armazenamento exigiria mexer só em um arquivo, com testes cobrindo a interface. **Feito em 24/12/2026:** guardar, ler e apagar fotos fica só em `src/lib/photos.ts`, com testes em `src/lib/photos.test.ts`. As fotos continuam no Firestore. No dia da troca, além desse arquivo, ajustar `firestore.rules` (hoje só aceita posts com fotos do Firestore) e decidir se as fotos antigas também mudam.
5. [x] **Concluir "seguir" depois do login.** Visitante que toca em Seguir faz login e precisa tocar de novo, embora o README diga que a ação é concluída. Incluir seguir em `LoginPrompt.tsx` e contar na medição o curtir, salvar e seguir concluídos por ali. *Pronto:* teste passando para seguir como visitante. **Feito em 24/12/2026.** Corrigido junto: em conexões lentas, a ação era gravada mas o botão podia não marcar.
6. [x] **Compartilhar perfil.** Botão que gera o link `/user/:uid`, como já existe no look. *Pronto:* botão no seu perfil e no dos outros, com teste. **Feito em 24/12/2026.**
7. [x] **Guardar o que o visitante já passou.** Ao fazer login, a lista de looks passados recomeça do zero (`src/features/feed/usePassed.ts`). *Pronto:* os passados como visitante continuam escondidos depois do login, com teste. **Feito em 24/12/2026.**
8. [x] **Completar os testes das regras.** Faltam: ler ou escrever salvos de outra pessoa, mais de 4 fotos, campo extra no perfil (ex.: e-mail), trocar username liberando o antigo, dona edita a descrição e outra pessoa não, curtida antiga forjada, campanha de origem só para a dona. *Pronto:* casos passando no `npm run test:rules`. **Feito em 24/12/2026** (32 testes no total).
9. [x] **Testar o que está sem teste.** Consentimento (nada carrega antes do aceite nem depois da recusa), gravação da campanha no cadastro e remoção dela ao excluir a conta, bloqueados fora do feed, salvar depois do login, convite de instalação. *Pronto:* testes passando. **Feito em 24/12/2026** (44 testes no `npm test`).
10. [x] **Conferir que excluir a conta apaga tudo.** Também se o app fechar no meio. *Pronto:* teste que procura uid, username, nome, foto e e-mail no banco inteiro depois da exclusão. **Feito em 24/12/2026.** Os testes acharam e corrigiram: repetir a exclusão falhava sempre; foto já removida e curtida em look antigo travavam; sobravam avisos com nome e foto em looks apagados, looks antigos sem data, quem seguiu durante a exclusão e dados no aparelho. O que fica de propósito está no `README.md`. A correção ainda não foi publicada.
11. [x] **Testes das telas de postar, salvos e perfil.** Com telas, rotas e sessão reais e um Firebase de mentira (`src/test/firebase.tsx`). *Pronto:* testes passando no `npm test`, sem internet. **Feito em 24/12/2026** (17 testes). Acharam, já corrigido: em Postar, arquivo que não é foto sumia sem aviso e foto HEIC sem tipo era ignorada; em conexão lenta, salvar um look antes de a lista chegar escondia os outros salvos, e se falhasse o marcador ficava aceso; em Editar perfil, se alguém pegasse o username no meio, a tela continuava dizendo "Disponível". A correção ainda não foi publicada.
12. [x] **Telas de vazio, erro e sem internet.** Feed, look, perfil, salvos e avisos nas três situações. *Pronto:* cada tela com mensagem clara e um próximo passo, com teste. **Feito em 24/12/2026** (29 testes em `src/app/states.test.tsx`, 1 em Postar e 2 no `npm run test:rules`). Corrigido: sem internet, as telas carregavam para sempre ou diziam que não havia nada; a aba "seguindo" travava se a lista de quem você segue falhasse; quando a página seguinte do feed falhava, os looks sumiam e o app tentava sem parar; se a lista de bloqueados ou de curtidas falhasse, o feed e os avisos mostravam gente bloqueada e looks já curtidos; Postar, Seguir, Bloquear e Apagar giravam sem parar sem internet. Ainda não: abrir o site já sem internet mostra o erro do navegador, porque o app em si não fica guardado no aparelho. A correção ainda não foi publicada.
13. [x] **Acessibilidade e celular.** Teclado, leitor de tela, contraste, áreas de toque, "reduzir movimento" e telas de 360 px, sem redesenhar. *Pronto:* medido no Chromium com o axe em 37 cenas e testes em `src/app/a11y.test.tsx`. **Feito em 24/12/2026.** Os atalhos S e Z saíram, porque letras soltas atrapalham o leitor de tela; ↓ e ⌫ fazem o mesmo. Falta testar com TalkBack ou VoiceOver.
14. [x] **Peso do site e leituras do Firestore.** *Pronto:* antes e depois no `README.md`, e quantas pessoas por dia o grátis aguenta. **Feito em 25/12/2026.** O grátis aguenta umas 59 pessoas por dia (antes, 39), e o limite que estoura primeiro é o tráfego das fotos. Leituras por sessão: 310 → 224 com login, 144 → 90 como visitante. Primeiro acesso: 394 → 356 KB. Em troca, com o app aberto, looks novos levam até 30 minutos para aparecer (ou na hora, em "Procurar novos looks").
15. [x] **Dados e privacidade.** Listar os dados que o código guarda ou envia e comparar com as páginas legais e a LGPD. *Pronto:* tabela em `docs/` com cada divergência e o texto proposto. **Feito em 25/12/2026** em `docs/dados-e-privacidade.md` (17 divergências; não substitui advogado). As mais graves: não há contato nem responsável, a idade de 18 anos é só declarada e o texto diz menos do que a medição faz. O texto novo está em um PR aberto, para você ler. Correções de código achadas ficaram só anotadas.
16. [x] **Onde guardar as fotos.** Comparar Firebase Storage, Cloudflare R2 e Supabase. *Pronto:* documento com tabela, fontes e recomendação. **Feito em 25/12/2026** em `docs/onde-guardar-fotos.md`. Recomendado: R2 (centavos até 50 mil visitas por mês, mas pede cartão). Nada foi contratado. Tirando as fotos, o próximo limite são as leituras do Firestore, entre 6 mil e 16 mil visitas por mês.
17. [x] **Kit de lançamento.** *Pronto:* documento com o que falta, anúncios, links e números da primeira semana. **Feito em 25/12/2026** em `docs/lancamento.md`. Achado: o endereço inicial (`/`) perde a campanha (`utm`) ao abrir o feed, então os links usam `/feed`.

## Decisões (23/12/2026)

- **Onde anunciar:** nos dois, Meta/Instagram e TikTok. Entram os dois pixels.
- **Conteúdo inicial:** uns 6 looks, pedidos aos amigos do Christian.
- **Domínio:** o grátis do Firebase (`ohyeah-8adf6.web.app`).
- **Fotos:** nada com custo por enquanto, então continuam no Firestore. Consequência: o app segue só para testes com amigos, e os anúncios esperam até as fotos mudarem de lugar.
- **Lojas (fase 6):** depois; antes, deixar o app supimpa. Vai precisar de Mac para compilar iOS, conta Apple (US$ 99/ano) e Google (US$ 25).
- **Nome:** em aberto. "DRIP" continua provisório.
- **Nome de usuário (24/12/2026):** contas novas usam o nome da pessoa, e não mais o começo do e-mail. As contas atuais ficam como estão; quem quiser troca em Editar perfil.

## Decisões (25/12/2026)

- **Texto legal:** aprovado. Entrou na `main`; só vai ao ar com o `npm run deploy`.
- **Contraste do verde de curtir e dos ícones do feed:** fica como está nos testes com amigos.
- **Fotos antes de anunciar:** Cloudflare R2, como em `docs/onde-guardar-fotos.md`. Nada contratado ainda: pede cartão e é o Christian quem cria a conta.

## Precisa de você

- **Looks dos amigos:** pedir os 6 looks e o ok de cada um para usar as fotos no app.
- **Nome:** pensar e decidir. *Recomendação do Claude:* manter "DRIP" nos testes e decidir antes do primeiro anúncio, conferindo antes se o nome está livre (marca, lojas e @ nas redes).
- **E-mail de contato:** qual e-mail público mostrar nos termos e na privacidade (`VITE_CONTACT_EMAIL`). Hoje as páginas falam em "canal de contato" sem dizer qual. *Sugestão do Claude:* um Gmail criado só para o app.
- **Conta no Cloudflare R2:** criar quando for anunciar; depois o Claude faz a troca em `src/lib/photos.ts`.
- **IDs dos pixels** da Meta e do TikTok: só quando for anunciar.
- **Publicar** (`npm run deploy`) é sempre com você.
- **Publicar a exclusão de conta:** regras, índices e site juntos (`npm run deploy`). O índice novo pode levar alguns minutos; até lá, excluir avisa o erro e não apaga nada. Depois, testar com uma conta de teste.
- **Antes do próximo `npm run deploy`:** o texto legal novo já está na `main` (aprovado em 25/12/2026), com o nome do responsável (`APP_OWNER` em `src/config.ts`), mas falta o e-mail de contato (`VITE_CONTACT_EMAIL`). Antes de anunciar, mostrar a um advogado, principalmente a parte de menores de idade.
