/* Finance board: money, harmonics and tokens on one screen. Created 2026-11-23 (FINANCE-BOARD-1, hbar:
   "all brains need to have like a finance board and this introduces all 3 systems: usd/eur/yuan |
   harmonics | tokens"). Replaces the 0.1.0 page; the box spend it showed lives on in box.js, drawn
   under the board only where the world's finance.json loads.

   Money: the owner's own lines and imported statements, in their own currencies, kept in the app's
   own store (the console keeps it per app; nothing is sent anywhere), plus payments recorded through
   the record door ("recorded, paid by hand"). Harmonics: standing and signed receipts from this
   brain's own ledger. Tokens: the reasoner's meter, and the four-cost ledger's figures where the box
   has one. One line beneath: this week's cost and yield, each in its own unit, never converted.
   Bridge: harmonics.read, meter.read, records.read (permission ledgers.read), ui.open, chat.ask. */
(function () {
  'use strict'
  var h = BF.h, F = window.FinBoard, X = window.FinText
  var KEY = 'finance.lines', LANG_KEY = 'finance.lang', CUR_KEY = 'finance.currency'
  var CURRENCIES = ['USD', 'EUR', 'CNY']
  var lang = X.pick(BF.store(LANG_KEY, null) || (navigator.languages && navigator.languages[0]) || navigator.language)
  function t(k, v) { return X.t(lang, k, v) }

  var state = { lines: BF.store(KEY, []) || [], pays: [], door: null, harm: null, harmErr: null, meter: null, meterErr: null, recErr: null, box: null, adding: false, importing: false }
  if (!Array.isArray(state.lines)) state.lines = []
  function saveLines() { BF.keep(KEY, state.lines) }

  // ---- reading the brain ----
  function why(e) {
    if (!e) return ''
    if (e.code === 'standalone') return t('not_attached')
    if (e.code === 'permission_denied' || e.code === 'unknown_intent') return t('need_update')
    return BF.say(e)
  }
  function readAll() {
    var a = BF.ask('harmonics.read', {}).then(function (r) { state.harm = r; state.harmErr = null }, function (e) { state.harm = null; state.harmErr = e })
    var b = BF.ask('meter.read', { window: '7d' }).then(function (r) { state.meter = r; state.meterErr = null }, function (e) { state.meter = null; state.meterErr = e })
    var c = BF.ask('records.read', {}).then(function (r) { state.door = !!(r && r.exists); state.pays = F.payments((r && r.records) || []); state.recErr = null },
      function (e) { state.door = null; state.pays = []; state.recErr = e })
    var d = window.FinBox ? window.FinBox.load().then(function (r) { state.box = r }) : Promise.resolve()
    return Promise.all([a, b, c, d]).then(draw)
  }

  // ---- the money column ----
  function amountSide(minor, cur) { return h('span.fb-amt' + (minor < 0 ? '.out' : '.in'), F.showAmount(minor, cur)) }
  function addForm() {
    var today = F.iso(new Date())
    var date = BF.input({ placeholder: t('date'), value: today, label: t('date') })
    var amount = BF.input({ placeholder: t('amount'), label: t('amount') })
    var note = BF.input({ placeholder: t('note'), label: t('note') })
    var dir = BF.chips({ options: [{ value: 'out', label: t('spent') }, { value: 'in', label: t('received') }], value: 'out' })
    var last = BF.store(CUR_KEY, 'USD')
    var other = BF.input({ placeholder: t('other') + ' (GBP, JPY...)', label: t('other') })
    other.classList.add('fb-cur-other')
    var cur = BF.chips({ options: CURRENCIES.map(function (c) { return { value: c, label: c } }).concat([{ value: '', label: t('other') }]),
      value: CURRENCIES.indexOf(last) >= 0 ? last : '', onChange: function (v) { other.classList.toggle('bf-hidden', v !== '') } })
    if (CURRENCIES.indexOf(last) >= 0) other.classList.add('bf-hidden'); else other.value = last
    function save() {
      var c = cur.value || String(other.value || '').trim().toUpperCase()
      var day = F.parseDate(date.value), minor = F.parseAmount(amount.value, c)
      if (!day || !F.okCurrency(c) || !minor) { BF.toast(t('bad_line'), true); return }
      minor = Math.abs(minor) * (dir.value === 'out' ? -1 : 1)
      var m = F.merge(state.lines, [F.line(day, minor, c, String(note.value || '').trim().slice(0, 160), 'hand')])
      state.lines = m.lines; saveLines(); BF.keep(CUR_KEY, c); state.adding = false; draw()
    }
    amount.addEventListener('keydown', function (e) { if (e.key === 'Enter') save() })
    note.addEventListener('keydown', function (e) { if (e.key === 'Enter') save() })
    return h('div.fb-form',
      h('div.fb-form-row', dir), h('div.fb-form-row', cur, other),
      h('div.fb-form-row.two', date, amount), note,
      h('div.bf-row', BF.button(t('save'), save, { primary: true, small: true }), BF.button(t('cancel'), function () { state.adding = false; draw() }, { ghost: true, small: true })))
  }
  function importZone() {
    var last = BF.store(CUR_KEY, 'USD')
    var cur = BF.chips({ options: CURRENCIES.map(function (c) { return { value: c, label: c } }), value: CURRENCIES.indexOf(last) >= 0 ? last : 'USD' })
    var zone = BF.drop({ accept: '.csv,text/csv,text/plain', title: t('drop_title'), hint: t('drop_hint'), onFiles: function (files) {
      var f = files[0]
      f.text().then(function (txt) {
        var r = F.importStatement(txt, cur.value, f.name)
        if (!r.header) { BF.toast(t('no_header'), true); return }
        var m = F.merge(state.lines, r.lines)
        state.lines = m.lines; saveLines(); state.importing = false; draw()
        BF.toast(t('imported', { a: m.added, d: m.duplicate, s: r.skipped }))
      })
    } })
    return h('div.fb-form', h('p.fb-small', t('statement_currency')), cur, zone,
      h('div.bf-row', BF.button(t('cancel'), function () { state.importing = false; draw() }, { ghost: true, small: true })))
  }
  function moneyColumn(week) {
    var lines = state.lines, pays = state.pays
    var kids = [h('p.fb-what', t('money_what'))]
    var wk = F.moneyWeek(lines, pays, week)
    if (lines.length || pays.length) {
      // One currency per line, spent beside received; never a sum across currencies.
      function half(label, o, cls) {
        var ks = Object.keys(o).sort()
        return h('div.fb-half', h('p.fb-small', label), ks.length ? ks.map(function (c) { return h('p.fb-big' + cls, F.showAmount(o[c], c)) }) : h('p.fb-big.dim', '–'))
      }
      kids.push(h('div.fb-figure', h('p.bf-label', t('this_week')),
        h('div.fb-halves', half(t('spent'), wk.cost, ''), half(t('received'), wk.made, '.in'))))
    }
    if (state.adding) kids.push(addForm())
    else if (state.importing) kids.push(importZone())
    else kids.push(h('div.bf-row.fb-actions', BF.button(t('add_line'), function () { state.adding = true; draw() }, { primary: true, small: true }),
      BF.button(t('import'), function () { state.importing = true; draw() }, { ghost: true, small: true })))
    if (!lines.length && !pays.length && !state.adding && !state.importing) kids.push(BF.empty(t('money_empty')))
    if (lines.length) {
      var shown = lines.slice(0, 6)
      kids.push(h('ul.bf-list.fb-list', shown.map(function (l) {
        return h('li.bf-item', h('div.bf-item-main', h('p.bf-item-title', l.note || '–'),
          h('p.bf-item-meta', l.date + ' · ' + (String(l.from).indexOf('import') === 0 ? t('from_statement') : t('by_hand')))),
        h('div.fb-side', amountSide(l.minor, l.currency),
          h('button.fb-x', { type: 'button', title: t('remove'), 'aria-label': t('remove'), onClick: function () {
            state.lines = state.lines.filter(function (x) { return x.id !== l.id }); saveLines(); draw()
          } }, '×')))
      })))
      if (lines.length > shown.length) kids.push(h('p.fb-small', t('more', { n: lines.length - shown.length })))
    }
    if (pays.length) {
      kids.push(h('p.bf-label.fb-sub', t('recorded')))
      kids.push(h('ul.bf-list.fb-list', pays.slice(0, 6).map(function (p) {
        var st = p.state === 'received' ? t('received_state') : t(p.state)
        return h('li.bf-item', h('div.bf-item-main', h('p.bf-item-title', p.reason || p.pid),
          h('p.bf-item-meta', [p.date, t(p.dir === 'out' ? 'to' : 'from', { p: p.peer }), p.rail, p.reference].filter(Boolean).join(' · '))),
        h('div.fb-side', amountSide(p.dir === 'out' ? -p.minor : p.minor, p.currency), h('span.bf-tag.fb-state.' + p.state, st)))
      })))
    } else if (state.door === false) kids.push(h('p.fb-small', t('no_door')))
    else if (state.recErr && state.recErr.code !== 'standalone') kids.push(h('p.fb-small', t('unavailable', { what: 'records', err: why(state.recErr) })))
    if (lines.length) kids.push(h('div.bf-row.fb-actions', BF.button(t('export'), function () {
      BF.download('finance-lines-' + F.iso(new Date()) + '.json', new Blob([JSON.stringify({ v: 1, lines: state.lines }, null, 1)], { type: 'application/json' }))
    }, { ghost: true, small: true })))
    return column('money', t('money'), kids)
  }

  // ---- the harmonics column ----
  function harmonicsColumn(week) {
    var kids = [h('p.fb-what', t('harm_what'))]
    var hm = state.harm
    if (!hm) {
      kids.push(BF.empty(state.harmErr && state.harmErr.code !== 'standalone' ? t('unavailable', { what: t('harmonics'), err: why(state.harmErr) }) : t('harm_empty')))
      if (!state.harmErr || state.harmErr.code === 'standalone') kids.push(startHarm())
      return column('harmonics', t('harmonics'), kids)
    }
    var ev = hm.events || []
    if (!ev.length && !hm.standing) { kids.push(BF.empty(t('harm_empty'))); kids.push(startHarm()); return column('harmonics', t('harmonics'), kids) }
    kids.push(h('div.fb-figure', h('p.bf-label', t('standing')),
      h('p.fb-big', hm.standing == null ? '–' : Number(hm.standing).toFixed(3)),
      hm.half_life_days ? h('p.fb-small', t('half_life', { n: Math.round(hm.half_life_days) })) : null))
    if (!ev.length) { kids.push(BF.empty(t('harm_empty'))); kids.push(startHarm()); return column('harmonics', t('harmonics'), kids) }
    var w = F.harmonicsWeek(ev, week)
    kids.push(h('p.fb-small', t('harm_week', { g: w.given, r: w.received })))
    kids.push(h('ul.bf-list.fb-list', ev.slice(0, 8).map(function (e) {
      return h('li.bf-item', h('div.bf-item-main', h('p.bf-item-title', (e.role === 'contributor' ? t('gave') : t('took')) + ' · ' + (e.peer || '').slice(0, 8)),
        h('p.bf-item-meta', [F.dayOfEpoch(e.at), e.signed ? t('signed') : t('unsigned')].filter(Boolean).join(' · '))),
      h('span.bf-item-side.fb-mono', t('score', { s: e.score == null ? '–' : Number(e.score).toFixed(2) })))
    })))
    if (ev.length > 8) kids.push(h('p.fb-small', t('more', { n: ev.length - 8 })))
    return column('harmonics', t('harmonics'), kids)
  }
  function startHarm() {
    return h('div.bf-row.fb-actions', BF.button(t('harm_start'), function () { return BF.ask('chat.ask', { text: t('harm_ask') }) }, { primary: true, small: true }))
  }

  // ---- the tokens column ----
  function jobsTokens() {
    var tk = state.box && state.box.data && state.box.data.tokens
    return tk && typeof tk === 'object' && tk.this_week_rows ? tk : null
  }
  function tokensColumn() {
    var kids = [h('p.fb-what', t('tok_what'))]
    var m = state.meter, tt = m && m.totals, jobs = jobsTokens()
    if (!tt || !tt.total_tokens) {
      if (!jobs) {
        kids.push(BF.empty(state.meterErr && state.meterErr.code !== 'standalone' ? t('unavailable', { what: t('tokens'), err: why(state.meterErr) }) : t('tok_empty')))
        kids.push(h('div.bf-row.fb-actions', BF.button(t('tok_start'), function () { return BF.open('/chat') }, { primary: true, small: true })))
      }
    } else {
      kids.push(h('div.fb-figure', h('p.bf-label', t('this_week')),
        h('p.fb-big', F.showTokens(tt.total_tokens)),
        h('p.fb-small', [F.showTokens(tt.prompt_tokens) + ' ' + t('tok_read'), F.showTokens(tt.completion_tokens) + ' ' + t('tok_written'), t('tok_calls', { n: tt.events }),
          tt.estimated_events ? t('tok_estimated', { n: tt.estimated_events }) : ''].filter(Boolean).join(' · '))))
      var models = (m.by_model || []).slice().sort(function (a, b) { return b.total_tokens - a.total_tokens })
      var top = models[0] ? models[0].total_tokens : 1
      kids.push(h('ul.bf-list.fb-list', models.slice(0, 5).map(function (x) {
        return h('li.bf-item.fb-model', h('div.bf-item-main', h('div.bf-row.between', h('p.bf-item-title', x.model), h('span.bf-item-side.fb-mono', F.showTokens(x.total_tokens))),
          h('div.fb-bar', h('div.fb-fill', { style: { width: Math.max(2, x.total_tokens / top * 100).toFixed(1) + '%' } }))))
      })))
    }
    if (jobs) kids.push(BF.note(t('tok_jobs', { n: F.showTokens(jobs.written_sum), k: jobs.with_figure, r: jobs.this_week_rows })))
    return column('tokens', t('tokens'), kids)
  }

  function column(id, label, kids) { return h('section.fb-col.fb-' + id, h('h2.fb-col-title', label), kids) }

  // ---- the week line: cost and yield, each in its own unit ----
  function weekLine(week) {
    var mw = F.moneyWeek(state.lines, state.pays, week)
    var hw = state.harm ? F.harmonicsWeek(state.harm.events, week) : null
    var tok = (state.meter && state.meter.totals && state.meter.totals.total_tokens) || 0
    var jobs = jobsTokens()
    var tokCost = tok ? t('tok_cost', { n: F.showTokens(tok) }) : ''
    if (jobs && jobs.written_sum) tokCost = (tokCost ? tokCost + ', ' : '') + t('tok_cost_jobs', { n: F.showTokens(jobs.written_sum) })
    var cost = [F.moneyText(mw.cost) || null, t('harm_cost'), tokCost || null].filter(Boolean)
    var made = [F.moneyText(mw.made) || null, hw && hw.given ? t('harm_made', { s: hw.given_score.toFixed(2), n: hw.given }) : null, t('tok_made')].filter(Boolean)
    return h('div.fb-week',
      h('p.fb-week-when', t('week_line', { from: week.from, to: week.to })),
      h('div.fb-week-row', h('span.bf-label', t('cost')), h('p', cost.join('  ·  '))),
      h('div.fb-week-row', h('span.bf-label', t('made')), h('p', made.join('  ·  '))))
  }

  // ---- the page ----
  var root, body, langRow, boxWrap, boxOpen = false
  function draw() {
    var week = F.weekOf(new Date())
    BF.clear(body)
    body.appendChild(h('div.bf-fade',
      h('div.fb-cols', moneyColumn(week), harmonicsColumn(week), tokensColumn()),
      weekLine(week)))
    BF.clear(boxWrap)
    if (state.box && window.FinBox) {
      boxWrap.appendChild(h('div.bf-row', BF.button(boxOpen ? t('box_hide') : t('box'), function () { boxOpen = !boxOpen; draw() }, { ghost: true, small: true })))
      if (boxOpen) { var el = h('div.fb-box'); window.FinBox.render(el, state.box.data, state.box.from); boxWrap.appendChild(el) }
    }
  }
  function head() {
    BF.clear(langRow)
    langRow.appendChild(BF.chips({ options: X.LANGS.map(function (l) { return { value: l, label: X.NAMES[l] } }), value: lang, onChange: function (v) {
      lang = X.pick(v); BF.keep(LANG_KEY, lang); document.documentElement.lang = lang; mountHead(); draw()
    } }))
  }
  var titleEl, subEl
  function mountHead() {
    titleEl.textContent = t('title')
    BF.clear(subEl); subEl.appendChild(BF.lines(t('sub'), 'bf-sub'))
    head()
  }

  BF.mount(function (el) {
    root = el
    document.documentElement.lang = lang
    titleEl = h('h1.bf-title'); subEl = h('div'); langRow = h('div.fb-lang')
    body = h('div'); boxWrap = h('div.fb-boxwrap')
    root.appendChild(h('div.bf-page.fb-page',
      h('div.bf-head.fb-head', h('div', titleEl, subEl), langRow),
      body, boxWrap))
    mountHead()
    body.appendChild(BF.skeleton(4))
    readAll()
  })
})()
