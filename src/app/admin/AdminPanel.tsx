'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

// Se inyectan en el build desde las salidas de Terraform (admin_cognito).
const DOMAIN = process.env.NEXT_PUBLIC_ADMIN_DOMAIN ?? '';
const CLIENT_ID = process.env.NEXT_PUBLIC_ADMIN_CLIENT_ID ?? '';
const REDIRECT = typeof location === 'undefined' ? '' : `${location.origin}/admin`;

type Reader = { id: string; name: string; disabled: boolean };
type View = { s: 'loading' } | { s: 'out'; error?: string } | { s: 'in'; readers: Reader[]; created?: { name: string; code: string } };

const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

async function signIn() {
  const verifier = random();
  const state = random();
  sessionStorage.setItem('pkce', JSON.stringify({ verifier, state }));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const q = new URLSearchParams({ response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: 'openid email', state, code_challenge: challenge, code_challenge_method: 'S256' });
  location.assign(`${DOMAIN}/oauth2/authorize?${q}`);
}

const post = (path: string, body: unknown = {}) =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });

export function AdminPanel() {
  const [view, setView] = useState<View>({ s: 'loading' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (created?: { name: string; code: string }) => {
    const r = await post('/api/admin', { action: 'list' });
    if (r.status === 401) return setView({ s: 'out' });
    if (!r.ok) return setView({ s: 'out', error: `Error ${r.status}` });
    setView({ s: 'in', readers: await r.json(), created });
  }, []);

  useEffect(() => {
    (async () => {
      const q = new URLSearchParams(location.search);
      const code = q.get('code');
      if (code) {
        const saved = JSON.parse(sessionStorage.getItem('pkce') ?? '{}');
        sessionStorage.removeItem('pkce');
        history.replaceState(null, '', '/admin');
        if (!saved.verifier || q.get('state') !== saved.state) return setView({ s: 'out', error: 'Sesión inválida, vuelve a ingresar.' });
        const r = await post('/api/admin/session', { code, verifier: saved.verifier });
        if (r.status !== 204) return setView({ s: 'out', error: 'No se pudo iniciar sesión.' });
      }
      await load();
    })();
  }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get('name') ?? '').trim();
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
    location.assign(`${DOMAIN}/logout?${new URLSearchParams({ client_id: CLIENT_ID, logout_uri: REDIRECT })}`);
  }

  const invite = (c: { name: string; code: string }) =>
    `mailto:?subject=${encodeURIComponent('Acceso a la zona privada de anferiro.me')}&body=${encodeURIComponent(`Hola ${c.name},\n\nEntra en https://anferiro.me/#private y usa esta clave:\n\n${c.code}\n\nEs personal; no la compartas.`)}`;

  return (
    <main id="main" className="ul-side" style={{ minHeight: '100vh' }}>
      <div className="ul-top"><a className="ul-wordmark" href="/">anferiro</a></div>
      <div className="ul-main">
        <div className="ul-form" style={{ width: 'min(640px, 100%)' }}>
          <div className="ul-hd">
            <p className="ul-eyebrow">admin</p>
            <h1>Zona privada</h1>
            <p className="ul-lead">Invita lectores y revoca su acceso.</p>
          </div>

          {view.s === 'loading' && <p className="ul-lead" role="status">Cargando…</p>}

          {view.s === 'out' && (
            <>
              {view.error && <div className="ul-alert" role="alert"><div><b>{view.error}</b></div></div>}
              <button className="ul-btn primary" type="button" onClick={signIn}>Ingresar como administrador</button>
            </>
          )}

          {view.s === 'in' && (
            <>
              {view.created && (
                <div className="ul-alert warn" role="status">
                  <div>
                    <b>Clave de {view.created.name}: se muestra una sola vez</b>
                    <code style={{ wordBreak: 'break-all', userSelect: 'all' }}>{view.created.code}</code>
                    <span>
                      <button className="ul-lnk" type="button" onClick={() => navigator.clipboard.writeText(view.created!.code)}>Copiar</button>{' · '}
                      <a href={invite(view.created)}>Enviar invitación por correo</a>
                    </span>
                  </div>
                </div>
              )}

              <form className="ul-fields" onSubmit={add}>
                <label className="ul-label" htmlFor="name">Nombre del invitado</label>
                <div className="ul-input"><input id="name" name="name" required maxLength={80} autoComplete="off" disabled={busy} /></div>
                <button className="ul-btn primary" type="submit" disabled={busy}>{busy ? 'Creando…' : 'Crear clave'}</button>
              </form>

              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th align="left">Lector</th><th align="left">Id</th><th align="left">Estado</th><th /></tr></thead>
                <tbody>
                  {view.readers.map((r) => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td><code>{r.id}</code></td>
                      <td>{r.disabled ? 'Revocado' : 'Activo'}</td>
                      <td align="right">{!r.disabled && <button className="ul-lnk" type="button" onClick={() => revoke(r)}>Revocar</button>}</td>
                    </tr>
                  ))}
                  {view.readers.length === 0 && <tr><td colSpan={4}>Aún no hay lectores.</td></tr>}
                </tbody>
              </table>

              <button className="ul-btn" type="button" onClick={logout}>Cerrar sesión</button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
