import type { ReactNode } from 'react'
import { PageHeader } from '../../components/ui'
import { APP_NAME, APP_OWNER } from '../../config'
import { setConsent, trackingConfigured, useConsent } from '../../lib/analytics'

const EMAIL = import.meta.env.VITE_CONTACT_EMAIL

function Legal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-full pb-12">
      <PageHeader back title={title} />
      <div className="space-y-3 px-5 pt-5 text-sm leading-relaxed text-neutral-700 [&_h2]:pt-4 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <p className="text-xs text-neutral-500">Atualizado em 25 de dezembro de 2026</p>
        {children}
      </div>
    </div>
  )
}

function Contact() {
  if (!EMAIL) return <>o canal de contato divulgado pelo {APP_NAME}</>
  return (
    <a href={`mailto:${EMAIL}`} className="font-semibold underline">
      {EMAIL}
    </a>
  )
}

export function TermsPage() {
  return (
    <Legal title="Termos de uso">
      <p>Ao criar uma conta no {APP_NAME}, você concorda com estas regras.</p>
      <h2>Quem pode usar</h2>
      <p>O {APP_NAME} é para pessoas com 18 anos ou mais.</p>
      <h2>O que você publica</h2>
      <p>
        Suas fotos continuam sendo suas. Ao publicar, você autoriza o {APP_NAME} a exibi-las no app e nos links
        compartilhados, até que você as apague. Quem já viu ou copiou a foto antes disso pode continuar com ela no
        aparelho. Publique só fotos suas ou que você tenha permissão para usar, inclusive
        de quem aparece nelas.
      </p>
      <h2>O que não é permitido</h2>
      <ul>
        <li>nudez, violência, ódio ou assédio;</li>
        <li>fotos de menores de idade;</li>
        <li>fotos de outras pessoas sem permissão;</li>
        <li>spam, golpes, perfis falsos ou tentativas de manipular curtidas.</li>
      </ul>
      <p>
        Conteúdos e contas que descumprirem estas regras podem ser removidos. Se discordar de uma remoção, peça uma
        revisão por <Contact />.
      </p>
      <h2>Denúncias e bloqueio</h2>
      <p>Se você tem conta, use o menu “⋯” em qualquer look ou perfil para denunciar ou bloquear.</p>
      <p>
        Se um conteúdo expõe ou prejudica uma criança ou um adolescente, ou se você não tem conta, escreva para{' '}
        <Contact /> com o link e o motivo.
      </p>
      <h2>Encerrar a conta</h2>
      <p>Você pode excluir sua conta quando quiser em Perfil → Editar perfil → Excluir conta.</p>
      <h2>Disponibilidade</h2>
      <p>O app está em fase inicial, é gratuito e pode mudar ou ficar fora do ar.</p>
      <h2>Contato</h2>
      <p>
        O responsável pelo {APP_NAME} é {APP_OWNER}. Fale com a gente por <Contact />.
      </p>
    </Legal>
  )
}

