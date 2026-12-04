import { useEffect, useRef, useState } from 'react'

/**
 * V3 template wizard, "Messaging" view of the Invoice and Quote steps: the email sent with the document.
 * Subject and message are plain strings where {Variable} names render as chips; the preview fills them with sample data.
 */

export const VARS = ['Client name', 'Document number', 'Company name', 'Due date', 'Total amount']
const SAMPLE = { 'Client name': 'Georges', 'Document number': '2026-0042', 'Company name': 'Atelier Moreau', 'Due date': '10.12.2026', 'Total amount': 'EUR 400.00' }

const DOC = { inv: 'Invoice', quo: 'Quote' }
const L = { from: 'From', to: 'Recipient:', due: { inv: 'Due date', quo: 'Valid until' }, total: { inv: 'Total amount due', quo: 'Total amount' }, view: 'View document', made: 'Created and sent with Shine.', auto: 'added automatically' }

/** The email a new template starts with. */
export function defaultEmail(kind) {
  const doc = DOC[kind]
  return {
    subject: `${doc} {Document number} - {Company name}`,
    body: `Hello {Client name},\n\nPlease find your ${doc.toLowerCase()} attached.\n\nThank you for your trust!\n\nBest regards,`,
  }
}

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

/** Subject and message for one document type's email; the document's PDF is attached automatically. */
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

/** What the client receives, filled with sample data, in the template's branding colour. */
export function EmailPreview({ kind, email, accent }) {
  const box = useRef(null)
  const [fit, setFit] = useState({ z: 1, h: 0 })
  // shrink the whole preview (subject and email) to fit the panel's height, so it never scrolls.
  // A transform doesn't change offsetHeight, so the natural height stays measurable; the negative margin gives
  // back the space the scale frees, keeping it centred in the panel.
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
  const t = L
  return (
    <div className="em-pv" ref={box} style={fit.z < 1 ? { transform: `scale(${fit.z})`, marginBlock: (-fit.h * (1 - fit.z)) / 2 } : undefined}>
      <div className="em-subj">
        <span>Subject</span> {fill(email.subject)}
      </div>
      <div className="em-card">
        <div className="em-in">
          <h3>
            {DOC[kind]} {SAMPLE['Document number']}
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
