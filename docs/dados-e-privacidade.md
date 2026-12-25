# Dados e privacidade: o que o app faz × o que o texto diz

Conferido em 25/12/2026, lendo o código e as páginas `/termos` e `/privacidade` (`src/features/legal/LegalPage.tsx`).
**Isto não substitui um advogado.** É um levantamento para o Christian ler e, antes de anunciar, mostrar a um.

O texto proposto está em um PR separado, sem merge. Aqui ficam os motivos.

## 1. Que dados existem

"Admin" é quem tem acesso ao console do Firebase. O Google guarda tudo que está no Firebase em nome do app.

### No Firebase

| Dado | Onde fica | Quem vê | Por quanto tempo | Prova |
| --- | --- | --- | --- | --- |
| E-mail, nome, foto e código da conta (uid) do Google | Firebase Authentication, nos EUA | A pessoa e o admin | Até excluir a conta; o Google leva até 180 dias para tirar tudo [6] | `src/features/auth/session.tsx`, `src/features/account/api.ts` |
| Nome, username, link da foto, bio e data de criação | `users/{uid}` e `usernames/` | Qualquer pessoa (a reserva de username, só quem tem conta) | Até excluir a conta | `src/features/profile/api.ts`, `firestore.rules` |
| Perfis da versão antiga, com e-mail dentro | `users/{uid}` | Só a dona e o admin | Até a dona entrar (o app limpa) ou alguém apagar à mão | `firestore.rules` (regra de `users`), `src/features/profile/api.ts` |
| Looks: fotos, descrição, estilos, nome e foto de quem postou | `outfits/` e `photos/` | Qualquer pessoa | Até apagar o look ou a conta | `src/features/outfits/api.ts`, `src/lib/photos.ts` |
| Fotos de looks antigos, com endereço comum | Fora do Firestore | Quem tiver o endereço | **Sem prazo: o app não apaga** (divergência 5) | `src/lib/photos.ts` (`deletePhotos`) |
| Curtidas e salvos | `users/{uid}/likes` e `saves` | A pessoa e o admin; o total de curtidas é público | Até desfazer ou excluir a conta | `firestore.rules` |
| Seguindo e seguidores | `users/{uid}/following` e `followers` | Quem tem conta | Até desfazer ou excluir a conta | `firestore.rules`, `src/features/social/api.ts` |
| Avisos (quem curtiu ou seguiu, com username e foto) | `users/{uid}/notifications` | Quem recebe e o admin | Até desfazer a ação ou excluir uma das contas | `src/features/notifications/api.ts` |
| Bloqueios | `users/{uid}/blocks` | Quem bloqueou e o admin | Até desbloquear ou **quem bloqueou** excluir a conta | `src/features/social/api.ts` |
| Denúncias (quem, contra o quê, motivo, data) | `reports/` | Admin (as regras também deixam quem denunciou ler a sua) | **Sem prazo**, mesmo depois da exclusão | `src/features/social/api.ts`, `firestore.rules` |
| Campanha de origem do cadastro (`utm_*`), só com aceite | `users/{uid}/private/acquisition` | A pessoa (sem tela para isso) e o admin | Até excluir a conta, **mesmo se retirar o aceite** | `src/features/profile/api.ts`, `src/lib/utm.ts` |
| Endereço de internet (IP) | Registros do Google | Google | Login: algumas semanas. Site: alguns meses [6] | `firebase.json`, documentação do Firebase |

### Fora do Firebase

