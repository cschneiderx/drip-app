import { MotionConfig } from 'motion/react'
import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router'
import { AppLayout } from '../components/AppLayout'
import { RouteError } from '../components/RouteError'
import { Splash } from '../components/ui'
import { Toaster } from '../components/Toaster'
import { ConsentBanner } from '../components/ConsentBanner'
import { LoginPromptProvider } from '../features/auth/LoginPrompt'
import { RequireAuth, SessionGate } from '../features/auth/RequireAuth'
import FeedPage from '../features/feed/FeedPage'

// Telas secundárias são carregadas sob demanda (bundle inicial menor)
const lazyPage = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
})

function Root() {
  return (
    <MotionConfig reducedMotion="user">
      <LoginPromptProvider>
        {/* antes das telas: cobre o topo, então é a primeira parada do Tab */}
        <ConsentBanner />
        <Outlet />
        <Toaster />
      </LoginPromptProvider>
    </MotionConfig>
  )
}

const personal = (title: string, description: string) => (
  <RequireAuth title={title} description={description}>
    <Outlet />
  </RequireAuth>
)

const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <Splash />,
    children: [
      { path: '/', element: <Navigate to="/feed" replace /> },
      {
        element: (
          <SessionGate>
            <AppLayout />
          </SessionGate>
        ),
        errorElement: <RouteError />,
        children: [
          { path: '/feed', element: <FeedPage /> },
          {
            element: personal('Entre para postar', 'Mostre seus looks para quem curte o mesmo estilo.'),
            children: [{ path: '/upload', lazy: lazyPage(() => import('../features/outfits/UploadPage')) }],
          },
          {
            element: personal('Entre para ver seus salvos', 'Guarde os looks que você gostou num lugar só.'),
            children: [{ path: '/saved', lazy: lazyPage(() => import('../features/saved/SavedPage')) }],
          },
          {
            element: personal('Entre para criar seu perfil', 'Poste looks, siga pessoas e receba curtidas.'),
            children: [
              { path: '/profile', lazy: lazyPage(() => import('../features/profile/ProfilePage')) },
              { path: '/profile/edit', lazy: lazyPage(() => import('../features/profile/EditProfilePage')) },
              { path: '/notifications', lazy: lazyPage(() => import('../features/notifications/NotificationsPage')) },
            ],
          },
          {
            path: '/termos',
            lazy: async () => ({ Component: (await import('../features/legal/LegalPage')).TermsPage }),
          },
          {
            path: '/privacidade',
            lazy: async () => ({ Component: (await import('../features/legal/LegalPage')).PrivacyPage }),
          },
          { path: '/user/:uid', lazy: lazyPage(() => import('../features/profile/ProfilePage')) },
          { path: '/outfit/:id', lazy: lazyPage(() => import('../features/outfits/OutfitPage')) },
        ],
      },
      { path: '*', element: <Navigate to="/feed" replace /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
