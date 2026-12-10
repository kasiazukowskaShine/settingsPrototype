import { useEffect, useId, useRef, useState } from 'react'
import { Sw } from '../../TemplateEditor.jsx'
import { CURRENCIES, FlagSelect, ITEM_TYPES, LANGUAGES, PAYMENT_TERMS } from '../../GeneralPresets.jsx'
import { ICONS } from '../../Icon.jsx'
import { SK, clone, newTpl, setP } from '../../data.js'
import { BrandingForm, BrandPreview, savedBranding } from './BrandingPage.jsx'
import { TemplatePreview } from './Layouts.jsx'
import { EmailForm, EmailPreview, defaultEmail } from './Email.jsx'
import './wizard.css'

/**
 * V3: "Create template" is a step-by-step wizard instead of one tabbed form. It opens on a pick screen (no sidebar):
 * which settings to customise. Continue brings in the step list with General plus only what was picked.
 * Editing an existing template uses the same layout without the pick screen: its steps are what it was created with
 * (all of them for templates that predate this flow). Every step in the list can be clicked, in both modes.
 * Renders the step list and main column only: it lives inside the settings sheet (IdeaThree keeps that frame
 * mounted and gives it the `wz` class) so opening it morphs the sheet instead of swapping it.
 */
const STEPS = [
  ['general', 'General'],
  ['inv', 'Invoice'],
  ['quo', 'Quote'],
  ['brand', 'Branding'],
]
const PICKS = STEPS.slice(1)
const TOTALS = ['Total', 'Excluding VAT only', 'Including VAT only']

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

