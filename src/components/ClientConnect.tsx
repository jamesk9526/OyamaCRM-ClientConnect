'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { api, createInitialAdmin, getApiBase, getSetupStatus, getToken, initializeApiBase, saveApiBase, setToken, verifyApiBase } from '../lib/api'
import type { Appointment, ClientDetail, ClientSummary, User } from '../lib/types'

type Section = 'dashboard' | 'clients' | 'appointments'
type DashboardData = { activeClients: number; appointmentsToday: number; servicesThisMonth: number; upcomingAppointments: Appointment[]; recentClients: ClientSummary[] }
const emptyClient = { firstName: '', middleName: '', lastName: '', preferredName: '', dateOfBirth: '', phone: '', email: '', addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '', preferredContactMethod: 'PHONE', okayToLeaveVoicemail: false, okayToText: false, contactInstructions: '', status: 'ACTIVE', intakeDate: new Date().toISOString().slice(0, 10), referralSource: '', language: '', maritalStatus: '', ethnicity: '', employmentStatus: '', housingStatus: '', emergencyContactName: '', emergencyContactPhone: '', emergencyContactRelation: '' }

function Icon({ name }: { name: 'home' | 'people' | 'calendar' | 'search' | 'plus' | 'back' | 'logout' }) {
  const paths = { home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9 20v-6h6v6', people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75', calendar: 'M6 2v4M18 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z', search: 'm21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', plus: 'M12 5v14M5 12h14', back: 'm15 18-6-6 6-6', logout: 'M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4' }
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [server, setServer] = useState('')
  const [showSettings, setShowSettings] = useState(false); const [error, setError] = useState(''); const [loading, setLoading] = useState(false)
  useEffect(() => setServer(getApiBase()), [])
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      if (showSettings) await saveApiBase(server)
      const result = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
      setToken(result.token); onLogin(result.user)
    } catch (err) { setError(err instanceof Error ? err.message : 'Sign in failed') } finally { setLoading(false) }
  }
  return <main className="login-shell">
    <section className="login-card" aria-labelledby="login-title">
      <div className="brand-mark">O</div><p className="eyebrow">Oyama Client Connect</p>
      <h1 id="login-title">Welcome back</h1><p className="muted">Sign in to securely manage client care.</p>
      <form onSubmit={submit} className="form-stack">
        <label>Email address<input autoFocus autoComplete="username" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Password<input autoComplete="current-password" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required /></label>
        {showSettings && <label>API server address<input value={server} onChange={e => setServer(e.target.value)} placeholder="https://clients.example.org/api" required /></label>}
        {error && <div className="alert error" role="alert">{error}</div>}
        <button className="button primary full" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <button className="text-button" type="button" onClick={() => setShowSettings(value => !value)}>{showSettings ? 'Hide server settings' : 'Server settings'}</button>
      <p className="privacy-note">Authorized staff only. Client records are confidential.</p>
    </section>
  </main>
}

