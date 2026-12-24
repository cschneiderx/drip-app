# DRIP

App de descobrir looks no estilo "swipe": passe, curta, salve, siga pessoas e poste os seus.
React 19 + TypeScript + Vite + Tailwind 4 + Firebase, tudo dentro do plano grátis (Spark).

O nome ainda é provisório: para trocar, mude `src/config.ts` e rode `npm run icons`.

## Rodar

```bash
npm install
cp .env.example .env   # preencha com a config do Firebase
npm run dev
```

| Comando | O que faz |
| --- | --- |
| `npm run build` | Checa tipos e gera `dist/` |
| `npm run lint` / `npm test` | Lint / testes do app |
| `npm run test:rules` | Testes das regras de segurança (precisa de Java 25+) |
| `npm run icons` | Gera ícones e a imagem de prévia de links |
| `npm run deploy` | Build + publica regras e site |

## Publicar

1. `npx firebase login` (uma vez, com a conta dona do projeto).
2. No console do Firebase, Authentication → Sign-in method → Google precisa estar ativado.
3. `npm run deploy`.

As regras e o site novos precisam ir juntos: o site abre o feed sem login, e as regras antigas não permitem isso.

## Como funciona

- **Visitantes** veem feed, looks e perfis. Curtir, salvar, seguir e postar abrem o convite de login, e a ação
  é concluída logo depois (`features/auth/LoginPrompt.tsx`). Dentro do Instagram/TikTok o Google bloqueia login,
  então mostramos como abrir no navegador.
- **Fotos** são comprimidas no aparelho (até 350 KB) e guardadas no Firestore, em `photos/`, porque o Storage exige
  cartão. Guardar, ler e apagar passa só por `lib/photos.ts`: para migrar, mude esse arquivo e a regra de `images` em `firestore.rules`.
- **Curtidas, seguidores e avisos** são gravados em lote pelo próprio app; `firestore.rules` confere cada gravação.
- **Medição** (`lib/analytics.ts`) só carrega depois do aceite e só no site publicado. Use links de anúncio com
  `utm_source`, `utm_campaign` etc.; a origem fica em `users/{uid}/private/acquisition`.
- **Denúncias** chegam em `reports/` e são lidas no console do Firebase.

## Excluir a conta

Em Perfil → Editar perfil → Excluir conta (`features/account/api.ts`). Apaga perfil, usernames reservados, campanha de
origem, looks e fotos, curtidas (descontando dos contadores), salvos, bloqueios, vínculos de seguir nos dois sentidos,
avisos recebidos e os deixados nos outros, o que o aparelho guardava da pessoa (looks passados e campanha) e, por
último, o login.

Se o app fechar no meio, uma marca no aparelho (`drip:excluindo`) faz a próxima abertura mostrar "Falta terminar a
exclusão da sua conta". Em outro aparelho não há marca: o app abre com um perfil novo, e excluir de novo apaga o resto.

Fica de propósito:

- **Denúncias que a pessoa enviou:** a página de privacidade avisa que são mantidas para segurança.
- **Denúncias contra ela:** para a moderação não se perder.
- **Bloqueios que outras pessoas fizeram dela:** pertencem a quem bloqueou e guardam só o código da conta (uid).
- **Escolha sobre cookies:** é do aparelho, não da conta.

Um look apagado à mão no console deixa as fotos órfãs em `photos/`: apague as duas coisas, porque o app só acha as
fotos pelo look.

## Limites do plano grátis

| Limite | Na prática |
| --- | --- |
| 10 GiB de tráfego do Firestore por mês | cerca de 50 mil fotos carregadas (a 200 KB) |
| 50 mil leituras por dia | cada look visto gasta umas 2 |
| 1 GiB guardado | cerca de 5 mil fotos |

Serve para testar com amigos. Antes de investir em anúncio, mova as fotos para um armazenamento próprio.

## Dados

O modelo está descrito no topo de `firestore.rules`.
