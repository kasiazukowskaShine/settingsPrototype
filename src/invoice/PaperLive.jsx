import { useLayoutEffect, useRef, useState } from 'react'
import { brandVars } from '../Paper.jsx'
import { gross, net, num } from './lines.js'

const money = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
// demo addresses: the prototype only knows names
const ADDRESS = ['12 Rue de Rivoli', '75001 Paris, France']
const SK = (w) => <i className="sk" style={{ width: w }} />

function Party({ label, name }) {
  return (
    <div>
      <small>{label}</small>
      {name ? (
        <div className="fill">
          <b>{name}</b>
          <br />
          {ADDRESS[0]}
          <br />
          {ADDRESS[1]}
        </div>
      ) : (
        <>
          {SK('84%')}
          {SK('70%')}
          {SK('56%')}
        </>
      )}
    </div>
  )
}

/**
 * A4 preview of the invoice being created. Everything the user has not filled in yet is a grey skeleton bar;
 * it turns into real text as the form is completed. Laid out at 380px wide and scaled to the sheet's width.
 */
export default function PaperLive({ d, brand }) {
  const wrap = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = wrap.current
    const update = () => el.clientWidth && setScale(el.clientWidth / 380)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const rows = d.lines.map((l) => ({ ...l, filled: !!(l.title.trim() || num(l.price)) }))
  const ex = d.lines.reduce((s, l) => s + net(l), 0)
  const inc = d.lines.reduce((s, l) => s + gross(l), 0)

  return (
    <div className="pw" ref={wrap}>
      <div className="paper live" style={{ ...brandVars(brand), transform: `scale(${scale})` }}>
        <div className="ph">
          <div className={'logo' + (brand?.logo ? ' has-img' : '')}>{brand?.logo ? <img src={brand.logo} alt="" /> : 'LOGO'}</div>
          <div className="tt">
            <b>Invoice</b>
            <span>No. {d.number.replace(/^invoice\s*-\s*/i, '')}</span>
            <br />
            <span>Issued {d.issue}</span>
          </div>
        </div>
        <div className="adr">
          <Party label="From" name={d.issuer} />
          <Party label="Bill to" name={d.customer} />
        </div>
        <table>
          <thead>
            <tr>
              {['Description', 'Qty', 'Unit price', 'VAT', 'Amount'].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {r.filled ? (
                  <>
                    <td className="fill">{r.title || '—'}</td>
                    <td className="fill">{r.qty}</td>
                    <td className="fill">{money(num(r.price))}</td>
                    <td className="fill">{r.vat}</td>
                    <td className="fill">{money(net(r))}</td>
                  </>
                ) : (
                  ['46%', '60%', '70%', '60%', '70%'].map((w, i) => <td key={i}>{SK(w)}</td>)
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tot">
          <div>
            <span>Total excl. VAT</span>
            <span>{money(ex)}</span>
          </div>
          <div>
            <span>VAT</span>
            <span>{money(inc - ex)}</span>
          </div>
          <div className="g">
            <span>Total incl. VAT</span>
            <span>{money(inc)}</span>
          </div>
        </div>
        <div className="fo">
          <p>
            Payment terms: 30 days. No early-payment discount. In case of late payment, a fixed recovery indemnity of €40 applies, plus penalties at 3× the legal interest rate.
          </p>
        </div>
      </div>
    </div>
  )
}
