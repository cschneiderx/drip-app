const ENV_NAMES: Record<string, string> = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
}

export function ConfigError({ missing }: { missing: string[] }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white p-6">
      <div className="max-w-md">
        <h1 className="font-display mb-2 text-3xl font-bold">Configuração pendente</h1>
        <p className="mb-4 text-sm text-neutral-600">
          Crie um arquivo <code className="rounded bg-neutral-100 px-1">.env</code> a partir do{' '}
          <code className="rounded bg-neutral-100 px-1">.env.example</code> e preencha:
        </p>
        <ul className="space-y-1 rounded-xl bg-neutral-50 p-4 font-mono text-xs">
          {missing.map((key) => (
            <li key={key}>{ENV_NAMES[key] ?? key}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