| Dado | Quem recebe | Quando | Por quanto tempo | Prova |
| --- | --- | --- | --- | --- |
| Páginas abertas (endereço e **título**), aparelho, idioma, local aproximado, cookie `_ga` e os 11 eventos do app | Google Analytics | Só depois do aceite, no site publicado | 2 ou 14 meses, conforme o painel (a conferir) [7] | `src/lib/analytics.ts` |
| Páginas abertas, IP, dados do navegador, cookie, cliques em botões e os mesmos eventos | Meta | Só com aceite **e** com o ID configurado; hoje, desligado | Regra da Meta | `src/lib/analytics.ts` (`loadMeta`) |
| Páginas e os mesmos eventos (o resto, não conferi) | TikTok | Igual à Meta; hoje, desligado | Regra do TikTok | `src/lib/analytics.ts` (`loadTikTok`) |
| IP e navegador de quem **vê** uma foto de perfil | Google (a foto vem do servidor dele) | Sempre, mesmo sem conta e sem aceite | Regra do Google | `src/components/ui.tsx` (`Avatar`), `src/features/profile/api.ts` |
| O link compartilhado | O app que a pessoa escolher | Quando ela toca em Compartilhar | Regra do app escolhido | `src/lib/share.ts` |

### No aparelho

| Dado | Onde fica | Quando sai | Prova |
| --- | --- | --- | --- |
| Looks passados (`drip:passed:…`) | localStorage | Ao excluir a conta; **sair não apaga** | `src/features/feed/usePassed.ts` |
| Escolha de cookies (`drip:consent`) | localStorage | Ao tocar em "Mudar" | `src/lib/analytics.ts` |
| Campanha (`drip:utm`), só com aceite | localStorage | Só ao excluir a conta | `src/lib/analytics.ts` |
| Marca de exclusão pela metade (`drip:excluindo`) | localStorage | Quando a exclusão termina | `src/features/account/pending.ts` |
| Login | Armazenamento do navegador | Ao sair | `src/lib/firebase.ts` |
| **Cópia do que a pessoa viu**: fotos, perfis, salvos, bloqueios, avisos | IndexedDB, cerca de 40 MB | Só quando enche ou a pessoa limpa o navegador; **sair ou excluir a conta não apaga** [8] | `src/lib/firebase.ts` (`persistentLocalCache`) |
| Cookies de medição | Navegador | Pelo prazo de cada empresa; **retirar o aceite não apaga** | `src/lib/analytics.ts` (`setConsent`) |

O que o texto promete e o código cumpre: nada de medição antes do aceite, a localização da foto é removida, o e-mail
não aparece no app, recusar não muda nada e dá para mudar a escolha de cookies.

## 2. Divergências, da mais grave para a menos grave

O texto proposto aqui é o resumo; a redação completa está no PR. "Código" marca o que se resolve no código, e não no
texto. **De código, só o título da aba mudou nesta tarefa.**

