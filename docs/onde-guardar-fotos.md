# Onde guardar as fotos

Comparação feita em 25/12/2026, só com páginas oficiais. Nenhuma conta foi criada e nada foi contratado.

## Resposta curta

**Recomendo o Cloudflare R2.** Pela tabela oficial, até 50 mil visitas por mês as fotos custariam centavos, porque ele não
cobra pelo tráfego, que é justamente o que estoura no DRIP. O preço disso é mais trabalho na migração e um cartão cadastrado.

Se a prioridade for simplicidade, o **Firebase Storage** é o segundo lugar: a mudança é menor, mas também pede o plano pago
por uso, e a conta cresce com o tráfego, sem teto automático.

Enquanto for só teste com amigos, **não precisa mudar nada**: o jeito atual aguenta umas 59 pessoas por dia.

## O tamanho do problema

Uma visita típica baixa 29 fotos de cerca de 200 KB, ou 5,8 MB (medição do `README.md`; o peso da foto é estimativa).

| Visitas por mês | Tráfego de fotos | Fotos baixadas | Fotos guardadas (suposição) |
| --- | --- | --- | --- |
| 1 mil | 5,8 GB | 29 mil | 1 GB (5 mil fotos) |
| 10 mil | 58 GB | 290 mil | 5 GB (25 mil fotos) |
| 50 mil | 290 GB | 1,45 milhão | 20 GB (100 mil fotos) |

O Firestore grátis dá 10 GiB de tráfego por mês, o que acaba perto de 1.800 visitas.

## Comparação

| | Cloudflare R2 | Supabase Storage | Firebase Storage |
| --- | --- | --- | --- |
| Grátis por mês | 10 GB guardados, 1 milhão de gravações, 10 milhões de leituras, tráfego sem cobrança | 1 GB guardado, 5 GB de tráfego e mais 5 GB vindos do cache | Bucket novo, só em três regiões dos EUA: 5 GB guardados, 100 GB de tráfego, 5 mil envios, 50 mil downloads |
| Pede cartão? | **Sim**, uma forma de pagamento cadastrada para ativar o R2 [2] | Não achei a exigência escrita para o plano grátis. O pago só aceita cartão | O Storage só existe no plano Blaze, pago por uso. O documento de lançamento do DRIP já registra que ele exige cartão; não reconfirmei na página oficial |
| 1 mil visitas | US$ 0 | US$ 0, se o cache ajudar (passa dos 5 GB por pouco) | US$ 0 |
| 10 mil visitas | US$ 0 | US$ 25 (plano Pro) | cerca de US$ 0,10 |
| 50 mil visitas | cerca de US$ 0,20 | US$ 25 a 29 | cerca de US$ 24 |
| Quando passa do grátis | Cobra o excedente. Não achei teto de gasto | No grátis, avisa e depois bloqueia o projeto. No Pro, o limite de gasto vem ligado | Cobra o excedente. Os alertas de orçamento avisam, mas **não param** a cobrança |
| Outros senões | O endereço de teste `r2.dev` não serve para o público | O grátis pausa após 1 semana sem uso | Longe do Brasil para ter a cota grátis |
| Trabalho para migrar | Médio | Médio a grande | Pequeno a médio |

Valores em dólar, sem impostos nem câmbio, só para as fotos.

### As contas de 50 mil visitas

- **R2:** 10 GB acima do grátis × US$ 0,0185 = US$ 0,19. As 1,45 milhão de leituras cabem nos 10 milhões.
- **Supabase:** US$ 25 do Pro, com 250 GB de tráfego e mais 250 GB de cache. Se nada viesse do cache, seriam mais
  40 GB × US$ 0,09 = US$ 3,60.
- **Firebase:** 190 GB × US$ 0,12 = US$ 22,80; mais 1,4 milhão de downloads × US$ 0,0004 por mil = US$ 0,56; mais
  15 GB × US$ 0,02 = US$ 0,30. Em bucket antigo (`appspot.com`) a cota é outra: 1 GB de tráfego por dia, e o mês sairia por
  cerca de US$ 31.

