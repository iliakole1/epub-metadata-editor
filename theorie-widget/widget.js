// Theorie-trainer: de volgende vraag die aan herhaling toe is, met antwoorden om aan te tikken.
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold, Bold } = FontWeight;
const SITE = "https://iliakole1.github.io/epub-metadata-editor/theorie/";
const CLOUD = "https://sinterklaas-d0541-default-rtdb.europe-west1.firebasedatabase.app/theorie/state.json";
const K = { ground: P("#24262B", "#24262B"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#C3C4C5", "#C3C4C5"), box: P("#383A3E", "#383A3E"), line: P("#77787C", "#77787C"), accent: P("#FFC24D", "#FFC24D"), onAccent: P("#24262B", "#24262B"), track: P("#494B4F", "#494B4F"), paper: P("#FFFFFF", "#EDEDED") };
const REV = [0, 1, 3, 7, 14, 30];   // dagen tot een vraag terugkomt, per goed antwoord op rij (zoals in de trainer)

// from start.js, as they are
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const disc = (icon, says, onClick, fill, ink, m = M, size = 40) => FilledIconButton(m.size(size), { onClick, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));

const full = (text, size, weight, color, m = M) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, lineHeight: size * 1.3 });   // hele tekst, in de lijst
const score = (x, now) => !x ? -1 : x.w > 0 && (x.r || 0) < 2 ? 1000 : (now - (x.t || 0)) / DAY / REV[Math.min(x.r || 0, 5)];   // 1 of meer: aan de beurt
const widest = text => Math.max(...String(text).split(/[\s\-\/]+/).map(w => [...w].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.74 : /\d/.test(c) ? 0.64 : 0.59), 0)));   // het breedste woord, in letterhoogtes
// Het bord: een ronde schijf met het aantal vragen dat aan herhaling toe is.
const sign = (n, s) => Box(M.size(s).semantics({ contentDescription: n + " te herhalen" }), { contentAlignment: Alignment.Center },
  Canvas(M.size(s), d => { d.drawCircle({ color: K.accent, radius: s / 2, center: Offset(s / 2, s / 2) }); d.drawCircle({ color: K.paper, radius: s * 0.4, center: Offset(s / 2, s / 2) }); }), say(Math.min(n, 99), s >= 48 ? 28 : 20, Bold, K.onAccent));