| # | O texto diz hoje | O que acontece | Lei | Texto proposto ou saída |
| --- | --- | --- | --- | --- |
| 1 | "Fale com a gente por o canal de contato divulgado pelo DRIP" | Sem `VITE_CONTACT_EMAIL`, não há canal nenhum. Ninguém consegue pedir nada, e o texto não diz quem é o responsável | LGPD art. 9, III e IV, e art. 18; Res. ANPD 2/2022, art. 11 | Preencher o e-mail. Acrescentar: "O responsável pelo app é **[NOME, a decidir]**" |
| 2 | "Para pessoas com 18 anos ou mais" | O login só avisa que continuar é confirmar. O feed abre para qualquer um, sem perguntar | ECA Digital arts. 1, 9, 24, 28 e 29 (ver seção 3) | "Pedimos que você confirme isso ao entrar, mas não conferimos documentos." O texto não resolve sozinho: precisa de advogado |
| 3 | A medição serve "para saber de qual anúncio as pessoas vieram" | Também mede o uso (passar, curtir, salvar, seguir, postar) e serve para melhorar anúncios. As empresas recebem o endereço da página, que traz o código do perfil ou do look visto (o título tinha o @username e deixou de ter nesta tarefa) | LGPD art. 8, § 4, e art. 9, I, V e § 1 (aceite com informação enganosa é nulo) | "…entender como o app é usado e medir e melhorar os anúncios"; lista do que é enviado. **Código:** mandar o endereço sem o código |
| 4 | "A exclusão remove perfil, fotos, curtidas, salvos e seguidores" | A versão que apaga tudo está pronta, mas o `PLANO.md` diz que **ainda não foi publicada**: no site no ar, a exclusão pode falhar ou deixar restos | LGPD arts. 6, VI, 16 e 18, VI | Publicar o app antes ou junto com o texto novo |
| 5 | "Remove (…) fotos" | Em looks antigos, a foto tem endereço comum, e o app apaga só o look, não o arquivo | LGPD arts. 16 e 18, VI | **Código/console:** ver se restam looks assim e apagar os arquivos à mão |
| 6 | "Denúncias que você enviou são mantidas" | Também ficam as denúncias contra a pessoa, os bloqueios feitos por outros (só o uid) e o que já foi à medição | LGPD arts. 6, VI, 9, II, e 16 | Lista "Continuam guardados", com os três |
| 7 | "Mudar", na escolha de cookies | Para a medição, mas a campanha fica na conta e no aparelho, e os cookies ficam no navegador | LGPD art. 8, § 5, art. 15, III, e art. 18, VI e IX | "Isso não apaga o que já foi enviado, a campanha já guardada nem os cookies…"; pedir pelo contato. **Código:** apagar `drip:utm`, `private/acquisition` e os cookies ao recusar |
| 8 | "Guarda algumas preferências no seu aparelho" | Guarda também cópia de fotos, salvos, bloqueios e avisos, que continua depois de sair ou excluir a conta. Em aparelho emprestado, outra pessoa pode achar | LGPD arts. 6, VI e VII, e 46 | Parte nova: "O que fica no seu aparelho". **Código:** limpar essa cópia ao sair e ao excluir |
| 9 | "Podem processar dados fora do Brasil" | O login é processado nos EUA, e o resto onde o Google tiver servidor. Falta país, prazo, finalidade e medidas de segurança | LGPD art. 33; Res. ANPD 19/2024, arts. 9 e 17 | Diz EUA para o login e "outros países" para o resto. Falta conferir a região do banco e o contrato do Google (seção 4) |
| 10 | "Você pode ver e corrigir seus dados no perfil" | Não dá para trocar nem tirar a foto do perfil, editar a descrição do look, ver a campanha guardada ou baixar os dados | LGPD arts. 18 e 19 | Diz o que se faz no app e o que se pede por e-mail, com os direitos da lei e a ANPD. **Código:** botão para tirar a foto |
| 11 | Não diz por que pode usar cada dado | O app se apoia em contrato (conta), interesse legítimo (segurança) e consentimento (medição) | LGPD arts. 6, VI, e 7, I, V e IX. A lei não obriga a escrever a base, mas ajuda | Parte nova: "Por que usamos" |
| 12 | Não diz por quanto tempo | Denúncias não têm prazo; o Google leva até 180 dias para apagar das cópias | LGPD art. 9, II, e art. 15 | Parte nova: "Por quanto tempo". Falta decidir o prazo das denúncias |
| 13 | Só fala de quem tem conta | O IP do visitante chega ao Google ao abrir o site e ao ver fotos de perfil, mesmo recusando cookies | LGPD art. 9, I e V | "Dados técnicos: mesmo sem conta, o Google recebe o endereço de internet (IP)…" |
| 14 | "Salvos e bloqueios só você vê" e o e-mail "não é exibido a ninguém" | O admin também consegue ver, no console. E a lista de quem **segue** a pessoa é visível, mas o texto só cita quem ela segue | LGPD art. 6, VI | "No app, (…) só aparecem para você"; "só quem administra tem acesso" ao e-mail; "Quem você segue e quem segue você" |
| 15 | Termos: use o menu "⋯" para denunciar | O menu exige conta, e não há motivo "menor de idade". Uma vítima sem conta não consegue avisar | ECA Digital arts. 28 e 29, § 3; Decreto 12.975/2026 | Termos: escrever pelo contato, com o link e o motivo, mesmo sem conta. **Código:** motivo novo no menu |
| 16 | Termos: conteúdo "pode ser removido" | Não há aviso a quem postou nem jeito de contestar | ECA Digital art. 30; Decreto 12.975/2026, arts. 16-D a 16-F | "Se discordar de uma remoção, peça uma revisão". Avisar quem postou é feito à mão, por e-mail |
| 17 | Termos: a foto aparece "até que você as apague" | Quem já viu pode ter uma cópia no aparelho | LGPD art. 6, VI | "Quem já viu ou copiou a foto antes disso pode continuar com ela no aparelho" |