## O que muda no código

Todo o acesso às fotos já está em `src/lib/photos.ts` (salvar, apagar e mostrar). Nos três casos:

- a regra em `firestore.rules` que só aceita fotos `fs:` precisa mudar, com teste;
- as fotos antigas (`fs:`) continuam sendo lidas do Firestore, então nada precisa ser copiado de uma vez;
- hoje a foto e o look são gravados juntos, tudo ou nada. Fora do Firestore isso se perde: envia a foto primeiro, depois
  grava o look, e é preciso limpar as fotos que sobrarem quando o segundo passo falhar;
- excluir look e excluir conta precisam apagar as fotos no lugar novo;
- a página de privacidade precisa citar a empresa nova (no Firebase, seria a mesma de hoje).

**R2, a mais:** um pequeno programa no Cloudflare (Worker) que confere o login do Firebase antes de aceitar envio ou exclusão
e entrega as fotos. O plano grátis do Worker aceita 100 mil pedidos por dia. Com 50 mil visitas por mês seriam uns 48 mil por
dia em média, então um dia de pico, com o dobro disso, já passaria. A saída é ligar um domínio próprio ao R2 (o custo do
domínio não entrou na conta) ou pagar o Worker, a partir de US$ 5 por mês.

**Supabase, a mais:** ele aceita o login do Firebase, mas cada conta precisa de uma marcação extra (`role: authenticated`),
que a documentação manda criar com funções no servidor do Firebase, além de um script para as contas que já existem.

**Firebase Storage, a mais:** um arquivo de regras próprio (`storage.rules`) com testes. O login já é o mesmo.

## Atenção: as fotos não são o único limite

Tirando as fotos, o próximo a estourar são as 50 mil leituras grátis por dia do Firestore: de 223 pessoas logadas a 555
visitantes por dia, ou **cerca de 6 mil a 16 mil visitas por mês**. Um anúncio que traga 50 mil visitas vai exigir também o
Blaze ou menos leituras por visita, seja qual for o lugar das fotos. O custo dessas leituras não está nesta comparação.

## O que depende de você

1. Decidir se aceita cadastrar um cartão. R2 e Firebase dependem disso, e nenhum dos dois tem um teto automático de gasto
   que eu tenha encontrado.
2. Escolher: R2 (recomendado) ou Firebase Storage (mais simples).
3. Criar a conta. Depois disso, a migração pode virar uma tarefa do Claude.

## Fontes

Consultadas em 25/12/2026. O leitor usado entrega cópias guardadas das páginas; a data da cópia está entre parênteses quando
foi informada. Confira os preços de novo antes de contratar.

1. R2, preços: https://developers.cloudflare.com/r2/pricing (24/12/2026)
2. R2, ativação e forma de pagamento: https://developers.cloudflare.com/changelog/post/2026-11-25-activate-pay-as-you-go-cli-mcp/ (09/12/2026)
3. R2, endereço público e domínio: https://developers.cloudflare.com/r2/buckets/public-buckets/
4. Workers, preços e limites: https://developers.cloudflare.com/workers/platform/pricing/ (24/12/2026)
5. Supabase, preços: https://supabase.com/pricing.md
6. Supabase, cobrança e limite de gasto: https://supabase.com/docs/guides/platform/billing-faq.md (24/12/2026)
7. Supabase, o que acontece ao passar da cota: https://supabase.com/kb/faqs/platform/exceed-egress-quota
8. Supabase com login do Firebase: https://supabase.com/docs/guides/auth/third-party/firebase-auth (24/12/2026)
9. Firebase, preços: https://firebase.google.com/pricing.md (24/12/2026)
10. Firebase, mudança do Storage para o Blaze: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
11. Google Cloud Storage, tráfego e operações: https://cloud.google.com/storage/pricing (**cópia de 28/09/2026**, a mais antiga)
12. Firebase, alertas não param a cobrança: https://firebase.google.com/docs/projects/billing/avoid-surprise-bills (24/12/2026)
