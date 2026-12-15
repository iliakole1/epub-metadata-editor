// Theorie-trainer: elke dag een stukje theorie om te lezen, met een knop naar het volgende.
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight;
const SITE = "https://iliakole1.github.io/epub-metadata-editor/theorie/";
const K = { ground: P("#24262B", "#24262B"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#C3C4C5", "#C3C4C5"), box: P("#383A3E", "#383A3E"), line: P("#77787C", "#77787C"), accent: P("#FFC24D", "#FFC24D"), onAccent: P("#24262B", "#24262B"), track: P("#494B4F", "#494B4F"), paper: P("#FFFFFF", "#EDEDED") };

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
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const disc = (icon, says, onClick, fill, ink, m = M, size = 40) => FilledIconButton(m.size(size), { onClick, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));

const full = (text, size, weight, color, m = M) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, lineHeight: size * 1.3 });   // hele tekst, in de lijst
// Lange samenstellingen krijgen een breekpunt (|); in een smalle cel wordt dat een streepje met een nieuwe regel.
const PARTS = [["voorrangs", "kruispunt"], ["voorrangs", "voertuig"], ["parkeer", "gelegenheid"], ["waarschuwings", "borden"], ["verkeers", "regelaar"], ["verkeers", "brigadier"], ["verant", "woordelijk"], ["verdrijvings", "vlak"], ["hectometer", "paal"], ["parkeerschijf", "zone"], ["gehandicapten", "parkeerplaats"], ["dagrij", "verlichting"], ["waarschuwings", "lamp"], ["ruitensproeier", "vloeistof"], ["beginners", "rijbewijs"], ["gevaar", "herkenning"], ["vrijwarings", "bewijs"]];
const soft = text => PARTS.reduce((s, [a, b]) => s.replace(new RegExp("(" + a + ")(" + b + ")", "gi"), "$1|$2"), String(text));
const widest = text => Math.max(...String(text).split(/[\s\-\/|]+/).map(w => [...w].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.74 : /\d/.test(c) ? 0.64 : 0.59), 0)));   // het breedste woord, in letterhoogtes
// Het bord: een ronde schijf met een boek.
const sign = s => Box(M.size(s).semantics({ contentDescription: "Theorie" }), { contentAlignment: Alignment.Center },
  Canvas(M.size(s), d => { d.drawCircle({ color: K.accent, radius: s / 2, center: Offset(s / 2, s / 2) }); d.drawCircle({ color: K.paper, radius: s * 0.4, center: Offset(s / 2, s / 2) }); }), Icon("book", M.size(s * 0.45), { tint: K.onAccent, bold: true }));

