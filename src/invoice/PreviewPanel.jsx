import { useState } from 'react'
import Icon, { ICONS } from '../Icon.jsx'

const ZOOMS = [50, 75, 100, 125, 150]
export const TEMPLATES = ['Services by the hour', 'Standard', 'Products']

/** Grey preview panel: the sheet (children) centred, with page and zoom controls along the bottom (and a template select when onTemplate is given). */
export default function PreviewPanel({ children, template, onTemplate }) {
  const [zoom, setZoom] = useState(100)
  const step = (dir) => setZoom((z) => ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(z) + dir))])
  return (
    <section className="ed-pv" aria-label="Preview">
      <div className="ed-sheetwrap">
        <div className="ed-sheet" style={{ '--z': zoom / 100 }}>
          {children}
        </div>
      </div>
      <div className="ed-pvbar">
        {onTemplate && (
        <div className="ed-tplrow">
          <span>Template</span>
          <label className="ed-tpl">
            <select value={template} onChange={(ev) => onTemplate(ev.target.value)} aria-label="Template">
              {TEMPLATES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            {ICONS.chevDown('ch')}
          </label>
        </div>
        )}
        <div className="ed-ctl">
          <button className="ed-ib" disabled aria-label="Previous page">
            {ICONS.chevDown('up')}
          </button>
          <span>1/1</span>
          <button className="ed-ib" disabled aria-label="Next page">
            {ICONS.chevDown()}
          </button>
        </div>
        <i className="ed-div" aria-hidden="true" />
        <div className="ed-ctl">
          <button className="ed-ib" onClick={() => step(-1)} disabled={zoom === ZOOMS[0]} aria-label="Zoom out">
            <Icon d="M5 12h14" />
          </button>
          <span className="ed-zoom">{zoom}%</span>
          <button className="ed-ib" onClick={() => step(1)} disabled={zoom === ZOOMS[ZOOMS.length - 1]} aria-label="Zoom in">
            <Icon d="M12 5v14M5 12h14" />
          </button>
        </div>
      </div>
    </section>
  )
}
