import { FirebaseError } from 'firebase/app'

/** Erro cuja mensagem já é adequada para mostrar ao usuário. */
export class UserFacingError extends Error {}

const FIREBASE_MESSAGES: Record<string, string> = {
  'auth/network-request-failed': 'Sem conexão. Verifique sua internet.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco.',
  'auth/unauthorized-domain': 'Este domínio não está autorizado no Firebase Auth.',
  'auth/operation-not-allowed': 'Login com Google não está ativado no Firebase.',
  'permission-denied': 'Você não tem permissão para fazer isso.',
  unavailable: 'Serviço indisponível. Verifique sua conexão.',
  'not-found': 'Não encontrado.',
  'failed-precondition': 'Índice do Firestore ausente — publique o firestore.indexes.json.',
  'resource-exhausted': 'O app atingiu o limite de uso de hoje. Tente amanhã.',
  'auth/requires-recent-login': 'Confirme o login de novo para terminar.',
  'auth/user-mismatch': 'Entre com a mesma conta que você quer excluir.',
}

export function errorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  if (error instanceof UserFacingError) return error.message
  if (error instanceof FirebaseError) return FIREBASE_MESSAGES[error.code] ?? fallback
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof FirebaseError ? error.code : undefined
}
