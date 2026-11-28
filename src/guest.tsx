import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Smartphone, Wifi, WifiOff } from 'lucide-react'
import { copyText, supabase } from './lib'
import type { GuestWifi } from './lib'
import { Brand, Loading, Toast, useToast } from './ui'

type Result = { kind: 'loading' | 'missing' | 'error' } | { kind: 'ready'; wifi: GuestWifi }

export default function Guest({ slug }: { slug?: string }) {
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<Result>({ kind: 'loading' })

  useEffect(() => {
    if (!slug) { setResult({ kind: 'missing' }); return }
    if (!supabase) { setResult({ kind: 'error' }); return }
    const controller = new AbortController()
    setResult({ kind: 'loading' })
    supabase.rpc('localway_guest_wifi', { requested_slug: slug }).abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return
      if (error) setResult({ kind: 'error' })
      else if (!data) setResult({ kind: 'missing' })
      else {
        const wifi = data as GuestWifi
        document.title = wifi.name + ' | Wi-Fi para convidados'
        setResult({ kind: 'ready', wifi })
      }
    })
    return () => controller.abort()
  }, [slug, retry])

  return <main className="guest-page">
    {result.kind === 'ready' ? <GuestCard wifi={result.wifi} /> :
      <section className="guest-card guest-state">
        {result.kind === 'loading' ? <Loading text="Carregando rede…" /> : <>
          <div className="wifi-art"><WifiOff size={35} strokeWidth={1.7} /></div>
          <h1>{result.kind === 'missing' ? 'Rede indisponível' : 'Não foi possível carregar'}</h1>
          <p>{result.kind === 'missing' ? 'Confira o link ou peça ajuda à equipe do estabelecimento.' : 'Verifique sua conexão e tente novamente.'}</p>
          {result.kind === 'error' && <button className="btn primary" onClick={() => setRetry((value) => value + 1)}>Tentar novamente</button>}
        </>}
      </section>}
    <footer><Brand footer /></footer>
  </main>
}

function GuestCard({ wifi }: { wifi: GuestWifi }) {
  const { toast, announce } = useToast()
  const [copied, setCopied] = useState<'ssid' | 'password' | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)
  const ssid = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy(field: 'ssid' | 'password') {
    if (!await copyText(wifi[field])) {
      const input = (field === 'ssid' ? ssid : password).current
      input?.focus()
      input?.select()
      announce('Texto selecionado. Use a opção Copiar do seu dispositivo.', true)
      return
    }
    setCopied(field)
    announce(field === 'password' ? 'Senha copiada!' : 'Nome da rede copiado!')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), 3000)
  }

  return <section className="guest-card">
    <header className="guest-intro">
      <span className="wifi-art"><Wifi size={37} strokeWidth={1.85} /></span>
      <div className="guest-business">{wifi.logo && !logoFailed && <img src={wifi.logo} alt="" onError={() => setLogoFailed(true)} />}{wifi.name}</div>
      <h1>Temos Wi-Fi grátis!</h1>
      <p>Conecte-se e aproveite sua visita.</p>
    </header>
    <div className="guest-credentials">
      <div className="guest-field"><label htmlFor="guest-ssid">Nome da rede</label>
        <div className="guest-value"><input id="guest-ssid" ref={ssid} readOnly value={wifi.ssid} /><button type="button" className="icon-btn" aria-label="Copiar nome da rede" title="Copiar nome da rede" onClick={() => void copy('ssid')}>{copied === 'ssid' ? <Check size={20} /> : <Copy size={19} />}</button></div>
      </div>
      <div className="guest-field"><label htmlFor="guest-password">Senha do Wi-Fi</label>
        <div className="guest-value"><input id="guest-password" ref={password} readOnly value={wifi.password} /></div>
      </div>
      <button type="button" className="btn primary copy-password" onClick={() => void copy('password')}>{copied === 'password' ? <Check size={20} /> : <Copy size={19} />}{copied === 'password' ? 'Senha copiada!' : 'Copiar senha'}</button>
    </div>
    <div className="guest-help"><Smartphone size={22} strokeWidth={1.7} /><p>Abra os <strong>ajustes de Wi-Fi</strong> do seu celular, selecione a rede acima e cole a senha para se conectar.</p></div>
    <Toast toast={toast} />
  </section>
}
