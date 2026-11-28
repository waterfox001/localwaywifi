import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, Check, LoaderCircle, Wifi, X } from 'lucide-react'

export function Brand({ footer = false }: { footer?: boolean }) {
  if (footer) return <span className="footer-brand">Powered by <b>LOCALWAY</b></span>
  return <span className="brand"><span className="brand-icon"><Wifi size={21} strokeWidth={2.3} /></span><span>LOCAL<span className="brand-way">WAY</span><small>WI-FI</small></span></span>
}

export function Spinner() {
  return <LoaderCircle className="spin" size={19} aria-hidden="true" />
}

export function Loading({ text = 'Carregando…' }: { text?: string }) {
  return <div className="state-inline" role="status"><Spinner />{text}</div>
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice" role="alert"><AlertCircle size={18} aria-hidden="true" /><span>{children}</span></div>
}

export function Dialog({ title, description, onClose, busy = false, children }: {
  title: string; description?: string; onClose: () => void; busy?: boolean; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { dialog?.close() }
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" aria-describedby={description ? 'dialog-description' : undefined}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div className="dialog-inner">
      <header className="dialog-head">
        <div><h2 id="dialog-title">{title}</h2>{description && <p id="dialog-description">{description}</p>}</div>
        <button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose} disabled={busy}><X size={21} /></button>
      </header>
      {children}
    </div>
  </dialog>
}

export function useToast() {
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  function announce(message: string, error = false) {
    window.clearTimeout(timer.current)
    setToast({ message, error })
    timer.current = window.setTimeout(() => setToast(null), 3200)
  }
  return { toast, announce }
}

export function Toast({ toast }: { toast: ReturnType<typeof useToast>['toast'] }) {
  return <div className="toast-region" role="status" aria-live="polite">{toast && <span className="toast">
    {toast.error ? <AlertCircle size={18} /> : <Check size={18} />}{toast.message}
  </span>}</div>
}