export function PrivacyPage() {
  const consent = useConsent()
  return (
    <Legal title="Privacidade">
      <p>
        Esta página explica quais dados o {APP_NAME} usa, para quê, com quem ficam e como você controla isso. O
        responsável pelos seus dados é {APP_OWNER}. Para tratar deles, use <Contact />.
      </p>
      <h2>Idade</h2>
      <p>
        O {APP_NAME} é para pessoas com 18 anos ou mais. Pedimos que você confirme isso ao entrar, mas não conferimos
        documentos. Se souber de uma conta de criança ou adolescente, avise por <Contact />.
      </p>
      <h2>Dados que usamos</h2>
      <ul>
        <li>
          <b>Do login com Google:</b> nome, e-mail e foto. Nome, foto e username aparecem no seu perfil público. O e-mail
          não aparece no app; só quem administra o {APP_NAME} tem acesso a ele.
        </li>
        <li>
          <b>O que você publica:</b> fotos, descrições, estilos e bio são públicos, inclusive para quem não tem conta. A
          localização gravada na foto é removida antes do envio.
        </li>
        <li>
          <b>Sua atividade:</b> no app, seus salvos, seus bloqueios e a lista do que você curtiu só aparecem para você.
          Quando você curte um look ou segue alguém, a pessoa é avisada. Quem você segue e quem segue você é visível para
          quem tem conta.
        </li>
        <li>
          <b>Denúncias:</b> guardamos quem denunciou, o quê e o motivo. Só quem administra o {APP_NAME} analisa, e a
          pessoa denunciada não é avisada.
        </li>
        <li>
          <b>Dados técnicos:</b> mesmo sem conta, o Google recebe o endereço de internet (IP) do seu aparelho para
          entregar o site, o login e as fotos de perfil.
        </li>
      </ul>
      <h2>Por que usamos</h2>
      <ul>
        <li>
          <b>Para o app funcionar</b> (execução do contrato com você): conta, publicações, curtidas, salvos, seguidores e
          avisos.
        </li>
        <li>
          <b>Para segurança</b> (legítimo interesse): denúncias, bloqueios e dados técnicos.
        </li>
        <li>
          <b>Para medição e anúncios</b> (só com o seu consentimento): o que está na próxima parte.
        </li>
      </ul>
      <h2>Cookies, medição e anúncios</h2>
      <p>
        Só se você aceitar, usamos o Google Analytics e, quando ativos, os pixels da Meta e do TikTok. Eles servem para
        saber de qual anúncio as pessoas vieram, entender como o app é usado e medir e melhorar os anúncios.
      </p>
      <p>
        Essas empresas recebem dados do aparelho, IP, cookies, as páginas que você abre e ações como curtir, passar,
        salvar, seguir, postar e criar conta. O endereço e o título da página podem mostrar qual look ou perfil você viu.
        Não enviamos a elas seu e-mail nem suas fotos. Cada uma guarda os dados pelas próprias regras.
      </p>
      <p>
        Se você aceitar, também guardamos no aparelho e na sua conta nova a campanha que trouxe você. Recusar não muda
        nada no funcionamento do app.
      </p>
      <p>
        Você pode mudar de ideia quando quiser, aqui nesta página. A medição para dali em diante. Isso não apaga o que já
        foi enviado, a campanha já guardada nem os cookies já gravados: os cookies saem quando você limpa os dados do
        site no navegador, e o resto você pode pedir por <Contact />.
      </p>
      {trackingConfigured && consent && (
        <p>
          Sua escolha atual: <b>{consent === 'granted' ? 'aceito' : 'recusado'}</b>.{' '}
          <button type="button" className="font-semibold underline" onClick={() => setConsent(null)}>
            Mudar
          </button>
        </p>
      )}
      <h2>Onde os dados ficam</h2>
      <p>
        Nos serviços do Google Firebase, que guardam a conta, as publicações e a atividade em nosso nome. O login é
        processado nos Estados Unidos, e os outros dados podem ficar em outros países onde o Google tem servidores. Meta
        e TikTok, se ativos e se você aceitar, também podem tratar dados fora do Brasil. Não vendemos seus dados.
      </p>
      <h2>O que fica no seu aparelho</h2>
      <p>
        O login, os looks que você já passou, sua escolha sobre cookies e uma cópia do que você viu no app, como fotos,
        salvos e avisos, para abrir mais rápido e sem internet. Essa cópia continua no aparelho depois de sair ou de
        excluir a conta. Em aparelho emprestado, limpe os dados do site no navegador.
      </p>
      <h2>Por quanto tempo</h2>
      <p>
        Guardamos os dados da conta enquanto ela existir. Você pode apagar um look a qualquer momento. O Google pode levar
        até 180 dias para tirar de todos os sistemas e cópias de segurança o que foi apagado.
      </p>
      <h2>Excluir a conta</h2>
      <p>
        Em Perfil → Editar perfil → Excluir conta. A exclusão remove perfil, looks, fotos, curtidas, salvos, seguidores,
        avisos e a campanha de origem. Continuam guardados:
      </p>
      <ul>
        <li>denúncias que você enviou e denúncias contra você ou seus looks, para segurança;</li>
        <li>bloqueios que outras pessoas fizeram de você, só com o código da sua conta;</li>
        <li>o que já foi enviado ao Google Analytics, à Meta e ao TikTok, se você aceitou a medição.</li>
      </ul>
      <h2>Seus direitos (LGPD)</h2>
      <p>
        No app, você pode ver seu perfil, corrigir nome, username e bio, apagar looks e excluir a conta. Por <Contact />,
        você também pode, de graça:
      </p>
      <ul>
        <li>confirmar se usamos seus dados e receber uma cópia deles;</li>
        <li>corrigir o que não dá para mudar no app, como a foto do perfil;</li>
        <li>pedir para apagar, bloquear, tornar anônimos ou levar seus dados para outro serviço;</li>
        <li>saber com quem eles foram compartilhados;</li>
        <li>retirar o consentimento, saber o que muda se você não consentir ou se opor a um uso que descumpra a lei.</li>
      </ul>
      <p>Você também pode reclamar à Agência Nacional de Proteção de Dados (ANPD), em gov.br/anpd.</p>
      <h2>Mudanças</h2>
      <p>Quando este texto mudar, a data no topo muda junto.</p>
    </Legal>
  )
}
