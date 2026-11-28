import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const placeholder = key === 'SUA_CHAVE_PUBLICAVEL' || url?.includes('SEU-PROJETO')

function configuredClient() {
  if (!url || !key || placeholder) return null
  try {
    return createClient(url, key)
  } catch {
    return null
  }
}

export const supabase = configuredClient()

export type GuestWifi = { name: string; ssid: string; password: string; logo: string | null }
export type ClientInput = GuestWifi & { slug: string }
export type ClientRow = Pick<ClientInput, 'name' | 'ssid' | 'slug'> & { id: string; created_at: string }

export const PAGE_SIZE = 10

export function guestPath(slug: string) {
  return '/wifi/' + encodeURIComponent(slug)
}

export function guestUrl(slug: string) {
  const configured = import.meta.env.VITE_PUBLIC_SITE_URL?.trim()
  if (configured) {
    try {
      const site = new URL(configured)
      if (site.protocol === 'https:') return site.origin + guestPath(slug)
    } catch {
      // The active origin is also usable in development.
    }
  }
  return window.location.origin + guestPath(slug)
}

export function slugFrom(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '')
}

export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    const field = document.createElement('textarea')
    const focused = document.activeElement
    field.value = value
    field.readOnly = true
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px;pointer-events:none;'
    document.body.append(field)
    field.select()
    field.setSelectionRange(0, value.length)
    let copied = false
    try {
      copied = document.execCommand('copy')
    } catch {
      // The caller offers a selectable field if copying is unavailable.
    } finally {
      field.remove()
      if (focused instanceof HTMLElement) focused.focus()
    }
    return copied
  }
}

export async function prepareLogo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Selecione uma imagem PNG, JPG ou WebP.')
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Selecione uma imagem de até 5 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('A imagem está vazia.')
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight))
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('O navegador não conseguiu preparar a imagem.')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    let encoded = canvas.toDataURL('image/webp', 0.86)
    if (encoded.length > 200000) {
      const small = document.createElement('canvas')
      small.width = Math.max(1, Math.round(canvas.width * 0.65))
      small.height = Math.max(1, Math.round(canvas.height * 0.65))
      const smallCtx = small.getContext('2d')
      if (!smallCtx) throw new Error('O navegador não conseguiu preparar a imagem.')
      smallCtx.drawImage(canvas, 0, 0, small.width, small.height)
      encoded = small.toDataURL('image/webp', 0.8)
    }
    if (encoded.length > 200000) throw new Error('Selecione uma imagem menor.')
    return encoded
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const formatDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo',
})
