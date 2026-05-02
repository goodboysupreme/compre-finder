// ═══════════════════════════════════════════════════════
//  BITS Pilani — Compre Room Finder  (Scriptable Widget)
//  Supports: small, medium  |  Works offline after first load
// ═══════════════════════════════════════════════════════

// ── 1. CHANGE THIS to your hosted exam_data.json URL ──
const DATA_URL = "https://goodboysupreme.github.io/compre-finder/exam_data.json";

// ─────────────────────────────────────────────────────
const ID_KEY    = "bits_compre_student_id";
const CACHE_KEY = "bits_compre_cache.json";

// ── Colours ──────────────────────────────────────────
const CLR = {
  bg:          new Color("#080810"),
  card:        new Color("#141420"),
  border:      new Color("#1e1e35"),
  text:        new Color("#e8e8f0"),
  muted:       new Color("#7070a0"),
  dim:         new Color("#4a4a70"),
  accent:      new Color("#818cf8"),
  accentDim:   new Color("#1e1e45"),
  purple:      new Color("#a78bfa"),
  purpleDim:   new Color("#2d1f5e"),
  green:       new Color("#34d399"),
  greenDim:    new Color("#052e16"),
  yellow:      new Color("#fbbf24"),
  yellowDim:   new Color("#2d1d00"),
};

// ── Helpers ───────────────────────────────────────────
const MONTHS = {Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};

function parseDate(s) {
  const p = s.trim().split(" ");
  return new Date(+p[2], MONTHS[p[1]], +p[0]);
}

function daysUntil(date) {
  const now = new Date(); now.setHours(0,0,0,0);
  return Math.round((date - now) / 86400000);
}

function isAfternoon(session) {
  return /3.*pm|afternoon/i.test(session);
}

function sortUpcoming(exams) {
  return exams
    .map(e => ({ ...e, _d: parseDate(e.date) }))
    .filter(e => daysUntil(e._d) >= 0)
    .sort((a, b) => {
      const diff = a._d - b._d;
      if (diff !== 0) return diff;
      return isAfternoon(a.session) ? 1 : -1;
    });
}

function lookupById(data, studentId) {
  const id = studentId.trim().toUpperCase();
  return data.filter(e => id >= e.start_id && id <= e.end_id);
}

// ── Fetch + cache data ────────────────────────────────
async function loadData() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.documentsDirectory(), CACHE_KEY);

  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 6;
    const fresh = await req.loadJSON();
    if (Array.isArray(fresh) && fresh.length > 0) {
      fm.writeString(cachePath, JSON.stringify(fresh));
      return fresh;
    }
  } catch (_) {}

  if (fm.fileExists(cachePath)) {
    try { return JSON.parse(fm.readString(cachePath)); } catch (_) {}
  }
  return null;
}

// ── Student ID setup ──────────────────────────────────
async function getStudentId() {
  if (Keychain.contains(ID_KEY)) return Keychain.get(ID_KEY);
  // Only runs interactively (not in widget)
  const alert = new Alert();
  alert.title  = "BITS Compre Widget";
  alert.message = "Enter your student ID\n(e.g. 2024A3PS0318P)";
  alert.addTextField("2024A3PS0001P");
  alert.addAction("Save");
  alert.addCancelAction("Cancel");
  const btn = await alert.presentAlert();
  if (btn === -1) return null;
  const id = (alert.textFieldValue(0) || "").trim().toUpperCase();
  if (id.length >= 8) Keychain.set(ID_KEY, id);
  return id || null;
}

// ── Widget builders ───────────────────────────────────

function makeErrorWidget(line1, line2) {
  const w = new ListWidget();
  w.backgroundColor = CLR.bg;
  w.setPadding(14, 14, 14, 14);
  addHeader(w);
  w.addSpacer(8);
  const t1 = w.addText(line1);
  t1.textColor = CLR.muted; t1.font = Font.boldSystemFont(13);
  if (line2) {
    w.addSpacer(4);
    const t2 = w.addText(line2);
    t2.textColor = CLR.dim; t2.font = Font.systemFont(11);
  }
  return w;
}

function addHeader(widget, rightLabel) {
  const row = widget.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  const dot = row.addStack();
  dot.backgroundColor = CLR.accent;
  dot.cornerRadius = 3;
  dot.size = new Size(6, 6);

  row.addSpacer(6);

  const title = row.addText("COMPRE FINDER");
  title.textColor = CLR.accent;
  title.font = Font.boldSystemFont(10);
  title.minimumScaleFactor = 0.8;

  row.addSpacer();

  if (rightLabel) {
    const rl = row.addText(rightLabel);
    rl.textColor = CLR.dim;
    rl.font = Font.systemFont(9);
  }
}

function addDivider(widget) {
  widget.addSpacer(6);
  const row = widget.addStack();
  row.layoutHorizontally();
  const line = row.addStack();
  line.backgroundColor = CLR.border;
  line.size = new Size(300, 1);
  widget.addSpacer(6);
}