const NONE = { inv: false, quo: false, brand: false }
// which step a field belongs to; editing a field on a step that wasn't picked picks it
const SECTION = (path) => (path.startsWith('inv.') ? 'inv' : path.startsWith('quo.') ? 'quo' : null)
// number of settings that differ between two values (leaf by leaf)
const diff = (a, b) =>
  a && b && typeof a === 'object' && typeof b === 'object'
    ? [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((n, k) => n + diff(a[k], b[k]), 0)
    : JSON.stringify(a) === JSON.stringify(b) ? 0 : 1
// the Totals select drives two flags; count it as one setting
const invNorm = (x) => ({ ...x, cols: { ...x.cols, totalEx: undefined, totalInc: undefined, totals: x.cols.totalEx + '/' + x.cols.totalInc } })
const ALL = { inv: true, quo: true, brand: true }
// the "Use invoice settings" switch isn't a setting change by itself: while it's on, the quote's own fields don't count
const quoNorm = (q, b) => invNorm({ ...q, ...(q.same ? Object.fromEntries(SK.map((k) => [k, b[k]])) : {}), same: undefined })
const Count = ({ n, max }) => <div className={'cnt' + (n >= max ? ' max' : '')}>{String(n).padStart(2, '0')}/{max}</div>

export default function TemplateWizard({ draft: initial, mode = 'create', start = 'general', onSave, onClose, onDirty }) {
  const edit = mode === 'edit'
  const [d, setD] = useState(initial)
  const [orig] = useState(() => clone(initial))
  const [pick, setPick] = useState(() => (edit ? { ...ALL, ...initial.picks } : NONE))
  const [origPick] = useState(pick)
  const [base] = useState(() => wizardDraft(newTpl('', false))) // company defaults, for the "Default" / "N changes" line under each step
  const [step, setStep] = useState(edit ? start : 'pick') // 'pick' = the customise screen before the step list
  const [seen, setSeen] = useState(() => new Set()) // create: steps already filled in get a check
  const [err, setErr] = useState(false)
  const [view, setView] = useState({ inv: 'data', quo: 'data' }) // Invoice and Quote steps: the document fields or its email
  const nameRef = useRef(null)
  const bodyRef = useRef(null)
  const id = useId()

  const set = (path, v) => {
    const sec = SECTION(path)
    if (sec && !pick[sec]) setPick((p) => ({ ...p, [sec]: true }))
    setPatch(path, v)
  }
  const setPatch = (path, v) =>
    setD((x) => {
      const n = clone(x)
      setP(n, path, v)
      return n
    })
  const dirty = JSON.stringify(d) !== JSON.stringify(orig) || JSON.stringify(pick) !== JSON.stringify(origPick)
  useEffect(() => {
    onDirty(dirty)
  }, [dirty])

  // Steps in the sidebar: General, then whatever was picked, in a fixed order. The pick screen comes before them all.
  // Every step stays in the list; steps that weren't picked keep the defaults, so they show as done.
  // Continue and Back only walk the picked ones.
  const steps = STEPS
  const isOn = (k) => k === 'general' || pick[k]
  const order = STEPS.map(([k]) => k)
  const idx = order.indexOf(step) // -1 on the pick screen
  const next = step === 'pick' ? 'general' : order.slice(idx + 1).find(isOn)
  const prev = idx > 0 ? order.slice(0, idx).reverse().find(isOn) : undefined
  const done = (k) => k !== step && (!isOn(k) || (!edit && seen.has(k)))
  const baseFor = (k) => base[k]
  const changes = {
    inv: diff(invNorm(d.inv), invNorm(baseFor('inv'))),
    quo: diff(quoNorm(d.quo, base.quo), quoNorm(baseFor('quo'), base.quo)),
    brand: diff(d.brand, base.brand),
  }
  const sub = (k) => {
    if (k === 'general') return null
    const n = isOn(k) ? changes[k] : 0
    return n ? n + (n === 1 ? ' change' : ' changes') : 'Default'
  }

  const go = (k) => {
    if (step !== 'pick') setSeen((x) => new Set(x).add(step))
    setStep(k)
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }
  const nameOk = () => {
    if (d.name.trim()) return true
    setErr(true)
    go('general')
    setTimeout(() => nameRef.current?.focus(), 0)
    return false
  }
  const finish = (asDraft) => {
    if (!nameOk()) return
    const out = clone(d)
    out.picks = pick
    if (!pick.brand) delete out.brand
    onSave(out, asDraft)
  }
  const cont = () => {
    if (step === 'general' && !nameOk()) return
    if (next) go(next)
    else finish(false)
  }
  const back = () => (prev ? go(prev) : step === 'general' ? go('pick') : onClose())

  const pv = step === 'quo' ? 'quo' : 'inv'
  const totalsOf = (c) => (c.totalEx && c.totalInc ? TOTALS[0] : c.totalEx ? TOTALS[1] : TOTALS[2])
  const setTotals = (k, v) => {
    set(k + '.cols.totalEx', v !== TOTALS[2])
    set(k + '.cols.totalInc', v !== TOTALS[1])
  }
  const tog = (label, path, v) => (
    <div className="trow" key={path}>
      <span>{label}</span>
      <Sw checked={v} onChange={(x) => set(path, x)} />
    </div>
  )
  const card = ([k, label]) => (
    <label key={k} className={'wz-doc' + (pick[k] ? ' on' : '')}>
      <input type="checkbox" checked={pick[k]} onChange={(e) => setPick((p) => ({ ...p, [k]: e.target.checked }))} />
      <span className="wz-box" aria-hidden="true">{pick[k] && CHECK}</span>
      <span className="wz-doc-l">{label}</span>
    </label>
  )

  // Invoice and quote steps share these fields (from the settings design); each document keeps its own values
  const docFields = (k) => {
    const x = d[k]
    const c = x.cols
    const other = k === 'inv' ? 'quo' : 'inv'
    return (
      <>
        <div className="wz-f">
          <span className="fl">Item columns</span>
          <div className="wz-list">
            {tog('Date', k + '.cols.date', c.date)}
            {tog('Quantity', k + '.cols.qty', c.qty)}
            {tog('Unit', k + '.cols.unit', c.unit)}
            {tog('Unit price', k + '.cols.price', c.price)}
            {tog('VAT', k + '.cols.vat', c.vat)}
          </div>
        </div>
        <div className="wz-f">
          <label className="fl" htmlFor={id + k + 'to'}>Totals</label>
          <select className="sel" id={id + k + 'to'} value={totalsOf(c)} onChange={(e) => setTotals(k, e.target.value)}>
            {TOTALS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div className="wz-f">
          <span className="fl">Reference fields</span>
          <div className="wz-list">
            {tog('Buyer’s PO number', k + '.refs.po', x.refs.po)}
            {tog('Buyer’s reference number', k + '.refs.ref', x.refs.ref)}
            {tog('Customer ID', k + '.refs.cust', x.refs.cust)}
          </div>
        </div>
        <div className="wz-f">
          <span className="fl" id={id + k + 'di'}>Discounts</span>
          <div className="wz-two">
            <select className="sel" aria-labelledby={id + k + 'di'} value={x.discLevel} onChange={(e) => set(k + '.discLevel', e.target.value)}>
              {['None', 'Per line', 'On total'].map((o) => <option key={o}>{o}</option>)}
            </select>
            <select className="sel" aria-label="Discount type" disabled={x.discLevel === 'None'} value={x.discType} onChange={(e) => set(k + '.discType', e.target.value)}>
              {['Percentage (%)', 'Amount (€)'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        </div>
        <div className="wz-f">
          <label className="fl" htmlFor={id + k + 'm'}>Default message</label>
          <textarea className="ta" id={id + k + 'm'} rows={2} maxLength={1024} value={x.message} onChange={(e) => set(k + '.message', e.target.value)} />
          <Count n={x.message.length} max={1024} />
        </div>
        <div className="wz-f">
          <label className="fl" htmlFor={id + k + 'f'}>Footer note</label>
          <textarea className="ta" id={id + k + 'f'} rows={2} maxLength={250} value={x.footer} onChange={(e) => set(k + '.footer', e.target.value)} />
          <Count n={x.footer.length} max={250} />
        </div>
        <div className="wz-f">
          <span className="fl">Terms and conditions</span>
          <div className="wz-list wz-box2">
            <div className="trow">
              <span>Show T&amp;C</span>
              <div className="wz-rt">
                {d[other].tc.trim() && x.tc !== d[other].tc && (
                  <button className="btn sm" onClick={() => (set(k + '.tc', d[other].tc), set(k + '.tcOn', true))}>
                    Insert from {k === 'inv' ? 'quotes' : 'invoices'}
                  </button>
                )}
                <Sw checked={x.tcOn} onChange={(v) => set(k + '.tcOn', v)} />
              </div>
            </div>
            {x.tcOn && (
              <>
                <textarea className="ta" rows={2} maxLength={250} placeholder="Type T&C here…" aria-label="Terms and conditions" value={x.tc} onChange={(e) => set(k + '.tc', e.target.value)} />
                <Count n={x.tc.length} max={250} />
              </>
            )}
          </div>
        </div>
      </>
    )
  }
  const titleField = (k) => (
    <div className="wz-f">
      <label className="fl" htmlFor={id + k + 't'}>Document title</label>
      <input className="inp" id={id + k + 't'} value={d[k].title} maxLength={40} onChange={(e) => set(k + '.title', e.target.value)} />
    </div>
  )

  const seg = (k) => (
    <div className="bp-tabs" role="tablist" aria-label={(k === 'inv' ? 'Invoice' : 'Quote') + ' settings'}>
      {[['data', k === 'inv' ? 'Invoice' : 'Quote'], ['msg', 'Email']].map(([v, l]) => (
        <button key={v} role="tab" aria-selected={view[k] === v} className={view[k] === v ? 'on' : undefined} onClick={() => setView((x) => ({ ...x, [k]: v }))}>
          {l}
        </button>
      ))}
    </div>
  )
  const emailForm = (k) => <EmailForm key={k} kind={k} email={d[k].email} onChange={(v) => set(k + '.email', v)} />

  const pages = {
    general: (
      <>
        <div className="wz-f">
          <label className="fl" htmlFor={id + 'n'}>Template name</label>
          <input
            ref={nameRef}
            id={id + 'n'}
            className={'inp' + (err ? ' err' : '')}
            placeholder="Type"
            value={d.name}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => {
              set('name', e.target.value)
              if (e.target.value.trim()) setErr(false)
            }}
          />
          {err && <div className="errt">Enter a template name</div>}
        </div>
        <div className="pgrid">
          <div className="wz-f">
            <span className="fl" id={id + 'l'}>Language</span>
            <FlagSelect value={d.presets.language} opts={LANGUAGES} onChange={(v) => set('presets.language', v)} labelledBy={id + 'l'} />
          </div>
          <div className="wz-f">
            <span className="fl" id={id + 'c'}>Currency</span>
            <FlagSelect value={d.presets.currency} opts={CURRENCIES} onChange={(v) => set('presets.currency', v)} labelledBy={id + 'c'} />
          </div>
        </div>
        <div className="wz-f">
          <label className="fl" htmlFor={id + 'i'}>Item type</label>
          <select className="sel" id={id + 'i'} value={d.presets.itemType} onChange={(e) => set('presets.itemType', e.target.value)}>
            {ITEM_TYPES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      </>
    ),
    pick: (
      <div className="wz-pick">
        <div className="wz-q">
          <b>Which settings do you want to customise?</b>
          <span>Anything you don’t pick keeps your default settings.</span>
        </div>
        <div className="wz-docs">{PICKS.map(card)}</div>
      </div>
    ),
    inv: view.inv === 'msg' ? (
      <>
        {seg('inv')}
        {emailForm('inv')}
      </>
    ) : (
      <>
        {seg('inv')}
        {titleField('inv')}
        {docFields('inv')}
        <div className="wz-f">
          <span className="fl">Before invoice approval</span>
          <div className="wz-list">{tog('Show message “Review before approving”', 'inv.approval', d.inv.approval)}</div>
        </div>
      </>
    ),
    quo: view.quo === 'msg' ? (
      <>
        {seg('quo')}
        {emailForm('quo')}
      </>
    ) : (
      <>
        {seg('quo')}
        {titleField('quo')}
        <div className="wz-f">
          <span className="fl">Default quote validity</span>
          <div className="wz-list wz-box2">
            {tog('Show validity date to customer', 'quo.validOn', d.quo.validOn)}
            <select className="sel" aria-label="Quote validity" disabled={!d.quo.validOn} value={d.quo.valid} onChange={(e) => set('quo.valid', e.target.value)}>
              {['14 days', '30 days', '60 days', '90 days'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        </div>
        <div className="wz-f">
          <div className="wz-list wz-box2">
            <div className="trow">
              <span className="wz-l">
                Use invoice settings
                <small>Columns, totals, references, discounts, messages and T&amp;C follow the invoice</small>
              </span>
              <Sw
                checked={d.quo.same}
                onChange={(v) => {
                  set('quo.same', v)
                  // switching off starts from the invoice as it is now, edits on the Invoice step included
                  if (!v) SK.forEach((k) => setPatch('quo.' + k, clone(d.inv[k])))
                }}
              />
            </div>
          </div>
        </div>
        {!d.quo.same && docFields('quo')}
      </>
    ),
    // same controls as settings › Branding, scoped to this template
    brand: <BrandingForm b={d.brand} setB={(fn) => (pick.brand || setPick((p) => ({ ...p, brand: true })), setD((x) => ({ ...x, brand: typeof fn === 'function' ? fn(x.brand) : fn })))} />,
  }

  return (
    <>
      <nav className={'wz-nav' + (edit ? ' in' : '')} aria-label="Steps" inert={step === 'pick'}>
        <ol>
          {steps.map(([k, label], n) => {
            const st = k === step ? 'cur' : done(k) ? 'done' : 'todo'
            return (
              <li key={k}>
                <button className={'wz-st ' + st} onClick={() => k !== step && go(k)} aria-current={st === 'cur' ? 'step' : undefined}>
                  <span className="wz-n">{st === 'done' ? CHECK : n + 1}</span>
                  <span className="wz-l">
                    {label}
                    {sub(k) && <small>{sub(k)}</small>}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
      <div className={'wz-main' + (step === 'pick' ? ' pick' : '')}>
        <header className="wz-head">
          <h2>{edit ? orig.name : 'New template'}</h2>
          <button className="lv-x" onClick={onClose} aria-label="Close">
            {ICONS.close()}
          </button>
        </header>
        <div className="wz-body">
          <div className="wz-form" ref={bodyRef} key={step + (view[step] || '')}>
            {pages[step]}
          </div>
          <aside className="i3-pv" aria-label="Preview">
            {step === 'brand' ? (
              <BrandPreview b={d.brand} />
            ) : (step === 'inv' || step === 'quo') && view[step] === 'msg' ? (
              <EmailPreview kind={step} email={d[step].email} accent={(pick.brand ? d.brand : savedBranding()).main} />
            ) : (
              <TemplatePreview t={d} kind={pv} brand={pick.brand ? d.brand : savedBranding()} />
            )}
          </aside>
        </div>
        <footer className="wz-foot">
          {edit ? (
            <>
              <button className="btn wh ic-out" onClick={onClose}>Cancel</button>
              {orig.draft && <button className="btn wh ic-out" onClick={() => finish(true)}>Save as draft</button>}
              <button className="btn dark" onClick={() => finish(false)}>{orig.draft ? 'Create' : 'Save changes'}</button>
            </>
          ) : (
            <>
              <button className="btn wh ic-out" onClick={back}>Back</button>
              <button className="btn wh ic-out" onClick={() => finish(true)}>Save as draft</button>
              <button className="btn dark" onClick={cont}>{next ? 'Continue' : 'Create'}</button>
            </>
          )}
        </footer>
      </div>
    </>
  )
}

/** Fields the wizard edits that the tabbed editor doesn't have yet. */
export function wizardDraft(t) {
  return {
    ...clone(t),
    brand: clone(t.brand?.layout ? t.brand : savedBranding()), // new templates start from the company branding
    remind: t.remind ? clone(t.remind) : { before: true, on: true, after: false },
    // "Use invoice settings" is on by default; a quote that follows the invoice gets the invoice's values, so
    // switching it off starts from them
    quo: {
      ...(t.quo.same ? { ...clone(t.quo), ...Object.fromEntries(SK.map((k) => [k, clone(t.inv[k])])) } : clone(t.quo)),
      email: t.quo.email ? clone(t.quo.email) : defaultEmail('quo'),
    },
    inv: { ...clone(t.inv), email: t.inv.email ? clone(t.inv.email) : defaultEmail('inv') },
  }
}
