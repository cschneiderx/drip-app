# DRIP — Preparação para o lançamento

> **Atualização de 17/12/2026: versão 100% grátis.** Este documento foi escrito antes da decisão de não pagar nada.
> O que foi construído difere em: fotos no Firestore em vez do Storage; leitura pública em vez de sessão anônima;
> sem Cloud Functions (avisos e exclusão de conta feitos pelo app e conferidos pelas regras); prévia de link única
> para o site todo; sem push; denúncias lidas no console. A fase 6 (lojas) ficou para depois, por ter custo.
> O estado atual está no `README.md`.

Data: 2026-12-04 · Status: rascunho para aprovação

## Intenção

O DRIP ainda não foi lançado. Os primeiros usuários vão chegar por **tráfego pago**
(anúncios). "Dar certo" significa **ter usuários**: gente que clica no anúncio, entende
o app em segundos, cria conta e volta.

O DRIP deve funcionar como o Tinder: **no celular e no computador**, com a mesma
experiência. A ideia é que ele vire um **aplicativo nas lojas**, mas o caminho combinado
é chegar lá em etapas, com um único código.

Como cada clique é pago, o que manda nas prioridades é:

1. não perder quem chega (primeira impressão sem barreira);
2. medir o caminho anúncio → cadastro → retorno;
3. ter conteúdo no feed no dia 1;
4. trazer as pessoas de volta.

## Objetivos

- Lançar o site com segurança e começar a rodar anúncios ao fim da Fase 4.
- Quem chega de um anúncio ou de um link compartilhado vê looks **antes** de logar.
- Saber, por campanha, quantos clicaram, criaram conta, curtiram, postaram e voltaram.
- Publicar nas lojas (Fase 6) usando o mesmo código.

## Fora do escopo (agora)

- Algoritmo de recomendação personalizado. O feed continua cronológico, com filtro por
  estilo. Só vale a pena com dados reais de uso.
- Comentários e mensagens diretas.
- Painel administrativo completo.
- Monetização.

## Anti-objetivos (seria um fracasso mesmo funcionando)

- Pagar por cliques que caem numa tela de login sem ver nada.
- Rodar anúncios sem saber de onde vêm os cadastros.
- Feed vazio ou com cara de abandonado quando os primeiros usuários chegam.
- Likes inflados ou falsos (os números precisam ser confiáveis).
- Ser reprovado nas lojas por falta de denúncia/bloqueio, exclusão de conta ou política
  de privacidade.
- Coletar dados de rastreamento sem consentimento (LGPD).

## Restrições

- Stack atual: React 19 + Vite + Firebase (Auth, Firestore, Storage) + TanStack Query.
  Tudo é construído sobre ela.
- Projeto Firebase: `ohyeah-8adf6`.
- Usuários no Brasil: LGPD se aplica (consentimento para pixels, política de privacidade,
  direito de excluir a conta).
- Lojas: a Apple exige exclusão de conta dentro do app e mecanismos de denúncia/bloqueio
  para conteúdo gerado por usuários. O Google tem exigências equivalentes.
- Prévias de link (WhatsApp/Instagram) leem as meta tags do HTML **sem executar
  JavaScript**. Por isso, prévia por outfit exige algo no servidor.
- Cloud Functions (prévias de link, notificações, exclusão de conta) exigem o **plano
  Blaze** (pago por uso, com cota grátis). Ver "Decisões pendentes".

## Abordagens consideradas (entrega)

| Abordagem | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Site primeiro, lojas depois com Capacitor** ✅ escolhida | Anúncios levam ao site. Validado o funil, o mesmo código é empacotado com Capacitor para iOS/Android | Rápido de lançar, iteração sem revisão de loja, clique abre o feed na hora, um único código | Antes da Fase 6 não há ícone de loja (há "adicionar à tela inicial") |
| B. Lojas primeiro | Anúncios de instalação desde o início | É "app" desde o dia 1 | Custo por usuário maior (instalar antes de ver), semanas de revisão, cada correção espera aprovação |
| C. Só site instalável (PWA) | Nunca vai para as lojas | O mais simples | Não atende à ideia de ser aplicativo; notificações no iPhone limitadas |

