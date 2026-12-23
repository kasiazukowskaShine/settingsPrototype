import { useEffect, useRef, useState } from 'react'
import Icon, { ICONS } from '../Icon.jsx'
import { Sel, DateInput, UNITS, VATS, eur } from './InvoiceForm.jsx'
import { gross, net, newLine, num } from './lines.js'

const BOX = 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'
const WRENCH = 'M14 6a4 4 0 00-5 5l-5 5 2 2 5-5a4 4 0 005-5l-2 2-2-2z'
const KIND = { product: BOX, service: WRENCH }

export const Field = ({ id, label, children }) => (
  <div className="ed-f">
    <label className="icf-l" htmlFor={id}>
      {label}
    </label>
    {children}
  </div>
)

/**
 * Items section. Each line is in one of three states:
 *   idle      a white card, nothing in it yet (the first line starts here)
 *   editing   the card turns grey and shows Save; totals follow what is typed
 *   saved     a read-only row (title, qty × price, tags, line total); click it to edit again
 * "Add item" saves the line being edited and opens a fresh one; Save only saves.
 */
export default function Items({ d, set, toast }) {
  const lines = d.lines
  const [active, setActive] = useState(null)
  const focusId = useRef(null)

  useEffect(() => {
    if (!focusId.current) return
    document.getElementById('ed-t-' + focusId.current)?.focus()
    focusId.current = null
  }, [lines])

  const patch = (id, k, v) => set('lines', lines.map((l) => (l.id === id ? { ...l, [k]: v } : l)))
  const save = (l) => {
    if (!l.title.trim()) return toast('Add an item title first')
    set('lines', lines.map((x) => (x.id === l.id ? { ...x, saved: true } : x)))
    setActive(null)
  }
  const edit = (id) => {
    patch(id, 'saved', false)
    setActive(id)
    focusId.current = id
  }
  const add = () => {
    const open = lines.find((l) => !l.saved)
    if (open && !open.title.trim()) {
      // an empty line is already waiting: use it instead of stacking blank lines
      if (num(open.price) > 0) toast('Add an item title first')
      setActive(open.id)
      document.getElementById('ed-t-' + open.id)?.focus()
      return
    }
    const fresh = newLine()
    set('lines', [...lines.map((l) => (l.saved ? l : { ...l, saved: true })), fresh])
    setActive(fresh.id)
    focusId.current = fresh.id
  }

  return (
    <section className="ed-sec">
      <h3 className="ed-h">Items</h3>
      <ul className="ed-lines">
        {lines.map((l) =>
          l.saved ? (
            <li
              key={l.id}
              className="ed-ro"
              role="button"
              tabIndex={0}
              aria-label={'Edit ' + l.title}
              onClick={() => edit(l.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), edit(l.id))}
            >
              <div className="ed-ro-main">
                <b>{l.title}</b>
                <span>
                  {String(l.qty).trim() || '0'} × {eur(num(l.price))}
                </span>
                <div className="icf-tags">
                  <span className="icf-tag" title={l.kind === 'service' ? 'Service' : 'Product'}>
                    <Icon d={KIND[l.kind]} />
                  </span>
                  <span className="icf-tag">VAT {l.vat}</span>
                </div>
              </div>
              <b className="ed-ro-tot">{eur(net(l))}</b>
            </li>
          ) : (
            <li key={l.id} className={'ed-line' + (active === l.id ? ' on' : '')} onFocus={() => setActive(l.id)} onClick={() => setActive(l.id)}>
              <div className="ed-line-in">
                <div className="ed-f">
                  <label className="icf-l" htmlFor={'ed-t-' + l.id}>
                    Item title
                  </label>
                  <div className="icf-search">
                    <div className="icf-date">
                      <input id={'ed-t-' + l.id} className="inp" placeholder="Type to search or create" value={l.title} onChange={(e) => patch(l.id, 'title', e.target.value)} />
                      {ICONS.chevDown()}
                    </div>
                    <div className="icf-kind ed-kind" role="group" aria-label="Type">
                      {Object.keys(KIND).map((k) => (
                        <button key={k} type="button" className="ed-kb" aria-pressed={l.kind === k} aria-label={k === 'service' ? 'Service' : 'Product'} onClick={() => patch(l.id, 'kind', k)}>
                          <span className={l.kind === k ? 'on' : ''}>
                            <Icon d={KIND[k]} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="icf-three ed-three">
                  <Field id={'ed-dt-' + l.id} label="Date">
                    <DateInput id={'ed-dt-' + l.id} value={l.date} onChange={(v) => patch(l.id, 'date', v)} />
                  </Field>
                  <Field id={'ed-q-' + l.id} label="Quantity">
                    <input id={'ed-q-' + l.id} className="inp" value={l.qty} onChange={(e) => patch(l.id, 'qty', e.target.value)} />
                  </Field>
                  <Field id={'ed-u-' + l.id} label="Unit type">
                    <Sel id={'ed-u-' + l.id} value={l.unit} opts={UNITS} onChange={(v) => patch(l.id, 'unit', v)} />
                  </Field>
                  <Field id={'ed-p-' + l.id} label="Unit price">
                    <div className="icf-cur">
                      <input id={'ed-p-' + l.id} className="inp r" placeholder="0,00" value={l.price} onChange={(e) => patch(l.id, 'price', e.target.value)} />
                      <span>EUR</span>
                    </div>
                  </Field>
                  <Field id={'ed-v-' + l.id} label="VAT">
                    <Sel id={'ed-v-' + l.id} value={l.vat} opts={VATS} onChange={(v) => patch(l.id, 'vat', v)} />
                  </Field>
                  <Field id={'ed-tt-' + l.id} label="Total incl. VAT">
                    <div className="icf-cur">
                      <input id={'ed-tt-' + l.id} className="inp r" readOnly value={eur(gross(l)).replace(' EUR', '')} />
                      <span>EUR</span>
                    </div>
                  </Field>
                </div>
                {active === l.id && (
                  <div className="ed-save">
                    <button type="button" className="btn dark ed-pill" onClick={() => save(l)}>
                      Save
                    </button>
                  </div>
                )}
              </div>
            </li>
          )
        )}
      </ul>
      <button className="btn wh ed-add" onClick={add}>
        {ICONS.plus()}Add item{ICONS.chevDown('ch')}
      </button>
    </section>
  )
}
