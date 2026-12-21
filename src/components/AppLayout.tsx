import { NavLink, Outlet } from 'react-router'
import { Bookmark, Home, PlusSquare, User } from 'lucide-react'
import { cn } from '../lib/cn'

const NAV = [
  { to: '/feed', icon: Home, label: 'Feed' },
  { to: '/upload', icon: PlusSquare, label: 'Postar' },
  { to: '/saved', icon: Bookmark, label: 'Salvos' },
  { to: '/profile', icon: User, label: 'Perfil' },
]

export function AppLayout() {
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-white sm:border-x sm:border-neutral-200 sm:shadow-xl">
      <main className="scrollbar-none min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        <Outlet />
      </main>

      <nav
        aria-label="Navegação principal"
        className="pb-safe z-30 shrink-0 border-t border-neutral-100 bg-white/95 backdrop-blur-md"
      >
        <ul className="flex items-center justify-around px-2 py-1.5">
          {NAV.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 rounded-xl px-4 py-1.5 transition',
                    isActive ? 'text-neutral-900' : 'text-neutral-400 hover:text-neutral-600',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                    <span className="text-[10px] font-semibold tracking-wide uppercase">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
