import { useEffect, useState } from 'react';
import { FIXTURES, SCENARIOS } from './data';
import type { Fixture, Lang } from './data';
import { MEASURED, QUESTIONS, RECOMMENDATION } from './meta';
import { OPTIONS, OPTION_ORDER } from './options';
import type { OptionId } from './options';
import { Phone } from './Phone';
import './ak.css';

type Theme = 'light' | 'dark';
const SCALES = ['100', '200'] as const;
type Scale = (typeof SCALES)[number];

function param<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const v = new URLSearchParams(window.location.search).get(name);
  return allowed.find((a) => a === v) ?? fallback;
}

function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
  render,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  render?: (v: T) => string;
}) {
  return (
    <div className="ak-pills" role="radiogroup" aria-label={label}>
      <span className="ak-pills-label">{label}</span>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={o === value}
          className={o === value ? 'on' : ''}
          onClick={() => onChange(o)}
        >
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  );
}

export function AkRound() {
  const [option, setOption] = useState<OptionId>(() => param('o', OPTION_ORDER, 'ak1'));
  const [fixture, setFixture] = useState<Fixture>(() => param('f', FIXTURES, 'empty'));
  const [theme, setTheme] = useState<Theme>(() => param('theme', ['light', 'dark'] as const, 'light'));
  const [scale, setScale] = useState<Scale>(() => param('text', SCALES, '100'));
  const [lang, setLang] = useState<Lang>(() => param('lang', ['de', 'en'] as const, 'de'));
  const info = OPTIONS[option];

  useEffect(() => {
    document.title = 'Snacklist · Integrations & Access · AK1–AK5';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const q = new URLSearchParams({ o: option, f: fixture, theme, text: scale, lang });
    window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
  }, [option, fixture, theme, scale, lang]);

  useEffect(() => {
    const w = window as unknown as { ak?: unknown };
    w.ak = {
      set: (s: {
        o?: OptionId;
        f?: Fixture;
        theme?: Theme;
        text?: Scale;
        lang?: Lang;
      }) => {
        if (s.o) setOption(s.o);
        if (s.f) setFixture(s.f);
        if (s.theme) setTheme(s.theme);
        if (s.text) setScale(s.text);
        if (s.lang) setLang(s.lang);
      },
    };
  }, []);

  const phones: OptionId[] = option === 'today' ? ['today'] : ['today', option];

  return (
    <div className="ak-page">
      <header className="ak-hero">
        <p className="ak-kicker">
          <a href="/">Snacklist prototype rounds</a> · Round AK · 23 December 2026
        </p>
        <h1>Integrations & Access</h1>
        <p className="ak-q">
          Peter (23 Dec 2026): use progressive disclosure. The page should mainly be about the
          connectors Snacklist already has. First show a short guide for connecting an AI assistant
          through the normal OAuth flow. Creating keys belongs under Advanced options as a fallback.
          Connecting an AI over MCP should not require creating a key. Market redesign replaces the
          old design completely — every option is Market only, no design-switch flag. K2 still
          applies: hide Create without Premium; existing keys stay visible.
        </p>
      </header>

      <div className="ak-controls">
        <Pills
          label="Option"
          value={option}
          options={OPTION_ORDER}
          onChange={setOption}
          render={(o) => OPTIONS[o].code}
        />
        <Pills
          label="Scenario"
          value={fixture}
          options={FIXTURES}
          onChange={setFixture}
          render={(f) => SCENARIOS[f].label}
        />
        <Pills
          label="Theme"
          value={theme}
          options={['light', 'dark'] as const}
          onChange={setTheme}
          render={(t) => (t === 'light' ? 'Light' : 'Dark')}
        />
        <Pills
          label="Text"
          value={scale}
          options={SCALES}
          onChange={setScale}
          render={(s) => `${s} %`}
        />
        <Pills
          label="Language"
          value={lang}
          options={['de', 'en'] as const}
          onChange={setLang}
          render={(l) => l.toUpperCase()}
        />
      </div>

      <section className="ak-option" aria-live="polite">
        <h2>
          <span className="ak-code">{info.code}</span> {info.name[lang]} <code>{info.slug}</code>
        </h2>
        <p>{info.line[lang]}</p>
        <p className="ak-tip">
          The phones are live: open Connect / Advanced, copy the MCP URL, create or revoke a key
          (Premium only), disconnect an app. Scenarios cover empty, connected, keys present, and
          free with/without an existing key. Today is always shown next to the chosen option. Page
          chrome stays English; the phone follows the language. Market (Pickle) tokens only.
        </p>
      </section>

      <div className="ak-stage">
        {phones.map((o) => (
          <div className="ak-phone-wrap" key={o}>
            <span className="ak-phone-label">
              {OPTIONS[o].code} · {OPTIONS[o].name[lang]}
            </span>
            <div
              className="ak-phone"
              data-testid={`phone-${o}`}
              style={{ ['--ts' as string]: Number(scale) / 100 }}
            >
              <Phone key={`${o}-${fixture}-${lang}`} option={o} fixture={fixture} lang={lang} />
            </div>
          </div>
        ))}
      </div>

      <section className="ak-measure">
        <h2>Measured</h2>
        <p>{MEASURED.method}</p>
        <div className="ak-table-wrap">
          <table data-testid="ak-table">
            <thead>
              <tr>
                {MEASURED.columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MEASURED.rows.map((r) => (
                <tr key={r[0]} className={r[0] === info.code ? 'ak-tr-on' : ''}>
                  {r.map((cell, i) => (
                    <td key={i}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {MEASURED.notes.map((n) => (
          <p key={n} className="ak-fnote">
            {n}
          </p>
        ))}
      </section>

      <section className="ak-rec">
        <h2>Recommendation</h2>
        {RECOMMENDATION[lang].map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>

      <section className="ak-questions">
        <h2>Open questions</h2>
        <ol>
          {QUESTIONS.map((q) => (
            <li key={q.id}>
              <b>{q.id}</b> {q[lang]} <span className="ak-default">[{q.default[lang]}]</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
