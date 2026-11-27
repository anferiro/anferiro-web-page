'use client';

// Panel del administrador con el design system Otsukai (public/otsukai/*, solo en esta página: sus
// variables tienen los mismos nombres que las del sitio y no deben pisarlas fuera de /admin).
// El login va por /api/admin/auth: la Lambda habla con Cognito y deja una cookie HttpOnly.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';

type Reader = { id: string; name: string; disabled: boolean };
type Step =
  | { s: 'loading' }
  | { s: 'password'; error?: string }
  | { s: 'new_password'; session: string; error?: string }
  | { s: 'mfa_setup'; session: string; secret: string; error?: string }
  | { s: 'totp'; session: string; error?: string }
  | { s: 'in'; readers: Reader[]; created?: { name: string; code: string }; copied?: boolean };

const ERRORS: Record<string, string> = {
  NotAuthorizedException: 'Correo o contraseña incorrectos, o la sesión venció. Vuelve a intentarlo.',
  CodeMismatchException: 'El código no coincide. Usa el que muestra tu app ahora.',
  ExpiredCodeException: 'El código venció. Usa el siguiente.',
  EnableSoftwareTokenMFAException: 'El código no coincide. Usa el que muestra tu app ahora.',
  InvalidPasswordException: 'La contraseña no cumple la política: 14+ caracteres, mayúscula, minúscula, número y símbolo.',
  TooManyRequestsException: 'Demasiados intentos. Espera unos minutos.',
  LimitExceededException: 'Demasiados intentos. Espera unos minutos.',
};

const post = (path: string, body: unknown = {}) =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });

const Icon = ({ n }: { n: string }) => <span className="otk-icon" data-filled="false" style={{ fontSize: 20 }} aria-hidden>{n}</span>;

function Alert({ kind, title, children }: { kind: 'danger' | 'warning' | 'success' | 'info'; title?: string; children: ReactNode }) {
  const icon = { danger: 'error', warning: 'warning', success: 'check_circle', info: 'info' }[kind];
  return (
    <div role={kind === 'danger' ? 'alert' : 'status'} className={`otk-alert otk-alert--${kind}`}>
      <span className="otk-icon otk-alert-icon" data-filled="false" style={{ fontSize: 24 }} aria-hidden>{icon}</span>
      <div className="otk-alert-body">{title && <div className="otk-alert-title">{title}</div>}<div>{children}</div></div>
    </div>
  );
}

function Field({ id, label, help, ...input }: { id: string; label: string; help?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="otk-field">
      <label className="otk-field-label" htmlFor={id}>{label}</label>
      <div className="otk-field-box"><input id={id} name={id} className="otk-field-input" aria-describedby={help ? `${id}-help` : undefined} {...input} /></div>
      {help && <div id={`${id}-help`} className="otk-field-helper">{help}</div>}
    </div>
  );
}

function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="otk-btn otk-btn--filled otk-btn--md otk-btn--full" disabled={busy} aria-busy={busy}>
      <span className="otk-btn-label">{busy ? 'Un momento…' : children}</span>
    </button>
  );
}

