// Invoice line items for the create editor. Totals count every line, saved or still being edited.
export const num = (s) => parseFloat(String(s ?? '').replace(/\s/g, '').replace(',', '.')) || 0
export const net = (l) => num(l.qty) * num(l.price)
export const gross = (l) => net(l) * (1 + num(l.vat) / 100)
export const linesTotal = (lines = []) => lines.reduce((s, l) => s + gross(l), 0)

let seq = 0
export const newLine = () => ({ id: 'l' + ++seq, title: '', kind: 'product', date: '19/02/26', qty: '1,00', unit: 'Stk.', price: '', vat: '21%', saved: false })
