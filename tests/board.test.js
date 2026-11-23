// Finance board: tests for board.js. Created 2026-11-23 (FINANCE-BOARD-1). Run: node tests/board.test.js
'use strict'
const assert = require('assert')
const B = require('../board.js')
let n = 0
function t(name, f) { f(); n++; console.log('ok', name) }

t('amounts in the ways banks write them', () => {
  assert.strictEqual(B.parseAmount('1,234.56', 'USD'), 123456)
  assert.strictEqual(B.parseAmount('1.234,56', 'EUR'), 123456)
  assert.strictEqual(B.parseAmount('-12.50', 'USD'), -1250)
  assert.strictEqual(B.parseAmount('(12.50)', 'USD'), -1250)
  assert.strictEqual(B.parseAmount('12,5', 'EUR'), 1250)
  assert.strictEqual(B.parseAmount('1.234', 'EUR'), 123400)
  assert.strictEqual(B.parseAmount('¥ 88.00', 'CNY'), 8800)
  assert.strictEqual(B.parseAmount('1500', 'JPY'), 1500)
  assert.strictEqual(B.parseAmount('', 'EUR'), null)
  assert.strictEqual(B.parseAmount('n/a', 'EUR'), null)
  assert.strictEqual(B.showAmount(-123456, 'USD'), '-USD 1,234.56')
  assert.strictEqual(B.showAmount(1500, 'JPY'), 'JPY 1,500')
})

t('dates: ISO, US, European, day above 12', () => {
  assert.strictEqual(B.parseDate('2026-11-21'), '2026-11-21')
  assert.strictEqual(B.parseDate('11/21/2026'), '2026-11-21')
  assert.strictEqual(B.parseDate('21/11/2026'), '2026-11-21')
  assert.strictEqual(B.parseDate('21.11.2026'), '2026-11-21')
  assert.strictEqual(B.parseDate('Beginning balance'), null)
})

t('a Bank of America statement, summary lines above the header', () => {
  const csv = 'Description,,Summary Amt.\nBeginning balance as of 11/01/2026,,"1,000.00"\n\n' +
    'Date,Description,Amount,Running Bal.\n11/01/2026,Beginning balance as of 11/01/2026,,"1,000.00"\n' +
    '11/20/2026,"HETZNER ONLINE, GMBH","-30.98","969.02"\n11/21/2026,PAYROLL,"2,500.00","3,469.02"\n'
  const r = B.importStatement(csv, 'USD', 'stmt.csv')
  assert.strictEqual(r.header, true)
  assert.strictEqual(r.lines.length, 2)
  assert.strictEqual(r.skipped, 1)
  assert.deepStrictEqual(r.lines.map(l => [l.date, l.minor, l.currency, l.note]),
    [['2026-11-20', -3098, 'USD', 'HETZNER ONLINE, GMBH'], ['2026-11-21', 250000, 'USD', 'PAYROLL']])
  assert.strictEqual(r.lines[0].from, 'import:stmt.csv')
})

t('a European statement: semicolons, debit and credit columns, currency column', () => {
  const csv = 'Datum;Popis;Výdaj;Príjem;Mena\n20.11.2026;Potraviny;12,40;;EUR\n21.11.2026;Výplata;;1.200,00;EUR\n22.11.2026;Alipay;88,00;;CNY\n'
  const r = B.importStatement(csv, 'USD', 'tatra.csv')
  assert.deepStrictEqual(r.lines.map(l => [l.date, l.minor, l.currency]),
    [['2026-11-20', -1240, 'EUR'], ['2026-11-21', 120000, 'EUR'], ['2026-11-22', -8800, 'CNY']])
})

t('no header found: nothing imported, every row counted as skipped', () => {
  const r = B.importStatement('a,b\n1,2\n', 'EUR', 'x.csv')
  assert.strictEqual(r.header, false); assert.strictEqual(r.lines.length, 0); assert.strictEqual(r.skipped, 2)
})

