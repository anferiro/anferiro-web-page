'use client';

import { useLang } from '@/i18n/LanguageProvider';
import { Reveal } from './Reveal';

// ponytail: inline list; move to data/content.ts when there are several apps.
const apps = [{ id: 'observer', icon: '/img/apps/observer.svg', tags: ['Python', 'Next.js', 'AWS'], href: 'https://observer.anferiro.me' }];

export function Apps() {
  const { t } = useLang();
  return (
    <section id="apps" className="writing">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 className="h2">{t('nav.apps')}</h2>
          <p className="entry-excerpt">{t('apps.lead')}</p>
        </Reveal>
        <ul className="ledger">
          {apps.map((a) => (
            <li key={a.id} className="entry">
              <div className="entry-cover is-label">
                <img className="app-icon" src={a.icon} alt="" width={72} height={72} />
              </div>
              <div className="entry-main">
                <h3 className="entry-title">{a.href ? <a href={a.href} target="_blank" rel="noopener">{t(`apps.${a.id}.title`)}</a> : t(`apps.${a.id}.title`)}</h3>
                <p className="entry-excerpt">{t(`apps.${a.id}.desc`)}</p>
                <p className="entry-meta">
                  <span className="signal">{t('apps.status')}</span>
                  {a.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
