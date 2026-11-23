/* Finance board: the numbers, without the page. Created 2026-11-23 (FINANCE-BOARD-1).
   Pure functions, no DOM, no fetch: statement rows in, money lines, week sums per currency, payment
   records from the record door, the harmonics and token week. Loaded by index.html as window.FinBoard
   and by tests/board.test.js under node. Three units, never converted into each other. */
(function (root) {
  'use strict'

  // ---- money: amounts as integer minor units, per currency ----
  var ZERO_DECIMAL = ['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'XAF', 'XOF', 'PYG', 'RWF']
  function decimals(cur) { return ZERO_DECIMAL.indexOf(String(cur || '').toUpperCase()) >= 0 ? 0 : 2 }
  function okCurrency(c) { return /^[A-Z]{3}$/.test(String(c || '')) }

  // "1,234.56", "1.234,56", "-12.50", "(12.50)", "12,5", "USD 30" -> signed minor units, or null.
  function parseAmount(text, cur) {
    var s = String(text == null ? '' : text).trim()
    if (!s) return null
    var neg = /^\(.*\)$/.test(s) || /^-|^−|-$/.test(s.replace(/[A-Za-z$€¥£\s]/g, ''))
    s = s.replace(/[^0-9.,]/g, '')
    if (!/[0-9]/.test(s)) return null
    var lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',')
    var dec = -1
    if (lastDot >= 0 && lastComma >= 0) dec = Math.max(lastDot, lastComma)
    else if (lastComma >= 0) dec = (s.length - lastComma - 1 <= 2) ? lastComma : -1
    else if (lastDot >= 0) dec = (s.split('.').length === 2 && s.length - lastDot - 1 !== 3) ? lastDot : -1
    var whole = (dec >= 0 ? s.slice(0, dec) : s).replace(/[.,]/g, '')
    var frac = dec >= 0 ? s.slice(dec + 1).replace(/[.,]/g, '') : ''
    var d = decimals(cur)
    frac = (frac + '00').slice(0, d)
    var minor = parseInt((whole || '0') + frac, 10)
    if (!isFinite(minor)) return null
    return neg ? -minor : minor
  }
  function showAmount(minor, cur) {
    var d = decimals(cur), n = Math.abs(minor) / Math.pow(10, d)
    var s = n.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return (minor < 0 ? '-' : '') + (cur || '') + ' ' + s
  }

  // ---- dates ----
  function pad(n) { return (n < 10 ? '0' : '') + n }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) }
  // "2026-11-21", "11/21/2026" (US first), "21/11/2026" when the first part is above 12, "21.11.2026".
  function parseDate(text) {
    var s = String(text || '').trim(), m
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return mk(+m[1], +m[2], +m[3])
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/))) return mk(yr(m[3]), +m[2], +m[1])
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) return +m[1] > 12 ? mk(yr(m[3]), +m[2], +m[1]) : mk(yr(m[3]), +m[1], +m[2])
    return null
    function yr(y) { y = +y; return y < 100 ? 2000 + y : y }
    function mk(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; return y + '-' + pad(mo) + '-' + pad(d) }
  }
  // The week the board shows: the last seven days, today included (as scripts/finance.py counts).
  function weekOf(today) {
    var t = today instanceof Date ? today : new Date()
    var lo = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6)
    return { from: iso(lo), to: iso(t) }
  }
  function inWeek(day, w) { return !!day && day >= w.from && day <= w.to }
  function dayOfEpoch(sec) {
    if (sec == null || sec === '') return null
    var n = Number(sec)
    var d = isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(sec)
    return isNaN(d) ? null : iso(d)
  }

  // ---- statements: CSV with a header row somewhere near the top ----
  function csvRows(text) {
    var rows = [], row = [], cell = '', q = false
    var s = String(text || '').replace(/^﻿/, '')
    var sep = guessSep(s)
    for (var i = 0; i < s.length; i++) {
      var c = s[i]
      if (q) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++ } else q = false }
        else cell += c
      } else if (c === '"') q = true
      else if (c === sep) { row.push(cell); cell = '' }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
      else cell += c
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== '' }) })
  }
  function guessSep(s) {
    var head = s.split(/\r?\n/).slice(0, 12).join('\n')
    var counts = { ',': 0, ';': 0, '\t': 0 }
    for (var i = 0; i < head.length; i++) if (counts[head[i]] !== undefined) counts[head[i]]++
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] })[0]
  }
  // Column names banks use, in the board's five languages and a few more.
  var COL = {
    date: /^(date|posted|posting date|transaction date|booking date|value date|datum|buchungstag|valuta|dátum|дата|ημερομηνία|日期|交易日期)/i,
    amount: /^(amount|value|sum|betrag|suma|čiastka|сумма|ποσό|金额|交易金额)/i,
    debit: /^(debit|withdrawal|out|soll|výdaj|расход|χρέωση|支出)/i,
    credit: /^(credit|deposit|in|haben|príjem|приход|πίστωση|收入)/i,
    note: /^(description|payee|memo|name|details|narrative|reference|verwendungszweck|beschreibung|popis|описание|назначение|περιγραφή|摘要|备注|交易对方)/i,
    currency: /^(currency|ccy|währung|mena|валюта|νόμισμα|币种|货币)/i,
  }
  function findHeader(rows) {
    for (var i = 0; i < Math.min(rows.length, 30); i++) {
      var r = rows[i].map(function (x) { return String(x).trim() })
      var at = {}
      Object.keys(COL).forEach(function (k) { r.forEach(function (c, j) { if (at[k] === undefined && COL[k].test(c)) at[k] = j }) })
      if (at.date !== undefined && (at.amount !== undefined || at.debit !== undefined || at.credit !== undefined)) return { index: i, at: at }
    }
    return null
  }
  // importStatement(text, currency, fileName) -> { lines, skipped, header }. Rows without a date or an
  // amount are skipped and counted; balance lines ("Beginning balance") carry no amount column value.
  function importStatement(text, currency, fileName) {
    var rows = csvRows(text), hd = findHeader(rows)
    if (!hd) return { lines: [], skipped: rows.length, header: false }
    var out = [], skipped = 0, a = hd.at
    rows.slice(hd.index + 1).forEach(function (r) {
      var cur = (a.currency !== undefined && okCurrency(String(r[a.currency] || '').trim().toUpperCase())) ? String(r[a.currency]).trim().toUpperCase() : currency
      var day = parseDate(r[a.date])
      var minor = null
      if (a.amount !== undefined) minor = parseAmount(r[a.amount], cur)
      if (minor === null && (a.debit !== undefined || a.credit !== undefined)) {
        var dbt = a.debit !== undefined ? parseAmount(r[a.debit], cur) : null
        var cdt = a.credit !== undefined ? parseAmount(r[a.credit], cur) : null
        if (dbt) minor = -Math.abs(dbt); else if (cdt) minor = Math.abs(cdt)
      }
      if (!day || minor === null || minor === 0) { skipped++; return }
      var note = a.note !== undefined ? String(r[a.note] || '').trim().slice(0, 160) : ''
      out.push(line(day, minor, cur, note, 'import:' + String(fileName || 'statement').slice(0, 80)))
    })
    return { lines: out, skipped: skipped, header: true }
  }

  // ---- the owner's own lines ----
  // line(day, signedMinor, currency, note, from) -> { id, date, minor (signed: out is negative), currency, note, from }
  function line(day, minor, cur, note, from) {
    return { id: key({ date: day, minor: minor, currency: cur, note: note }), date: day, minor: minor, currency: cur, note: note || '', from: from || 'hand' }
  }
  function key(l) { return [l.date, l.minor, l.currency, String(l.note || '').toLowerCase().replace(/\s+/g, ' ').trim()].join('|') }
  // merge(kept, incoming) -> { lines, added, duplicate }: the same date, amount, currency and note is one line.
  function merge(kept, incoming) {
    var seen = {}, out = (kept || []).slice(), added = 0, dup = 0
    out.forEach(function (l) { seen[key(l)] = true })
    ;(incoming || []).forEach(function (l) { var k = key(l); if (seen[k]) { dup++; return } seen[k] = true; out.push(l); added++ })
    out.sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : 0 })
    return { lines: out, added: added, duplicate: dup }
  }

  // ---- payment records (the record door, kinds pay.*) ----
  // payments(records) -> [{ pid, dir: 'out'|'in', minor, currency, reason, rail, reference, state, date }]
  // state: 'proposed' (intent kept, nothing sent), 'sent' (paid by hand, waiting for "received"),
  // 'received' (the payee pressed received), 'declined'. All of them were paid, if at all, by hand.
  function payments(records) {
    var intents = {}, sent = {}
    ;(records || []).forEach(function (r) {
      if (r.kind === 'pay.intent') intents[r.rid] = r
      else if (r.kind === 'pay.sent' && r.body && r.body.pid) sent[r.body.pid] = r
    })
    return Object.keys(intents).map(function (pid) {
      var it = intents[pid], b = it.body || {}, s = sent[pid]
      var state = it.answer === 'decline' ? 'declined' : !s ? 'proposed' : s.answer === 'confirm' ? 'received' : s.answer === 'decline' ? 'declined' : 'sent'
      var cur = okCurrency(b.currency) ? b.currency : '???'
      return {
        pid: pid, dir: it.dir === 'in' ? 'in' : 'out', minor: Number.isInteger(b.amount_minor) ? b.amount_minor : 0,
        currency: cur, reason: String(b.reason || ''), rail: String(b.rail || (s && s.body && s.body.rail) || ''),
        reference: s && s.body ? String(s.body.reference || '') : '', state: state,
        date: dayOfEpoch((s && s.at) || it.at), peer: it.dir === 'in' ? it.from : it.to,
      }
    }).sort(function (x, y) { return String(y.date || '') < String(x.date || '') ? -1 : 1 })
  }
  // A recorded payment counts in the week once it was sent or received, unless a statement or hand line
  // with the same currency and amount sits within three days (then the statement row already counts it).
  function matches(p, lines) {
    if (!p.date) return false
    var t = Date.parse(p.date)
    return (lines || []).some(function (l) {
      return l.currency === p.currency && Math.abs(l.minor) === p.minor && (l.minor < 0) === (p.dir === 'out') &&
        Math.abs(Date.parse(l.date) - t) <= 3 * 864e5
    })
  }

  // moneyWeek(lines, pays, week) -> { cost: {CUR: minor}, made: {CUR: minor}, count }
  function moneyWeek(lines, pays, w) {
    var cost = {}, made = {}, n = 0
    function add(o, cur, v) { o[cur] = (o[cur] || 0) + v }
    ;(lines || []).forEach(function (l) { if (!inWeek(l.date, w)) return; n++; if (l.minor < 0) add(cost, l.currency, -l.minor); else add(made, l.currency, l.minor) })
    ;(pays || []).forEach(function (p) {
      if ((p.state !== 'sent' && p.state !== 'received') || !inWeek(p.date, w) || matches(p, lines)) return
      n++; add(p.dir === 'out' ? cost : made, p.currency, p.minor)
    })
    return { cost: cost, made: made, count: n }
  }
  function moneyText(o) {
    var ks = Object.keys(o || {}).sort()
    return ks.length ? ks.map(function (c) { return showAmount(o[c], c) }).join(', ') : ''
  }

  // ---- harmonics: what this brain gave and received this week, as receipts ----
  // role 'contributor' = this brain gave a contribution another brain scored; 'receiver' = it took one in.
  function harmonicsWeek(events, w) {
    var given = 0, received = 0, givenScore = 0, signed = 0
    ;(events || []).forEach(function (e) {
      if (!inWeek(dayOfEpoch(e.at), w)) return
      if (e.signed) signed++
      if (e.role === 'contributor') { given++; givenScore += Number(e.score) || 0 } else if (e.role === 'receiver') received++
    })
    return { given: given, received: received, given_score: Math.round(givenScore * 1000) / 1000, signed: signed }
  }

  // ---- tokens ----
  function showTokens(n) {
    n = Number(n) || 0
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M'
    if (n >= 1e4) return Math.round(n / 1e3) + 'k'
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }

  var api = {
    decimals: decimals, okCurrency: okCurrency, parseAmount: parseAmount, showAmount: showAmount,
    parseDate: parseDate, weekOf: weekOf, inWeek: inWeek, dayOfEpoch: dayOfEpoch, iso: iso,
    csvRows: csvRows, importStatement: importStatement, line: line, merge: merge,
    payments: payments, matches: matches, moneyWeek: moneyWeek, moneyText: moneyText,
    harmonicsWeek: harmonicsWeek, showTokens: showTokens,
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.FinBoard = api
})(this)