function FirstRunSetup({ initialUrl, onComplete }: { initialUrl: string; onComplete: (user?: User) => void }) {
  const [server, setServer] = useState(initialUrl)
  const [step, setStep] = useState<'server' | 'admin'>('server')
  const [admin, setAdmin] = useState({ firstName: '', lastName: '', email: '', password: '', confirmPassword: '', setupToken: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      if (step === 'server') {
        await verifyApiBase(server)
        const status = await getSetupStatus(server)
        if (status.requiresAdmin) { setStep('admin'); return }
        await saveApiBase(server); onComplete()
      } else {
        if (admin.password !== admin.confirmPassword) throw new Error('Passwords do not match')
        const result = await createInitialAdmin<{ token: string; user: User }>(server, admin)
        await saveApiBase(server); setToken(result.token); onComplete(result.user)
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Server setup failed') }
    finally { setLoading(false) }
  }

  return <main className="login-shell"><section className="login-card setup-card" aria-labelledby="setup-title">
    <div className="brand-mark">O</div><p className="eyebrow">First-time setup</p>
    <h1 id="setup-title">{step === 'server' ? 'Connect this computer' : 'Create the first administrator'}</h1>
    <p className="muted">{step === 'server' ? 'Enter the secure web address for your organization’s Oyama API. Database credentials stay on the server and are never stored on this computer.' : 'Use the one-time setup token from the VPS environment. The token and password are sent over HTTPS and are never saved on this computer.'}</p>
    <form onSubmit={submit} className="form-stack">
      {step === 'server' ? <label>API server address<input autoFocus type="url" value={server} onChange={event => setServer(event.target.value)} placeholder="https://clients.example.org/api" required /></label> : <>
        <div className="form-grid"><label>First name<input autoFocus value={admin.firstName} onChange={event => setAdmin(value => ({ ...value, firstName: event.target.value }))} required /></label><label>Last name<input value={admin.lastName} onChange={event => setAdmin(value => ({ ...value, lastName: event.target.value }))} required /></label></div>
        <label>Email address<input type="email" autoComplete="username" value={admin.email} onChange={event => setAdmin(value => ({ ...value, email: event.target.value }))} required /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength={12} value={admin.password} onChange={event => setAdmin(value => ({ ...value, password: event.target.value }))} required /></label>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength={12} value={admin.confirmPassword} onChange={event => setAdmin(value => ({ ...value, confirmPassword: event.target.value }))} required /></label>
        <label>One-time setup token<input type="password" value={admin.setupToken} onChange={event => setAdmin(value => ({ ...value, setupToken: event.target.value }))} minLength={32} required /></label>
      </>}
      {error && <div className="alert error" role="alert">{error}</div>}
      <button className="button primary full" disabled={loading}>{loading ? (step === 'server' ? 'Testing connection…' : 'Creating administrator…') : (step === 'server' ? 'Test and continue' : 'Create administrator')}</button>
    </form>
    <p className="privacy-note">{step === 'server' ? <>Ask your system administrator for this address. It normally ends with <strong>/api</strong>.</> : 'Setup closes permanently after the first staff account is created.'}</p>
  </section></main>
}

function Shell({ user, section, setSection, onLogout, children }: { user: User; section: Section; setSection: (s: Section) => void; onLogout: () => void; children: React.ReactNode }) {
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark small">O</div><div><strong>Oyama</strong><span>Client Connect</span></div></div>
      <nav aria-label="Primary navigation">
        {([['dashboard', 'home', 'Dashboard'], ['clients', 'people', 'Clients'], ['appointments', 'calendar', 'Appointments']] as const).map(([id, icon, label]) =>
          <button key={id} className={section === id ? 'active' : ''} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}><Icon name={icon} />{label}</button>)}
      </nav>
      <div className="staff-card"><div className="avatar">{user.firstName[0]}{user.lastName[0]}</div><div><strong>{user.firstName} {user.lastName}</strong><span>{user.role.toLowerCase()}</span></div><button title="Sign out" aria-label="Sign out" onClick={onLogout}><Icon name="logout" /></button></div>
    </aside>
    <div className="mobile-nav" role="navigation" aria-label="Mobile navigation">
      {([['dashboard', 'home', 'Home'], ['clients', 'people', 'Clients'], ['appointments', 'calendar', 'Schedule']] as const).map(([id, icon, label]) => <button key={id} className={section === id ? 'active' : ''} onClick={() => setSection(id)}><Icon name={icon} /><span>{label}</span></button>)}
    </div>
    <main className="workspace">{children}</main>
  </div>
}

function Dashboard({ openClient }: { openClient: (id: string) => void }) {
  const [data, setData] = useState<DashboardData | null>(null); const [error, setError] = useState('')
  useEffect(() => { api<DashboardData>('/dashboard').then(setData).catch(err => setError(err.message)) }, [])
  return <div className="page"><header className="page-header"><div><p className="eyebrow">Overview</p><h1>Dashboard</h1><p>Today’s client-care activity at a glance.</p></div></header>
    {error && <div className="alert error">{error}</div>}{!data ? <Loading /> : <>
      <section className="metric-grid" aria-label="Key metrics"><Metric label="Active clients" value={data.activeClients} /><Metric label="Appointments today" value={data.appointmentsToday} /><Metric label="Services this month" value={data.servicesThisMonth} /></section>
      <div className="dashboard-grid"><section><SectionHeading title="Upcoming appointments" /><div className="list-panel">{data.upcomingAppointments.length ? data.upcomingAppointments.map(item => <button className="appointment-row" onClick={() => openClient(item.client.id)} key={item.id}><DateTile date={item.startsAt} /><div><strong>{item.client.firstName} {item.client.lastName}</strong><span>{item.type} · {formatTime(item.startsAt)}</span></div><Status value={item.status} /></button>) : <Empty title="No upcoming appointments" text="Appointments in the next seven days will appear here." />}</div></section>
      <section><SectionHeading title="Recently added clients" /><div className="list-panel">{data.recentClients.map(client => <button className="client-row" key={client.id} onClick={() => openClient(client.id)}><Avatar name={`${client.firstName} ${client.lastName}`} /><div><strong>{client.firstName} {client.lastName}</strong><span>Client #{client.clientNumber} · Added {formatDate(client.intakeDate)}</span></div><Status value={client.status} /></button>)}</div></section></div>
    </>}</div>
}

function Clients({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const [items, setItems] = useState<ClientSummary[]>([]); const [query, setQuery] = useState(''); const [status, setStatus] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [showCreate, setShowCreate] = useState(false)
  const load = useCallback(async () => { setLoading(true); setError(''); try { const data = await api<{ items: ClientSummary[] }>(`/clients?q=${encodeURIComponent(query)}&status=${status}`); setItems(data.items) } catch (err) { setError((err as Error).message) } finally { setLoading(false) } }, [query, status])
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer) }, [load])
  if (selectedId) return <ClientRecord id={selectedId} onBack={() => onSelect(null)} />
  return <div className="page"><header className="page-header"><div><p className="eyebrow">Client care</p><h1>Clients</h1><p>Find, review, and manage client records.</p></div><button className="button primary" onClick={() => setShowCreate(true)}><Icon name="plus" />Add client</button></header>
    <div className="toolbar"><label className="search"><span className="sr-only">Search clients</span><Icon name="search" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, number, or phone" /></label><label><span className="sr-only">Filter status</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="">Current clients</option><option>ACTIVE</option><option>INACTIVE</option><option>GRADUATED</option><option>ARCHIVED</option></select></label></div>
    {error && <div className="alert error">{error}</div>}{loading ? <Loading /> : <div className="table-wrap"><table><thead><tr><th>Client</th><th>Contact preference</th><th>Activity</th><th>Status</th></tr></thead><tbody>{items.map(client => <tr key={client.id} onClick={() => onSelect(client.id)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onSelect(client.id) }}><td><div className="identity"><Avatar name={`${client.firstName} ${client.lastName}`} /><div><strong>{client.preferredName || client.firstName} {client.lastName}</strong><span>#{client.clientNumber}</span></div></div></td><td><strong className="cell-primary">{titleCase(client.preferredContactMethod)}</strong><span className="cell-secondary">{client.phone || client.email || 'No contact information'}</span></td><td><span>{client._count?.visits ?? 0} visits</span><span className="cell-secondary">{client._count?.appointments ?? 0} appointments</span></td><td><Status value={client.status} /></td></tr>)}</tbody></table>{items.length === 0 && <Empty title="No clients found" text="Try a different search or add a new client." />}</div>}
    {showCreate && <ClientForm onClose={() => setShowCreate(false)} onSaved={client => { setShowCreate(false); onSelect(client.id) }} />}
  </div>
}

function ClientForm({ onClose, onSaved }: { onClose: () => void; onSaved: (client: ClientSummary) => void }) {
  const [form, setForm] = useState(emptyClient); const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const update = (name: string, value: string | boolean) => setForm(current => ({ ...current, [name]: value }))
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(''); try { onSaved(await api<ClientSummary>('/clients', { method: 'POST', body: JSON.stringify(form) })) } catch (err) { setError((err as Error).message) } finally { setSaving(false) } }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="client-form-title"><header><div><p className="eyebrow">New record</p><h2 id="client-form-title">Add client</h2></div><button className="close" onClick={onClose} aria-label="Close">×</button></header><form onSubmit={submit}>
    <fieldset><legend>Identity</legend><div className="form-grid"><Field label="First name" name="firstName" value={form.firstName} update={update} required /><Field label="Middle name" name="middleName" value={form.middleName} update={update} /><Field label="Last name" name="lastName" value={form.lastName} update={update} required /><Field label="Preferred name" name="preferredName" value={form.preferredName} update={update} /><Field label="Date of birth" name="dateOfBirth" value={form.dateOfBirth} update={update} type="date" /><Field label="Intake date" name="intakeDate" value={form.intakeDate} update={update} type="date" required /></div></fieldset>
    <fieldset><legend>Safe contact information</legend><div className="form-grid"><Field label="Phone" name="phone" value={form.phone} update={update} type="tel" /><Field label="Email" name="email" value={form.email} update={update} type="email" /><label>Preferred contact<select value={form.preferredContactMethod} onChange={e => update('preferredContactMethod', e.target.value)}><option value="PHONE">Phone</option><option value="TEXT">Text</option><option value="EMAIL">Email</option><option value="NONE">Do not contact</option></select></label><Field label="Language" name="language" value={form.language} update={update} /></div><div className="check-row"><label><input type="checkbox" checked={form.okayToLeaveVoicemail} onChange={e => update('okayToLeaveVoicemail', e.target.checked)} /> Okay to leave voicemail</label><label><input type="checkbox" checked={form.okayToText} onChange={e => update('okayToText', e.target.checked)} /> Okay to send text messages</label></div><label>Contact instructions<textarea value={form.contactInstructions} onChange={e => update('contactInstructions', e.target.value)} rows={2} placeholder="Safe times, name to use, or other privacy instructions" /></label></fieldset>
    <fieldset><legend>Address and intake</legend><div className="form-grid"><Field label="Address" name="addressLine1" value={form.addressLine1} update={update} /><Field label="Address line 2" name="addressLine2" value={form.addressLine2} update={update} /><Field label="City" name="city" value={form.city} update={update} /><Field label="State" name="state" value={form.state} update={update} /><Field label="Postal code" name="postalCode" value={form.postalCode} update={update} /><Field label="Referral source" name="referralSource" value={form.referralSource} update={update} /></div></fieldset>
    {error && <div className="alert error">{error}</div>}<footer><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Create client'}</button></footer>
  </form></section></div>
}

function ClientRecord({ id, onBack }: { id: string; onBack: () => void }) {
  const [client, setClient] = useState<ClientDetail | null>(null); const [error, setError] = useState(''); const [note, setNote] = useState(''); const [saving, setSaving] = useState(false)
  const load = useCallback(() => api<ClientDetail>(`/clients/${id}`).then(setClient).catch(err => setError(err.message)), [id]); useEffect(() => { void load() }, [load])
  async function addNote(event: FormEvent) { event.preventDefault(); setSaving(true); try { await api(`/clients/${id}/notes`, { method: 'POST', body: JSON.stringify({ body: note, private: true }) }); setNote(''); load() } catch (err) { setError((err as Error).message) } finally { setSaving(false) } }
  if (error && !client) return <div className="page"><button className="back" onClick={onBack}><Icon name="back" />Back to clients</button><div className="alert error">{error}</div></div>
  if (!client) return <Loading />
  const displayName = `${client.preferredName || client.firstName} ${client.lastName}`
  return <div className="page"><button className="back" onClick={onBack}><Icon name="back" />Back to clients</button><header className="record-header"><Avatar name={displayName} large /><div><div className="title-line"><h1>{displayName}</h1><Status value={client.status} /></div><p>Client #{client.clientNumber} · Intake {formatDate(client.intakeDate)}</p></div></header>
    {error && <div className="alert error">{error}</div>}<div className="record-grid"><div className="record-main"><section className="section-block"><SectionHeading title="Contact and safety" /><dl className="detail-grid"><Detail label="Phone" value={client.phone} /><Detail label="Email" value={client.email} /><Detail label="Preferred contact" value={titleCase(client.preferredContactMethod)} /><Detail label="Voicemail" value={client.okayToLeaveVoicemail ? 'Permission given' : 'Do not leave'} /><Detail label="Text messages" value={client.okayToText ? 'Permission given' : 'Do not text'} /><Detail label="Contact instructions" value={client.contactInstructions} /></dl></section>
      <section className="section-block"><SectionHeading title="Care history" /><div className="timeline">{client.visits.length ? client.visits.map(visit => <article key={visit.id}><div className="timeline-dot" /><div><div className="timeline-head"><strong>{visit.visitType}</strong><time>{formatDate(visit.occurredAt)}</time></div>{visit.summary && <p>{visit.summary}</p>}<span>Recorded by {visit.staff.firstName} {visit.staff.lastName}</span>{visit.services.length > 0 && <div className="service-tags">{visit.services.map(record => <span key={record.id}>{record.serviceType.name}{record.quantity > 1 ? ` ×${record.quantity}` : ''}</span>)}</div>}</div></article>) : <Empty title="No visits recorded" text="Visits and services will appear here." />}</div></section>
      <section className="section-block"><SectionHeading title="Case notes" /><form className="note-composer" onSubmit={addNote}><label><span className="sr-only">New private case note</span><textarea value={note} onChange={e => setNote(e.target.value)} required rows={3} placeholder="Add a private case note…" /></label><button className="button primary" disabled={saving}>{saving ? 'Adding…' : 'Add note'}</button></form><div className="notes">{client.notes.map(item => <article key={item.id}><p>{item.body}</p><span>{item.author.firstName} {item.author.lastName} · {formatDateTime(item.createdAt)} · Private</span></article>)}</div></section></div>
      <aside className="record-side"><section className="section-block"><SectionHeading title="Client details" /><dl className="stacked-details"><Detail label="Legal name" value={`${client.firstName} ${client.middleName || ''} ${client.lastName}`.replace(/\s+/g, ' ')} /><Detail label="Date of birth" value={client.dateOfBirth ? formatDate(client.dateOfBirth) : null} /><Detail label="Language" value={client.language} /><Detail label="Referral source" value={client.referralSource} /><Detail label="Address" value={[client.addressLine1, client.addressLine2, client.city, client.state, client.postalCode].filter(Boolean).join(', ')} /></dl></section>
      <section className="section-block"><SectionHeading title="Pregnancy" />{client.pregnancies.length ? client.pregnancies.map(item => <div className="pregnancy" key={item.id}><Status value={item.outcome || 'UNKNOWN'} /><Detail label="Estimated due date" value={item.estimatedDueDate ? formatDate(item.estimatedDueDate) : null} /><Detail label="Test result" value={item.pregnancyTestResult} />{item.notes && <p>{item.notes}</p>}</div>) : <p className="muted">No pregnancy information recorded.</p>}</section></aside></div>
  </div>
}

function Appointments() {
  const [items, setItems] = useState<Appointment[]>([]); const [error, setError] = useState(''); const [loading, setLoading] = useState(true)
  useEffect(() => { api<Appointment[]>('/appointments').then(setItems).catch(err => setError(err.message)).finally(() => setLoading(false)) }, [])
  const groups = useMemo(() => items.reduce<Record<string, Appointment[]>>((all, item) => { const key = new Date(item.startsAt).toDateString(); (all[key] ||= []).push(item); return all }, {}), [items])
  return <div className="page"><header className="page-header"><div><p className="eyebrow">Schedule</p><h1>Appointments</h1><p>Upcoming appointments for the next 30 days.</p></div></header>{error && <div className="alert error">{error}</div>}{loading ? <Loading /> : Object.entries(groups).length ? <div className="schedule">{Object.entries(groups).map(([date, appointments]) => <section key={date}><h2>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(date))}</h2><div className="list-panel">{appointments.map(item => <div className="appointment-row" key={item.id}><div className="time-block">{formatTime(item.startsAt)}</div><div><strong>{item.client.firstName} {item.client.lastName}</strong><span>{item.type}{item.location ? ` · ${item.location}` : ''}</span></div><Status value={item.status} /></div>)}</div></section>)}</div> : <Empty title="No appointments scheduled" text="Appointments in the next 30 days will appear here." />}</div>
}

