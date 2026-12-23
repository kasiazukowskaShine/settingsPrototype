import { useEffect, useRef, useState } from 'react'
import ListLayout from '../ListLayout.jsx'
import Paper from '../Paper.jsx'
import Icon, { ICONS } from '../Icon.jsx'
import { eff, newTpl } from '../data.js'
import '../proto/idea3/idea3.css'
import './invoice.css'
import Morph from './Morph.jsx'
import PreviewPanel from './PreviewPanel.jsx'
import { GEAR } from './InvoiceCreate.jsx'

const PV = eff(newTpl('Default template', true), 'inv')
const money = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const STATES = {
  draft: { label: 'Draft', title: 'Invoice' },
  unpaid: { label: 'Unpaid', title: 'Invoice' },
  overdue: { label: 'Overdue', title: 'Invoice' },
  paid: { label: 'Paid', title: 'Invoice' },
  credit: { label: 'Credit note', title: 'Credit note' },
  cancelled: { label: 'Cancelled', title: 'Invoice' },
}

const HISTORY = {
  draft: [['Draft saved', 'now']],
  unpaid: [['Invoice created', '23/11/2026 · 14:52']],
  overdue: [['Reminder due', '04/12/2026'], ['Invoice created', '23/11/2026 · 14:52']],
  paid: [['Payment registered', '24/11/2026 · 09:10'], ['Invoice created', '23/11/2026 · 14:52']],
  credit: [['Credit note created', '16/10/2026 · 13:39']],
  cancelled: [['Invoice cancelled', '25/11/2026 · 11:02'], ['Invoice created', '23/11/2026 · 14:52']],
}

const DOTS = <Icon d="M5 12h.01M12 12h.01M19 12h.01" />
// What the create screen's actions looked like, so the buttons can morph from them after finalising.
const FROM = [
  <Icon key="g"><circle cx="12" cy="12" r="3" /><path d={GEAR} /></Icon>,
  'Save as draft',
  'Create',
]

/** Invoice page after finalising (or opening one from the list). Layout follows the selected variant; the state changes what the page shows. */
export default function InvoiceView({ L, inv, toast, onClose, onSettings, paused, enter }) {
  const [st, setSt] = useState(inv.state)
  const [tpl, setTpl] = useState('Services by the hour')
  const [morph] = useState(() => enter && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const na = () => toast('Not part of this prototype')
  const label = inv.no === '—' ? STATES[st].title : `${STATES[st].title} - ${inv.no}`
  const credit = st === 'credit'
  const settled = st === 'paid' || credit
  const gross = inv.amount

  const pay = () => { setSt('paid'); toast('Payment registered') }
  const send = ['Send', na, false]
  // header buttons: [settings] [secondary] [primary] [more]
  const act = {
    draft: [['Edit', na], ['Approve', () => { setSt('unpaid'); toast('Invoice approved') }, true]],
    unpaid: [send, ['Register payment', pay, true]],
    overdue: [send, ['Register payment', pay, true]],
    paid: [send, ['Create credit note', na, true]],
    credit: [send],
    cancelled: [],
  }[st]
  const actions = (
    <>
      <Morph className="btn wh ed-pill ed-cog" onClick={onSettings} aria-label="Invoice settings" from={morph && FROM[0]}>
        <Icon><circle cx="12" cy="12" r="3" /><path d={GEAR} /></Icon>
      </Morph>
      {act.map(([t, fn, primary], i) => (
        <Morph key={t} className={'btn ed-pill' + (primary ? ' dark' : ' ed-fill')} onClick={fn} from={morph && FROM[i + 1]}>
          {t}
        </Morph>
      ))}
      <button className="btn wh ed-pill ed-cog" onClick={na} aria-label="More actions">{DOTS}</button>
    </>
  )

  const latest = useRef()
  latest.current = () => !paused && onClose()
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && latest.current()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])

  const badge = <span className={'iv-badge ' + st}>{STATES[st].label}</span>
  const body = (
    <div className="icf">
      <section className="icf-card iv-status">
        <div className="iv-grid">
          <i className="iv-ico" aria-hidden="true"><Icon d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5" /></i>
          <div className="iv-id">
            <h3>{inv.no === '—' ? 'No number yet' : label}</h3>
            <span>{st === 'draft' ? 'Not issued' : `${credit ? 'Date' : 'Due'} ${credit ? inv.date : inv.due}`}</span>
            {badge}
          </div>
          <div className="iv-bal">
            <small>{credit ? 'Refund' : 'Balance'}</small>
            <b className={st === 'overdue' ? 'od' : settled || st === 'cancelled' ? 'mu' : ''}>
              {st === 'cancelled' ? <s>{money(gross)}</s> : settled ? '0,00' : money(gross)}
            </b>
          </div>
        </div>
        {st === 'overdue' && (
          <div className="iv-note od">
            <span>12 days overdue</span>
            <button className="btn sm" onClick={na}>Send reminder</button>
          </div>
        )}
        {st === 'paid' && <div className="iv-note"><span>24/11/2026 · Bank transfer</span><span>{money(gross)} EUR</span></div>}
        {st === 'draft' && <div className="iv-note"><span>Finalise to lock the number and send it.</span></div>}
      </section>

      <section className="icf-card iv-det">
        {credit && <div><small>Related to</small><a href="#r" onClick={(e) => e.preventDefault()}>Invoice - 2</a></div>}
        <div><small>Customer</small><a href="#c" onClick={(e) => e.preventDefault()}>{inv.client}</a></div>
        <div><small>Created</small><b>{inv.date}</b></div>
        <div><small>Ledger entry number</small><b>—</b></div>
      </section>

      <section className="icf-card">
        <h3 className="icf-h">History</h3>
        <ul className="iv-hist">
          {HISTORY[st].map(([t, w]) => (
            <li key={t}><i /><div><span>{t}</span><small>{w}</small></div></li>
          ))}
        </ul>
      </section>
    </div>
  )
  const preview = <Paper s={{ ...PV, title: label }} />

  return (
    <>
      {L.flow === 'i3' ? (
        <div className={'ied vw' + (enter ? ' fx-in' : '')} role="dialog" aria-modal="true" aria-label={label}>
          <header className="ed-head">
            <div className="ed-l">
              <button className="ed-back" onClick={onClose} aria-label="Back to invoices">{ICONS.back()}</button>
              <h2 className="ed-ttl">{STATES[st].title}</h2>
            </div>
            <div className="ed-r">{actions}</div>
          </header>
          <div className="ed-body">
            <PreviewPanel template={tpl} onTemplate={setTpl}>{preview}</PreviewPanel>
            <section className="ed-left">
              <div className="ed-form vw-form">{body}</div>
            </section>
          </div>
        </div>
      ) : (
        <div className={'modal focus' + (L.viewNav ? ' kn' : '') + (enter ? ' fx-in' : '')} role="dialog" aria-modal="true" aria-label={label}>
          <aside className="snav" aria-hidden="true" />
          <section className="mcol">
            <ListLayout title={STATES[st].title} onBack={onClose} backLabel="Back to invoices" preview={preview} footer={actions}>
              {body}
            </ListLayout>
          </section>
        </div>
      )}
    </>
  )
}
