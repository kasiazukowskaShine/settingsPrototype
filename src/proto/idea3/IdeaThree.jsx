import { useEffect, useRef, useState } from 'react'
import Paper, { Thumb } from '../../Paper.jsx'
import { Form } from '../../TemplateEditor.jsx'
import { ICONS } from '../../Icon.jsx'
import SpotlightSearch from '../../SpotlightSearch.jsx'
import { TYL, clone, eff, newTpl, setP } from '../../data.js'
import { Flag, LANGUAGES } from '../../GeneralPresets.jsx'
import TemplateWizard, { wizardDraft } from './TemplateWizard.jsx'
import { useVariant } from '../store.js'
import BrandingPage, { brandFor } from './BrandingPage.jsx'
import { TemplatePreview } from './Layouts.jsx'
import './idea3.css'

/**
 * Idea 3: settings is a page inside the app shell (the real sidebar stays visible) with a Templates list and a
 * preview panel. Creating or editing a template goes full screen: back arrow + title on the left, Save draft /
 * Create in the header, tabs and form on the left, live preview on the right.
 */
// V3 cards: what a template changes compared with the company defaults, as short chips ("FR", "USD", "15 days", "No VAT column")
const COLS = [['date', 'Date'], ['qty', 'Quantity'], ['unit', 'Unit'], ['price', 'Unit price'], ['vat', 'VAT']]
const REFS = [['po', 'PO number'], ['ref', 'Reference number'], ['cust', 'Customer ID']]
function customChips(t, base) {
  const x = wizardDraft(t)
  const out = []
  const p = x.presets, bp = base.presets
  if (p.language !== bp.language) {
    const l = LANGUAGES.find((o) => o.value === p.language)
    out.push({ key: 'lang', flag: l?.flag, text: p.language.slice(0, 2).toUpperCase(), title: p.language })
  }
  if (p.currency !== bp.currency) out.push({ key: 'cur', text: p.currency })
  if (p.terms !== bp.terms) out.push({ key: 'terms', text: p.terms })
  if (p.itemType !== bp.itemType) out.push({ key: 'item', text: p.itemType + ' items' })
  if (t.picks?.brand) out.push({ key: 'brand', text: 'Custom branding' })
  if (x.inv.title !== base.inv.title) out.push({ key: 'title', text: `“${x.inv.title}” title` })
  COLS.forEach(([k, l]) => !x.inv.cols[k] && base.inv.cols[k] && out.push({ key: 'c' + k, text: `No ${l} column` }))
  const { totalEx: ex, totalInc: inc } = x.inv.cols
  if (!(ex && inc)) out.push({ key: 'tot', text: ex ? 'Excl. VAT total only' : 'Incl. VAT total only' })
  REFS.forEach(([k, l]) => !x.inv.refs[k] && base.inv.refs[k] && out.push({ key: 'r' + k, text: `No ${l}` }))
  if (t.picks?.quo) {
    if (!x.quo.validOn) out.push({ key: 'qv', text: 'No quote validity' })
    else if (x.quo.valid !== base.quo.valid) out.push({ key: 'qv', text: `Quotes valid ${x.quo.valid}` })
    if (x.quo.title !== base.quo.title) out.push({ key: 'qt', text: `“${x.quo.title}” quote title` })
  }
  if (JSON.stringify(x.remind) !== JSON.stringify(base.remind))
    out.push({ key: 'rem', text: Object.values(x.remind).some(Boolean) ? 'Custom reminders' : 'No reminders' })
  return out
}

const PAGES = ['Logo & branding', 'Payments & reminders', 'Compliance', 'E-invoices']

