const SECTIONS = { D: "बाल विकास", F: "परिवार और व्यवहार", P: "खेल और योजना", S: "देखभाल सेवाएँ" };
const KEYS = ["क", "ख", "ग", "घ"];
const $ = id => document.getElementById(id);
const view = $("view"), bar = $("bar"), palette = $("palette");
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clock = s => String(s / 60 | 0).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
let test = [], answers = [], started = 0, timer, confirming = false;

// लाइट / डार्क
const root = document.documentElement, themeBtn = $("theme");
const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const themeLabel = () => themeBtn.textContent = isDark() ? "☀ लाइट" : "☾ डार्क";
try { const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; } catch (e) {}
themeBtn.onclick = () => { root.dataset.theme = isDark() ? "light" : "dark"; try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {} themeLabel(); };
themeLabel();

function home() {
  clearInterval(timer); bar.hidden = true;
  view.replaceChildren(el("h2", "अपनी परीक्षा चुनें"));
  [[10, "त्वरित अभ्यास"], [20, "मानक टेस्ट"], [50, "पूर्ण टेस्ट"]].forEach(([n, name]) => {
    const b = el("button", null, "plan"), t = el("span");
    t.append(el("b", n + " प्रश्न"), el("small", name + " · पूर्णांक " + n));
    b.append(t, el("i", "›")); b.onclick = () => start(n); view.append(b);
  });
  const rules = el("ul", null, "card");
  ["प्रत्येक प्रश्न 1 अंक का है।", "गलत उत्तर पर अंक नहीं कटेंगे।", "सभी प्रश्न हल करके “जमा करें” दबाएँ।"].forEach(r => rules.append(el("li", r)));
  rules.style.paddingLeft = "36px";
  view.append(el("h2", "निर्देश"), rules);
  scrollTo(0, 0);
}

function start(n) {
  const groups = Object.keys(SECTIONS).map(k => shuffle(QUESTIONS.filter(q => q[0] === k))), picked = [];
  for (let i = 0; picked.length < n; i++) { const q = groups[i % 4].pop(); if (q) picked.push(q); }
  test = Object.keys(SECTIONS).flatMap(k => picked.filter(q => q[0] === k)).map(q => ({ q, options: shuffle(q[2]) }));
  answers = Array(n).fill(null); confirming = false;

  const status = el("div", null, "status"), row = el("div", null, "row"), prog = el("progress");
  row.append(Object.assign(el("span"), { id: "count" }), Object.assign(el("span"), { id: "time" }));
  prog.id = "progress"; prog.max = n; status.append(row, prog); view.replaceChildren(status);

  let last = "", part = 0;
  test.forEach(({ q, options }, i) => {
    if (q[0] !== last) { last = q[0]; view.append(el("h2", "खंड " + KEYS[part++] + " · " + SECTIONS[last])); }
    const set = el("fieldset"), legend = el("legend");
    set.id = "q" + i; legend.append(el("span", "प्रश्न " + (i + 1), "num"), el("span", q[1])); set.append(legend);
    options.forEach((text, j) => {
      const label = el("label"), input = el("input"), opt = el("span", null, "opt");
      input.type = "radio"; input.name = "q" + i; input.id = "q" + i + "o" + j;
      input.onchange = () => { answers[i] = text; confirming = false; update(); };
      opt.append(el("b", KEYS[j]), el("span", text)); label.append(input, opt); set.append(label);
    });
    view.append(set);
  });

  bar.hidden = false; update();
  clearInterval(timer); started = Date.now();
  const tick = () => $("time").textContent = "⏱ " + clock((Date.now() - started) / 1000 | 0);
  tick(); timer = setInterval(tick, 1000);
  scrollTo(0, 0);
}

function update() {
  const done = answers.filter(a => a !== null).length, left = test.length - done;
  $("count").textContent = "हल किए: " + done + " / " + test.length;
  $("progress").value = done;
  $("submit").textContent = confirming ? left + " छूटे हैं, फिर भी जमा करें" : "जमा करें";
}

$("open").onclick = () => {
  const grid = $("grid"); grid.replaceChildren();
  answers.forEach((a, i) => {
    const b = el("button", i + 1, a === null ? "" : "done");
    b.setAttribute("aria-label", "प्रश्न " + (i + 1) + (a === null ? ", बाकी" : ", हल"));
    b.onclick = () => { palette.close(); $("q" + i).scrollIntoView(); };
    grid.append(b);
  });
  palette.showModal();
};
$("close").onclick = () => palette.close();

$("submit").onclick = () => {
  if (answers.includes(null) && !confirming) { confirming = true; update(); return; }
  result();
};

function result() {
  clearInterval(timer); bar.hidden = true;
  const taken = (Date.now() - started) / 1000 | 0, total = test.length;
  const wrong = test.map((t, i) => ({ ...t, i, a: answers[i] })).filter(t => t.a !== t.q[2][0]);
  const right = total - wrong.length, skipped = wrong.filter(t => t.a === null).length;
  const ring = el("div", null, "ring"), inner = el("div", right + "/" + total);
  inner.append(el("small", Math.round(right / total * 100) + "%"));
  ring.style.setProperty("--p", right / total * 100); ring.append(inner);
  const stats = el("div", null, "stats");
  [["सही", right], ["गलत", wrong.length - skipped], ["छूटे", skipped]].forEach(([k, v]) => { const c = el("div", k, "card"); c.prepend(el("b", v)); stats.append(c); });
  view.replaceChildren(el("h2", "आपका परिणाम"), ring, stats, el("p", "लिया गया समय: " + clock(taken)),
    el("h2", wrong.length ? "गलत और छूटे प्रश्नों के हल" : "शाबाश! सभी उत्तर सही हैं।"));
  wrong.forEach(({ q, i, a }) => {
    const card = el("div", null, "card sol");
    card.append(el("b", (i + 1) + ". " + q[1]), el("p", "आपका उत्तर: " + (a ?? "उत्तर नहीं दिया"), "no"),
      el("p", "सही उत्तर: " + q[2][0], "ok"), el("div", "व्याख्या: " + q[3]));
    view.append(card);
  });
  const again = el("button", "नया टेस्ट शुरू करें", "pri full"); again.onclick = home; view.append(again);
  scrollTo(0, 0);
}

home();