Escolhida a **A**: o usuário quer praticidade no celular e no computador, como o Tinder, e
ser app nas lojas. A atende os dois sem pagar o custo da B durante a validação.

---

## Fases

Cada fase é entregável e testável sozinha. As Fases 1–4 liberam o início dos anúncios no
site. As Fases 5–6 vêm depois dos primeiros números.

### Fase 1 — Base segura

**Por quê:** nada vai ao ar sem regras publicadas e testadas, e sem um jeito de reverter.

- Iniciar git no projeto (primeiro commit = estado atual). O backup em
  `D:\projetos\drip-app-backup-original` continua como histórico da versão antiga.
- Testes automatizados das regras do Firestore e do Storage com o Firebase Emulator e
  `@firebase/rules-unit-testing`. Requer Java (JDK 21) instalado na máquina.
  Casos mínimos:
  - like: +1 com o doc de like no mesmo batch ✅; +2 ❌; like duplicado ❌; unlike sem like ❌;
  - username: reservar livre ✅; reservar tomado ❌; trocar libera o antigo ✅;
  - perfil: campos extras (ex.: `email`) ❌; editar perfil alheio ❌;
  - outfit: criar em nome de outro ❌; >4 imagens ❌; dono edita descrição ✅; outro ❌;
  - migração legada: like com `legacy: true` só se o id estiver no array antigo;
  - saves: ler/escrever saves de outro ❌.
- Publicar regras e índices (`npm run deploy:rules`).
- Testar o login real com Google e a migração de um usuário antigo (manual, pelo usuário).
- Configurar Firebase Hosting e fazer o primeiro deploy do site.

**Pronto quando:** testes das regras passando, regras e índices publicados, login real ok,
site publicado num domínio do Firebase (ou domínio próprio).

### Fase 2 — Ver antes de logar

**Por quê:** quem vem de anúncio ou de link precisa ver looks na hora.

- **Visitante = login anônimo do Firebase.** Quem chega entra automaticamente como
  anônimo. As regras continuam exigindo `request.auth != null` para leitura, então nada
  fica aberto para robôs sem sessão.
- Ativar o provedor "Anônimo" em Authentication no console. *(call minha)*
- Visitante **não ganha perfil nem username**: `ensureProfile` só roda para contas não
  anônimas. A sessão passa a ter três estados de uso: visitante (sem perfil), logado e
  carregando. Telas que exigem perfil (Postar, Salvos, Meu perfil) mostram o convite de
  login para visitantes. *(call minha)*