export function AdminPanel() {
  const [step, setStep] = useState<Step>({ s: 'loading' });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState('anferiro-dark');

  useEffect(() => setTheme(matchMedia('(prefers-color-scheme: light)').matches ? 'anferiro-light' : 'anferiro-dark'), []);

  const load = useCallback(async (created?: { name: string; code: string }) => {
    const r = await post('/api/admin', { action: 'list' });
    if (r.status === 401) return setStep({ s: 'password' });
    if (!r.ok) return setStep({ s: 'password', error: `El servidor respondió ${r.status}.` });
    setStep({ s: 'in', readers: await r.json(), created });
  }, []);

  useEffect(() => { load(); }, [load]);

  /** Envía un paso del login y avanza según lo que responda Cognito (vía la Lambda). */
  async function auth(e: FormEvent<HTMLFormElement>, body: Record<string, string>) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await post('/api/admin/auth', { email, ...body });
      if (r.status === 204) return await load();
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.challenge === 'NEW_PASSWORD_REQUIRED') return setStep({ s: 'new_password', session: data.session });
      if (r.ok && data.challenge === 'MFA_SETUP') return setStep({ s: 'mfa_setup', session: data.session, secret: data.secret });
      if (r.ok && data.challenge === 'SOFTWARE_TOKEN_MFA') return setStep({ s: 'totp', session: data.session });
      const error = ERRORS[data.error] ?? `No se pudo continuar (${r.status}).`;
      // Sesión de Cognito vencida (3 min): volver al inicio; un código o contraseña mal escritos: mismo paso.
      setStep((p) => (data.error === 'NotAuthorizedException' || p.s === 'in' || p.s === 'loading' ? { s: 'password', error } : { ...p, error }));
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get('reader') ?? '').trim();
    if (!name) return;
    setBusy(true);
    const r = await post('/api/admin', { action: 'add', name });
    setBusy(false);
    if (!r.ok) return load();
    form.reset();
    await load({ name, code: (await r.json()).code });
  }

  async function revoke(r: Reader) {
    if (!window.confirm(`¿Revocar a ${r.name}? Sus sesiones abiertas duran hasta 12 h.`)) return;
    await post('/api/admin', { action: 'revoke', id: r.id });
    await load();
  }

  async function logout() {
    await post('/api/admin/logout');
    setStep({ s: 'password' });
  }

  const invite = (c: { name: string; code: string }) =>
    `mailto:?subject=${encodeURIComponent('Acceso privado a anferiro.me')}&body=${encodeURIComponent(`Hola ${c.name},\n\nEsta es tu clave personal para el contenido privado de anferiro.me:\n\n${c.code}\n\nNo la compartas.`)}`;

  return (
    <div data-theme={theme} className="adm">
      {/* React 19 los sube al <head>; solo se cargan en /admin. */}
      <link rel="stylesheet" href="/otsukai/tokens.css" precedence="otsukai" />
      <link rel="stylesheet" href="/otsukai/otsukai.css" precedence="otsukai" />
      <link rel="stylesheet" href="/otsukai/admin.css" precedence="otsukai" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono&family=Montserrat:wght@400;600;700&display=swap" precedence="otsukai" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=block,check_circle,content_copy,error,info,key,logout,mail,person_add,warning&display=block" precedence="otsukai" />

      <main id="main" className="adm-shell">
        <div className="adm-top">
          <a className="adm-brand" href="/">anferiro</a>
          {step.s === 'in' && (
            <button type="button" className="otk-btn otk-btn--text otk-btn--sm" onClick={logout}><Icon n="logout" /><span className="otk-btn-label">Cerrar sesión</span></button>
          )}
        </div>

        <div className="adm-stack">
          <p className="adm-eyebrow">Administración</p>
          <h1>{step.s === 'in' ? 'Lectores' : 'Ingresar'}</h1>
        </div>

        {step.s === 'loading' && <div className="otk-pl is-indeterminate" role="progressbar" aria-label="Cargando"><div className="otk-pl-bar" /></div>}

        {step.s !== 'loading' && step.s !== 'in' && step.error && <Alert kind="danger">{step.error}</Alert>}

        {step.s === 'password' && (
          <form className="otk-card otk-card--outlined adm-stack" onSubmit={(e) => auth(e, { step: 'password', password: String(new FormData(e.currentTarget).get('password')) })}>
            <Field id="email" label="Correo" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus disabled={busy} />
            <Field id="password" label="Contraseña" type="password" required autoComplete="current-password" maxLength={256} disabled={busy} />
            <Submit busy={busy}>Continuar</Submit>
          </form>
        )}

        {step.s === 'new_password' && (
          <form className="otk-card otk-card--outlined adm-stack" onSubmit={(e) => auth(e, { step: 'new_password', session: step.session, password: String(new FormData(e.currentTarget).get('new-password')) })}>
            <h2>Define tu contraseña</h2>
            <p className="adm-muted">Es tu primer ingreso: reemplaza la contraseña temporal del correo.</p>
            <Field id="new-password" label="Contraseña nueva" type="password" required minLength={14} maxLength={256} autoComplete="new-password" help="14+ caracteres, con mayúscula, minúscula, número y símbolo." autoFocus disabled={busy} />
            <Submit busy={busy}>Guardar y continuar</Submit>
          </form>
        )}

        {step.s === 'mfa_setup' && (
          <form className="otk-card otk-card--outlined adm-stack" onSubmit={(e) => auth(e, { step: 'totp_setup', session: step.session, code: String(new FormData(e.currentTarget).get('code')).trim() })}>
            <h2>Configura tu app autenticadora</h2>
            <p className="adm-muted">
              En el celular, <a href={`otpauth://totp/anferiro.me:${encodeURIComponent(email)}?secret=${step.secret}&issuer=anferiro.me`}>abre este enlace</a>, o agrega una cuenta manual en 1Password, Google Authenticator o similar con esta clave:
            </p>
            {/* ponytail: sin QR para no sumar una librería; agregarlo si se configura desde escritorio a menudo. */}
            <div className="adm-code">{step.secret}</div>
            <Field id="code" label="Código de 6 dígitos" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" autoFocus disabled={busy} />
            <Submit busy={busy}>Verificar</Submit>
          </form>
        )}

        {step.s === 'totp' && (
          <form className="otk-card otk-card--outlined adm-stack" onSubmit={(e) => auth(e, { step: 'totp', session: step.session, code: String(new FormData(e.currentTarget).get('code')).trim() })}>
            <h2>Código de verificación</h2>
            <p className="adm-muted">Escribe el código que muestra tu app autenticadora.</p>
            <Field id="code" label="Código de 6 dígitos" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" autoFocus disabled={busy} />
            <Submit busy={busy}>Ingresar</Submit>
          </form>
        )}

        {step.s === 'in' && (
          <>
            {step.created && (
              <Alert kind="warning" title={`Clave de ${step.created.name}: se muestra una sola vez`}>
                <div className="adm-stack">
                  <div className="adm-code">{step.created.code}</div>
                  <div className="adm-row">
                    <button type="button" className="otk-btn otk-btn--tonal otk-btn--sm" onClick={() => { navigator.clipboard.writeText(step.created!.code); setStep({ ...step, copied: true }); }}>
                      <Icon n="content_copy" /><span className="otk-btn-label">{step.copied ? 'Copiada' : 'Copiar'}</span>
                    </button>
                    <a className="otk-btn otk-btn--text otk-btn--sm" href={invite(step.created)}><Icon n="mail" /><span className="otk-btn-label">Enviar por correo</span></a>
                  </div>
                </div>
              </Alert>
            )}

            <form className="otk-card otk-card--outlined adm-stack" onSubmit={add}>
              <h2>Invitar</h2>
              <Field id="reader" label="Nombre del invitado" required maxLength={80} autoComplete="off" disabled={busy} help="Le das la clave por un canal seguro; sirve para todo el contenido privado." />
              <button type="submit" className="otk-btn otk-btn--filled otk-btn--md" disabled={busy}><Icon n="person_add" /><span className="otk-btn-label">{busy ? 'Creando…' : 'Crear clave'}</span></button>
            </form>

            <div className="otk-card otk-card--outlined">
              {step.readers.length === 0 ? (
                <p className="adm-muted">Aún no hay lectores.</p>
              ) : (
                <ul role="list" aria-label="Lectores" className="otk-list">
                  {step.readers.map((r, i) => (
                    <li key={r.id} className="otk-li-wrap">
                      {i > 0 && <hr className="otk-divider" />}
                      <div className="otk-li">
                        <span className="otk-icon otk-li-lead" data-filled="false" style={{ fontSize: 24 }} aria-hidden>key</span>
                        <span className="otk-li-text"><span className="otk-li-head">{r.name}</span><span className="otk-li-sup">{r.id} · {r.disabled ? 'Revocado' : 'Activo'}</span></span>
                        {!r.disabled && (
                          <button type="button" className="otk-btn otk-btn--text otk-btn--sm" onClick={() => revoke(r)}><Icon n="block" /><span className="otk-btn-label">Revocar</span></button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