export default function ClientConnect() {
  const [user, setUser] = useState<User | null>(null); const [checking, setChecking] = useState(true); const [needsSetup, setNeedsSetup] = useState(false); const [setupUrl, setSetupUrl] = useState(''); const [section, setSection] = useState<Section>('dashboard'); const [selectedClient, setSelectedClient] = useState<string | null>(null)
  useEffect(() => { void initializeApiBase().then(({ apiBaseUrl, requiresSetup }) => { setSetupUrl(apiBaseUrl); setNeedsSetup(requiresSetup); if (requiresSetup || !getToken()) return; return api<{ user: User }>('/auth/me').then(result => setUser(result.user)).catch(() => setToken(null)) }).finally(() => setChecking(false)) }, [])
  if (checking) return <div className="center-page"><Loading /></div>
  if (needsSetup) return <FirstRunSetup initialUrl={setupUrl} onComplete={(createdUser) => { if (createdUser) setUser(createdUser); setNeedsSetup(false) }} />
  if (!user) return <Login onLogin={setUser} />
  const navigate = (next: Section) => { setSection(next); setSelectedClient(null) }
  return <Shell user={user} section={section} setSection={navigate} onLogout={() => { setToken(null); setUser(null) }}>{section === 'dashboard' && <Dashboard openClient={id => { setSection('clients'); setSelectedClient(id) }} />}{section === 'clients' && <Clients selectedId={selectedClient} onSelect={setSelectedClient} />}{section === 'appointments' && <Appointments />}</Shell>
}