function addExamRow(widget, exam, isSmall) {
  const days = daysUntil(exam._d);

  // Colour scheme based on urgency
  let accentColor, accentDim, chipText;
  if      (days === 0) { accentColor = CLR.green;  accentDim = CLR.greenDim;  chipText = "TODAY"; }
  else if (days === 1) { accentColor = CLR.yellow; accentDim = CLR.yellowDim; chipText = "TMRW";  }
  else                 { accentColor = CLR.accent;  accentDim = CLR.accentDim; chipText = `${days}d`; }

  // Course title
  const titleText = widget.addText(exam.course_title);
  titleText.textColor = CLR.text;
  titleText.font = Font.boldSystemFont(isSmall ? 13 : 12);
  titleText.lineLimit = 1;
  titleText.minimumScaleFactor = 0.75;

  widget.addSpacer(4);

  // Room + countdown row
  const row = widget.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();

  // Room badge
  const roomStack = row.addStack();
  roomStack.backgroundColor = CLR.accentDim;
  roomStack.cornerRadius = 7;
  roomStack.setPadding(3, 8, 3, 8);
  roomStack.centerAlignContent();

  const rl = roomStack.addText("Room ");
  rl.textColor = CLR.accent; rl.font = Font.systemFont(11);

  const rn = roomStack.addText(exam.room);
  rn.textColor = new Color("#ffffff"); rn.font = Font.boldSystemFont(13);

  row.addSpacer();

  // Countdown chip
  const chipStack = row.addStack();
  chipStack.backgroundColor = accentDim;
  chipStack.cornerRadius = 6;
  chipStack.setPadding(3, 7, 3, 7);

  const ct = chipStack.addText(chipText);
  ct.textColor = accentColor;
  ct.font = Font.boldSystemFont(11);

  widget.addSpacer(3);

  // Date + time
  const dt = widget.addText(`${exam.date}  ·  ${exam.session}`);
  dt.textColor = CLR.muted;
  dt.font = Font.systemFont(10);
  dt.lineLimit = 1;
  dt.minimumScaleFactor = 0.75;
}

// ── Small widget: 1 exam ─────────────────────────────
function buildSmall(upcoming, studentId) {
  const w = new ListWidget();
  w.backgroundColor = CLR.bg;
  w.setPadding(13, 13, 13, 13);

  const shortId = studentId.length > 4 ? studentId.slice(-5) : studentId;
  addHeader(w, shortId);
  w.addSpacer(10);

  if (upcoming.length === 0) {
    const t = w.addText("All done! 🎉");
    t.textColor = CLR.muted; t.font = Font.boldSystemFont(13);
    w.addSpacer();
    const sub = w.addText("No upcoming exams");
    sub.textColor = CLR.dim; sub.font = Font.systemFont(11);
    return w;
  }

  addExamRow(w, upcoming[0], true);
  w.addSpacer();

  if (upcoming.length > 1) {
    const more = w.addText(`+${upcoming.length - 1} more exam${upcoming.length > 2 ? 's' : ''}`);
    more.textColor = CLR.dim; more.font = Font.systemFont(10);
  }

  return w;
}

// ── Medium widget: up to 3 exams ─────────────────────
function buildMedium(upcoming, studentId) {
  const w = new ListWidget();
  w.backgroundColor = CLR.bg;
  w.setPadding(13, 14, 13, 14);

  const shortId = studentId.length > 4 ? studentId.slice(-5) : studentId;
  addHeader(w, shortId);
  w.addSpacer(8);

  if (upcoming.length === 0) {
    const t = w.addText("All exams done! 🎉");
    t.textColor = CLR.muted; t.font = Font.boldSystemFont(14);
    w.addSpacer(6);
    const sub = w.addText("No upcoming comprehensive exams.");
    sub.textColor = CLR.dim; sub.font = Font.systemFont(12);
    return w;
  }

  const toShow = upcoming.slice(0, 3);
  for (let i = 0; i < toShow.length; i++) {
    if (i > 0) addDivider(w);
    addExamRow(w, toShow[i], false);
  }

  w.addSpacer();

  if (upcoming.length > 3) {
    const more = w.addText(`+${upcoming.length - 3} more upcoming`);
    more.textColor = CLR.dim; more.font = Font.systemFont(10);
  }

  return w;
}

// ── Main ─────────────────────────────────────────────
async function run() {
  // In widget context: Keychain prompts are blocked, so show config message
  if (config.runsInWidget && !Keychain.contains(ID_KEY)) {
    const w = makeErrorWidget("Tap to set up", "Open Scriptable → run this script once");
    Script.setWidget(w);
    Script.complete();
    return;
  }

  const studentId = await getStudentId();
  if (!studentId) {
    const w = makeErrorWidget("No ID saved", "Run script in Scriptable to set your ID");
    Script.setWidget(w);
    Script.complete();
    return;
  }

  const data = await loadData();
  if (!data) {
    const w = makeErrorWidget("No data", "Check DATA_URL or internet connection");
    Script.setWidget(w);
    Script.complete();
    return;
  }

  const exams = lookupById(data, studentId);
  const upcoming = sortUpcoming(exams);

  const family = config.widgetFamily || "medium";
  let widget;

  if (family === "small") {
    widget = buildSmall(upcoming, studentId);
  } else {
    widget = buildMedium(upcoming, studentId);
  }

  // Refresh every hour
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);

  Script.setWidget(widget);

  // Preview when running in app (not as widget)
  if (!config.runsInWidget) {
    if (family === "small") await widget.presentSmall();
    else                    await widget.presentMedium();
  }

  Script.complete();
}

await run();