widget = {
  initialState: { cards: [], pick: null, day: 0 },
  refreshMinutes: 360,
  async load(ctx) {
    const r = await fetch(SITE + "widget-theorie.json");
    if (!r.ok) throw new Error("theorie " + r.status);
    const pool = await r.json();
    if (!Array.isArray(pool) || !pool.length) throw new Error("geen theorie");
    ctx.state.cards = pool.slice(0, 90).map(c => ({ th: String(c.th), h: String(c.h), b: String(c.b), m: Math.round(widest(soft(c.h + " " + c.b)) * 100) / 100 }));
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    show(ctx, a) { ctx.state.pick = a.i | 0; ctx.state.day = dayOf(ctx.now, ctx.timeZone); },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh"], wide: ["refresh"], tall: ["refresh"] },
  render(ctx) {
    const s = ctx.state, W = ctx.width, H = ctx.height, f = ctx.size, E = W < 150 || H < 130 ? 16 : 20, low = f === "wide" && H < 160, roomy = f === "wide" && W >= 340;
    const listW = W - 2 * E - (low ? 108 : roomy ? 128 : f === "wide" ? 68 : 0), t = listW < 200 ? 13 : 15, wide = (text, size) => widest(text) * size * 1.08 <= listW;
    const whole = text => text, put = (text, size) => wide(text, size) ? text : soft(text).replace(/\|/g, "-\n");   // het hele woord waar het past, anders afgebroken
    // Het kaartje van vandaag, of het kaartje dat vandaag is gekozen; in een smalle cel alleen kaartjes waarvan elk woord past.
    const today = dayOf(ctx.now, ctx.timeZone), n = s.cards.length, fit = s.cards.map((x, i) => i).filter(i => s.cards[i].m * 13 * 1.08 <= listW);
    const base = n ? (s.pick != null && s.day === today ? s.pick : today) % n : 0, p = Math.max(0, fit.findIndex(i => i >= base)), at = fit[p], c = s.cards[at];
    const open = openUrl(SITE), mid = { verticalAlignment: Alignment.CenterVertically }, others = fit.map((_, k) => fit[(p + 1 + k) % fit.length]).filter(i => i !== at), tc = c && c.m * t * 1.08 > listW ? 13 : t, hs = c ? [20, 17, tc, 11].find(size => wide(c.h, size)) ?? tc : tc;
    // De lijst: het onderwerp, de titel, de tekst per zin, dan de andere kaartjes. Een tik op de titel opent de trainer, een tik op een ander kaartje toont het.
    const rows = !c ? [item({ key: "none" }, full(ctx.loadError ? "Even geen verbinding" : "Theorie komt eraan", t, SemiBold, K.ink, M.fillMaxWidth()))] : [
      item({ key: "h" + at }, Column(M.fillMaxWidth().clickable(open).heightIn({ min: 40 }), { verticalArrangement: Arrangement.spacedBy(4, Alignment.CenterVertically) }, wide(c.th, 13) ? full(c.th, 13, Normal, K.soft) : null, full(put(c.h, hs), hs, Bold, K.ink))),
      c.b.split(/(?<=[.!?])\s+/).map((line, i) => item({ key: "b" + at + "-" + i }, full(put(line, tc), tc, Normal, K.ink, M.fillMaxWidth().padding({ top: 8 })))),
      others.length ? item({ key: "later" }, full("Hierna", 13, SemiBold, K.soft, M.fillMaxWidth().padding({ top: 20, bottom: 2 }))) : null,
      others.map(i => item({ key: "n" + i }, Row(M.fillMaxWidth().clickable(action("show", { i })).heightIn({ min: 40 }).padding({ vertical: 6 }), mid, full(put(s.cards[i].h, wide(s.cards[i].h, 13) ? 13 : 11), wide(s.cards[i].h, 13) ? 13 : 11, Normal, K.soft, M.weight(1)))))];
    const list = m => LazyColumn(m, rows);
    const next = disc("arrowRight", "Volgende", action("show", { i: others.length ? others[0] : 0 }), K.accent, K.onAccent);
    const ground = child => Surface({ color: K.ground, contentColor: K.ink }, child);

    if (low) return ground(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 8 }), { ...mid, horizontalArrangement: Arrangement.spacedBy(12) }, sign(44), list(M.weight(1).fillMaxHeight()), next));
    if (roomy) return ground(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(12) },
      Column(M.width(64), { verticalArrangement: Arrangement.spacedBy(6) }, H >= 190 ? say("Theorie", 13, Normal, K.soft) : null, sign(64)), list(M.weight(1).fillMaxHeight()), next));
    if (f === "wide") return ground(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(12) }, Column(M.fillMaxHeight(), { horizontalAlignment: Alignment.CenterHorizontally }, sign(56), Spacer(M.weight(1)), next), list(M.weight(1).fillMaxHeight())));
    if (f !== "large") return ground(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth(), mid, sign(f === "tall" ? 56 : 48), Spacer(M.weight(1)), next), Spacer(M.height(8)), list(M.weight(1).fillMaxWidth())));
    // large: het bord met de plaats in de reeks, verversen, de lijst.
    return ground(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth(), mid, sign(64), Spacer(M.width(12)), Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say("Theorie", 15, SemiBold, K.ink), c ? say("Kaart " + (at + 1) + " van " + n, 13, Normal, K.soft, M, { maxLines: 2 }) : null),
      IconButton(M.size(40), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { tint: K.ink, contentDescription: "Vernieuwen" })), next), Spacer(M.height(12)), list(M.weight(1).fillMaxWidth())));
  },
};