function Field({ label, name, value, update, type = 'text', required = false }: { label: string; name: string; value: string; update: (name: string, value: string) => void; type?: string; required?: boolean }) { return <label>{label}<input name={name} value={value} onChange={e => update(name, e.target.value)} type={type} required={required} /></label> }
function Metric({ label, value }: { label: string; value: number }) { return <article className="metric"><span>{label}</span><strong>{value.toLocaleString()}</strong></article> }
function Avatar({ name, large = false }: { name: string; large?: boolean }) { return <div className={`avatar ${large ? 'large' : ''}`} aria-hidden="true">{name.split(' ').slice(0, 2).map(part => part[0]).join('').toUpperCase()}</div> }
function Status({ value }: { value: string }) { return <span className={`status status-${value.toLowerCase().replace('_', '-')}`}>{titleCase(value)}</span> }
function SectionHeading({ title }: { title: string }) { return <div className="section-heading"><h2>{title}</h2></div> }
function Detail({ label, value }: { label: string; value?: string | null }) { return <div><dt>{label}</dt><dd>{value || 'Not recorded'}</dd></div> }
function Empty({ title, text }: { title: string; text: string }) { return <div className="empty"><strong>{title}</strong><p>{text}</p></div> }
function Loading() { return <div className="loading" role="status"><span className="spinner" /><span>Loading…</span></div> }
function DateTile({ date }: { date: string }) { const value = new Date(date); return <div className="date-tile"><span>{value.toLocaleString(undefined, { month: 'short' })}</span><strong>{value.getDate()}</strong></div> }
function titleCase(value: string) { return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase()) }
function formatDate(value: string) { return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value)) }
function formatTime(value: string) { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value)) }
function formatDateTime(value: string) { return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) }