widget = {
  initialState: { queue: [], picked: null, pid: null, due: 0, days: [], local: {}, log: {} },
  refreshMinutes: 60,
  async load(ctx) {
    const s = ctx.state, now = ctx.now, [rq, rs] = await Promise.all([fetch(SITE + "widget-vragen.json"), fetch(CLOUD)]);
    if (!rq.ok) throw new Error("vragen " + rq.status);
    const pool = await rq.json(), S = (rs.ok ? await rs.json() : null) || {}, Q = S.q || {};
    if (!Array.isArray(pool) || !pool.length) throw new Error("geen vragen");
    for (const id of Object.keys(s.local)) if (now - s.local[id].t > 60 * DAY) delete s.local[id];
    const st = id => { const c = Q[id], l = s.local[id]; return l && (!c || l.t > (c.t || 0)) ? l : c; };
    s.due = [...new Set([...Object.keys(Q), ...Object.keys(s.local)])].filter(id => score(st(id), now) >= 1).length;
    s.days = Object.keys(S.days || {}).map(d => dayOf(d, ctx.timeZone)).filter(d => d > dayOf(now, ctx.timeZone) - 60);
    const keep = s.queue.filter((x, i) => x.id === s.pid || i === 0), rnd = dice(Math.floor(now / 1000) % 2147483646 + 1);
    const rank = (q, i) => { const x = st(q.id), sc = score(x, now); return sc >= 1 ? [0, -sc] : !x ? [(S.done || {})[q.tid] ? 1 : 2, i] : [3, x.t || 0]; };
    const pack = ({ q, r }) => { const order = q.a.map((_, i) => i); if (!q.f) order.sort(() => rnd() - 0.5); return { id: q.id, th: String(q.th), q: String(q.q), a: order.map(i => String(q.a[i])), c: order.indexOf(q.c), e: String(q.e), d: r[0] === 0, m: Math.round(widest([q.q, q.e, ...q.a].join(" ")) * 100) / 100 }; };
    const all = pool.filter(q => !keep.some(x => x.id === q.id) && !(s.local[q.id] && now - s.local[q.id].t < DAY / 4)).map((q, i) => ({ q, r: rank(q, i) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1]).map(pack);
    const top = all.filter(x => x.m <= 8.7).slice(0, 9), short = all.filter(x => x.m <= 5.6 && !top.includes(x)).slice(0, 3);   // ook vragen met korte woorden, voor een smalle cel
    s.queue = [...keep, ...top, ...short];
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    answer(ctx, a) {
      const s = ctx.state, q = s.queue.find(x => x.id === a.id); if (!q || s.pid === q.id) return;
      const ok = a.k === q.c, old = s.local[q.id] || { r: 0, w: 0 }, day = dayOf(ctx.now, ctx.timeZone);
      s.picked = a.k; s.pid = q.id; s.local[q.id] = { r: ok ? (old.r || 0) + 1 : 0, w: (old.w || 0) + (ok ? 0 : 1), t: ctx.now };
      s.log[day] = (s.log[day] || 0) + 1; for (const d of Object.keys(s.log)) if (d < day - 60) delete s.log[d];
      if (ok && q.d) s.due = Math.max(0, s.due - 1);
    },
    async next(ctx) { const s = ctx.state; s.queue = s.queue.filter(x => x.id !== s.pid); s.picked = null; s.pid = null; if (s.queue.length < 8) try { await widget.load(ctx); } catch (e) {} },
    async refresh(ctx) { await widget.load(ctx); },
  },
  render(ctx) {
    const s = ctx.state, W = ctx.width, H = ctx.height, f = ctx.size, E = W < 150 || H < 130 ? 16 : 20, low = f === "wide" && H < 160, roomy = f === "wide" && W >= 340;
    const listW = W - 2 * E - (low ? 108 : roomy ? 128 : f === "wide" ? 68 : 0), t = listW < 160 ? 13 : 15, kp = listW < 110 ? 6 : listW < 160 ? 8 : 12, icons = listW >= 190, avail = listW - 2 * kp - (icons ? 28 : 0);
    const fit = s.queue.filter(x => x.m * t * 1.08 <= avail), q = fit.find(x => x.id === s.pid) ?? fit[0], done = !!q && s.pid === q.id, ok = done && s.picked === q.c;
    const today = dayOf(ctx.now, ctx.timeZone), mark = d => s.days.includes(d) || s.log[d] > 0, run = streak(mark, today);
    const open = openUrl(SITE), mid = { verticalAlignment: Alignment.CenterVertically }, shape = RoundedCornerShape(12);
    // Een antwoord als toets; na de tik licht het goede op en krijgt een fout antwoord een rand.
    const key = (text, k) => { const right = done && k === q.c, mine = done && k === s.picked, ink = right ? K.onAccent : done && !mine ? K.soft : K.ink;
      let m = M.fillMaxWidth().padding({ vertical: 3 }).clip(shape).background(right ? K.accent : done && !mine ? K.ground : K.box, shape);
      if (done && !right) m = m.border(mine ? 2 : 1, mine ? K.line : K.track, shape);
      if (!done) m = m.clickable(action("answer", { k, id: q.id }));
      return Row(m.heightIn({ min: 40 }).padding({ horizontal: kp, vertical: 8 }).semantics({ contentDescription: (right ? "Goed: " : mine ? "Jouw antwoord, fout: " : "") + text }), { ...mid, horizontalArrangement: Arrangement.spacedBy(8) },
        icons && (right || mine) ? Icon(right ? "check" : "x", M.size(20), { tint: ink, bold: true }) : null, full(text, t, right || mine ? Bold : Medium, ink, M.weight(1))); };
    // De lijst: de vraag, de toetsen, na het antwoord de uitleg, en in een hoge cel wat hierna komt. Een tik op de vraag opent de trainer.
    const later = H >= 400 ? fit.filter(x => x !== q).slice(0, 3) : [];
    const rows = !q ? [item({ key: "none" }, full(ctx.loadError ? "Even geen verbinding" : "Vragen komen eraan", t, SemiBold, K.ink, M.fillMaxWidth()))] : [
      item({ key: "q" + q.id }, Column(M.fillMaxWidth().clickable(open).padding({ bottom: 6 }), { verticalArrangement: Arrangement.spacedBy(4) }, listW >= 190 ? full(q.th, 13, Normal, K.soft) : null, full(q.q, t, SemiBold, K.ink))),
      q.a.map((text, k) => item({ key: "a" + k }, key(text, k))),
      done ? item({ key: "e" }, Column(M.fillMaxWidth().clickable(open).padding({ top: 8 }), { verticalArrangement: Arrangement.spacedBy(4) }, full(ok ? "Goed" : "Fout", t, Bold, ok ? K.accent : K.ink), full(q.e, t, Normal, K.ink))) : null,
      later.length ? item({ key: "later" }, full("Hierna", 13, SemiBold, K.soft, M.fillMaxWidth().padding({ top: 16, bottom: 2 }))) : null,
      later.map(n => item({ key: "n" + n.id }, full(n.q, 13, Normal, K.soft, M.fillMaxWidth().padding({ vertical: 5 }))))];
    const list = m => LazyColumn(m, rows);
    const slot = done ? disc("arrowRight", "Volgende vraag", action("next"), K.accent, K.onAccent)
      : IconButton(M.size(40), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { tint: K.ink, contentDescription: "Vernieuwen" }));
    const fire = say("Reeks " + run + (run === 1 ? " dag" : " dagen"), 13, Normal, K.soft, M, { maxLines: 2 });
    const ground = child => Surface({ color: K.ground, contentColor: K.ink }, child);

    if (low) return ground(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 8 }), { ...mid, horizontalArrangement: Arrangement.spacedBy(12) }, sign(s.due, 44), list(M.weight(1).fillMaxHeight()), slot));
    if (roomy) return ground(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(12) },
      Column(M.width(64), { verticalArrangement: Arrangement.spacedBy(6) }, H >= 190 ? say("Theorie", 13, Normal, K.soft) : null, sign(s.due, 64), H >= 200 ? fire : null), list(M.weight(1).fillMaxHeight()), slot));
    if (f === "wide") return ground(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(12) }, Column(M.fillMaxHeight(), { horizontalAlignment: Alignment.CenterHorizontally }, sign(s.due, 56), Spacer(M.weight(1)), slot), list(M.weight(1).fillMaxHeight())));
    if (f !== "large") return ground(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth(), mid, sign(s.due, f === "tall" ? 56 : 48), Spacer(M.weight(1)), slot), Spacer(M.height(8)), list(M.weight(1).fillMaxWidth())));
    // large: het bord met de reeks, de week, de lijst.
    const week = W >= 300 && H >= 340, days = weekOf(today, 1).map(d => { const on = mark(d), now = d === today; return Box(M.weight(1).height(28).background(on ? K.accent : K.box, CircleShape).then(now && !on ? M.border(2, K.ink, CircleShape) : M).semantics({ contentDescription: sayDay(d, "nl", { weekday: "long" }) + (on ? ", geoefend" : "") }), { contentAlignment: Alignment.Center }, say(sayDay(d, "nl", { weekday: "narrow" }), 13, on ? Bold : Normal, on ? K.onAccent : K.soft)); });
    return ground(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth(), mid, sign(s.due, 64), Spacer(M.width(12)), Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say("Theorie herhalen", 15, SemiBold, K.ink, M, { maxLines: 2 }), fire), slot),
      week ? [Spacer(M.height(12)), Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(6) }, days)] : null, Spacer(M.height(12)), list(M.weight(1).fillMaxWidth())));
  },
};