export default function IdeaThree({ templates, setTemplates, toast, onClose, lumen = false, sheet = true, fit = false, wizard = false }) {
  const [E, setE] = useState(null) // { mode, draft, orig, tab, err }
  const [W, setW] = useState(null) // V3: { draft, mode, start } for the step layout (create and edit)
  const wDirty = useRef(false)
  const bDirty = useRef(false) // V3 Branding page has unsaved changes
  const BRAND = 'Branding'
  const pages = wizard ? [BRAND, ...PAGES.slice(1)] : PAGES
  // V3: leaving the Branding page (another page, or closing settings) asks first when it has unsaved changes
  const leave = (next) => {
    if (page === BRAND && bDirty.current) setDlg({ msg: 'Your branding changes haven’t been saved.', next: () => ((bDirty.current = false), next()) })
    else next()
  }
  const [hover, setHover] = useState(0)
  const [dlg, setDlg] = useState(null)
  const [page, setPage] = useState('') // '' = templates list, otherwise a placeholder settings page
  const [hl, setHl] = useState(null)
  const [menu, setMenu] = useState(null) // V3: id of the template whose ⋯ menu is open
  // V3 prototype setting "Template footer": click selects a card and a footer holds its actions, instead of ⋯ menus
  const footV = useVariant('f')
  const foot = wizard && footV === 2
  const grid = wizard && footV === 3 // "No preview": templates as a grid of cards with thumbnails, no preview panel
  const [sel, setSel] = useState(null)
  const selT = foot ? templates.find((x) => x.id === sel) : null
  const [focusField, setFocusField] = useState(null)
  const nameRef = useRef(null)
  const bodyRef = useRef(null)

  const dirty = !!E && JSON.stringify(E.draft) !== JSON.stringify(E.orig)
  const askDiscard = (next) => {
    if (!dirty) return next()
    setDlg({ msg: E.mode === 'create' ? 'Your new template hasn’t been saved.' : `Changes to “${E.orig.name}” haven’t been saved.`, next })
  }
  const backToList = () => setE(null)

  const openCreate = () => {
    const t = newTpl('', false)
    t.updated = 'just now'
    if (wizard) {
      wDirty.current = false
      return setW({ draft: wizardDraft(t), mode: 'create' })
    }
    setE({ mode: 'create', draft: t, orig: clone(t), tab: 'general', err: false })
  }
  const openEdit = (id, tab = 'general', field) => {
    const t = templates.find((x) => x.id === id)
    if (wizard) {
      wDirty.current = false
      // settings search lands on the matching step when the template has one
      const start = (tab === 'inv' || tab === 'quo') && (!t.picks || t.picks[tab]) ? tab : 'general'
      return setW({ draft: wizardDraft(t), mode: 'edit', start })
    }
    setE({ mode: 'edit', draft: clone(t), orig: clone(t), tab, err: false })
    setFocusField(field ? { id: field, n: Date.now() } : null)
  }
  const gotoRes = (r) => {
    const go = () => {
      setPage('')
      openEdit(r.tpl, r.tab, r.field)
    }
    if (E && E.draft.id !== r.tpl) askDiscard(go)
    else go()
  }
  // Scroll to and briefly highlight a field reached from settings search.
  useEffect(() => {
    if (!focusField || !E) return
    let off
    const on = setTimeout(() => {
      const el = document.getElementById('f-' + focusField.id)
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      setHl(focusField.id)
      off = setTimeout(() => setHl(null), 1900)
    }, 80)
    return () => {
      clearTimeout(on)
      clearTimeout(off)
    }
  }, [focusField])
  const set = (path, val) =>
    setE((e) => {
      const d = clone(e.draft)
      setP(d, path, val)
      return { ...e, draft: d, err: path === 'name' && val.trim() ? false : e.err }
    })
  const setTab = (tab) => {
    setE((e) => ({ ...e, tab }))
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }
  const paste = (p) => {
    const o = p === 'inv' ? 'quo' : 'inv'
    const d = clone(E.draft)
    const src = o === 'quo' && d.quo.same ? d.inv : d[o]
    d[p].tc = src.tc
    d[p].tcOn = true
    setE({ ...E, draft: d })
    toast('Terms copied from ' + (o === 'inv' ? 'invoices' : 'quotes'))
  }

  const closeWizard = () =>
    wDirty.current
      ? setDlg({ msg: W.mode === 'edit' ? `Changes to “${W.draft.name}” haven’t been saved.` : 'Your new template hasn’t been saved.', next: () => setW(null) })
      : setW(null)
  const save = (asDraft) => {
    const d = clone(E.draft)
    if (!d.name.trim()) {
      setE({ ...E, err: true, tab: 'general' })
      return
    }
    commit(d, asDraft, E.mode)
  }
  const commit = (d, asDraft, mode) => {
    d.name = d.name.trim()
    d.updated = 'just now'
    d.draft = asDraft
    if (asDraft) d.isDef = false
    let next = mode === 'create' ? [...templates, d] : templates.map((x) => (x.id === d.id ? d : x))
    if (d.isDef) next = next.map((x) => ({ ...x, isDef: x.id === d.id }))
    if (!next.some((x) => x.isDef)) next[0] = { ...next[0], isDef: true, draft: false }
    setTemplates(next)
    // V3 lands back on the default in the preview (the footer variant selects the saved template instead)
    setHover(wizard ? -1 : next.findIndex((x) => x.id === d.id))
    if (foot && !asDraft) setSel(d.id)
    toast(asDraft ? 'Draft saved.' : mode === 'create' ? 'Template created. It now appears when you create a document.' : 'Template saved. Changes apply to new documents.')
    backToList()
    setW(null)
  }

  // V3 ⋯ menu actions on a template
  const setDefault = (x) => {
    setTemplates(templates.map((y) => ({ ...y, isDef: y.id === x.id, draft: y.id === x.id ? false : y.draft })))
    toast(`“${x.name}” is now your default template.`)
  }
  const duplicate = (x) => {
    const c = { ...clone(x), id: newTpl('', false).id, name: x.name + ' (copy)', isDef: false, updated: 'just now' }
    const i = templates.findIndex((y) => y.id === x.id)
    setTemplates([...templates.slice(0, i + 1), c, ...templates.slice(i + 1)])
    setHover(i + 1)
    if (foot) setSel(c.id)
    toast('Template duplicated.')
  }
  const remove = (x) =>
    setDlg({
      title: 'Delete template?',
      msg: `“${x.name}” will be removed. Documents already created with it won’t change.`,
      ok: 'Delete',
      danger: true,
      next: () => {
        let next = templates.filter((y) => y.id !== x.id)
        if (!next.some((y) => y.isDef)) next[0] = { ...next[0], isDef: true, draft: false }
        setTemplates(next)
        setHover(0)
        setSel(null)
        toast('Template deleted.')
      },
    })
  // footer variant: a click outside the cards (and the footer, the preview switch, the delete dialog) deselects and hides the footer
  useEffect(() => {
    if (sel == null) return
    const off = (e) => !e.target.closest('.tl-card, .tl-foot, .dlg, .pm') && setSel(null)
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [sel])
  // the ⋯ menu closes on an outside click
  useEffect(() => {
    if (menu == null) return
    const off = (e) => !e.target.closest('.tl-menu, .tl-more') && setMenu(null)
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [menu])

  useEffect(() => {
    if (E?.err && nameRef.current) nameRef.current.focus()
  }, [E?.err])

  // Escape closes the innermost layer: dialog, editor, then settings.
  const latest = useRef()
  latest.current = { dlg, E, W, menu, askDiscard, onClose, closeWizard, leave }
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const s = latest.current
      if (s.dlg) setDlg(null)
      else if (s.menu != null) setMenu(null)
      else if (s.W) s.closeWizard()
      else if (s.E) s.askDiscard(() => setE(null))
      else s.leave(s.onClose)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // footer variant: the preview shows the selected template, or the default one when nothing is selected (hover doesn't change it)
  const t = foot ? selT || templates.find((x) => x.isDef) || templates[0] : templates[hover] || templates.find((x) => x.isDef) || templates[0] // hover -1 = pointer left the list
  const hasQuo = (x) => !!x?.picks?.quo
  const [base] = useState(() => wizardDraft(newTpl('', false))) // company defaults the "Custom" chips compare against
  // "Custom FR USD 15 days No VAT column", at most 4 chips then "+N"; templates that change nothing say so
  const custom = (x) => {
    const c = customChips(x, base)
    if (!c.length) return <span className="tl-cl">Default settings</span>
    const shown = c.slice(0, 4)
    const rest = c.slice(4)
    return (
      <>
        <span className="tl-cl">Custom</span>
        {shown.map((o) => (
          <span key={o.key} className="chip" title={o.title}>
            {o.flag && <Flag code={o.flag} />}
            {o.text}
          </span>
        ))}
        {rest.length > 0 && (
          <span className="chip" title={rest.map((o) => o.title || o.text).join(', ')}>
            +{rest.length}
          </span>
        )}
      </>
    )
  }
  const pv = E ? (E.tab === 'quo' ? 'quo' : 'inv') : 'inv'
  const isDraftTpl = E?.mode === 'edit' && E.orig.draft

  return (
    <>
      {/* One frame for list, editor and V3 wizard, so switching between them animates inside it instead of swapping it */}
      <div className={'i3' + (lumen || W ? ' lm' : '') + (sheet || W ? ' sheet' : '') + (fit && !W ? ' fit' : '') + (E ? ' full' : '') + (W ? ' wz' : '') + (wizard ? ' v3' : '')} role="dialog" aria-modal="true" aria-label={W ? (W.mode === 'edit' ? 'Template editor' : 'New template') : E ? 'Template editor' : 'Settings'}>
        {/* the settings menu stays mounted under the wizard too, so it can slide out (and back) like it does for the editor */}
        <aside className="snav i3-nav" aria-hidden={E || W ? 'true' : undefined} inert={!!(E || W)}>
            <h3>Settings</h3>
            <SpotlightSearch templates={templates} onPick={gotoRes} />
            <div className="sgrp">
              {ICONS.receipt()}Documents{ICONS.chevDown('ch')}
            </div>
            {pages.map((p) => (
              <button key={p} className={'sit' + (page === p ? ' on' : '')} onClick={() => page !== p && leave(() => setPage(p))}>
                {p}
              </button>
            ))}
            <button className={'sit' + (!page ? ' on' : '')} onClick={() => page && leave(() => setPage(''))}>
              Templates
            </button>
        </aside>
        {W ? (
          <TemplateWizard key={W.mode + W.draft.id} draft={W.draft} mode={W.mode} start={W.start} onSave={(d, asDraft) => commit(d, asDraft, W.mode)} onClose={closeWizard} onDirty={(v) => (wDirty.current = v)} />
        ) : (
        <div className="i3-main">
        <header className={'i3-head' + (E ? ' ed' : '')}>
          {E ? (
            <>
              <h2>
                <button className="back" onClick={() => askDiscard(backToList)} aria-label="Back to templates">
                  {ICONS.back()}
                </button>
                <span className="i3-title">{E.mode === 'create' ? 'Create template' : E.orig.name}</span>
              </h2>
              <div className="i3-acts">
                {lumen ? (
                  <>
                    <button className="btn dark" onClick={() => save(false)}>
                      Save template
                    </button>
                    <button className="lv-x" onClick={() => askDiscard(onClose)} aria-label="Close settings">
                      {ICONS.close()}
                    </button>
                  </>
                ) : (
                  <>
                    {(E.mode === 'create' || isDraftTpl) && (
                      <button className="btn" onClick={() => save(true)}>
                        Save draft
                      </button>
                    )}
                    <button className="btn dark" onClick={() => save(false)}>
                      {E.mode === 'create' || isDraftTpl ? 'Create' : 'Save changes'}
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2>{page || 'Templates'}</h2>
              <div className="i3-acts">
                {!page && (
                  <button className={wizard ? 'btn' : 'btn dark'} onClick={openCreate}>
                    Create template
                  </button>
                )}
                <button className="lv-x" onClick={() => leave(onClose)} aria-label="Close settings">
                  {ICONS.close()}
                </button>
              </div>
            </>
          )}
        </header>

        {!E && page === BRAND ? (
          <BrandingPage toast={toast} onDirty={(v) => (bDirty.current = v)} />
        ) : (
        <div className={'i3-body' + ((!E && page) || (grid && !E) ? ' solo' : '')} ref={bodyRef}>
          <div className="i3-left">
            {E ? (
              <>
                <div className="i3-card">
                <div className="i3-tabs">
                  <div className="tabs" role="tablist">
                    {['general', 'inv', 'quo'].map((k) => (
                      <button key={k} className={'tab' + (E.tab === k ? ' on' : '')} role="tab" aria-selected={E.tab === k} onClick={() => setTab(k)}>
                        {TYL[k]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="i3-form" key={E.tab}>
                  <Form E={E} set={set} hl={hl} onPaste={paste} nameRef={nameRef} />
                </div>
                </div>
              </>
            ) : page ? (
              <div className="i3-card">
                <div className="ph-page">
                  <p>This page is not part of the prototype. Use Templates in the left menu.</p>
                </div>
              </div>
            ) : (
              wizard ? (
                <div className={'i3-card i3-list tl' + (grid ? ' tg' : '')} onMouseLeave={() => !foot && setHover(-1)}>
                  {templates.map((x, i) => {
                    const open = menu === x.id
                    const act = (fn) => () => {
                      setMenu(null)
                      fn(x)
                    }
                    const more = (
                      <button
                        className="tl-more"
                        aria-label={'More actions for ' + x.name}
                        aria-haspopup="menu"
                        aria-expanded={open}
                        onClick={() => setMenu(open ? null : x.id)}
                        onFocus={() => setHover(i)}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></svg>
                      </button>
                    )
                    const dropdown = open && (
                      <div className="tl-menu" role="menu">
                        {!x.isDef && !x.draft && <button role="menuitem" onClick={act(setDefault)}>Set as default</button>}
                        <button role="menuitem" onClick={act(duplicate)}>Duplicate</button>
                        <button role="menuitem" className="del" onClick={act(remove)} disabled={templates.length < 2}>
                          Delete
                        </button>
                      </div>
                    )
                    // "No preview": thumbnail on top, then name + badge + ⋯, chips, last updated
                    if (grid)
                      return (
                        <div key={x.id} className={'tg-card' + (open ? ' open' : '')}>
                          <button className="tl-hit" onClick={() => openEdit(x.id)} aria-label={'Edit ' + x.name} />
                          <div className="tg-thumb" aria-hidden="true">
                            <div className="tg-paper">
                              <TemplatePreview t={x} brand={brandFor(x)} />
                            </div>
                          </div>
                          <div className="tg-info">
                            <div className="tg-top">
                              <span className="nm">{x.name}</span>
                              {x.draft ? <span className="bd dr">Draft</span> : x.isDef && <span className="bd">Default</span>}
                              <div className="tg-mw">
                                {more}
                                {dropdown}
                              </div>
                            </div>
                            <div className="su">Last edited {x.updated}</div>
                            <div className="tl-meta">{custom(x)}</div>
                          </div>
                        </div>
                      )
                    return (
                      <div key={x.id} className={'tcard tl-card' + (i === hover ? ' on' : '') + (open ? ' open' : '') + (foot ? ' ft' : '') + (foot && x.id === sel ? ' picked' : '')} onMouseEnter={() => setHover(i)}>
                        {/* the whole card opens the template (footer variant: selects it; double click opens); ⋯ sits above that hit area */}
                        {foot ? (
                          <button className="tl-hit" onClick={() => setSel(x.id)} onDoubleClick={() => openEdit(x.id)} onFocus={() => setHover(i)} aria-pressed={x.id === sel} aria-label={'Select ' + x.name} />
                        ) : (
                          <button className="tl-hit" onClick={() => openEdit(x.id)} onFocus={() => setHover(i)} aria-label={'Edit ' + x.name} />
                        )}
                        <div className="tl-main">
                          <div className="nm idea-nm">{x.name}</div>
                          <div className="su">Last edited {x.updated}</div>
                          <div className="tl-meta">{custom(x)}</div>
                        </div>
                        {x.draft ? <span className="bd dr">Draft</span> : x.isDef && <span className="bd">Default</span>}
                        {!foot && more}
                        {dropdown}
                      </div>
                    )
                  })}
                </div>
              ) : (
              <div className="i3-card i3-list">
                {templates.map((x, i) => (
                  <button key={x.id} className={'tcard' + (i === hover ? ' on' : '')} onClick={() => openEdit(x.id)} onMouseOver={() => setHover(i)} onFocus={() => setHover(i)}>
                    <Thumb />
                    <div style={{ minWidth: 0 }}>
                      <div className="nm idea-nm">{x.name}</div>
                      <div className="su">Last updated {x.updated}</div>
                    </div>
                    {x.draft ? <span className="bd dr">Draft</span> : x.isDef && <span className="bd">Default</span>}
                  </button>
                ))}
              </div>
              )
            )}
          </div>
          {(E || (!page && !grid)) && (
            <aside className={'i3-pv' + (wizard && !E ? ' tl-pv' : '')} aria-label="Preview">
              {/* V3: templates preview in their branding (own, or the company's from the Branding page); always the invoice, also for templates that cover quotes */}
              {wizard && !E ? <TemplatePreview t={t} brand={brandFor(t)} /> : <Paper s={eff(E ? E.draft : t, pv)} />}
            </aside>
          )}
        </div>
        )}
        {/* V3 "Template footer: Yes": actions for the selected template */}
        {foot && !E && !page && selT && (
          <footer className="i3-foot tl-foot">
            <button className="btn tl-del" onClick={() => remove(selT)} disabled={templates.length < 2} title={templates.length < 2 ? 'You need at least one template' : undefined}>
              {ICONS.trash()}Delete
            </button>
            <div className="tl-acts">
              {!selT.isDef && !selT.draft && (
                <button className="btn wh" onClick={() => setDefault(selT)}>
                  Set as default
                </button>
              )}
              <button className="btn wh" onClick={() => duplicate(selT)}>
                Duplicate
              </button>
              <button className="btn dark" onClick={() => openEdit(selT.id)}>
                Edit
              </button>
            </div>
          </footer>
        )}
        </div>
        )}
      </div>

      {dlg && (
        <div className="dlg">
          <div className="bx" role="alertdialog" aria-labelledby="i3dlgt">
            <h3 id="i3dlgt">{dlg.title || 'Discard changes?'}</h3>
            <p>{dlg.msg}</p>
            <div className="bt">
              <button className="btn" onClick={() => setDlg(null)}>
                {dlg.ok ? 'Cancel' : 'Keep editing'}
              </button>
              <button
                className={'btn dark' + (dlg.danger ? ' danger' : '')}
                onClick={() => {
                  const next = dlg.next
                  setDlg(null)
                  next()
                }}
              >
                {dlg.ok || 'Discard'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
