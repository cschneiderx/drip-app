import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QueryConstraint,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { compressImage } from '../../lib/image'
import { photoDoc, photoIdOf, photoRef } from '../../lib/photos'
import { likeNotification } from '../notifications/api'
import { isOutfitTag, type Outfit, type OutfitTag, type UserProfile } from '../../types'

const outfitsCol = collection(db, 'outfits')
const outfitRef = (id: string) => doc(db, 'outfits', id)

export const FEED_PAGE_SIZE = 20

function toOutfit(snap: DocumentSnapshot<DocumentData>): Outfit {
  const d = snap.data() ?? {}
  const createdAt = d.createdAt
  return {
    id: snap.id,
    images: Array.isArray(d.images) ? d.images.filter((u: unknown) => typeof u === 'string') : [],
    description: typeof d.description === 'string' ? d.description : '',
    tags: Array.isArray(d.tags) ? d.tags.filter(isOutfitTag) : [],
    uploaderId: String(d.uploaderId ?? ''),
    uploaderName: String(d.uploaderName ?? d.uploaderUsername ?? ''),
    uploaderUsername: String(d.uploaderUsername ?? ''),
    uploaderPhotoURL: typeof d.uploaderPhotoURL === 'string' ? d.uploaderPhotoURL : null,
    createdAt:
      typeof createdAt === 'number' ? createdAt : typeof createdAt?.toMillis === 'function' ? createdAt.toMillis() : 0,
    likes: Math.max(0, Number(d.likes ?? 0)),
  }
}

// ---------- leitura ----------

export interface FeedPage {
  items: Outfit[]
  cursor: DocumentSnapshot | null
}

export async function fetchFeedPage(tag: OutfitTag | null, cursor: DocumentSnapshot | null): Promise<FeedPage> {
  const constraints: QueryConstraint[] = []
  if (tag) constraints.push(where('tags', 'array-contains', tag))
  constraints.push(orderBy('createdAt', 'desc'))
  if (cursor) constraints.push(startAfter(cursor))
  constraints.push(limit(FEED_PAGE_SIZE))

  const snap = await getDocs(query(outfitsCol, ...constraints))
  return {
    items: snap.docs.map(toOutfit).filter((o) => o.images.length > 0),
    cursor: snap.docs.length === FEED_PAGE_SIZE ? (snap.docs.at(-1) ?? null) : null,
  }
}

/** Posts recentes de quem o usuário segue (limite de 30 pessoas por consulta). */
export async function fetchFollowingPage(uids: string[], cursor: DocumentSnapshot | null): Promise<FeedPage> {
  if (uids.length === 0) return { items: [], cursor: null }
  const constraints: QueryConstraint[] = [where('uploaderId', 'in', uids.slice(0, 30)), orderBy('createdAt', 'desc')]
  if (cursor) constraints.push(startAfter(cursor))
  const snap = await getDocs(query(outfitsCol, ...constraints, limit(FEED_PAGE_SIZE)))
  return {
    items: snap.docs.map(toOutfit).filter((o) => o.images.length > 0),
    cursor: snap.docs.length === FEED_PAGE_SIZE ? (snap.docs.at(-1) ?? null) : null,
  }
}

export async function fetchUserOutfits(uid: string): Promise<Outfit[]> {
  const snap = await getDocs(query(outfitsCol, where('uploaderId', '==', uid), orderBy('createdAt', 'desc')))
  return snap.docs.map(toOutfit)
}

export async function fetchOutfit(id: string): Promise<Outfit | null> {
  const snap = await getDoc(outfitRef(id))
  return snap.exists() ? toOutfit(snap) : null
}

/** Busca vários outfits por id (lotes de 30), preservando a ordem recebida. */
export async function fetchOutfitsByIds(ids: string[]): Promise<Outfit[]> {
  const found = new Map<string, Outfit>()
  const batches: string[][] = []
  for (let i = 0; i < ids.length; i += 30) batches.push(ids.slice(i, i + 30))
  await Promise.all(
    batches.map(async (batch) => {
      const snap = await getDocs(query(outfitsCol, where(documentId(), 'in', batch)))
      snap.docs.forEach((d) => found.set(d.id, toOutfit(d)))
    }),
  )
  return ids.map((id) => found.get(id)).filter((o): o is Outfit => !!o)
}

// ---------- likes ----------

const likesCol = (uid: string) => collection(db, 'users', uid, 'likes')

export async function fetchLikedIds(uid: string): Promise<Set<string>> {
  const snap = await getDocs(query(likesCol(uid), orderBy('createdAt', 'desc'), limit(2000)))
  return new Set(snap.docs.map((d) => d.id))
}

/** Like + contador num batch atômico — as regras garantem 1 like por usuário. */
export async function setLike(actor: UserProfile, outfit: Outfit, liked: boolean) {
  const batch = writeBatch(db)
  const likeRef = doc(likesCol(actor.uid), outfit.id)
  if (liked) batch.set(likeRef, { createdAt: Date.now() })
  else batch.delete(likeRef)
  batch.update(outfitRef(outfit.id), { likes: increment(liked ? 1 : -1) })
  if (outfit.uploaderId !== actor.uid) {
    const notification = likeNotification(actor, outfit)
    if (liked) batch.set(notification.ref, notification.data)
    else batch.delete(notification.ref)
  }
  await batch.commit()
}

// ---------- salvos ----------

const savesCol = (uid: string) => collection(db, 'users', uid, 'saves')

/** Ids salvos, do mais recente para o mais antigo. */
export async function fetchSavedIds(uid: string): Promise<string[]> {
  const snap = await getDocs(query(savesCol(uid), orderBy('createdAt', 'desc'), limit(500)))
  return snap.docs.map((d) => d.id)
}

export async function setSaved(uid: string, outfitId: string, saved: boolean) {
  const saveRef = doc(savesCol(uid), outfitId)
  if (saved) await setDoc(saveRef, { createdAt: Date.now() })
  else await deleteDoc(saveRef)
}

// ---------- criar / apagar ----------

export interface NewOutfit {
  files: File[]
  description: string
  tags: OutfitTag[]
}

export async function createOutfit(
  author: UserProfile,
  { files, description, tags }: NewOutfit,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const id = doc(outfitsCol).id
  const now = Date.now()
  const batch = writeBatch(db)
  const images: string[] = []

  // Uma por vez: fotos de celular são grandes e processar tudo junto estoura memória
  for (const [i, file] of files.entries()) {
    const blob = await compressImage(file)
    const photoId = `${id}_${i}`
    batch.set(photoRef(photoId), {
      uid: author.uid,
      outfitId: id,
      data: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())),
      type: blob.type,
      createdAt: now,
    })
    images.push(photoDoc(photoId))
    onProgress?.(((i + 1) / files.length) * 0.7)
  }

  const outfit: Omit<Outfit, 'id'> = {
    images,
    description: description.trim(),
    tags,
    uploaderId: author.uid,
    uploaderName: author.displayName ?? author.username,
    uploaderUsername: author.username,
    uploaderPhotoURL: author.photoURL,
    createdAt: now,
    likes: 0,
  }
  batch.set(outfitRef(id), outfit)
  // Post e fotos entram juntos: ou tudo, ou nada
  await batch.commit()
  onProgress?.(1)
  return id
}

export async function deleteOutfit(outfit: Outfit) {
  const batch = writeBatch(db)
  batch.delete(outfitRef(outfit.id))
  for (const src of outfit.images) {
    const photoId = photoIdOf(src)
    if (photoId) batch.delete(photoRef(photoId))
  }
  await batch.commit()
}
