'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useLang } from '@/i18n/LanguageProvider';

type State = { s: 'start' } | { s: 'waiting' } | { s: 'error' } | { s: 'locked'; until: number } | { s: 'success' };

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const icons: Record<string, ReactNode> = {
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M14 9l2 2" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  alert: <><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17h.01" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  shield: <><path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
};
const Icon = ({ n }: { n: string }) => (
  <span className="i" aria-hidden>
    <svg viewBox="0 0 24 24" {...P}>{icons[n]}</svg>
  </span>
);

const LOCK_SECONDS = 15 * 60;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function Locked({ until, onDone }: { until: number; onDone: () => void }) {
  const { t } = useLang();
  const [left, setLeft] = useState(() => Math.max(0, Math.round((until - Date.now()) / 1000)));
  useEffect(() => {
    const id = setInterval(() => {
      const l = Math.max(0, Math.round((until - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) onDone();
    }, 1000);
    return () => clearInterval(id);
  }, [until, onDone]);
  const C = 2 * Math.PI * 40;
  return (
    <>
      <div className="ul-clock">
        <div className="ul-dial" aria-hidden>
          <svg viewBox="0 0 88 88"><circle className="bg" cx="44" cy="44" r="40" /><circle className="fg" cx="44" cy="44" r="40" strokeDasharray={C} strokeDashoffset={C * (1 - left / LOCK_SECONDS)} /></svg>
          <span className="ic"><Icon n="clock" /></span>
        </div>
        <div>
          <div className="t" role="timer" aria-live="off">{mmss(left)}</div>
          <small>{t('unlock.lockedHint')}</small>
        </div>
      </div>
      <div className="ul-alert warn" role="alert">
        <Icon n="shield" />
        <div><b>{t('unlock.lockedTitle')}</b><span>{t('unlock.lockedBody')}</span></div>
      </div>
    </>
  );
}

export function UnlockForm() {
  const { t, lang, toggle } = useLang();
  const [state, setState] = useState<State>({ s: 'start' });
  const [show, setShow] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.s === 'error') input.current?.focus();
  }, [state.s]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = input.current?.value ?? '';
    setState({ s: 'waiting' });
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
        credentials: 'same-origin',
      });
      if (r.status === 204) {
        setState({ s: 'success' });
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        // La URL sigue siendo /private/<slug>: recargar trae el artículo. Sin destino, ir a la sección.
        setTimeout(() => (location.pathname.startsWith('/private/') ? location.reload() : location.assign('/#private')), reduce ? 0 : 1600);
        return;
      }
      if (r.status === 429) {
        const secs = Number(r.headers.get('retry-after')) || LOCK_SECONDS;
        setState({ s: 'locked', until: Date.now() + secs * 1000 });
        return;
      }
      setState({ s: 'error' });
    } catch {
      setState({ s: 'error' });
    }
  }

  const busy = state.s === 'waiting';
  const showForm = state.s === 'start' || state.s === 'error' || state.s === 'waiting';

  return (
    <div className="ul">
      <aside className="ul-brand" aria-hidden>
        <a className="ul-wordmark" href="/" tabIndex={-1}>anferiro</a>
        <div className="ul-pitch">
          <h2>{t('unlock.pitch')} <em>{t('unlock.pitchEm')}</em></h2>
          <p>{t('unlock.pitchBody')}</p>
        </div>
        <div className="ul-meta">
          <span><Icon n="mail" />{t('unlock.metaInvite')}</span>
          <span><Icon n="key" />{t('unlock.metaKey')}</span>
          <span><Icon n="clock" />{t('unlock.metaSession')}</span>
        </div>
      </aside>

      <main id="main" className="ul-side">
        <div className="ul-top">
          <a className="ul-wordmark" href="/">anferiro</a>
          <button className="ul-lang" type="button" onClick={toggle} title="Cambiar idioma / Switch language">{lang === 'en' ? 'ES' : 'EN'}</button>
          <ThemeToggle />
        </div>

        <div className="ul-main">
          <div className="ul-form" aria-live="polite">
            {state.s === 'success' ? (
              <div className="ul-done" role="status">
                <div className="ul-check"><svg viewBox="0 0 24 24" {...P}>{icons.check}</svg></div>
                <div className="ul-hd">
                  <p className="ul-eyebrow">{t('unlock.successEyebrow')}</p>
                  <h1>{t('unlock.successTitle')}</h1>
                  <p className="ul-lead">{t('unlock.successLead')}</p>
                </div>
                <div className="ul-bar"><span /></div>
              </div>
            ) : (
              <>
                <div className="ul-hd">
                  <p className="ul-eyebrow">{t(state.s === 'locked' ? 'unlock.lockedEyebrow' : 'unlock.eyebrow')}</p>
                  <h1>{t('unlock.title')}</h1>
                  <p className="ul-lead">{t('unlock.lead')}</p>
                </div>

                {state.s === 'error' && (
                  <div className="ul-alert" role="alert">
                    <Icon n="alert" />
                    <div><b>{t('unlock.wrong')}</b><span>{t('unlock.wrongBody')}</span></div>
                  </div>
                )}

                {state.s === 'locked' && <Locked until={state.until} onDone={() => setState({ s: 'start' })} />}

                {showForm && (
                  <form className="ul-fields" onSubmit={submit}>
                    <label className="ul-label" htmlFor="ul-code">{t('unlock.label')}</label>
                    <div className={`ul-input${state.s === 'error' ? ' bad' : ''}`}>
                      <Icon n="key" />
                      <input
                        ref={input}
                        id="ul-code"
                        name="code"
                        type={show ? 'text' : 'password'}
                        required
                        maxLength={200}
                        autoComplete="current-password"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        autoFocus
                        disabled={busy}
                        placeholder="a1b2c3d4.••••••••"
                        aria-invalid={state.s === 'error'}
                      />
                      <button type="button" className="ul-eye" onClick={() => setShow((v) => !v)} aria-label={t(show ? 'unlock.hide' : 'unlock.show')} aria-pressed={show}>
                        <Icon n={show ? 'eyeOff' : 'eye'} />
                      </button>
                    </div>
                    <button className="ul-btn primary" type="submit" disabled={busy}>
                      {busy ? (
                        <span role="status" className="ul-spin-wrap"><span className="ul-spin" aria-hidden />{t('unlock.busy')}</span>
                      ) : (
                        <>{t('unlock.submit')}<Icon n="arrow" /></>
                      )}
                    </button>
                  </form>
                )}

                <div className="ul-alt">
                  <p className="ul-or">{t('unlock.noKey')}</p>
                  <a className="ul-lnk" href="/#contact">
                    <Icon n="mail" />
                    <span className="tx"><b>{t('unlock.request')}</b><small>{t('unlock.requestBody')}</small></span>
                    <Icon n="arrow" />
                  </a>
                </div>
              </>
            )}
          </div>
        </div>

        <footer className="ul-foot">
          <span className="sec"><Icon n="lock" />{t('unlock.secure')}</span>
          <span className="sp" />
          <a href="/#private">{t('unlock.back')}</a>
        </footer>
      </main>
    </div>
  );
}
