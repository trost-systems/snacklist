import { useEffect, useReducer } from 'react';
import type { ReactNode } from 'react';
import {
  API_URL,
  COPY,
  HOUSEHOLD,
  MCP_URL,
  SCENARIOS,
} from './data';
import type { AccessKey, AppConn, Fixture, Lang } from './data';
import { AkIcon } from './icons';
import {
  canCreate,
  initialState,
  reduce,
  showPremiumCard,
} from './model';
import type { State } from './model';
import { OPTIONS } from './options';
import type { OptionId } from './options';

type C = (typeof COPY)[Lang];

function StatusBar() {
  return (
    <div className="ak-status" aria-hidden="true">
      <span>9:41</span>
      <span className="ak-status-icons">
        <span className="ak-status-signal" />
        <span className="ak-status-battery" />
      </span>
    </div>
  );
}

function AppBar({ c, onBack }: { c: C; onBack?: () => void }) {
  return (
    <header className="ak-appbar">
      <button type="button" className="ak-icon-btn" aria-label={c.back} onClick={onBack}>
        <AkIcon name="back" />
      </button>
      <h1 className="ak-appbar-title" data-text>
        {c.title}
      </h1>
      <span className="ak-appbar-spacer" />
    </header>
  );
}

function Tabs({ c }: { c: C }) {
  return (
    <nav className="ak-tabs" aria-label="Tabs">
      <button type="button" className="ak-tab">
        <AkIcon name="list" />
        <span data-text>{c.list}</span>
      </button>
      <button type="button" className="ak-tab on" aria-current="page">
        <AkIcon name="more" />
        <span data-text>{c.more}</span>
      </button>
    </nav>
  );
}

function SectionTitle({
  children,
  badge,
}: {
  children: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="ak-section-title">
      <h2 data-text>{children}</h2>
      {badge}
    </div>
  );
}

function PrimaryButton({
  label,
  onClick,
  testId,
}: {
  label: string;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button type="button" className="ak-btn" data-ak-action={testId ?? 'primary'} onClick={onClick}>
      <span data-text>{label}</span>
    </button>
  );
}

function ActionButton({
  label,
  onClick,
  testId,
  icon,
}: {
  label: string;
  onClick: () => void;
  testId?: string;
  icon?: string;
}) {
  return (
    <button
      type="button"
      className="ak-action"
      data-ak-action={testId ?? 'action'}
      onClick={onClick}
    >
      {icon ? <AkIcon name={icon} /> : null}
      <span data-text>{label}</span>
    </button>
  );
}

function MenuRow({
  label,
  detail,
  end,
  onClick,
  action,
  testId,
  chevron,
}: {
  label: string;
  detail?: string | null;
  end?: ReactNode;
  onClick?: () => void;
  action?: ReactNode;
  testId?: string;
  chevron?: boolean;
}) {
  const body = (
    <>
      <span className="ak-row-text">
        <span className="ak-row-label" data-text>
          {label}
        </span>
        {detail ? (
          <span className="ak-row-detail" data-text>
            {detail}
          </span>
        ) : null}
      </span>
      {end}
      {chevron ? <AkIcon name="chevron" className="ak-row-chevron" /> : null}
    </>
  );
  return (
    <div className="ak-menu-row" data-ak-row={testId}>
      {onClick ? (
        <button type="button" className="ak-menu-main" onClick={onClick}>
          {body}
        </button>
      ) : (
        <div className="ak-menu-main static">{body}</div>
      )}
      {action}
    </div>
  );
}

function PremiumCard({ c, onBuy }: { c: C; onBuy: () => void }) {
  return (
    <div className="ak-premium" data-ak="premium">
      <p className="ak-premium-title" data-text>
        {c.premiumTitle}
      </p>
      <p className="ak-premium-body" data-text>
        {c.premiumBody}
      </p>
      <PrimaryButton label={c.premiumBuy} onClick={onBuy} testId="buy-premium" />
    </div>
  );
}