Também vale mudar, fora das páginas legais:

- **Aviso de cookies** (`src/components/ConsentBanner.tsx`): hoje fala em "medir as visitas e os anúncios". Proposta:
  "Podemos usar cookies do Google e, nos anúncios, da Meta e do TikTok, para medir o uso do app e os anúncios?".
- **Um aceite para tudo:** o guia de cookies da ANPD recomenda escolher por finalidade (medição separada de anúncios) [5].
  Quem aceitar agora já teria aceitado Meta e TikTok quando eles forem ligados. O mais seguro é perguntar de novo nesse dia.
- **Mudar a escolha sem conta:** o link para a privacidade fica no convite de login e no próprio perfil. Vale um link
  sempre à mão, porque retirar o aceite tem de ser fácil (LGPD art. 8, § 5).

## 3. Menores de idade: o ponto que mais pede advogado

- O **ECA Digital** (Lei 15.211/2025) vale desde 17/03/2026 para serviços voltados a menores **ou de acesso provável** por eles [2].
- A ANPD diz que rede social, em regra, é presumida de acesso provável, e que dizer que o público é outro **não** basta.
  Um exemplo do guia é uma rede de maquiagem que se dizia só para profissionais [3]. O DRIP é bem parecido.
- Se a lei valer para o app: conta de até 16 anos ligada à de um responsável, nada de anúncio com perfil de menores, canal
  para violações e retirada rápida (arts. 24, 26, 28 e 29). O porte pequeno alivia parte dos deveres (art. 39), mas não tira
  o app da lei, e os arts. 24 e 26 não estão nessa lista de alívio.
- **"Tenho 18" não é prova de idade** para a ANPD. É proibido como única barreira em conteúdo impróprio ou proibido para
  menores [2][4]. Um app de looks não oferece isso, mas declarar-se "18+" pode levar a essa cobrança.
- Pelo resumo do escritório Mattos Filho, a fiscalização da checagem de idade começa em **18/03/2027** [4].
- O **Decreto 12.975/2026** (Marco Civil) pede, a provedores de aplicativos, canal de denúncia, resposta a quem
  denuncia e a quem postou, e representante legal no país que seja pessoa jurídica. Ele prevê regra mais leve para pequenos, mas não
  achei essa regra pronta [2]. Vale perguntar se um app pequeno, de pessoa física, entra nisso.

Perguntas para o advogado: manter 18+ ou aceitar menores com responsável? Que checagem de idade serve para este tamanho?
Dá para ligar os pixels da Meta e do TikTok antes disso? Enquanto não houver resposta, os anúncios deveriam esperar.

## 4. O que depende do Christian

1. **E-mail de contato** público (`VITE_CONTACT_EMAIL`), que alguém leia de verdade. Sem ele, não vale publicar o texto novo.
2. **Nome do responsável** (pessoa ou empresa) para a página. **Resolvido em 25/12/2026:** nome informado pelo Christian, em `APP_OWNER` (`src/config.ts`).
3. **Encarregado de dados:** agente pequeno, inclusive pessoa física, pode não indicar um, desde que tenha o canal de
   contato (Res. ANPD 2/2022, arts. 2 e 11). A dispensa cai se houver tratamento de alto risco, como dados de menores em larga
   escala (arts. 3 e 4).
4. **Atender pedidos:** o prazo da lei para a declaração completa é de 15 dias, e em dobro para agente pequeno. Hoje é tudo
   à mão, no console.
5. **Prazo das denúncias.** *Sugestão:* 12 meses depois de resolvidas. É uma sugestão de organização, não regra da lei.
6. **Conferir no console:** região do Firestore, retenção do Analytics (sugestão: 2 meses), Google Signals desligado e se há
   looks antigos com foto fora do Firestore ou perfis antigos com e-mail.
