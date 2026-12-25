# Kit de lançamento

Escrito em 25/12/2026. Já decidido: anunciar no **Instagram e no TikTok**, e só depois que as fotos mudarem de lugar.
Nada aqui foi publicado nem pago. O que depende do Christian está no [fim](#o-que-depende-do-christian).

## 1. O que falta

### Para mandar aos amigos

- [ ] Publicar a versão nova: regras, índices e site juntos (`npm run deploy`). As correções de 24 e 25/12 ainda não estão no ar.
- [ ] Testar no ar, com uma conta de teste: entrar, postar, curtir, denunciar e excluir a conta.
- [ ] Publicar os 6 looks dos amigos, cada um com autorização por escrito (uma mensagem basta para começar).
- [ ] Mostrar um e-mail de contato (`VITE_CONTACT_EMAIL`).

Limite nesta etapa: umas 59 pessoas por dia, por causa das fotos.

### Para abrir ao público e anunciar

**Trava o anúncio:**

- [ ] **Fotos em outro lugar.** Sem isso, poucos cliques derrubam o app. Ver `docs/onde-guardar-fotos.md`.
- [ ] **Leituras do Firestore.** Depois das fotos, o limite é de 223 pessoas logadas a 555 visitantes por dia. Um anúncio que
      traga mais gente do que isso num dia para o app. Começar com verba baixa ou passar para o Blaze.
- [ ] **Texto legal e menores de idade.** Aplicar o texto do PR 7 com e-mail e responsável, e mostrar a um advogado. O DRIP pode cair
      nas regras do ECA Digital (`docs/dados-e-privacidade.md`, seção 3).
- [ ] **Mais looks.** Com 6, a pessoa vê tudo em poucos segundos. Sugestão minha: pelo menos 40, de 8 ou mais pessoas, em vários
      estilos. O teste de uso do app considera 20 looks por visita.
- [ ] **Nome e marca.** Decidir se fica "DRIP" e conferir se está livre. Trocar depois do anúncio joga fora o que ele construiu.
- [ ] **Pixels.** Criar os da Meta e do TikTok, pôr os IDs no `.env` e testar um cadastro de ponta a ponta. Antes, rever o aviso de
      cookies: quem aceitou só a medição não aceitou os anúncios (`docs/dados-e-privacidade.md`, seção 2).
- [ ] **Quem olha as denúncias.** Elas só aparecem no console do Firebase, sem aviso. Alguém precisa olhar todo dia.

**Não trava, mas faz o anúncio render mais:**

- [ ] **Login dentro do Instagram e do TikTok.** O anúncio abre no navegador do próprio app, onde o Google bloqueia o login. No
      Android o DRIP oferece "Abrir no Chrome"; no iPhone a pessoa precisa achar o menu ⋯. É provável que muita gente
      desista aí. Uma saída seria entrar também por link no e-mail, a estudar.
- [ ] **Campanha perdida na troca de navegador.** Quem sai do Instagram para o Chrome só leva a campanha se ainda estiver no endereço
      com `utm`. Hoje o endereço inicial (`/`) apaga o `utm` ao abrir o feed, e trocar de tela também. Por isso os links
      abaixo apontam direto para `/feed`. Corrigir no código é uma tarefa pequena para o Claude.
- [ ] **Prévia do link por look.** Hoje todo link mostra a mesma imagem.

## 2. Cinco ideias de anúncio

Para todas: vídeo em pé (9:16), pelo menos 720p, com som. O TikTok recomenda apresentar a proposta nos 3 primeiros segundos e
dar o gancho dentro dos 6 primeiros [1]. Sugiro de 12 a 20 segundos. Deixe textos longe das bordas, onde ficam os botões.

Regras da casa: só gente maior de 18 anos e que autorizou aparecer; música da biblioteca comercial de cada plataforma;
gravar a tela do app de verdade; nada de "milhares de pessoas já usam" ou outro número que não exista.

### A. "Passa ou curte?"

- **Gancho (0 a 3 s):** look na tela inteira e a pergunta escrita: "Passa ou curte?"
- **Cenas:** três looks bem diferentes, cada um por 2 segundos, com o dedo deslizando na tela do app. No último, o dedo
  para no meio e o vídeo corta.
- **Texto do anúncio:** "Você decide em 1 segundo. Descubra looks de gente de verdade no DRIP."
- **Chamada:** "Ver o próximo look"
- **Por que testar:** o vídeo já ensina a usar o app.

### B. "Não sei o que vestir"

- **Gancho:** pessoa parada na frente do guarda-roupa aberto: "Tenho um monte de roupa e nada para vestir."
- **Cenas:** senta na cama e abre o DRIP; filtra por "casual"; salva dois looks; corta para ela saindo de casa com
  a própria versão de um deles.
- **Texto do anúncio:** "Salve ideias de look e monte a sua com o que já tem no armário."
- **Chamada:** "Achar meu look"
- **Por que testar:** parte de um problema que todo mundo conhece.

### C. "Qual é o seu estilo?"

- **Gancho:** a mesma pessoa troca de roupa em cortes rápidos: "Old money, streetwear ou y2k?"
- **Cenas:** cada troca leva o nome do estilo escrito; no fim, a tela do app com os filtros de estilo.
- **Texto do anúncio:** "Escolha um estilo e veja só looks dele. Dá para olhar sem criar conta."
- **Chamada:** "Escolher meu estilo"
- **Por que testar:** mostra qual estilo atrai mais. Só use estilos que tenham looks de sobra no feed.

### D. "Postei meu look"

- **Gancho:** foto no espelho e a frase: "Postei esse look achando que ninguém ia curtir."
- **Cenas:** tela de postar, escolha da foto e do estilo, look publicado; corta para os avisos do app com as
  curtidas que ele recebeu de verdade.
- **Texto do anúncio:** "Seu look merece mais do que sumir em 24 horas. Poste no DRIP."
- **Chamada:** "Postar meu look"
- **Por que testar:** atrai quem cria conteúdo, que é o que falta no começo. Grave com um amigo que aceite contar a história real.

### E. "Um look, três pessoas"

- **Gancho:** "Mesma calça, três pessoas."
- **Cenas:** três amigos com a mesma peça, cada um no seu estilo; os três looks aparecem lado a lado e depois no app.
- **Texto do anúncio:** "Veja como outras pessoas usam a peça que você já tem."
- **Chamada:** "Ver mais looks"
- **Por que testar:** é bom de compartilhar e rende três looks para o feed no mesmo dia. O DRIP não busca por peça, então o
  anúncio não pode prometer isso.

**Por onde começar:** A e B. São as mais baratas de gravar e testam duas ideias opostas: curiosidade e problema. Depois, repetir a
vencedora trocando só o gancho.

## 3. Links de campanha

Padrão: `utm_source` é a rede, `utm_medium` é sempre `paid`, `utm_campaign` é a rodada e `utm_content` é a ideia. Tudo minúsculo e
sem acento, senão a medição conta como campanhas diferentes. O app guarda esses quatro campos no cadastro de quem
aceita os cookies.

| Anúncio | Instagram | TikTok |
| --- | --- | --- |
| A | `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=paid&utm_campaign=lancamento-1&utm_content=a-passa-ou-curte` | `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=paid&utm_campaign=lancamento-1&utm_content=a-passa-ou-curte` |
| B | `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=paid&utm_campaign=lancamento-1&utm_content=b-nao-sei-o-que-vestir` | `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=paid&utm_campaign=lancamento-1&utm_content=b-nao-sei-o-que-vestir` |
| C | `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=paid&utm_campaign=lancamento-1&utm_content=c-qual-seu-estilo` | `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=paid&utm_campaign=lancamento-1&utm_content=c-qual-seu-estilo` |
| D | `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=paid&utm_campaign=lancamento-1&utm_content=d-postei-meu-look` | `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=paid&utm_campaign=lancamento-1&utm_content=d-postei-meu-look` |
| E | `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=paid&utm_campaign=lancamento-1&utm_content=e-tres-pessoas` | `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=paid&utm_campaign=lancamento-1&utm_content=e-tres-pessoas` |

Sem anúncio, para os links gratuitos:

- Bio do Instagram: `https://ohyeah-8adf6.web.app/feed?utm_source=instagram&utm_medium=bio&utm_campaign=organico`
- Bio do TikTok: `https://ohyeah-8adf6.web.app/feed?utm_source=tiktok&utm_medium=bio&utm_campaign=organico`
- Convite aos amigos: `https://ohyeah-8adf6.web.app/feed?utm_source=whatsapp&utm_medium=convite&utm_campaign=amigos`

Cuidados: se o domínio mudar, trocar todos. O TikTok pode preencher `utm` sozinho [2]: desligue essa opção, para não misturar
com os nossos. Teste cada link num celular antes de ligar o anúncio.

## 4. Primeira semana

### Verba

No TikTok, o mínimo publicado é **mais de US$ 50 por campanha e mais de US$ 20 por dia em cada grupo de anúncios** [3]. Uma semana com um grupo
sai por uns US$ 140, no mínimo. Não confirmei o mínimo da Meta: ver na hora de criar. Dá para começar só pelo Instagram e
levar ao TikTok a ideia que ganhar.

### O que olhar todo dia

| Pergunta | Conta | Onde ver |
| --- | --- | --- |
| O vídeo prende? | cliques ÷ exibições, e quantos passam dos 3 segundos | Gerenciador da Meta e do TikTok |
| O app abre direito? | `view_feed` ÷ cliques | Google Analytics e gerenciador |
| A pessoa entende o app? | quem passa ou curte (`swipe_pass`, `swipe_like`) ÷ quem abre o feed | Google Analytics |
| O login trava? | (`sign_up` + `login`) ÷ `login_prompt_shown` | Google Analytics |
| Quanto custa um cadastro? | gasto ÷ `sign_up`, por anúncio | Gerenciador e Google Analytics |
| Entra conteúdo novo? | `upload_completed` por dia | Google Analytics |
| A pessoa volta? | quem volta no dia seguinte ÷ quem veio | Google Analytics, em Retenção |
| Está perto do limite? | leituras e tráfego do dia | Console do Firebase, em Uso |
| Tem denúncia? | itens novos em `reports/` | Console do Firebase |

**O Analytics vai mostrar menos gente do que veio**, porque só conta quem aceita os cookies. Compare os anúncios entre si, e não o
total. O número real de cadastros está no Firebase, em Authentication.

### Quando agir

São regras de partida, sugeridas por mim, para trocar assim que houver números seus:

- **No mesmo dia:** pausar tudo se o Firestore passar de 80% da cota, se o login quebrar ou se aparecer denúncia grave.
- **Só depois de uns 100 cliques por anúncio:** comparar. Antes disso é sorte.
- **Muitos cliques e pouco `view_feed`:** problema no app ou no carregamento, não no vídeo.
- **Muitos convites de login e pouco cadastro:** é a barreira do navegador do Instagram e do TikTok. Resolver antes de gastar mais.
- **Cadastros que não voltam no dia seguinte:** faltam looks novos. Parar de anunciar e cuidar do conteúdo.
- **No sétimo dia:** ficar com o melhor anúncio, gravar dois ganchos novos para ele e desligar o resto.

## O que depende do Christian

Em ordem:

1. Publicar a versão nova (`npm run deploy`) e testar com uma conta de teste.
2. Criar o e-mail de contato e colocar em `VITE_CONTACT_EMAIL` (o nome do responsável já está no texto).
3. Pedir os 6 looks aos amigos, com autorização, e depois chegar perto de 40.
4. Escolher onde guardar as fotos e criar a conta (pede cartão).
5. Decidir o nome.
6. Falar com um advogado sobre o texto e os menores de idade.
7. Criar as contas de anúncio e os pixels, e passar os IDs.
8. Gravar os vídeos A e B.
9. Definir a verba da primeira semana.
10. Combinar quem olha as denúncias todo dia.

O Claude pode fazer, quando você pedir: migrar as fotos, guardar a campanha na troca de navegador, aplicar o texto legal, ligar os
pixels e estudar o login por e-mail.

## Fontes

Consultadas em 25/12/2026, em cópias guardadas das páginas (data da cópia entre parênteses). Confira antes de gastar.

1. TikTok, boas práticas de vídeo: https://ads.tiktok.com/resources/help/article/creative-best-practices (24/12/2026)
2. TikTok, parâmetros no link: https://ads.tiktok.com/resources/help/article/how-to-add-url-parameters-to-your-website-url-in-tiktok-ads-manager (20/11/2026)
3. TikTok, verba mínima: https://ads.tiktok.com/resources/help/article/budget?lang=en-GB (22/10/2026)
4. TikTok, exigências para a página do anúncio (funcionar no celular, no idioma do público e igual ao anunciado): https://ads.tiktok.com/resources/help/article/tiktok-ads-policy-ad-format-and-functionality (18/12/2026)
