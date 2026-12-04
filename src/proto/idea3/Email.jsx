import { useEffect, useId, useRef, useState } from 'react'
import { FlagSelect, LANGUAGES } from '../../GeneralPresets.jsx'
import { Sw } from '../../TemplateEditor.jsx'

/**
 * V3 email templates (settings › Templates › Emails): their own list, separate from document templates. Each one is
 * for a type of email (invoices, quotes, payment reminders) in one language; each type and language has one default.
 * Subject and message are plain strings where {Variable} names render as chips; the preview fills them with sample data.
 */

export const VARS = ['Client name', 'Document number', 'Company name', 'Due date', 'Total amount']
const SAMPLE = { 'Client name': 'Georges', 'Document number': '2026-0042', 'Company name': 'Atelier Moreau', 'Due date': '10.12.2026', 'Total amount': 'EUR 400.00' }

/** What an email template is for, in the order the Regarding column and filter list them. */
export const KINDS = [
  ['inv', 'Invoices'],
  ['quo', 'Quotes'],
  ['before', 'Payment reminders · Before due date'],
  ['after', 'Payment reminders · After due date'],
]
export const KIND_LABEL = Object.fromEntries(KINDS)
const DOC = { inv: 'Invoice', quo: 'Quote', before: 'Invoice', after: 'Invoice' }
const CHROME = {
  English: {
    doc: { inv: 'Invoice', quo: 'Quote', before: 'Invoice', after: 'Invoice' },
    kick: 'Payment reminder',
    from: 'From',
    to: 'Recipient:',
    due: { inv: 'Due date', quo: 'Valid until', before: 'Due date', after: 'Was due' },
    total: { inv: 'Total amount due', quo: 'Total amount', before: 'Total amount due', after: 'Total amount due' },
    view: 'View document',
    made: 'Created and sent with Shine.',
  },
  French: {
    doc: { inv: 'Facture', quo: 'Devis', before: 'Facture', after: 'Facture' },
    kick: 'Relance de paiement',
    from: 'De la part de',
    to: 'Destinataire :',
    due: { inv: 'Échéance', quo: 'Valable jusqu’au', before: 'Échéance', after: 'Échue le' },
    total: { inv: 'Montant total dû', quo: 'Montant total', before: 'Montant total dû', after: 'Montant total dû' },
    view: 'Voir le document',
    made: 'Créé et envoyé avec Shine.',
  },
}
const chrome = (language) => CHROME[language] || CHROME.English
const L = { auto: 'added automatically' }

const TEXT = {
  English: {
    inv: ['Invoice {Document number} - {Company name}', 'Hello {Client name},\n\nPlease find your invoice attached.\n\nThank you for your trust!\n\nBest regards,'],
    quo: ['Quote {Document number} - {Company name}', 'Hello {Client name},\n\nPlease find your quote attached.\n\nWe look forward to working with you.\n\nBest regards,'],
    before: ['Reminder: invoice {Document number} is due on {Due date}', 'Hello {Client name},\n\nA friendly reminder that invoice {Document number} for {Total amount} is due on {Due date}.\n\nBest regards,'],
    after: ['Overdue: invoice {Document number}', 'Hello {Client name},\n\nInvoice {Document number} for {Total amount} was due on {Due date} and is still unpaid. Could you settle it at your earliest convenience?\n\nBest regards,'],
  },
  French: {
    inv: ['Facture {Document number} - {Company name}', 'Bonjour {Client name},\n\nVeuillez trouver votre facture en pièce jointe.\n\nMerci pour votre confiance !\n\nCordialement,'],
    quo: ['Devis {Document number} - {Company name}', 'Bonjour {Client name},\n\nVeuillez trouver votre devis en pièce jointe.\n\nAu plaisir de travailler avec vous.\n\nCordialement,'],
    before: ['Rappel : facture {Document number} à régler le {Due date}', 'Bonjour {Client name},\n\nPetit rappel : la facture {Document number} de {Total amount} arrive à échéance le {Due date}.\n\nCordialement,'],
    after: ['Relance : facture {Document number} en retard', 'Bonjour {Client name},\n\nLa facture {Document number} de {Total amount} était due le {Due date} et reste impayée. Merci de la régler dès que possible.\n\nCordialement,'],
  },
}

