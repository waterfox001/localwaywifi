import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Building2, ChevronLeft, ChevronRight, Copy, ExternalLink, Eye, EyeOff, ImagePlus, Link2, LockKeyhole, LogOut, Mail, Pencil, Plus, Search, ShieldCheck, Trash2, Wifi } from 'lucide-react'
import { copyText, formatDate, guestUrl, PAGE_SIZE, prepareLogo, slugFrom, supabase } from './lib'
import type { ClientInput, ClientRow } from './lib'
import { Brand, Dialog, Loading, Notice, Spinner, Toast, useToast } from './ui'

export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [access, setAccess] = useState<{ userId: string; status: 'approved' | 'denied' | 'error' }>()
  const [retry, setRetry] = useState(0)
  const userId = session?.user.id

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (!session) setAccess(undefined)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !userId) return
    const controller = new AbortController()
    supabase.rpc('localway_is_admin').abortSignal(controller.signal).then(({ data, error }) => {
      if (!controller.signal.aborted) setAccess({ userId, status: error ? 'error' : data === true ? 'approved' : 'denied' })
    })
    return () => controller.abort()
  }, [userId, retry])

  if (!supabase) return <LoginLayout><h1>Configurar o ambiente</h1><p>Conecte o projeto ao Supabase para acessar o painel.</p>
    <Notice>Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. O README inclui a migração e o cadastro de administradores.</Notice>
  </LoginLayout>
  if (session === undefined) return <main className="center-page"><Loading text="Verificando sessão…" /></main>
  if (!session) return <LoginLayout><LoginForm /></LoginLayout>
  if (!access || access.userId !== userId) return <main className="center-page"><Loading text="Verificando acesso…" /></main>
  if (access.status === 'approved') return <Dashboard key={userId} session={session} />
  return <LoginLayout><h1>{access.status === 'denied' ? 'Acesso restrito' : 'Acesso indisponível'}</h1>
    <p>{access.status === 'denied' ? 'Esta conta ainda não está autorizada a acessar o painel.' : 'Não foi possível verificar sua permissão. Tente novamente.'}</p>
    <div className="flex flex-wrap gap-3">
      <button className="btn primary" onClick={() => { setAccess(undefined); setRetry((value) => value + 1) }}>Verificar novamente</button>
      <SignOut />
    </div>
  </LoginLayout>
}

function LoginLayout({ children }: { children: React.ReactNode }) {
  return <main className="login-layout">
    <aside className="login-aside">
      <Brand />
      <div className="login-art" aria-hidden="true"><span /><span /><span /><span /><div><Wifi size={94} strokeWidth={1.15} /></div></div>
    </aside>
    <section className="login-main">
      <div className="login-mobile-brand"><Brand /></div>
      <div className="login-content">{children}</div>
      <footer><Brand footer /></footer>
    </section>
  </main>
}

function LoginForm() {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase!.auth.signInWithPassword({
        email: String(fields.get('email')).trim(), password: String(fields.get('password')),
      })
      if (error) setError(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente novamente.')
    } catch {
      setError('Não foi possível entrar. Verifique sua conexão.')
    } finally {
      setBusy(false)
    }
  }
  return <>
    <div className="login-lock"><LockKeyhole size={23} /></div>
    <h1>Acesse seu painel</h1>
    <p>Entre para gerenciar os clientes e seus links de Wi-Fi.</p>
    <form className="login-form" onSubmit={(event) => void login(event)}>
      {error && <Notice>{error}</Notice>}
      <div className="field"><label htmlFor="email">E-mail</label><div className="input-shell"><Mail size={18} /><input id="email" name="email" type="email" autoComplete="username" placeholder="voce@empresa.com.br" required /></div></div>
      <div className="field"><label htmlFor="login-password">Senha</label><div className="input-shell"><LockKeyhole size={18} /><input id="login-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Digite sua senha" required /><button type="button" className="icon-btn" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
      <button className="btn primary login-submit" disabled={busy}>{busy ? <Spinner /> : 'Entrar no painel'}</button>
    </form>
  </>
}