function AppRows({
  apps,
  lang,
  c,
  paused,
  onDisc,
  onReview,
}: {
  apps: AppConn[];
  lang: Lang;
  c: C;
  paused: boolean;
  onDisc: (id: string) => void;
  onReview: (id: string) => void;
}) {
  if (apps.length === 0) {
    return (
      <p className="ak-empty" data-text data-ak="no-apps">
        {c.noConnected}
      </p>
    );
  }
  return (
    <div className="ak-apps">
      {apps.map((app, i) => (
        <div key={app.id}>
          {i > 0 ? <div className="ak-divider" /> : null}
          <MenuRow
            testId={`app-${app.id}`}
            label={app.name[lang]}
            detail={[
              app.detail[lang],
              paused && !app.alexa ? c.paused : null,
            ]
              .filter(Boolean)
              .join('\n')}
            chevron
            onClick={() => onReview(app.id)}
            action={
              <button
                type="button"
                className="ak-icon-btn quiet"
                aria-label={`${c.disconnect} ${app.name[lang]}`}
                data-ak-action={`disc-${app.id}`}
                onClick={() => onDisc(app.id)}
              >
                <AkIcon name="unlink" />
              </button>
            }
          />
        </div>
      ))}
    </div>
  );
}

function SiriBlock({ c }: { c: C }) {
  return (
    <div className="ak-siri" data-ak="siri">
      <SectionTitle>{c.siri}</SectionTitle>
      <div className="ak-card">
        <p data-text>{c.siriHint}</p>
        <button type="button" className="ak-text-btn" data-ak-action="siri-phrases">
          <span data-text>{c.siriPhrases}</span>
        </button>
      </div>
    </div>
  );
}

function UrlRow({
  url,
  body,
  onCopy,
  copied,
  c,
  testId,
}: {
  url: string;
  body: string;
  onCopy: () => void;
  copied: boolean;
  c: C;
  testId: string;
}) {
  return (
    <MenuRow
      testId={testId}
      label={url}
      detail={copied ? c.copied : body}
      action={
        <button
          type="button"
          className="ak-icon-btn quiet"
          aria-label={c.copyUrl}
          data-ak-action={`copy-${testId}`}
          onClick={onCopy}
        >
          <AkIcon name="copy" />
        </button>
      }
    />
  );
}