/** Subject and message a new email template starts with, for its type and language (English when there's no translation). */
export function defaultEmail(kind, language = 'English') {
  const [subject, body] = (TEXT[language] || TEXT.English)[kind]
  return { subject, body }
}

let eid = 1
export const newEmail = (name, kind, language, isDef = false) => ({ id: 'e' + eid++, name, kind, language, isDef, brand: { color: '#273DCE', logo: true }, ...defaultEmail(kind, language) })

/** The email templates the prototype starts with. */
export const seedEmails = () => [
  newEmail('Standard invoice', 'inv', 'English', true),
  newEmail('Standard quote', 'quo', 'English', true),
]

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const toHtml = (s) => esc(s).replace(/\{([^}\n]+)\}/g, '<span class="em-var" contenteditable="false">{$1}</span>')
const fill = (s) => s.replace(/\{([^}\n]+)\}/g, (m, k) => SAMPLE[k] ?? m)

/**
 * Text field that shows {Variable} as chips. Uncontrolled while focused (the DOM is the source of truth, read back
 * with innerText, which keeps the chip text), so typing never moves the caret; outside changes re-render it.
 */
function VarField({ value, onChange, multi, id, label }) {
  const ref = useRef(null)
  const last = useRef(null)
  useEffect(() => {
    if (value !== last.current) {
      ref.current.innerHTML = toHtml(value)
      last.current = value
    }
  }, [value])
  const read = () => {
    const v = ref.current.innerText.replace(/ /g, ' ').replace(/\n$/, '')
    last.current = v
    onChange(multi ? v : v.replace(/\n/g, ' '))
  }
  return (
    <div
      ref={ref}
      id={id}
      className={'em-field' + (multi ? ' multi' : '')}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={multi || undefined}
      aria-label={label}
      onInput={read}
      onKeyDown={(e) => !multi && e.key === 'Enter' && e.preventDefault()}
    />
  )
}

const CLIP = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8" />
  </svg>
)

/** Subject and message of an email template; the document's PDF is attached automatically. */
export function EmailForm({ kind, email, onChange }) {
  const set = (k, v) => onChange({ ...email, [k]: v })
  return (
    <>
      <div className="wz-f">
        <label className="fl" htmlFor={kind + '-es'} onClick={() => document.getElementById(kind + '-es')?.focus()}>Email subject</label>
        <VarField id={kind + '-es'} label="Email subject" value={email.subject} onChange={(v) => set('subject', v)} />
      </div>
      <div className="wz-f">
        <label className="fl" htmlFor={kind + '-em'} onClick={() => document.getElementById(kind + '-em')?.focus()}>Email message</label>
        <VarField id={kind + '-em'} label="Email message" multi value={email.body} onChange={(v) => set('body', v)} />
      </div>
      <div className="em-files">
        <span className="em-file">
          {CLIP}
          {DOC[kind]} PDF<span className="em-meta">· {L.auto}</span>
        </span>
      </div>
    </>
  )
}