t('the same line twice is one line', () => {
  const a = [B.line('2026-11-20', -3098, 'USD', 'HETZNER', 'hand')]
  const m = B.merge(a, [B.line('2026-11-20', -3098, 'USD', 'hetzner ', 'import:x'), B.line('2026-11-21', 100, 'USD', 'x')])
  assert.strictEqual(m.added, 1); assert.strictEqual(m.duplicate, 1); assert.strictEqual(m.lines[0].date, '2026-11-21')
})

const week = B.weekOf(new Date(2026, 10, 23))
t('the week is the last seven days, today included', () => {
  assert.deepStrictEqual(week, { from: '2026-11-17', to: '2026-11-23' })
})

const recs = [
  { dir: 'out', kind: 'pay.intent', rid: 'p1', from: 'me', to: 'brain-b', body: { amount_minor: 5000, currency: 'EUR', reason: 'mix', rail: 'wise' }, answer: null, at: Date.UTC(2026, 10, 21) / 1000 },
  { dir: 'out', kind: 'pay.sent', rid: 'p1.sent', from: 'me', to: 'brain-b', body: { pid: 'p1', rail: 'wise', reference: 'T123' }, answer: 'confirm', at: Date.UTC(2026, 10, 22) / 1000 },
  { dir: 'out', kind: 'pay.intent', rid: 'p2', from: 'me', to: 'brain-b', body: { amount_minor: 2000, currency: 'EUR', reason: 'next', rail: 'wise' }, answer: null, at: Date.UTC(2026, 10, 23) / 1000 },
  { dir: 'in', kind: 'pay.intent', rid: 'p3', from: 'ana', to: 'me', body: { amount_minor: 1000, currency: 'USD', reason: 'loan back', rail: 'bank' }, answer: null, at: Date.UTC(2026, 10, 20) / 1000 },
  { dir: 'in', kind: 'pay.sent', rid: 'p3.sent', from: 'ana', to: 'me', body: { pid: 'p3', rail: 'bank', reference: '' }, answer: null, at: Date.UTC(2026, 10, 20) / 1000 },
]
t('payments from the record door: proposed, sent, received', () => {
  const p = B.payments(recs)
  const by = Object.fromEntries(p.map(x => [x.pid, x]))
  assert.strictEqual(by.p1.state, 'received'); assert.strictEqual(by.p1.reference, 'T123'); assert.strictEqual(by.p1.date, '2026-11-22')
  assert.strictEqual(by.p2.state, 'proposed')
  assert.strictEqual(by.p3.state, 'sent'); assert.strictEqual(by.p3.dir, 'in')
})

t('the money week per currency, never summed across currencies, records counted once', () => {
  const lines = [B.line('2026-11-20', -3098, 'USD', 'rent'), B.line('2026-11-19', -1240, 'EUR', 'food'), B.line('2026-11-10', -999, 'EUR', 'old')]
  const pays = B.payments(recs)
  let w = B.moneyWeek(lines, pays, week)
  assert.deepStrictEqual(w.cost, { USD: 3098, EUR: 1240 + 5000 })
  assert.deepStrictEqual(w.made, { USD: 1000 })
  assert.strictEqual(B.moneyText(w.cost), 'EUR 62.40, USD 30.98')
  // a statement row for the Wise transfer: the record no longer adds a second time
  w = B.moneyWeek(lines.concat([B.line('2026-11-23', -5000, 'EUR', 'WISE')]), pays, week)
  assert.deepStrictEqual(w.cost, { USD: 3098, EUR: 1240 + 5000 })
})

t('harmonics week: given and received receipts, scores of the given ones', () => {
  const ev = [
    { role: 'contributor', score: 0.8, at: Date.UTC(2026, 10, 22) / 1000, signed: true },
    { role: 'receiver', score: 0.5, at: Date.UTC(2026, 10, 21) / 1000, signed: true },
    { role: 'contributor', score: 1, at: Date.UTC(2026, 10, 1) / 1000, signed: true },
  ]
  assert.deepStrictEqual(B.harmonicsWeek(ev, week), { given: 1, received: 1, given_score: 0.8, signed: 2 })
})

t('tokens shown short', () => {
  assert.strictEqual(B.showTokens(1234), '1,234'); assert.strictEqual(B.showTokens(61000), '61k'); assert.strictEqual(B.showTokens(4621000), '4.6M')
})

console.log(n + ' passed')
