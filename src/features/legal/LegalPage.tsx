import type { ReactNode } from 'react'
import { PageHeader } from '../../components/ui'
import { APP_NAME } from '../../config'
import { setConsent, trackingConfigured, useConsent } from '../../lib/analytics'

const EMAIL = import.meta.env.VITE_CONTACT_EMAIL

function Legal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-full pb-12">
      <PageHeader back title={title} />
      <div className="space-y-3 px-5 pt-5 text-sm leading-relaxed text-neutral-700 [&_h2]:pt-4 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <p className="text-xs text-neutral-500">Atualizado em 17 de dezembro de 2026</p>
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
        compartilhados, até que você as apague. Publique só fotos suas ou que você tenha permissão para usar, inclusive
        de quem aparece nelas.
      </p>
      <h2>O que não é permitido</h2>
      <ul>
        <li>nudez, violência, ódio ou assédio;</li>
        <li>fotos de menores de idade;</li>
        <li>fotos de outras pessoas sem permissão;</li>
        <li>spam, golpes, perfis falsos ou tentativas de manipular curtidas.</li>
      </ul>
      <p>Conteúdos e contas que descumprirem estas regras podem ser removidos.</p>
      <h2>Denúncias e bloqueio</h2>
      <p>Use o menu “⋯” em qualquer look ou perfil para denunciar ou bloquear.</p>
      <h2>Encerrar a conta</h2>
      <p>Você pode excluir sua conta quando quiser em Perfil → Editar perfil → Excluir conta.</p>
      <h2>Disponibilidade</h2>
      <p>O app está em fase inicial, é gratuito e pode mudar ou ficar fora do ar.</p>
      <h2>Contato</h2>
      <p>
        Fale com a gente por <Contact />.
      </p>
    </Legal>
  )
}

export function PrivacyPage() {
  const consent = useConsent()
  return (
    <Legal title="Privacidade">
      <p>Esta página explica quais dados o {APP_NAME} usa e como você controla isso.</p>
      <h2>Dados da sua conta</h2>
      <ul>
        <li>
          <b>Do login com Google:</b> nome, e-mail e foto. Nome, foto e username aparecem no seu perfil público. O e-mail
          não é exibido a ninguém.
        </li>
        <li>
          <b>O que você publica:</b> fotos, descrições, estilos e bio são públicos, inclusive para quem não tem conta. A
          localização gravada na foto é removida antes do envio.
        </li>
        <li>
          <b>Sua atividade:</b> salvos e bloqueios só você vê. Quando você curte um look ou segue alguém, a pessoa é
          avisada. Quem você segue é visível para quem tem conta.
        </li>
        <li>
          <b>Denúncias:</b> são vistas apenas por você e por quem administra o {APP_NAME}.
        </li>
      </ul>
      <h2>Cookies e anúncios</h2>
      <p>
        Só se você aceitar, usamos Google Analytics e, quando ativos, os pixels da Meta e do TikTok para saber de qual
        anúncio as pessoas vieram. Nesse caso também guardamos a campanha de origem do seu cadastro. Recusar não muda
        nada no funcionamento do app.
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
        Nos serviços do Google Firebase, que podem processar dados fora do Brasil. Não vendemos seus dados. O app também
        guarda algumas preferências no seu aparelho, como os looks que você já passou.
      </p>
      <h2>Seus direitos (LGPD)</h2>
      <p>
        Você pode ver e corrigir seus dados no perfil e excluir a conta em Perfil → Editar perfil → Excluir conta. A
        exclusão remove perfil, fotos, curtidas, salvos e seguidores; denúncias que você enviou são mantidas para
        segurança. Para outros pedidos, fale com a gente por <Contact />.
      </p>
    </Legal>
  )
}
