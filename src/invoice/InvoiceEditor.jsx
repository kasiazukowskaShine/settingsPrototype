import { useState } from 'react'
import Icon, { ICONS } from '../Icon.jsx'
import { GEAR } from './gear.js'
import { Sel, DateInput, PEOPLE } from './InvoiceForm.jsx'
import Items, { Field } from './InvoiceItems.jsx'
import PaperLive from './PaperLive.jsx'
import PreviewPanel from './PreviewPanel.jsx'
import { linesTotal } from './lines.js'
import './editor.css'

function Details({ d, set, toast }) {
  return (
    <>
      <section className="ed-sec">
        <Field id="ed-c" label="Customer">
          <Sel id="ed-c" value={d.customer} placeholder="Type to search or create" opts={PEOPLE} onChange={(v) => set('customer', v)} />
        </Field>
        <Field id="ed-i" label="Issuer">
          <Sel id="ed-i" value={d.issuer} placeholder="Type to search or create" opts={PEOPLE} onChange={(v) => set('issuer', v)} />
        </Field>
        <div className="icf-two">
          <Field id="ed-n" label="Invoice number">
            <div className="icf-date">
              <input id="ed-n" className="inp" value={d.number} onChange={(ev) => set('number', ev.target.value)} />
              <Icon d="M4 20h4l10-10-4-4L4 16zM13 7l4 4" />
            </div>
          </Field>
          <Field id="ed-d" label="Issue date">
            <DateInput id="ed-d" value={d.issue} onChange={(v) => set('issue', v)} />
          </Field>
        </div>
        <label className="ed-rec">
          <input type="checkbox" checked={d.recurring} onChange={(ev) => set('recurring', ev.target.checked)} />
          <span>Make recurring</span>
        </label>
      </section>
      <Items d={d} set={set} toast={toast} />
    </>
  )
}

/**
 * Create-invoice editor: header (back, title, settings cog, Save as draft, Create, more) over a 50/50 split.
 *   left   the PDF preview on a grey panel, with its controls (template, page, zoom) along the bottom. Anything
 *          not filled in yet is a grey skeleton that fills in as the form is completed.
 *   right  the invoice card (number, total, language, currency), then the scrolling Details / Items form
 * The cog opens the full-page settings modal (owned by the parent). Inputs follow the Lumen "small" size (40px).
 */
export default function InvoiceEditor({ d, set, toast, brand, onBack, onSettings, onDraft, onFinalise }) {
  const [compact, setCompact] = useState(false) // the form is scrolled: the card shrinks to number + total
  // totals follow every line as it is typed; Save only turns a line read-only
  const total = linesTotal(d.lines).toFixed(2)
  // Hysteresis, and only when there is plenty to scroll: shrinking the card makes the form taller, which must not
  // pull the scroll position back under the threshold and make it flicker.
  const onScroll = (e) => {
    const el = e.currentTarget
    const room = el.scrollHeight - el.clientHeight
    setCompact((c) => (c ? el.scrollTop > 4 : el.scrollTop > 32 && room > 260))
  }

  return (
    <div className="ied" role="dialog" aria-modal="true" aria-label="Create invoice">
      <header className="ed-head">
        <div className="ed-l">
          <button className="ed-back" onClick={onBack} aria-label="Back to invoices">
            {ICONS.back()}
          </button>
          <h2 className="ed-ttl">Create invoice</h2>
        </div>
        <div className="ed-r">
          <button className="btn wh ed-pill ed-cog" onClick={onSettings} aria-label="Invoice settings" title="Invoice settings">
            <Icon>
              <circle cx="12" cy="12" r="3" />
              <path d={GEAR} />
            </Icon>
          </button>
          <button className="btn ed-pill ed-fill" onClick={onDraft}>
            Save as draft
          </button>
          <button className="btn dark ed-pill" onClick={onFinalise}>
            Create
          </button>
          <button className="btn wh ed-pill ed-cog" aria-label="More actions" title="More actions">
            <Icon d="M5 12h.01M12 12h.01M19 12h.01" />
          </button>
        </div>
      </header>

      <div className="ed-body">
        <PreviewPanel template={d.template} onTemplate={(v) => set('template', v)}>
          <PaperLive d={d} brand={brand} />
        </PreviewPanel>

        <section className="ed-left">
          <div className={'ed-card' + (compact ? ' compact' : '')}>
            <div className="ed-numrow">
              <i className="ed-ico" aria-hidden="true">
                <Icon d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5" />
              </i>
              <h3>{d.number}</h3>
              <b aria-label="Invoice total">
                {total} <small>EUR</small>
              </b>
            </div>
            <div className="ed-setwrap" aria-hidden={compact}>
              <div className="ed-set">
                <b className="ed-chip">
                  <i className="ed-flag" aria-hidden="true" />
                  FR
                  {ICONS.chevDown('ch')}
                </b>
                <b className="ed-chip">
                  EUR
                  {ICONS.chevDown('ch')}
                </b>
              </div>
            </div>
          </div>

          <div className="ed-form" onScroll={onScroll}>
            <div className="ed-panel">
              <h3 className="ed-h">Details</h3>
              <Details d={d} set={set} toast={toast} />
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