function SignOut({ iconOnly = false, onError }: { iconOnly?: boolean; onError?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function signOut() {
    setBusy(true)
    setError(false)
    try {
      const { error } = await supabase!.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      if (onError) onError()
      else setError(true)
    } finally {
      setBusy(false)
    }
  }
  return <><button className={iconOnly ? 'icon-btn signout-icon' : 'btn secondary'} type="button" disabled={busy} aria-label="Sair" title="Sair" onClick={() => void signOut()}>{busy ? <Spinner /> : <LogOut size={18} />}{!iconOnly && 'Sair'}</button>
    {error && <Notice>Não foi possível sair. Tente novamente.</Notice>}</>
}

type Overlay = { kind: 'add' } | { kind: 'edit' | 'delete'; client: ClientRow } | { kind: 'link'; url: string }

function Dashboard({ session }: { session: Session }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<ClientRow[]>([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [overlay, setOverlay] = useState<Overlay>()
  const { toast, announce } = useToast()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== query.trim()) {
        setStatus('loading')
        setPage(0)
        setSearch(query.trim())
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, search])

  useEffect(() => {
    const controller = new AbortController()
    const start = page * PAGE_SIZE
    setStatus('loading')
    let request = supabase!.from('wifi_clients').select('id,name,ssid,slug,created_at', { count: 'exact' })
    if (search) request = request.ilike('name', '%' + search.replace(/[\\%_]/g, '\\$&') + '%')
    request.order('created_at', { ascending: false }).order('id').range(start, start + PAGE_SIZE - 1)
      .abortSignal(controller.signal).then(({ data, count, error }) => {
        if (controller.signal.aborted) return
        if (error) {
          if (error.code === 'PGRST103' && page > 0) setPage(0)
          else setStatus('error')
          return
        }
        if (page > 0 && start >= (count ?? 0)) {
          setPage(Math.max(0, Math.ceil((count ?? 0) / PAGE_SIZE) - 1))
          return
        }
        setRows(data ?? [])
        setTotal(count ?? 0)
        setStatus('ready')
      })
    return () => controller.abort()
  }, [search, page, revision])

  function refresh(message: string, reset = false) {
    setOverlay(undefined)
    setStatus('loading')
    if (reset) { setPage(0); setQuery(''); setSearch('') }
    setRevision((value) => value + 1)
    announce(message)
  }
  async function copyLink(slug: string) {
    const url = guestUrl(slug)
    if (await copyText(url)) announce('Link copiado!')
    else setOverlay({ kind: 'link', url })
  }
  const close = () => setOverlay(undefined)

  return <div className="admin-shell">
    <header className="admin-header"><div className="admin-header-inner"><Brand /><div className="admin-account">
      <span className="account-avatar"><ShieldCheck size={18} /></span><span className="account-email">{session.user.email}</span>
      <SignOut iconOnly onError={() => announce('Não foi possível sair. Tente novamente.', true)} />
    </div></div></header>
    <main className="admin-main">
      <div className="admin-heading"><div><h1>Clientes</h1><p>Gerencie as redes de convidados e os links das plaquinhas NFC.</p></div>
        <button className="btn primary" onClick={() => setOverlay({ kind: 'add' })}><Plus size={20} />Adicionar cliente</button>
      </div>
      <section className="client-panel" aria-label="Estabelecimentos">
        <div className="panel-toolbar">
          <div className="panel-title"><h2>Estabelecimentos</h2>{status === 'ready' && <span className="count-pill" aria-label={total + ' estabelecimentos'}>{total}</span>}</div>
          <div className="input-shell search"><Search size={18} /><input aria-label="Buscar estabelecimento" placeholder="Buscar estabelecimento" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        </div>
        {status === 'loading' && <div className="panel-state"><Loading text="Carregando clientes…" /></div>}
        {status === 'error' && <div className="panel-state"><Notice>Não foi possível carregar os clientes.</Notice><button className="btn secondary" onClick={() => setRevision((value) => value + 1)}>Tentar novamente</button></div>}
        {status === 'ready' && (rows.length ? <>
          <table className="client-table">
            <thead><tr><th scope="col">Estabelecimento</th><th scope="col">Nome da rede</th><th scope="col">Link público</th><th scope="col">Cadastro</th><th scope="col">Ações</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}>
              <td><div className="table-business"><span className="initials" aria-hidden="true">{row.name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toLocaleUpperCase('pt-BR')}</span><strong>{row.name}</strong></div></td>
              <td className="table-ssid"><span><Wifi size={15} />{row.ssid}</span></td>
              <td className="table-link"><span><Link2 size={15} />/wifi/{row.slug}</span></td>
              <td className="table-date">{formatDate.format(new Date(row.created_at))}</td>
              <td><div className="table-actions">
                <a className="icon-btn" href={guestUrl(row.slug)} target="_blank" rel="noreferrer" title="Visualizar página pública" aria-label={'Visualizar página pública de ' + row.name}><ExternalLink size={17} /></a>
                <button type="button" className="icon-btn" onClick={() => void copyLink(row.slug)} title="Copiar link público" aria-label={'Copiar link público de ' + row.name}><Copy size={17} /></button>
                <button type="button" className="icon-btn" onClick={() => setOverlay({ kind: 'edit', client: row })} title="Editar cliente" aria-label={'Editar ' + row.name}><Pencil size={17} /></button>
                <button type="button" className="icon-btn destructive" onClick={() => setOverlay({ kind: 'delete', client: row })} title="Excluir cliente" aria-label={'Excluir ' + row.name}><Trash2 size={17} /></button>
              </div></td>
            </tr>)}</tbody>
          </table>
          <div className="panel-pagination">
            <span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} de {total}</span>
            <div><button type="button" className="icon-btn" title="Página anterior" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={20} /></button>
              <button type="button" className="icon-btn" title="Próxima página" aria-label="Próxima página" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(page + 1)}><ChevronRight size={20} /></button></div>
          </div>
        </> : <div className="panel-state empty-state"><div className="empty-icon">{search ? <Search size={27} /> : <Building2 size={26} />}</div>
          <h3>{search ? 'Nenhum resultado' : 'Nenhum estabelecimento cadastrado'}</h3>
          <p>{search ? 'Tente buscar por outro nome.' : 'Adicione um cliente para criar o primeiro link público de Wi-Fi.'}</p>
          {search && <button className="btn secondary" onClick={() => setQuery('')}>Limpar busca</button>}
        </div>)}
      </section>
    </main>
    <footer className="admin-footer"><Brand footer /></footer>
    {overlay?.kind === 'add' && <ClientForm onClose={close} onSave={() => refresh('Cliente adicionado!', true)} />}
    {overlay?.kind === 'edit' && <ClientForm client={overlay.client} onClose={close} onSave={() => refresh('Cliente atualizado!')} />}
    {overlay?.kind === 'delete' && <DeleteDialog client={overlay.client} onClose={close} onDelete={() => refresh('Cliente excluído.')} />}
    {overlay?.kind === 'link' && <Dialog title="Link público" description="Selecione o endereço para copiar." onClose={close}><div className="field"><input aria-label="Endereço público" value={overlay.url} readOnly autoFocus onFocus={(event) => event.currentTarget.select()} /></div></Dialog>}
    <Toast toast={toast} />
  </div>
}