/** What the client receives, filled with sample data, in the template's language and branding. */
export function EmailPreview({ kind, email, accent, language = 'English', logo = false, note }) {
  const box = useRef(null)
  const [fit, setFit] = useState({ z: 1, h: 0 })
  // shrink the whole preview to fit the panel's height, so it never scrolls. A transform doesn't change
  // offsetHeight, so the natural height stays measurable; the negative margin gives back the space the scale frees.
  useEffect(() => {
    const el = box.current
    const pane = el.parentElement
    const measure = () => {
      const cs = getComputedStyle(pane)
      const avail = pane.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      const h = el.offsetHeight
      if (!h || avail <= 0) return // not laid out yet (hidden panel)
      setFit({ z: Math.min(1, avail / h), h })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(pane)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const t = chrome(language)
  return (
    <div className="em-pv" ref={box} style={fit.z < 1 ? { transform: `scale(${fit.z})`, marginBlock: (-fit.h * (1 - fit.z)) / 2 } : undefined}>
      {note && <div className="em-note">{note}</div>}
      <div className="em-subj">
        <span>Subject</span> {fill(email.subject)}
      </div>
      <div className="em-card">
        <div className="em-in">
          {logo && (
            <div className="em-logo" style={{ background: accent }} aria-hidden="true">
              AM
            </div>
          )}
          {(kind === 'before' || kind === 'after') && <p className="em-kick">{t.kick}</p>}
          <h3>
            {t.doc[kind]} {SAMPLE['Document number']}
          </h3>
          <p className="em-from">
            {t.from} {SAMPLE['Company name']}
          </p>
          <div className="em-body">
            {fill(email.body)}
            {'\n'}
            {SAMPLE['Company name']}
          </div>
          <dl className="em-sum">
            <dt>{t.to}</dt>
            <dd>GEORGES COUASNON EI</dd>
            <dt>{t.due[kind]}</dt>
            <dd>{SAMPLE['Due date']}</dd>
            <dt className="b">{t.total[kind]}</dt>
            <dd className="b">{SAMPLE['Total amount']}</dd>
          </dl>
          <span className="em-cta" style={{ background: accent }}>
            {t.view}
          </span>
        </div>
        <div className="em-ft">
          {t.made}
          <br />
          <u>www.shine.co</u>
        </div>
      </div>
    </div>
  )
}

const STEPS = [
  ['setup', 'Set up', 'Name, language and type'],
  ['content', 'Content', 'Subject and message'],
  ['brand', 'Branding', 'Logo and colours'],
]
const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
const HEX = /^#[0-9a-f]{6}$/i

/**
 * Create / edit one email template, step by step like the document template wizard (same frame, step list and
 * footer): Set up (name, language, type, default), Content (subject, message), Branding (logo, button colour).
 * Renders the step list and main column; IdeaThree keeps the sheet and gives it the `wz` class. Changing the type or
 * language of an email that's still on its default text swaps in the default for the new type and language.
 */
export function EmailWizard({ draft: d, setDraft, mode, err, emails, company, onClose, onSave }) {
  const edit = mode === 'edit'
  const id = useId()
  const [step, setStep] = useState('setup')
  const [seen, setSeen] = useState(() => new Set())
  const [hex, setHex] = useState(d.brand.color)
  const order = STEPS.map(([k]) => k)
  const idx = order.indexOf(step)
  const next = order[idx + 1]
  const set = (patch) =>
    setDraft((x) => {
      const n = { ...x, ...patch }
      const def = defaultEmail(x.kind, x.language)
      if (('kind' in patch || 'language' in patch) && x.subject === def.subject && x.body === def.body) Object.assign(n, defaultEmail(n.kind, n.language))
      return n
    })
  const setBrand = (patch) => setDraft((x) => ({ ...x, brand: { ...x.brand, ...patch } }))
  const nameOk = () => d.name.trim()
  const go = (k) => {
    if (step === 'setup' && k !== 'setup' && !nameOk()) return onSave(true) // shows the name error
    setSeen((s) => new Set(s).add(step))
    setStep(k)
  }
  const cont = () => (next ? go(next) : onSave())
  const back = () => (idx > 0 ? setStep(order[idx - 1]) : onClose())
  // only one default per type and language: the switch can't turn off the only template that could be it
  const others = emails.filter((x) => x.id !== d.id && x.kind === d.kind && x.language === d.language)
  const onlyOne = !others.length
  const kindLabel = KIND_LABEL[d.kind].replace('Payment reminders · ', 'payment reminders ').toLowerCase()
  const accent = d.brand.color
  const untouched = d.subject === defaultEmail(d.kind, d.language).subject && d.body === defaultEmail(d.kind, d.language).body
  const done = (k) => k !== step && (edit || seen.has(k))

  const pages = {
    setup: (
      <>
        <div className="wz-f">
          <label className="fl" htmlFor={id + 'n'}>Template name</label>
          <input
            id={id + 'n'}
            className={'inp' + (err ? ' err' : '')}
            placeholder="Type"
            value={d.name}
            maxLength={60}
            autoComplete="off"
            autoFocus={!edit}
            onChange={(e) => set({ name: e.target.value })}
          />
          {err && <div className="errt">Enter a template name</div>}
        </div>
        <div className="pgrid">
          <div className="wz-f">
            <span className="fl" id={id + 'l'}>Language</span>
            <FlagSelect value={d.language} opts={LANGUAGES} onChange={(v) => set({ language: v })} labelledBy={id + 'l'} />
          </div>
          <div className="wz-f">
            <label className="fl" htmlFor={id + 'k'}>Regarding</label>
            <select className="sel" id={id + 'k'} value={d.kind} onChange={(e) => set({ kind: e.target.value })}>
              {KINDS.map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="em-def">
          <div>
            <b>
              Use as default for {kindLabel} in {d.language}
            </b>
            <span>{onlyOne ? `It’s your only ${kindLabel} template in ${d.language}, so it’s the default.` : 'Picked automatically when you send. You can still choose another in the send dialog.'}</span>
          </div>
          <Sw checked={onlyOne || d.isDef} disabled={onlyOne} onChange={(v) => set({ isDef: v })} />
        </div>
      </>
    ),
    content: <EmailForm kind={d.kind} email={d} onChange={(v) => setDraft((x) => ({ ...x, subject: v.subject, body: v.body }))} />,
    brand: (
      <>
        <div className="wz-f">
          <span className="fl">Logo</span>
          <div className="wz-list">
            <div className="trow">
              <span>Show logo at the top</span>
              <Sw checked={d.brand.logo} onChange={(v) => setBrand({ logo: v })} />
            </div>
          </div>
        </div>
        <div className="wz-f">
          <label className="fl" htmlFor={id + 'c'}>Button colour</label>
          <div className="em-color">
            <label className="bp-sw" style={{ '--c': accent }} aria-label="Button colour picker">
              <input type="color" value={accent} onChange={(e) => (setBrand({ color: e.target.value.toUpperCase() }), setHex(e.target.value.toUpperCase()))} />
            </label>
            <input
              id={id + 'c'}
              className={'inp' + (HEX.test(hex) ? '' : ' err')}
              value={hex}
              maxLength={7}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                let v = e.target.value.trim().toUpperCase()
                if (v && v[0] !== '#') v = '#' + v
                setHex(v)
                if (HEX.test(v)) setBrand({ color: v })
              }}
              onBlur={() => setHex(d.brand.color)}
            />
          </div>
        </div>
      </>
    ),
  }

  return (
    <>
      <nav className="wz-nav in" aria-label="Steps">
        <ol>
          {STEPS.map(([k, label, sub], n) => {
            const st = k === step ? 'cur' : done(k) ? 'done' : 'todo'
            return (
              <li key={k}>
                <button className={'wz-st ' + st} onClick={() => k !== step && go(k)} aria-current={st === 'cur' ? 'step' : undefined}>
                  <span className="wz-n">{st === 'done' ? CHECK : n + 1}</span>
                  <span className="wz-l">
                    {label}
                    <small>{sub}</small>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
      <div className="wz-main">
        <header className="wz-head">
          <h2>{edit ? 'Edit email template' : 'New email template'}</h2>
          <button className="lv-x" onClick={onClose} aria-label="Close">
            {ICON_X}
          </button>
        </header>
        <div className="wz-body">
          <div className="wz-form" key={step}>
            {pages[step]}
          </div>
          <aside className="i3-pv" aria-label="Preview">
            <EmailPreview
              kind={d.kind}
              email={d}
              language={d.language}
              accent={accent}
              logo={d.brand.logo}
              note={untouched ? 'Starts from the Shine default text, with sample data' : 'With sample data'}
            />
          </aside>
        </div>
        <footer className="wz-foot">
          {edit ? (
            <>
              <button className="btn wh ic-out" onClick={onClose}>Cancel</button>
              {next ? (
                <button className="btn dark" onClick={cont}>Continue</button>
              ) : (
                <button className="btn dark" onClick={() => onSave()}>Save changes</button>
              )}
            </>
          ) : (
            <>
              <button className="btn wh ic-out" onClick={back}>{idx > 0 ? 'Back' : 'Cancel'}</button>
              <button className="btn dark" onClick={cont}>{next ? 'Continue' : 'Create template'}</button>
            </>
          )}
        </footer>
      </div>
    </>
  )
}

const ICON_X = (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
