import { useEffect, useRef, useState } from 'react'
import ListLayout from '../ListLayout.jsx'
import Paper from '../Paper.jsx'
import Icon, { ICONS } from '../Icon.jsx'
import { eff, newTpl } from '../data.js'
import '../proto/idea3/idea3.css'
import './invoice.css'
import InvoiceForm, { newInvoice } from './InvoiceForm.jsx'
import InvoiceEditor from './InvoiceEditor.jsx'
import { GEAR } from './gear.js'
import { linesTotal } from './lines.js'
import { savedBranding } from '../proto/idea3/BrandingPage.jsx'

const PV = eff(newTpl('Default template', true), 'inv')
export { GEAR }

/**
 * Create invoice, opened from the invoices list. The layout follows the selected variant: an 'i3' flow is the
 * split editor (header actions, form cards and preview 50/50); a 'modal' flow is the focused list layout
 * (back arrow, form on the left, preview on the right, actions in the bottom bar).
 */
export default function InvoiceCreate({ L, toast, onClose, onFinalise, onSettings, paused }) {
  const [d, setD] = useState(newInvoice)
  const [orig] = useState(newInvoice)
  const [brand] = useState(savedBranding) // starts from the company's branding, overridden per invoice
  const [dlg, setDlg] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [ask, setAsk] = useState(false) // approval step before finalising
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const dirty = JSON.stringify(d) !== JSON.stringify(orig)
  const leave = () => (dirty ? setDlg(true) : onClose())
  const create = (asDraft) => {
    if (asDraft) {
      toast('Draft saved.')
      return onClose()
    }
    if (leaving) return
    setAsk(true)
  }
  const approve = () => {
    setAsk(false)
    const n = (v) => parseFloat(String(v).replace(',', '.')) || 0
    // committed lines plus the live one, each with its own VAT rate
    const amount = linesTotal(d.lines) + d.items.reduce((s, it) => s + it.qty * it.price * (1 + n(it.vat) / 100), 0) + n(d.entry.qty) * n(d.entry.price) * (1 + n(d.entry.vat) / 100)
    const inv = { no: '4', client: d.customer || '—', date: '23/11/2026', due: '23/12/2026', amount, state: 'unpaid' }
    // The split editor and the invoice view share one frame (header, preview panel, right column), so the view
    // takes over in the same commit and only the right-hand cards animate. Other layouts fade out first.
    if (L.flow === 'i3') return onFinalise(inv)
    setLeaving(true)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => onFinalise(inv), reduce ? 100 : 160)
  }

  const latest = useRef()
  latest.current = { dlg, ask, leave, paused }
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || latest.current.paused) return
      if (latest.current.ask) setAsk(false)
      else if (latest.current.dlg) setDlg(null)
      else latest.current.leave()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const actions = (
    <>
      <button className="icon-btn" onClick={onSettings} aria-label="Invoice settings">
        <Icon>
          <circle cx="12" cy="12" r="3" />
          <path d={GEAR} />
        </Icon>
      </button>
      <button className="btn wh ic-out" onClick={() => create(true)}>
        Save as Draft
      </button>
      <button className="btn dark" onClick={() => create(false)}>
        Approve{ICONS.chevDown('ch')}
      </button>
    </>
  )
  const form = <InvoiceForm d={d} set={set} toast={toast} />
  // the preview paper understands colour, font and logo; map the branding settings onto it
  const paperBrand = { font: brand.fonts[0], color: brand.main, logo: brand.logo, apply: { header: true, columnHeaders: true, lines: true, total: true } }
  const preview = <Paper s={PV} brand={paperBrand} />

  return (
    <>
      {L.flow === 'i3' ? (
        <div className={leaving ? 'fx-out' : undefined}>
          <InvoiceEditor
            d={d}
            set={set}
            toast={toast}
            brand={paperBrand}
            onBack={leave}
            onSettings={onSettings}
            onDraft={() => create(true)}
            onFinalise={() => create(false)}
          />
        </div>
      ) : (
        <div className={'modal focus' + (L.keepNav ? ' kn' : '') + (leaving ? ' fx-out' : '')} role="dialog" aria-modal="true" aria-label="Create invoice">
          <aside className="snav" aria-hidden="true" />
          <section className="mcol">
            <ListLayout
              title="Create invoice"
              onBack={leave}
              backLabel="Back to invoices"
              preview={preview}
              footer={actions}
            >
              {form}
            </ListLayout>
          </section>
        </div>
      )}

      {ask && (
        <div className="dlg">
          <div className="bx" role="alertdialog" aria-labelledby="icapp" aria-describedby="icappd">
            <h3 id="icapp">Approve invoice?</h3>
            <p id="icappd">To finalise, you need to approve this invoice.</p>
            <div className="bt">
              <button className="btn" onClick={() => setAsk(false)}>
                Reject
              </button>
              <button className="btn dark" onClick={approve} autoFocus>
                Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {dlg && (
        <div className="dlg">
          <div className="bx" role="alertdialog" aria-labelledby="icdlg">
            <h3 id="icdlg">Discard changes?</h3>
            <p>Your new invoice hasn’t been saved.</p>
            <div className="bt">
              <button className="btn" onClick={() => setDlg(null)}>
                Keep editing
              </button>
              <button className="btn dark" onClick={onClose}>
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
