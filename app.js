const KEYS = ["क", "ख", "ग", "घ"];
const STORAGE_THEME = "dece-theme";
const STORAGE_SEEN = "dece-seen-v2";

const $ = (id) => document.getElementById(id);
const view = $("view");
const bar = $("bar");
const palette = $("palette");
const brandBtn = $("brand");
const themeBtn = $("theme");

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};

const shuffle = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const formatClock = (sec) =>
  `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

// ==================== Theme ====================
const root = document.documentElement;
const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

const isDark = () =>
  root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;

const renderThemeBtn = () => {
  const dark = isDark();
  themeBtn.innerHTML = `${dark ? SUN_SVG : MOON_SVG}<span>${dark ? "लाइट" : "डार्क"}</span>`;
  themeBtn.setAttribute("aria-label", dark ? "लाइट मोड चालू करें" : "डार्क मोड चालू करें");
};

try {
  const saved = localStorage.getItem(STORAGE_THEME);
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
} catch {}

themeBtn.onclick = () => {
  const next = isDark() ? "light" : "dark";
  root.dataset.theme = next;
  try {
    localStorage.setItem(STORAGE_THEME, next);
  } catch {}
  renderThemeBtn();
};

renderThemeBtn();

// ==================== Non-Repeating Seen History ====================
const loadSeen = () => {
  try {
    const raw = localStorage.getItem(STORAGE_SEEN);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
};

const saveSeen = (set) => {
  try {
    localStorage.setItem(STORAGE_SEEN, JSON.stringify([...set]));
  } catch {}
};

let seenIds = loadSeen();
let selectedUnit = "ALL";
let resetConfirm = false;

// Active test state
let test = [];
let answers = [];
let started = 0;
let timer = null;
let confirming = false;
let lastSize = 20;
let lastMode = "fresh";

// ==================== Pool Selection (Non-Repeating) ====================
function getPoolForUnit(unitKey) {
  return unitKey === "ALL" ? QUESTIONS : QUESTIONS.filter((q) => q[1] === unitKey);
}

function pickNonRepeatingQuestions(n, unitKey) {
  const pool = getPoolForUnit(unitKey);
  const count = Math.min(n, pool.length);

  const unseen = pool.filter((q) => !seenIds.has(q[0]));
  const seen = pool.filter((q) => seenIds.has(q[0]));

  const picked = [];

  // Distribute unseen evenly across sections when ALL is selected
  if (unitKey === "ALL") {
    const secKeys = Object.keys(SECTIONS);
    const unseenGroups = secKeys.map((k) => shuffle(unseen.filter((q) => q[1] === k)));
    let safety = 0;
    while (picked.length < count && safety < pool.length + 10) {
      let addedAny = false;
      for (const group of unseenGroups) {
        if (picked.length >= count) break;
        const item = group.pop();
        if (item) {
          picked.push(item);
          addedAny = true;
        }
      }
      if (!addedAny) break;
      safety++;
    }

    // Only pull from already-seen if unseen pool is exhausted for this test size
    if (picked.length < count) {
      const seenGroups = secKeys.map((k) => shuffle(seen.filter((q) => q[1] === k)));
      let s = 0;
      while (picked.length < count && s < pool.length + 10) {
        let addedAny = false;
        for (const group of seenGroups) {
          if (picked.length >= count) break;
          const item = group.pop();
          if (item) {
            picked.push(item);
            addedAny = true;
          }
        }
        if (!addedAny) break;
        s++;
      }
    }
  } else {
    picked.push(...shuffle(unseen).slice(0, count));
    if (picked.length < count) {
      picked.push(...shuffle(seen).slice(0, count - picked.length));
    }
  }

  // Group nicely by section order
  const order = Object.keys(SECTIONS);
  return order.flatMap((sec) => picked.filter((q) => q[1] === sec));
}

// ==================== Home Screen ====================
function home() {
  clearInterval(timer);
  bar.hidden = true;
  resetConfirm = false;

  const wrap = el("div", null, "home-wrap");

  // Hero
  const hero = el("section", null, "home-hero");
  const meta = el("div", null, "meta-line");
  ["IGNOU", "खंड 1 · बाल अनुरक्षण व विकास", `${QUESTIONS.length} विशिष्ट प्रश्न`].forEach((txt, idx) => {
    if (idx > 0) meta.append(el("span", "·", "meta-sep"));
    meta.append(el("span", txt));
  });
  hero.append(
    meta,
    el("h1", "बच्चों के लिए देखभाल सेवाओं का संगठन"),
    el("p", "हर नए टेस्ट में पहले अनदेखे प्रश्न आते हैं — ताकि प्रश्न दोहराएँ नहीं और पूरी किताब का अभ्यास हो सके।", "home-lead")
  );
  wrap.append(hero);

  // Seen Progress Strip
  const pool = getPoolForUnit(selectedUnit);
  const seenInPool = pool.filter((q) => seenIds.has(q[0])).length;
  const remaining = pool.length - seenInPool;
  const pct = pool.length ? seenInPool / pool.length : 0;

  const strip = el("section", null, "progress-strip");
  const stripTop = el("div", null, "progress-strip-top");
  const summary = el("div", null, "progress-summary tabular");
  summary.append(
    el("strong", `${seenInPool} / ${pool.length}`),
    document.createTextNode(` प्रश्न पूरे · ${remaining} नए शेष`)
  );
  stripTop.append(summary);

  if (seenIds.size > 0) {
    const resetBtn = el("button", "प्रगति रीसेट करें", "btn-text");
    resetBtn.type = "button";
    resetBtn.onclick = () => {
      if (!resetConfirm) {
        resetConfirm = true;
        resetBtn.textContent = "पक्का रीसेट करें?";
        resetBtn.classList.add("danger-confirm");
        return;
      }
      seenIds = new Set();
      saveSeen(seenIds);
      home();
    };
    stripTop.append(resetBtn);
  }

  const rail = el("div", null, "rail");
  const fill = el("div", null, "rail-fill");
  fill.style.transform = `scaleX(${pct})`;
  rail.append(fill);
  strip.append(stripTop, rail);
  wrap.append(strip);

  // Unit Filter
  const filterBlock = el("section", null, "section-block");
  const filterLabel = el("div", "इकाई चुनें", "section-label");
  const filterBar = el("div", null, "filter-bar");

  const options = [
    ["ALL", `सभी (${QUESTIONS.length})`],
    ...Object.keys(SECTIONS).map((k) => [k, `${SECTION_SHORT[k]} (${QUESTIONS.filter((q) => q[1] === k).length})`])
  ];

  options.forEach(([key, label]) => {
    const btn = el("button", label, "filter-btn");
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(selectedUnit === key));
    btn.onclick = () => {
      selectedUnit = key;
      home();
    };
    filterBar.append(btn);
  });

  filterBlock.append(filterLabel, filterBar);
  wrap.append(filterBlock);

  // Test Length Grid
  const planBlock = el("section", null, "section-block");
  planBlock.append(el("div", "टेस्ट का आकार चुनें", "section-label"));
  const grid = el("div", null, "plan-grid");

  const plans = [
    [10, "त्वरित अभ्यास"],
    [20, "मानक टेस्ट"],
    [50, "विस्तृत टेस्ट"],
    [100, "पूर्ण अभ्यास"]
  ];

  plans.forEach(([n, name]) => {
    const unavailable = n === 100 && selectedUnit !== "ALL";
    const actualCount = unavailable ? n : Math.min(n, pool.length);
    const label = !unavailable && n === 50 && pool.length < 50 ? "इकाई पूर्ण टेस्ट" : name;
    const card = el("button", null, "plan-card" + (unavailable ? " disabled" : ""));
    card.type = "button";
    card.disabled = unavailable;

    const num = el("span", String(actualCount), "plan-num tabular");
    const bottom = el("div", null, "plan-bottom");
    const metaBox = el("div");
    metaBox.append(
      el("span", label, "plan-title"),
      el("span", unavailable ? "केवल सभी में" : `${actualCount} प्रश्न · ${actualCount} अंक`, "plan-sub tabular")
    );
    bottom.append(metaBox, el("span", "→", "plan-arrow"));
    card.append(num, bottom);

    if (!unavailable) {
      card.onclick = () => {
        lastSize = actualCount;
        lastMode = "fresh";
        startTest(pickNonRepeatingQuestions(actualCount, selectedUnit));
      };
    }
    grid.append(card);
  });

  planBlock.append(grid);
  wrap.append(planBlock);

  // Minimal Rules Line
  const rules = el("div", null, "rules-row");
  [
    "1 अंक प्रति प्रश्न",
    "गलत उत्तर पर अंक नहीं कटते",
    "सबमिट करने पर प्रश्न पूर्ण चिह्नित होते हैं"
  ].forEach((txt) => rules.append(el("span", txt)));
  wrap.append(rules);

  view.replaceChildren(wrap);
  scrollTo(0, 0);
}

// ==================== Quiz Session ====================
function startTest(questionList) {
  test = questionList.map((q) => ({ q, options: shuffle(q[3]) }));
  answers = Array(test.length).fill(null);
  confirming = false;

  const layout = el("div", null, "quiz-layout");
  const main = el("div", null, "quiz-main");

  // Mobile sticky status
  const mStatus = el("div", null, "mobile-status");
  const mRow = el("div", null, "status-row tabular");
  const mCount = Object.assign(el("span"), { id: "m-count" });
  const mTime = Object.assign(el("span", null, "status-time"), { id: "m-time" });
  mRow.append(mCount, mTime);
  const mRail = el("div", null, "rail");
  const mFill = Object.assign(el("div", null, "rail-fill"), { id: "m-fill" });
  mRail.append(mFill);
  mStatus.append(mRow, mRail);
  main.append(mStatus);

  // Questions grouped by section
  let lastSec = "";
  test.forEach(({ q, options }, i) => {
    if (q[1] !== lastSec) {
      lastSec = q[1];
      main.append(el("div", SECTIONS[lastSec], "part-heading"));
    }

    const set = el("fieldset", null, "q-card");
    set.id = `q${i}`;

    const legend = el("legend", null, "q-legend");
    const kicker = el("div", null, "q-kicker tabular");
    kicker.textContent = `प्रश्न ${i + 1} · ${SECTION_SHORT[q[1]]}`;
    legend.append(kicker, el("span", q[2]));
    set.append(legend);

    options.forEach((text, j) => {
      const label = el("label", null, "q-option");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `q${i}`;
      input.id = `q${i}o${j}`;
      input.onchange = () => {
        answers[i] = text;
        confirming = false;
        set.classList.add("answered");
        updateProgress();
      };
      const optBox = el("span", null, "opt-box");
      optBox.append(el("span", KEYS[j], "opt-key"), el("span", text));
      label.append(input, optBox);
      set.append(label);
    });

    main.append(set);
  });

  // Desktop sticky sidebar
  const side = el("aside", null, "quiz-sidebar");
  const sHead = el("div", null, "side-head tabular");
  sHead.append(
    Object.assign(el("span", null, "side-count"), { id: "s-count" }),
    Object.assign(el("span", null, "side-time"), { id: "s-time" })
  );
  const sRail = el("div", null, "rail");
  const sFill = Object.assign(el("div", null, "rail-fill"), { id: "s-fill" });
  sRail.append(sFill);

  const sideGrid = Object.assign(el("div", null, "palette-grid"), { id: "s-grid" });
  const sideActions = el("div", null, "side-actions");
  const sideSubmit = Object.assign(el("button", "जमा करें", "btn btn-primary btn-full"), {
    id: "s-submit",
    type: "button"
  });
  sideSubmit.onclick = handleSubmit;
  const sideExit = el("button", "होम पर लौटें", "btn btn-ghost btn-full");
  sideExit.type = "button";
  sideExit.onclick = home;
  sideActions.append(sideSubmit, sideExit);

  side.append(sHead, sRail, el("div", "प्रश्न सूची", "side-label"), sideGrid, sideActions);

  layout.append(main, side);
  view.replaceChildren(layout);

  buildPalette($("s-grid"), false);
  bar.hidden = false;
  updateProgress();

  clearInterval(timer);
  started = Date.now();
  const tick = () => {
    const label = formatClock(Math.floor((Date.now() - started) / 1000));
    const mt = $("m-time");
    const st = $("s-time");
    if (mt) mt.textContent = label;
    if (st) st.textContent = label;
  };
  tick();
  timer = setInterval(tick, 1000);
  scrollTo(0, 0);
}

function buildPalette(container, closeOnPick) {
  if (!container) return;
  container.replaceChildren();
  answers.forEach((a, i) => {
    const b = el("button", String(i + 1), a === null ? "" : "done");
    b.type = "button";
    b.setAttribute("aria-label", `प्रश्न ${i + 1}${a === null ? ", बाकी" : ", हल"}`);
    b.onclick = () => {
      if (closeOnPick) palette.close();
      const target = $(`q${i}`);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    container.append(b);
  });
}

function updateProgress() {
  const total = test.length;
  const done = answers.filter((a) => a !== null).length;
  const left = total - done;
  const ratio = total ? done / total : 0;

  const mc = $("m-count");
  const sc = $("s-count");
  const mf = $("m-fill");
  const sf = $("s-fill");

  if (mc) mc.textContent = `हल: ${done} / ${total}`;
  if (sc) sc.textContent = `हल: ${done} / ${total}`;
  if (mf) mf.style.transform = `scaleX(${ratio})`;
  if (sf) sf.style.transform = `scaleX(${ratio})`;

  const submitLabel = confirming ? `${left} छूटे हैं — फिर भी जमा करें` : "जमा करें";
  const mSub = $("submit");
  const sSub = $("s-submit");
  if (mSub) mSub.textContent = submitLabel;
  if (sSub) sSub.textContent = submitLabel;

  const sGrid = $("s-grid");
  if (sGrid) {
    [...sGrid.children].forEach((btn, i) => {
      btn.className = answers[i] === null ? "" : "done";
      btn.setAttribute("aria-label", `प्रश्न ${i + 1}${answers[i] === null ? ", बाकी" : ", हल"}`);
    });
  }
}

function handleSubmit() {
  if (answers.includes(null) && !confirming) {
    confirming = true;
    updateProgress();
    return;
  }
  showResult();
}

$("open").onclick = () => {
  const done = answers.filter((a) => a !== null).length;
  $("palette-meta").textContent = `हल किए: ${done} / ${test.length} · बाकी: ${test.length - done}`;
  buildPalette($("grid"), true);
  palette.showModal();
};

$("close").onclick = () => palette.close();
palette.addEventListener("click", (e) => {
  if (e.target === palette) palette.close();
});

$("submit").onclick = handleSubmit;
brandBtn.onclick = home;

// ==================== Result Screen ====================
function showResult() {
  clearInterval(timer);
  bar.hidden = true;

  // Mark all reviewed questions in this submitted test as seen (so future tests don't repeat)
  if (lastMode === "fresh") {
    test.forEach(({ q }) => seenIds.add(q[0]));
    saveSeen(seenIds);
  }

  const taken = Math.floor((Date.now() - started) / 1000);
  const total = test.length;
  const graded = test.map((t, i) => ({
    ...t,
    i,
    a: answers[i],
    correct: answers[i] === t.q[3][0]
  }));
  const wrong = graded.filter((g) => !g.correct);
  const skipped = wrong.filter((g) => g.a === null).length;
  const right = total - wrong.length;
  const pct = total ? Math.round((right / total) * 100) : 0;

  const wrap = el("div", null, "result-wrap");

  // Hero card with crisp SVG ring
  const hero = el("section", null, "result-hero");
  const ringWrap = el("div", null, "ring-wrap");
  const r = 64;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  ringWrap.innerHTML = `
    <svg viewBox="0 0 148 148" aria-hidden="true">
      <circle class="ring-track" cx="74" cy="74" r="${r}" />
      <circle class="ring-value" cx="74" cy="74" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
    </svg>
    <div class="ring-center tabular">
      <strong>${pct}%</strong>
      <span>${right} / ${total}</span>
    </div>
  `;

  const sum = el("div", null, "result-summary");
  const title =
    pct === 100
      ? "उत्कृष्ट! सभी उत्तर सही हैं।"
      : pct >= 75
        ? "बहुत अच्छा प्रदर्शन!"
        : pct >= 45
          ? "अच्छा प्रयास — व्याख्या देखें।"
          : "पुनरावृत्ति के लिए अच्छा अवसर।";

  sum.append(
    el("h1", title),
    el("div", `लिया गया समय: ${formatClock(taken)} · कुल देखे गए प्रश्न: ${seenIds.size} / ${QUESTIONS.length}`, "meta-line tabular")
  );

  const stats = el("div", null, "result-stats tabular");
  [
    ["✓ सही", right, "ok"],
    ["✕ गलत", wrong.length - skipped, "no"],
    ["— छूटे", skipped, "skip"]
  ].forEach(([label, val, cls]) => {
    const box = el("div", null, `stat-box ${cls}`);
    box.append(el("strong", String(val)), el("span", label));
    stats.append(box);
  });
  sum.append(stats);

  const actions = el("div", null, "result-actions");
  const nextBtn = el("button", "नए प्रश्नों से अगला टेस्ट", "btn btn-primary");
  nextBtn.type = "button";
  nextBtn.onclick = () => {
    lastMode = "fresh";
    startTest(pickNonRepeatingQuestions(lastSize, selectedUnit));
  };
  actions.append(nextBtn);

  if (wrong.length > 0) {
    const retryBtn = el("button", `गलत प्रश्न दोहराएँ (${wrong.length})`, "btn btn-ghost");
    retryBtn.type = "button";
    retryBtn.onclick = () => {
      lastMode = "retry";
      startTest(wrong.map((w) => w.q));
    };
    actions.append(retryBtn);
  }

  const homeBtn = el("button", "होम", "btn btn-ghost");
  homeBtn.type = "button";
  homeBtn.onclick = home;
  actions.append(homeBtn);

  sum.append(actions);
  hero.append(ringWrap, sum);
  wrap.append(hero);

  // Solutions section with wrong/all toggle
  let showAll = wrong.length === 0;
  const revHead = el("div", null, "review-head");
  const revTitle = el("h2", showAll ? "सभी प्रश्नों के उत्तर" : `गलत और छूटे प्रश्न (${wrong.length})`);
  revHead.append(revTitle);

  const listWrap = el("div");

  const renderList = () => {
    listWrap.replaceChildren();
    const items = showAll ? graded : wrong;
    revTitle.textContent = showAll ? `सभी प्रश्नों के उत्तर (${graded.length})` : `गलत और छूटे प्रश्न (${wrong.length})`;
    items.forEach(({ q, i, a, correct }) => {
      const card = el("article", null, "sol-card");
      card.append(
        el("div", `प्रश्न ${i + 1} · ${SECTION_SHORT[q[1]]}`, "sol-kicker tabular"),
        el("p", q[2], "sol-q")
      );
      if (correct) {
        card.append(el("p", `✓ सही उत्तर: ${a}`, "sol-ans ok"));
      } else {
        card.append(
          el("p", a === null ? "— आपका उत्तर: उत्तर नहीं दिया" : `✕ आपका उत्तर: ${a}`, a === null ? "sol-ans skip" : "sol-ans no"),
          el("p", `✓ सही उत्तर: ${q[3][0]}`, "sol-ans ok")
        );
      }
      const exp = el("p", null, "sol-exp");
      exp.append(el("strong", "व्याख्या: "), document.createTextNode(q[4]));
      card.append(exp);
      listWrap.append(card);
    });
  };

  if (wrong.length > 0) {
    const toggleBtn = el("button", "सभी उत्तर देखें", "btn-text");
    toggleBtn.type = "button";
    toggleBtn.onclick = () => {
      showAll = !showAll;
      toggleBtn.textContent = showAll ? "केवल गलत/छूटे देखें" : "सभी उत्तर देखें";
      renderList();
    };
    revHead.append(toggleBtn);
  }

  wrap.append(revHead, listWrap);
  renderList();

  view.replaceChildren(wrap);
  scrollTo(0, 0);
}

// Start
home();