7. **Contrato do Google:** a transferência para fora precisa de um mecanismo, como as cláusulas-padrão da ANPD. O Google Cloud
   tem uma versão delas, mas o termo do Firebase que li não cita o Brasil. Falta confirmar qual vale para o app.
8. **Data no topo:** o PR usa 25/12/2026. Trocar pela data em que for publicado.

Ordem segura: preencher o e-mail, ler o PR, publicar o app e o texto juntos (`npm run deploy`) e testar a exclusão.

## 5. Fontes

Acesso em 25/12/2026. As páginas foram lidas por uma ferramenta que devolve **resumos de cópias salvas** (a maioria
de 21 a 24/12/2026; as do Analytics, 21/12 e out./nov., e as da Meta, 23/10). Antes de citar uma lei num documento formal, confira a redação no link.

1. LGPD (Lei 13.709/2018): <https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm>
   - Agente de pequeno porte, Res. CD/ANPD 2/2022 (cópia não oficial): <https://www.normasbrasil.com.br/norma/resolucao-2-2022_426801.html>
   - Encarregado, Res. CD/ANPD 18/2024 (cópia no TJBA): <https://www.tjba.jus.br/extrajudicial/wp-content/uploads/2024/08/RESOLUCAO-ANPD-No-18-Encarregado-de-Dados.pdf>
   - Transferência internacional, Res. CD/ANPD 19/2024 (cópia no Migalhas): <https://arq.migalhas.com.br/arquivos/2026/2/DC8DD5485D6EBE_RESOLUCAOCD_ANPDNº19,DE23DEAGO.pdf>
2. ECA Digital (Lei 15.211/2025): <https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm> e, na Câmara, <https://www2.camara.leg.br/legin/fed/lei/2025/lei-15211-17-setembro-2025-797997-normaatualizada-pl.html>
   - Decreto 12.880/2026, que o regulamenta: <https://planalto.gov.br/ccivil_03/_Ato2023-2026/2026/Decreto/D12880.htm>
   - Decreto 12.975/2026, do Marco Civil: <https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12975.htm>
3. ANPD, guia para fornecedores (out./2026), p. 10–11, 31–33 e 38–39: <https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-fornecedores-de-produtos-ou-servicos-de-tecnologia-da-informacao.pdf/@@display-file/file>
4. ANPD, guia de aferição de idade, p. 16: <https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-mecanismos-de-afericao-de-idade.pdf/@@display-file/file>
   - Datas do guia e da fiscalização (resumo do Mattos Filho): <https://www.mattosfilho.com.br/unico/anpd-publica-guia-mecanismos/>
5. ANPD, guia de cookies (cópia na Unioeste): <https://webcon.unioeste.br/portal/arq/files/NIC/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf>
6. Firebase, privacidade e prazos: <https://firebase.google.com/support/privacy> e termos: <https://firebase.google.com/terms/data-processing-terms>
   - Cláusulas-padrão do Google Cloud para o Brasil: <https://cloud.google.com/sccs/br-c2p?hl=pt-BR>
7. Google Analytics, retenção: <https://support.google.com/analytics/answer/7667196?hl=en>, dados coletados: <https://support.google.com/analytics/answer/11593727?hl=en> e <https://support.google.com/analytics/answer/9234069/ga4-automatically-collected-events>
   - Pixel da Meta: <https://developers.facebook.com/documentation/meta-pixel.md> e <https://developers.facebook.com/documentation/meta-pixel/implementation/tag_spa.md>
8. Firestore, cópia no aparelho: <https://firebase.google.com/docs/firestore/manage-data/enable-offline>. O tamanho de 40 MB vem da documentação dentro do pacote `@firebase/firestore`.

O que não abriu ou veio incompleto: o acesso direto a planalto.gov.br e gov.br foi recusado pela rede desta máquina, então
não li os originais por inteiro; o anexo do contrato do Google Cloud que lista os produtos veio cortado; os guias longos da ANPD
também vieram sem o final. Não conferi as regras de guarda da Meta nem as do TikTok.