const empty: ClientInput = { name: '', ssid: '', password: '', slug: '', logo: null }

function ClientForm({ client, onClose, onSave }: { client?: ClientRow; onClose: () => void; onSave: () => void }) {
  const [form, setForm] = useState<ClientInput>(empty)
  const [recordRevision, setRecordRevision] = useState<number>()
  const [stale, setStale] = useState(false)
  const [manualSlug, setManualSlug] = useState(Boolean(client))
  const [loading, setLoading] = useState(Boolean(client))
  const [loaded, setLoaded] = useState(!client)
  const [busy, setBusy] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!client) return
    const controller = new AbortController()
    setLoading(true)
    supabase!.from('wifi_clients').select('name,ssid,password,slug,logo,revision').eq('id', client.id).abortSignal(controller.signal).single()
      .then(({ data, error }) => {
        if (controller.signal.aborted) return
        if (error || !data) setError('Não foi possível carregar este cliente.')
        else { const { revision, ...fields } = data; setForm(fields); setRecordRevision(revision); setLoaded(true) }
        setLoading(false)
      })
    return () => controller.abort()
  }, [client, retry])

  function change<K extends keyof ClientInput>(key: K, value: ClientInput[K]) {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  async function upload(file?: File) {
    if (!file) return
    setPreparing(true)
    setError('')
    try { change('logo', await prepareLogo(file)) }
    catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível carregar a imagem.') }
    finally { setPreparing(false) }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || preparing || !loaded || stale) return
    setError('')
    const data = { ...form, name: form.name.trim(), slug: slugFrom(form.slug) }
    if (!data.name || !data.ssid || !data.password || !data.slug) {
      setError('Preencha o nome, a rede, a senha e o identificador do link.'); return
    }
    if (new TextEncoder().encode(data.ssid).length > 32) {
      setError('O nome da rede deve ter até 32 bytes. Acentos e emojis podem ocupar mais de um byte.'); return
    }
    setBusy(true)
    try {
      const { data: saved, error } = client
        ? await supabase!.from('wifi_clients').update(data).eq('id', client.id).eq('revision', recordRevision!).select('id').maybeSingle()
        : await supabase!.from('wifi_clients').insert(data).select('id').single()
      if (error) {
        setError(error.code === '23505' ? 'Este link já está em uso. Escolha outro identificador.' : 'Não foi possível salvar. Verifique sua permissão e tente novamente.')
      } else if (!saved) {
        setStale(true)
        setError('Este cliente mudou ou foi excluído. Recarregue os dados antes de salvar.')
      } else onSave()
    } catch { setError('Não foi possível salvar. Verifique sua conexão e tente novamente.') }
    finally { setBusy(false) }
  }

  const slugPreview = slugFrom(form.slug)
  return <Dialog title={client ? 'Editar cliente' : 'Adicionar cliente'} description="Configure a página pública de Wi-Fi do estabelecimento." onClose={onClose} busy={busy || preparing}>
    {loading ? <Loading text="Carregando cliente…" /> : !loaded ? <><Notice>{error}</Notice><button className="btn secondary mt-4" onClick={() => { setError(''); setRetry((value) => value + 1) }}>Tentar novamente</button></> :
      <form className="client-form" onSubmit={(event) => void save(event)}>
        {error && <Notice>{error}</Notice>}
        {stale && <button type="button" className="btn secondary justify-self-start" onClick={() => { setStale(false); setLoaded(false); setLoading(true); setError(''); setRetry((value) => value + 1) }}>Recarregar dados</button>}
        <fieldset disabled={busy || preparing || stale}>
          <div className="field"><label htmlFor="business-name">Nome do estabelecimento</label><input id="business-name" required maxLength={100} autoFocus={!client} value={form.name} placeholder="Ex. Martins Barbearia" onChange={(event) => {
            const name = event.target.value
            setForm((previous) => ({ ...previous, name, slug: manualSlug ? previous.slug : slugFrom(name) }))
          }} /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="ssid">Nome da rede (SSID)</label><input id="ssid" required maxLength={32} value={form.ssid} onChange={(event) => change('ssid', event.target.value)} placeholder="Ex. Martins Visitantes" /></div>
            <div className="field"><label htmlFor="wifi-password">Senha do Wi-Fi</label><div className="input-shell"><input id="wifi-password" required maxLength={128} autoComplete="off" type={visible ? 'text' : 'password'} value={form.password} onChange={(event) => change('password', event.target.value)} placeholder="Senha da rede" /><button type="button" className="icon-btn" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
          </div>
          <div className="field"><label htmlFor="slug">Identificador do link</label><div className="input-shell slug-input"><span>/wifi/</span><input id="slug" required maxLength={80} autoCapitalize="none" spellCheck={false} value={form.slug} placeholder="martins-barbearia" onChange={(event) => { setManualSlug(true); change('slug', event.target.value) }} onBlur={() => change('slug', slugPreview)} /></div>
            {client && slugPreview && slugPreview !== client.slug ? <p className="field-warning" role="status">Alterar o identificador muda o endereço. Atualize as plaquinhas NFC que usam o link antigo.</p> :
              <p className="field-hint">{slugPreview ? guestUrl(slugPreview) : 'Use letras, números e hifens.'}</p>}
          </div>
          <div className="field"><label htmlFor="logo">Logo <span className="optional">(opcional)</span></label>
            <div className="logo-field">
              {form.logo && <img src={form.logo} alt="Prévia do logo" />}
              <label className="btn secondary file-button"><ImagePlus size={19} />{preparing ? 'Preparando…' : form.logo ? 'Trocar imagem' : 'Selecionar imagem'}
                <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file) }} />
              </label>
              {form.logo && <button type="button" className="icon-btn destructive" aria-label="Remover logo" title="Remover logo" onClick={() => change('logo', null)}><Trash2 size={18} /></button>}
            </div>
            <p className="field-hint">PNG, JPG ou WebP. Até 5 MB.</p>
          </div>
        </fieldset>
        <div className="dialog-actions"><button type="button" className="btn secondary" onClick={onClose} disabled={busy || preparing}>Cancelar</button><button className="btn primary" disabled={busy || preparing || stale}>{busy && <Spinner />}{client ? 'Salvar alterações' : 'Cadastrar cliente'}</button></div>
      </form>}
  </Dialog>
}

function DeleteDialog({ client, onClose, onDelete }: { client: ClientRow; onClose: () => void; onDelete: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function remove() {
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase!.from('wifi_clients').delete().eq('id', client.id).select('id').single()
      if (error) throw error
      onDelete()
    } catch { setError('Não foi possível excluir o cliente. Atualize a lista e tente novamente.') }
    finally { setBusy(false) }
  }
  return <Dialog title="Excluir cliente?" onClose={onClose} busy={busy}>
    <p className="delete-copy">O cadastro de <strong>{client.name}</strong> será excluído e o link público deixará de funcionar.</p>
    {error && <Notice>{error}</Notice>}
    <div className="dialog-actions"><button type="button" className="btn secondary" onClick={onClose} disabled={busy} autoFocus>Cancelar</button><button type="button" className="btn danger" onClick={() => void remove()} disabled={busy}>{busy ? <Spinner /> : <Trash2 size={17} />}Excluir cliente</button></div>
  </Dialog>
}