function KeyRows({
  keys,
  kind,
  lang,
  c,
  paused,
  empty,
  onRevoke,
}: {
  keys: AccessKey[];
  kind: 'pat' | 'api';
  lang: Lang;
  c: C;
  paused: boolean;
  empty: string;
  onRevoke: (id: string) => void;
}) {
  const list = keys.filter((k) => k.kind === kind);
  if (list.length === 0) {
    return (
      <p className="ak-empty soft" data-text>
        {empty}
      </p>
    );
  }
  return (
    <>
      {list.map((key) => (
        <MenuRow
          key={key.id}
          testId={`key-${key.id}`}
          label={key.name[lang]}
          detail={[
            c.hint(key.hint),
            key.scopes?.[lang],
            c.created,
            c.never,
            paused ? c.paused : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          action={
            <button
              type="button"
              className="ak-icon-btn quiet"
              aria-label={`${c.revoke} ${key.name[lang]}`}
              data-ak-action={`revoke-${key.id}`}
              onClick={() => onRevoke(key.id)}
            >
              <AkIcon name="key" />
            </button>
          }
        />
      ))}
    </>
  );
}

/** Keys + MCP/API blocks shared by Advanced surfaces. K2 gates create. */
function KeysPanel({
  state,
  lang,
  c,
  showAddress,
  onCopy,
  onCreate,
  onRevoke,
}: {
  state: State;
  lang: Lang;
  c: C;
  showAddress: boolean;
  onCopy: () => void;
  onCreate: (kind: 'pat' | 'api') => void;
  onRevoke: (id: string) => void;
}) {
  const paused = !state.premium;
  const create = canCreate(state);
  return (
    <div className="ak-keys" data-ak="keys">
      {showAddress ? (
        <>
          <SectionTitle>{c.mcp}</SectionTitle>
          <p className="ak-household" data-text>
            {c.household(HOUSEHOLD[lang])}
          </p>
          <UrlRow
            url={MCP_URL}
            body={c.mcpBody}
            onCopy={onCopy}
            copied={state.copied}
            c={c}
            testId="mcp-url"
          />
        </>
      ) : null}
      <KeyRows
        keys={state.keys}
        kind="pat"
        lang={lang}
        c={c}
        paused={paused}
        empty={c.noPat}
        onRevoke={onRevoke}
      />
      {create ? (
        <ActionButton
          label={c.createPat}
          icon="add"
          testId="create-pat"
          onClick={() => onCreate('pat')}
        />
      ) : null}
      <SectionTitle>{c.api}</SectionTitle>
      <UrlRow
        url={API_URL}
        body={c.apiBody}
        onCopy={onCopy}
        copied={state.copied}
        c={c}
        testId="api-url"
      />
      <button type="button" className="ak-text-btn" data-ak-action="api-docs">
        <span data-text>{c.apiDocs}</span>
      </button>
      <KeyRows
        keys={state.keys}
        kind="api"
        lang={lang}
        c={c}
        paused={paused}
        empty={c.noApi}
        onRevoke={onRevoke}
      />
      {create ? (
        <ActionButton
          label={c.createApi}
          icon="add"
          testId="create-api"
          onClick={() => onCreate('api')}
        />
      ) : (
        <p className="ak-k2" data-text data-ak="k2">
          {c.k2Note}
        </p>
      )}
    </div>
  );
}

function GuideSteps({ c }: { c: C }) {
  const steps = [
    [c.step1t, c.step1b],
    [c.step2t, c.step2b],
    [c.step3t, c.step3b],
  ] as const;
  return (
    <ol className="ak-steps" data-ak="oauth-guide">
      {steps.map(([title, body], i) => (
        <li key={title}>
          <span className="ak-step-num" aria-hidden="true">
            {i + 1}
          </span>
          <span className="ak-step-copy">
            <span className="ak-step-title" data-text>
              {title}
            </span>
            <span className="ak-step-body" data-text>
              {body}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function ConnectorCards({
  state,
  lang,
  c,
  onConnect,
  onManage,
  onSiri,
}: {
  state: State;
  lang: Lang;
  c: C;
  onConnect: (app: AppConn) => void;
  onManage: (id: string) => void;
  onSiri: () => void;
}) {
  const cards: {
    id: string;
    name: string;
    body: string;
    connected?: AppConn;
    action: () => void;
  }[] = [
    {
      id: 'chatgpt',
      name: c.chatgpt,
      body: lang === 'de' ? 'Über das Verzeichnis, mit Anmeldung' : 'Via directory, with sign-in',
      connected: state.apps.find((a) => a.id === 'chatgpt'),
      action: () =>
        onConnect({
          id: 'chatgpt',
          name: { en: 'ChatGPT', de: 'ChatGPT' },
          detail: {
            en: 'All current and future lists',
            de: 'Alle jetzigen und künftigen Listen',
          },
        }),
    },
    {
      id: 'claude',
      name: c.claude,
      body: lang === 'de' ? 'Über das Verzeichnis, mit Anmeldung' : 'Via directory, with sign-in',
      connected: state.apps.find((a) => a.id === 'claude'),
      action: () =>
        onConnect({
          id: 'claude',
          name: { en: 'Claude', de: 'Claude' },
          detail: {
            en: 'Groceries',
            de: 'Einkauf',
          },
        }),
    },
    {
      id: 'other',
      name: c.otherMcp,
      body: c.otherMcpBody,
      action: () => onConnect({
        id: 'other',
        name: { en: 'Other MCP client', de: 'Anderer MCP-Client' },
        detail: {
          en: 'All current and future lists',
          de: 'Alle jetzigen und künftigen Listen',
        },
      }),
    },
    {
      id: 'siri',
      name: c.siri,
      body: c.siriHint,
      action: onSiri,
    },
    {
      id: 'alexa',
      name: c.alexa,
      body: lang === 'de' ? 'Kostenlos, Konto verknüpfen' : 'Free, link account',
      connected: state.apps.find((a) => a.id === 'alexa'),
      action: () =>
        onConnect({
          id: 'alexa',
          name: { en: 'Amazon Alexa', de: 'Amazon Alexa' },
          detail: {
            en: 'All current and future lists',
            de: 'Alle jetzigen und künftigen Listen',
          },
          alexa: true,
        }),
    },
  ];
  return (
    <div className="ak-cards" data-ak="connectors">
      {cards.map((card) => (
        <div key={card.id} className="ak-card connector" data-ak-card={card.id}>
          <div className="ak-card-head">
            <AkIcon name={card.id === 'siri' ? 'mic' : 'bot'} />
            <div>
              <p className="ak-card-title" data-text>
                {card.name}
              </p>
              <p className="ak-card-body" data-text>
                {card.connected
                  ? card.connected.detail[lang]
                  : card.body}
              </p>
            </div>
          </div>
          {card.connected ? (
            <ActionButton
              label={c.manage}
              testId={`manage-${card.id}`}
              onClick={() => onManage(card.connected!.id)}
            />
          ) : (
            <ActionButton
              label={c.connect}
              icon="link"
              testId={`connect-${card.id}`}
              onClick={card.action}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function AdvancedToggle({
  c,
  open,
  onToggle,
  hint,
}: {
  c: C;
  open: boolean;
  onToggle: () => void;
  hint?: string | null;
}) {
  return (
    <MenuRow
      testId="advanced"
      label={c.advanced}
      detail={hint ?? c.advancedHint}
      end={<AkIcon name={open ? 'collapse' : 'expand'} />}
      onClick={onToggle}
    />
  );
}

function Body({
  option,
  state,
  lang,
  c,
  dispatch,
}: {
  option: OptionId;
  state: State;
  lang: Lang;
  c: C;
  dispatch: (a: Parameters<typeof reduce>[1]) => void;
}) {
  const empty = state.apps.length === 0;
  const paused = !state.premium;
  const locked = showPremiumCard(state);
  const openSetup = () => dispatch({ type: 'openSetup' });
  const toggleAdv = () => dispatch({ type: 'toggleAdvanced' });
  const copy = () => dispatch({ type: 'copied' });
  const create = (kind: 'pat' | 'api') =>
    dispatch({ type: 'create', kind, notice: 'key' });
  const revoke = (id: string) => dispatch({ type: 'askRevoke', id });
  const disc = (id: string) => dispatch({ type: 'askDisc', id });

  const appsBlock = (
    <>
      <SectionTitle
        badge={
          <button
            type="button"
            className="ak-icon-btn quiet"
            aria-label={c.refresh}
            data-ak-action="refresh"
          >
            <AkIcon name="refresh" />
          </button>
        }
      >
        {c.connected}
      </SectionTitle>
      <AppRows
        apps={state.apps}
        lang={lang}
        c={c}
        paused={paused}
        onDisc={disc}
        onReview={() => undefined}
      />
    </>
  );

  const setupCta =
    state.premium &&
    (empty ? (
      <div className="ak-cta">
        <PrimaryButton label={c.setup} onClick={openSetup} testId="setup" />
      </div>
    ) : (
      <div className="ak-cta">
        <ActionButton
          label={c.another}
          icon="link"
          testId="setup"
          onClick={openSetup}
        />
      </div>
    ));

  const keys = (
    <KeysPanel
      state={state}
      lang={lang}
      c={c}
      showAddress
      onCopy={copy}
      onCreate={create}
      onRevoke={revoke}
    />
  );

  if (option === 'ak5') {
    return (
      <>
        {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
        {appsBlock}
        {state.premium ? (
          <div className="ak-cta">
            <PrimaryButton
              label={empty ? c.setup : c.another}
              onClick={openSetup}
              testId="setup"
            />
          </div>
        ) : null}
        <SiriBlock c={c} />
        <button
          type="button"
          className="ak-link-adv"
          data-ak-action="advanced-link"
          onClick={toggleAdv}
        >
          <span data-text>{c.advancedLink}</span>
        </button>
        {state.advanced ? keys : null}
      </>
    );
  }

  if (option === 'ak4') {
    return (
      <>
        {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
        <SectionTitle>{c.jobsTitle}</SectionTitle>
        <div className="ak-jobs" data-ak="jobs">
          {[
            [c.jobChatgpt, () => dispatch({
              type: 'connect',
              name: {
                id: 'chatgpt',
                name: { en: 'ChatGPT', de: 'ChatGPT' },
                detail: { en: 'Groceries', de: 'Einkauf' },
              },
            })],
            [c.jobClaude, () => dispatch({
              type: 'connect',
              name: {
                id: 'claude',
                name: { en: 'Claude', de: 'Claude' },
                detail: { en: 'Groceries', de: 'Einkauf' },
              },
            })],
            [c.jobSiri, () => undefined],
            [c.jobCode, toggleAdv],
          ].map(([label, fn]) => (
            <MenuRow
              key={label as string}
              testId="job"
              label={label as string}
              chevron
              onClick={fn as () => void}
            />
          ))}
        </div>
        {!empty ? (
          <>
            <SectionTitle>{c.already}</SectionTitle>
            <AppRows
              apps={state.apps}
              lang={lang}
              c={c}
              paused={paused}
              onDisc={disc}
              onReview={() => undefined}
            />
          </>
        ) : null}
        <SiriBlock c={c} />
        {state.advanced ? (
          <>
            <div className="ak-divider wide" />
            {keys}
          </>
        ) : null}
      </>
    );
  }

  if (option === 'ak2') {
    return (
      <>
        {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
        <SectionTitle>{c.connectors}</SectionTitle>
        <p className="ak-lede" data-text data-ak="no-key">
          {c.guideNoKey}
        </p>
        <ConnectorCards
          state={state}
          lang={lang}
          c={c}
          onConnect={(app) => dispatch({ type: 'connect', name: app })}
          onManage={() => undefined}
          onSiri={() => undefined}
        />
        <div className="ak-divider wide" />
        <AdvancedToggle c={c} open={state.advanced} onToggle={toggleAdv} />
        {state.advanced ? keys : null}
      </>
    );
  }

  if (option === 'ak1') {
    return (
      <>
        {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
        <SectionTitle>{c.guideTitle}</SectionTitle>
        <p className="ak-lede accent" data-text data-ak="no-key">
          {c.guideNoKey}
        </p>
        <GuideSteps c={c} />
        {state.premium ? (
          <div className="ak-cta">
            <PrimaryButton label={c.startSetup} onClick={openSetup} testId="setup" />
          </div>
        ) : null}
        {appsBlock}
        <SiriBlock c={c} />
        <div className="ak-divider wide" />
        <AdvancedToggle c={c} open={state.advanced} onToggle={toggleAdv} />
        {state.advanced ? keys : null}
      </>
    );
  }

  if (option === 'ak3') {
    return (
      <>
        {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
        {appsBlock}
        {setupCta}
        <SiriBlock c={c} />
        <div className="ak-divider wide" />
        <AdvancedToggle
          c={c}
          open={state.advanced}
          onToggle={toggleAdv}
          hint={c.advancedHint}
        />
        {state.advanced ? (
          <div className="ak-layers" data-ak="layers">
            <MenuRow
              testId="address-layer"
              label={c.addressLayer}
              detail={c.addressLayerHint}
              end={<AkIcon name={state.addressOpen ? 'collapse' : 'expand'} />}
              onClick={() => dispatch({ type: 'toggleAddress' })}
            />
            {state.addressOpen ? (
              <div className="ak-layer-body">
                <UrlRow
                  url={MCP_URL}
                  body={c.mcpBody}
                  onCopy={copy}
                  copied={state.copied}
                  c={c}
                  testId="mcp-url"
                />
              </div>
            ) : null}
            <MenuRow
              testId="keys-layer"
              label={c.keysLayer}
              detail={c.keysLayerHint}
              end={<AkIcon name={state.keysOpen ? 'collapse' : 'expand'} />}
              onClick={() => dispatch({ type: 'toggleKeys' })}
            />
            {state.keysOpen ? (
              <div className="ak-layer-body">
                <KeysPanel
                  state={state}
                  lang={lang}
                  c={c}
                  showAddress={false}
                  onCopy={copy}
                  onCreate={create}
                  onRevoke={revoke}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </>
    );
  }

  // Today
  return (
    <>
      {locked ? <PremiumCard c={c} onBuy={openSetup} /> : null}
      {appsBlock}
      {setupCta}
      <SiriBlock c={c} />
      <div className="ak-divider wide" />
      {state.keys.length > 0 ? (
        <>
          <SectionTitle>{c.advanced}</SectionTitle>
          {keys}
        </>
      ) : (
        <>
          <AdvancedToggle c={c} open={state.advanced} onToggle={toggleAdv} />
          {state.advanced ? keys : null}
        </>
      )}
    </>
  );
}

function Sheet({
  state,
  lang,
  c,
  dispatch,
}: {
  state: State;
  lang: Lang;
  c: C;
  dispatch: (a: Parameters<typeof reduce>[1]) => void;
}) {
  if (!state.sheet) return null;
  const close = () => dispatch({ type: 'closeSheet' });

  if (state.sheet === 'setup' || state.sheet === 'manual') {
    const manual = state.sheet === 'manual';
    return (
      <div className="ak-sheet" data-ak="setup-sheet" role="dialog" aria-modal="true">
        <div className="ak-sheet-bar">
          <button type="button" className="ak-icon-btn" aria-label={c.back} onClick={close}>
            <AkIcon name="back" />
          </button>
          <h2 data-text>{manual ? COPY[lang].step1t : c.setup}</h2>
        </div>
        <div className="ak-sheet-body">
          {!manual ? (
            <>
              <p className="ak-badge" data-text>
                {c.guideNoKey}
              </p>
              <GuideSteps c={c} />
              <PrimaryButton
                label={`${c.connect} ChatGPT`}
                testId="open-chatgpt"
                onClick={() =>
                  dispatch({
                    type: 'connect',
                    name: {
                      id: 'chatgpt',
                      name: { en: 'ChatGPT', de: 'ChatGPT' },
                      detail: {
                        en: 'All current and future lists',
                        de: 'Alle jetzigen und künftigen Listen',
                      },
                    },
                  })
                }
              />
              <button
                type="button"
                className="ak-text-btn center"
                data-ak-action="other-assistant"
                onClick={() => dispatch({ type: 'openManual' })}
              >
                <span data-text>
                  {lang === 'de' ? 'Ich nutze einen anderen Assistenten' : 'I use another assistant'}
                </span>
              </button>
            </>
          ) : (
            <>
              <p data-text>
                {lang === 'de'
                  ? 'Finde Snacklist im Verzeichnis deiner KI-App, dann verbinden und anmelden. Für einen eigenen MCP-Server diese Adresse:'
                  : 'Find Snacklist in your AI app’s directory, then connect and sign in. For a custom MCP server, use this address:'}
              </p>
              <div className="ak-url-box" data-text>
                {MCP_URL}
              </div>
              <PrimaryButton
                label={c.copyUrl}
                testId="copy-manual"
                onClick={() => dispatch({ type: 'copied' })}
              />
              <p className="ak-fnote" data-text>
                {c.guideNoKey}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (state.sheet.kind === 'confirmDisc' || state.sheet.kind === 'confirmRevoke') {
    const disc = state.sheet.kind === 'confirmDisc';
    const id = state.sheet.id;
    return (
      <div className="ak-modal" role="dialog" aria-modal="true" data-ak="confirm">
        <div className="ak-modal-card">
          <p className="ak-modal-title" data-text>
            {disc ? c.confirmDisc : c.confirmRevoke}
          </p>
          <div className="ak-modal-actions">
            <button type="button" className="ak-text-btn" onClick={close}>
              <span data-text>{c.cancel}</span>
            </button>
            <PrimaryButton
              label={disc ? c.disconnect : c.revoke}
              testId="confirm"
              onClick={() =>
                dispatch(disc ? { type: 'disc', id } : { type: 'revoke', id })
              }
            />
          </div>
        </div>
      </div>
    );
  }

  if (state.sheet.kind === 'newKey') {
    return (
      <div className="ak-modal" role="dialog" aria-modal="true" data-ak="new-key">
        <div className="ak-modal-card">
          <p className="ak-modal-title" data-text>
            {state.sheet.kindKey === 'api' ? c.createApi : c.createPat}
          </p>
          <p className="ak-fnote" data-text>
            sk_live_demo_9e2c… (shown once)
          </p>
          <PrimaryButton label={c.done} onClick={close} testId="done-key" />
        </div>
      </div>
    );
  }

  return null;
}

function noticeText(c: C, notice: string | null): string | null {
  if (!notice) return null;
  if (notice === 'connected') return c.noticeConnected;
  if (notice === 'key') return c.noticeKey;
  if (notice === 'revoked') return c.noticeRevoked;
  if (notice === 'disc') return c.noticeDisc;
  return null;
}

export function Phone({
  option,
  fixture,
  lang,
}: {
  option: OptionId;
  fixture: Fixture;
  lang: Lang;
}) {
  const c = COPY[lang];
  const [state, dispatch] = useReducer(
    reduce,
    { fixture, option },
    ({ fixture: f, option: o }) => initialState(f, o),
  );

  useEffect(() => {
    dispatch({ type: 'reset', fixture, option });
  }, [fixture, option]);

  useEffect(() => {
    if (!state.notice) return;
    const t = window.setTimeout(() => dispatch({ type: 'clearNotice' }), 2200);
    return () => window.clearTimeout(t);
  }, [state.notice]);

  const note = noticeText(c, state.notice);

  return (
    <div
      className="ak-phone-inner"
      data-option={option}
      data-fixture={fixture}
      data-premium={state.premium ? 'yes' : 'no'}
      data-advanced={state.advanced ? 'open' : 'closed'}
      data-slug={OPTIONS[option].slug}
    >
      <StatusBar />
      <AppBar c={c} />
      <div className="ak-scroll" data-ak="scroll">
        <Body option={option} state={state} lang={lang} c={c} dispatch={dispatch} />
      </div>
      <Tabs c={c} />
      {note ? (
        <div className="ak-toast" data-ak="toast" role="status">
          <span data-text>{note}</span>
        </div>
      ) : null}
      <Sheet state={state} lang={lang} c={c} dispatch={dispatch} />
      {/* Fixture label for verify scripts */}
      <span hidden data-ak-meta={JSON.stringify({
        option,
        fixture,
        premium: state.premium,
        apps: state.apps.length,
        keys: state.keys.length,
        advanced: state.advanced,
        addressOpen: state.addressOpen,
        keysOpen: state.keysOpen,
        canCreate: canCreate(state),
        scenario: SCENARIOS[fixture].label,
      })} />
    </div>
  );
}
