'use client';

import { privateArticles, topicKey } from '@/data/content';
import { useLang } from '@/i18n/LanguageProvider';
import { Reveal } from './Reveal';

export function PrivateArticles() {
  const { t, lang } = useLang();
  if (privateArticles.length === 0) return null;
  const fmt = new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' });

  return (
    <section id="private" className="writing">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 className="h2">{t('private.heading')}</h2>
          <p className="entry-excerpt">{t('private.lead')}</p>
        </Reveal>
        <ul className="ledger">
          {privateArticles.map((a) => (
            <li key={a.slug} className="entry">
              <div className="entry-cover is-label">
                <span className="entry-label" aria-hidden>🔒</span>
              </div>
              <div className="entry-main">
                <h3 className="entry-title">
                  <a href={`/private/${a.slug}`}>{t(a.title)}</a>
                </h3>
                <p className="entry-excerpt">{t(a.overview)}</p>
                <p className="entry-meta">
                  <span className="signal">{t('private.badge')}</span>
                  <time dateTime={a.date}>{fmt.format(new Date(a.date))}</time>
                  <span className="tag">{t(topicKey[a.topic])}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