- Visitante pode: deslizar o feed, passar, abrir outfits e perfis, filtrar por estilo.
- Ao **curtir, salvar ou postar**, aparece uma folha de baixo ("Entre para curtir este
  look") com "Continuar com Google".
- O login com Google faz **link da conta anônima** (`linkWithPopup`), para não perder o
  estado. A lista de "passados" (localStorage) passa para a nova chave. Se a conta Google
  já existir, faz login normal e descarta a anônima.
- Regras: like, save, criar outfit, reservar username e criar perfil exigem conta **não
  anônima** (`request.auth.token.firebase.sign_in_provider != 'anonymous'`). Assim a
  contagem de likes continua confiável.
- A tela de entrada (Landing) deixa de ser obrigatória. `/` passa a abrir o feed, e o
  convite de login vira um banner/folha. A tela atual pode virar a primeira tela só na
  primeira visita (decisão do construtor, desde que o feed apareça em ≤ 1 toque).
- **Links compartilháveis com prévia:** `/outfit/:id` passa a ser servido por uma Cloud
  Function no Hosting (rewrite), que devolve o `index.html` com `og:title`,
  `og:description` e `og:image` (a capa do outfit). O resto do site continua estático.
- Botão "Compartilhar" já existe. Também gera link para o perfil (`/user/:uid`), com prévia
  equivalente.

**Pronto quando:** abrir `/` numa aba anônima mostra looks sem login; curtir pede login e,
depois do login, o like é aplicado; link de um outfit colado no WhatsApp mostra a foto.

### Fase 3 — Medição

**Por quê:** sem números, não dá para saber qual anúncio funciona, e as plataformas não
otimizam.

- **Firebase Analytics (GA4)** para o funil do produto.
- **Pixel do Meta** e/ou **Pixel do TikTok** (conforme as plataformas escolhidas) para
  otimização dos anúncios. Os IDs ficam no `.env`. Sem ID configurado, o pixel não carrega.
- **Banner de consentimento (LGPD):** pixels e analytics só carregam depois do "Aceitar".
  O app funciona normalmente se a pessoa recusar.
- Captura de **UTM** (`utm_source`, `utm_campaign` etc.) na primeira visita, guardada no
  documento privado `users/{uid}/private/acquisition` ao criar a conta (só gravado uma
  vez, lido só pelo dono) para atribuir cadastros a campanhas. Não vai no perfil público.
  *(call minha)*
- Eventos padronizados (mesmo nome em todas as ferramentas):
  `view_feed`, `swipe_like`, `swipe_pass`, `save`, `login_prompt_shown`, `sign_up`,
  `login`, `upload_started`, `upload_completed`, `share`.
  Mapeamento para eventos padrão das plataformas: `sign_up` → `CompleteRegistration`
  (Meta) / `CompleteRegistration` (TikTok).
- Um módulo único `lib/analytics.ts` concentra tudo. As telas chamam `track('evento')`.

**Pronto quando:** num teste de ponta a ponta com UTM, o cadastro aparece no GA4 com a
campanha certa e o evento de registro chega ao gerenciador de eventos do pixel.

### Fase 4 — Conteúdo inicial e requisitos de lançamento

**Por quê:** o primeiro usuário não pode encontrar um feed vazio, e o lançamento precisa
de páginas legais.

- **Conteúdo inicial:** os looks são publicados pelo fluxo normal de "Postar", com
  contas reais de curadoria. Não cria nenhum código especial de importação, a não ser que
  o volume exija (ver pendências).
- **Páginas legais:** `/privacidade` e `/termos`, com textos-modelo para revisão do
  usuário (não substituem um advogado). Ficam acessíveis sem login e linkadas no convite
  de login e no perfil.
- **Excluir conta** (no perfil): apaga o perfil, o username reservado, likes (ajustando os
  contadores), salvos, outfits e fotos. É feita por Cloud Function, para ser completa e
  atômica mesmo se o app fechar no meio.
- **Denunciar outfit** e **bloquear usuário** entram aqui (e não só na Fase 6), porque
  com anúncios o app fica exposto a conteúdo impróprio desde o dia 1:
  - denúncia grava em `reports/{id}` (quem, o quê, motivo). O usuário logado nunca lê
    denúncias;
  - bloquear grava em `users/{uid}/blocks/{blockedUid}`. O feed e os perfis escondem o
    conteúdo de quem foi bloqueado;
  - o usuário recebe as denúncias por e-mail (Cloud Function + extensão "Trigger Email",
    ou só consulta no console no início — decisão do construtor) e remove pelo console do
    Firebase.

**Pronto quando:** feed com o volume de looks combinado; páginas legais no ar; excluir
conta remove tudo; denunciar e bloquear funcionam. **A partir daqui os anúncios podem rodar
no site.**

### Fase 5 — Trazer de volta

**Por quê:** usuário pago que não volta sai caro.

- **Central de notificações dentro do app** (sino com lista): "@fulano curtiu seu look",
  "seu look tem 10 curtidas". Funciona em qualquer aparelho. Gravada por Cloud Function
  quando um like acontece (`users/{uid}/notifications`), com agrupamento para não lotar.
- **Push** via Firebase Cloud Messaging, só depois de pedir permissão num momento com
  contexto (ex.: depois de postar o primeiro look). No iPhone, o push do site só funciona
  com o app adicionado à tela inicial. Nas lojas (Fase 6), funciona normalmente.
- **Seguir pessoas:** botão no perfil, aba "Seguindo" no feed (looks de quem você segue),
  contadores de seguidores/seguindo e notificação de "novo seguidor".
- Convite para "adicionar à tela inicial" (PWA): manifest com ícones PNG de verdade
  (192/512 e maskable), e tela de instalação no Android/desktop.

**Pronto quando:** curtir o look de alguém gera a notificação no app (e o push, se
permitido); seguir alguém faz os looks dessa pessoa aparecerem em "Seguindo".

### Fase 6 — Lojas

**Por quê:** a ideia é ser aplicativo. Entra quando o funil do site estiver validado.

- Empacotar com **Capacitor** (iOS + Android) sobre o mesmo build do Vite.
- Login Google nativo (plugin do Capacitor para Firebase Auth), já que o popup não
  funciona dentro do app.
- Push nativo (APNs/FCM), câmera/galeria nativas no Postar, links universais (abrir
  `drip…/outfit/:id` direto no app).
- Material das lojas: ícones, capturas de tela, descrição, classificação etária,
  formulário de privacidade/dados (Apple "App Privacy" e Google "Data safety").
- Publicação na Play Store e na App Store (revisão).

**Pronto quando:** app aprovado e publicado nas duas lojas. Anúncios passam a poder levar
para a instalação.

---

## Decisões já tomadas

- Entrega: site primeiro, lojas depois com Capacitor (abordagem A) — escolha do usuário.
- Aquisição: tráfego pago — escolha do usuário.
- Ordem das fases: 1 base → 2 ver antes de logar → 3 medição → 4 conteúdo/lançamento →
  5 retorno → 6 lojas. Proposta e acatada pelo usuário ("monta um plano").

## Decisões do construtor (calls feitas por mim)

- Visitante como login anônimo (em vez de deixar o Firestore público): mantém as regras
  fechadas e permite migrar o estado no login.
- Prévias de link por Cloud Function no Hosting (em vez de pré-renderizar páginas).
- Firebase Analytics + pixels atrás de consentimento, num módulo `lib/analytics.ts`.
- Denúncia e bloqueio antecipados para a Fase 4 (antes dos anúncios).
- Exclusão de conta por Cloud Function.
- Hospedagem no Firebase Hosting (já configurado).
- Conteúdo inicial publicado pelo fluxo normal, sem importador especial.

## Decisões pendentes (do usuário)

1. **Plano Blaze do Firebase** (pago por uso, com cota grátis, exige cartão). É
   necessário para prévias de link, exclusão de conta, notificações e denúncias por
   e-mail. Sem ele, as Fases 2, 4 e 5 perdem essas partes.
2. **Onde anunciar** (Meta/Instagram, TikTok ou os dois). Define quais pixels entram.
3. **Conteúdo inicial:** de onde vêm os looks (fotos suas, de amigos, de criadores
   parceiros), quantos, e se vocês têm direito de usar as imagens.
4. **Domínio próprio** (ex.: `drip.app.br`) ou o domínio gratuito do Firebase no começo.
   Afeta os links compartilhados e a página de anúncio.

Itens da Fase 6 (Mac para compilar iOS, contas de desenvolvedor Apple US$ 99/ano e Google
US$ 25) ficam para quando a Fase 6 começar.

## O que fica para o construtor

Layout exato da folha de login e do banner de consentimento, textos de interface,
agrupamento das notificações, nomes de arquivos e testes de unidade além dos citados.
Tudo isso dentro da identidade visual atual (preto/branco, DM Sans + Playfair).
