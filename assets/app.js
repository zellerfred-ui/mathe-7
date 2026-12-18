/* ==========================================================================
   Mathematik 7. Klasse Gymnasium Bayern – Interaktive Lern-Engine
   100 % clientseitig, DSGVO-freundlich, motivierend & fehlerfreundlich
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "mathe7_lernstand_v1";

  const PRAISE_MESSAGES = [
    "Super gemacht! Das hast du genau richtig durchschaut.",
    "Klasse! Schritt für Schritt wirst du richtig sicher.",
    "Stark gelöst! Genau so funktioniert Mathe in der 7. Klasse.",
    "Volltreffer! Merk dir dieses Gefühl – du kannst das!"
  ];

  function randomPraise(seed) {
    return PRAISE_MESSAGES[seed % PRAISE_MESSAGES.length];
  }

  /* ------------------------------------------------------------------------
     Hilfsfunktionen: localStorage, Normalisierung & Kopieren
     ------------------------------------------------------------------------ */

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveModuleStatus(moduleId, status) {
    try {
      const data = loadProgress();
      data[moduleId] = { status: status, updatedAt: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      /* Privater Browsermodus */
    }
  }

  function normalizeText(str) {
    return (str || "")
      .trim()
      .replace(/[–—−]/g, "-")
      .replace(/[·×*]/g, "*")
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function normalizeMathExpr(str) {
    return (str || "")
      .trim()
      .toLowerCase()
      .replace(/[–—−]/g, "-")
      .replace(/[·×]/g, "*")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/⁴/g, "^4")
      .replace(/⁵/g, "^5")
      .replace(/⁶/g, "^6")
      .replace(/[°€%\s]/g, "")
      .replace(/,/g, ".")
      .replace(/^\+/, "")
      .replace(/(\d)\*([a-z(])/g, "$1$2")
      .replace(/([a-z)])\*(\d)/g, "$1$2")
      .replace(/([a-z])\*([a-z])/g, "$1$2");
  }

  function parseMathNumber(raw) {
    if (raw == null) return NaN;
    const s = String(raw)
      .trim()
      .replace(/[–—−]/g, "-")
      .replace(/[€°c%cm²\s]/gi, "")
      .replace(",", ".");
    if (!s) return NaN;
    if (/^-?\d+\/-?\d+$/.test(s)) {
      const parts = s.split("/");
      const den = Number(parts[1]);
      return den !== 0 ? Number(parts[0]) / den : NaN;
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function checkAnswerValue(userRaw, expectedSpec, mode) {
    const options = String(expectedSpec || "").split("|").map((s) => s.trim());
    if (mode === "number") {
      const uNum = parseMathNumber(userRaw);
      if (!Number.isFinite(uNum)) return false;
      return options.some((opt) => {
        const eNum = parseMathNumber(opt);
        return Number.isFinite(eNum) && Math.abs(uNum - eNum) < 0.01;
      });
    }
    const uNorm = normalizeMathExpr(userRaw);
    if (!uNorm) return false;
    return options.some((opt) => normalizeMathExpr(opt) === uNorm);
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  /* ------------------------------------------------------------------------
     1. Direktlink kopieren
     ------------------------------------------------------------------------ */

  function initCopyLinks() {
    document.querySelectorAll("[data-copy-link]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rel = btn.getAttribute("data-copy-link");
        const targetUrl = rel
          ? new URL(rel, window.location.href).href
          : window.location.href.split("#")[0];

        const original = btn.textContent;
        const done = () => {
          btn.textContent = "Link kopiert!";
          btn.classList.add("is-copied");
          window.setTimeout(() => {
            btn.textContent = original;
            btn.classList.remove("is-copied");
          }, 1800);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(targetUrl).then(done).catch(() => {
            window.prompt("Direktlink zum Kopieren:", targetUrl);
          });
        } else {
          window.prompt("Direktlink zum Kopieren:", targetUrl);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. Seiten-Fortschritt
     ------------------------------------------------------------------------ */

  function updatePageProgress() {
    const cards = Array.from(document.querySelectorAll(".exercise-card[data-exercise]"));
    const fill = document.querySelector("[data-page-progress-fill]");
    const countEl = document.querySelector("[data-page-progress-count]");
    const msgEl = document.querySelector("[data-page-progress-msg]");
    if (!cards.length || !fill) return;

    const solved = cards.filter((c) => c.classList.contains("is-solved")).length;
    const pct = Math.round((solved / cards.length) * 100);
    fill.style.width = pct + "%";

    if (countEl) {
      countEl.textContent = solved + " von " + cards.length + " Übungen gemeistert";
    }
    if (msgEl) {
      if (solved === 0) {
        msgEl.textContent = "Los geht’s – lies in Ruhe die Erklärung und probiere Stufe 1 aus!";
      } else if (solved < cards.length) {
        msgEl.textContent = "Richtig stark! Du hast schon " + solved + " von " + cards.length + " Stufen geschafft.";
      } else {
        msgEl.textContent = "Alle Übungen dieser Seite gemeistert! Vergiss unten deinen Ampel-Check nicht.";
      }
    }
  }

  function markExerciseSolved(card) {
    if (!card) return;
    card.classList.add("is-solved");
    updatePageProgress();
  }

  /* ------------------------------------------------------------------------
     3. Aufdeck-Karten (Merkkarten / Fachbegriffe)
     ------------------------------------------------------------------------ */

  function initTermCards() {
    const cards = document.querySelectorAll("[data-term-card]");
    if (!cards.length) return;

    function setCardState(card, revealed) {
      const back = card.querySelector(".term-card__back");
      card.classList.toggle("is-revealed", revealed);
      card.setAttribute("aria-expanded", String(revealed));
      if (back) {
        back.textContent = revealed
          ? card.dataset.answer || ""
          : "Klicken zum Aufdecken …";
      }
    }

    cards.forEach((card) => {
      setCardState(card, false);
      card.addEventListener("click", () => {
        setCardState(card, !card.classList.contains("is-revealed"));
      });
    });

    document.querySelectorAll("[data-term-reveal-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.closest("section") || document;
        scope.querySelectorAll("[data-term-card]").forEach((c) => setCardState(c, true));
      });
    });

    document.querySelectorAll("[data-term-hide-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.closest("section") || document;
        scope.querySelectorAll("[data-term-card]").forEach((c) => setCardState(c, false));
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. Gestufte Hilfen (Tipp 1 -> Tipp 2 -> Lösung)
     ------------------------------------------------------------------------ */

  function initHintLadders() {
    document.querySelectorAll("[data-hint-ladder]").forEach((ladder) => {
      const buttons = Array.from(ladder.querySelectorAll("[data-hint-btn]"));
      const steps = Array.from(ladder.querySelectorAll("[data-hint-step]"));

      buttons.forEach((btn, idx) => {
        if (idx > 0) btn.disabled = true;
        btn.addEventListener("click", () => {
          const step = steps[idx];
          if (step) step.hidden = false;
          btn.disabled = true;
          if (buttons[idx + 1]) buttons[idx + 1].disabled = false;
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Multiple-Choice-Übungen
     ------------------------------------------------------------------------ */

  function initMultipleChoice() {
    document.querySelectorAll("[data-quiz-mc]").forEach((card, cardIdx) => {
      const items = Array.from(card.querySelectorAll(".mc-item"));

      items.forEach((item) => {
        const opts = Array.from(item.querySelectorAll(".mc-option"));
        const fb = item.querySelector(".feedback");

        opts.forEach((opt) => {
          opt.addEventListener("click", () => {
            opts.forEach((o) => o.classList.remove("is-try"));
            const isCorrect = opt.dataset.correct === "true";

            if (isCorrect) {
              opts.forEach((o) => o.classList.remove("is-correct"));
              opt.classList.add("is-correct");
              item.dataset.itemSolved = "true";
              if (fb) {
                fb.className = "feedback feedback--ok";
                fb.textContent = opt.dataset.ok || randomPraise(cardIdx + items.indexOf(item));
              }
            } else {
              opt.classList.add("is-try");
              if (fb) {
                fb.className = "feedback feedback--try";
                fb.textContent =
                  opt.dataset.hint ||
                  "Fast! Überlege noch einmal in Ruhe – du kannst einfach eine andere Antwort testen.";
              }
            }

            if (items.every((it) => it.dataset.itemSolved === "true")) {
              markExerciseSolved(card);
            }
          });
        });
      });

      const resetBtn = card.querySelector("[data-reset-mc]");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          items.forEach((item) => {
            delete item.dataset.itemSolved;
            item.querySelectorAll(".mc-option").forEach((o) => {
              o.classList.remove("is-correct", "is-try");
            });
            const fb = item.querySelector(".feedback");
            if (fb) {
              fb.className = "feedback";
              fb.textContent = "";
            }
          });
          card.classList.remove("is-solved");
          updatePageProgress();
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Rechen-, Term- & Zuordnungs-Übungen (Inputs & Selects)
     ------------------------------------------------------------------------ */

  function initInputExercises() {
    document.querySelectorAll("[data-quiz-inputs]").forEach((card, cardIdx) => {
      const fields = Array.from(card.querySelectorAll("[data-answer]"));
      const checkBtn = card.querySelector("[data-check-inputs]");
      const resetBtn = card.querySelector("[data-reset-inputs]");
      const fb = card.querySelector("[data-exercise-feedback]");

      function checkAll() {
        let correctCount = 0;
        let emptyCount = 0;

        fields.forEach((field) => {
          const row = field.closest(".input-row");
          const hintEl = row ? row.querySelector(".row-hint") : null;
          const val = field.value;

          field.classList.remove("is-correct", "is-try");
          if (hintEl) hintEl.textContent = "";

          if (!String(val).trim()) {
            emptyCount += 1;
            return;
          }

          const ok = checkAnswerValue(val, field.dataset.answer, field.dataset.mode || "expr");
          if (ok) {
            field.classList.add("is-correct");
            correctCount += 1;
          } else {
            field.classList.add("is-try");
            if (hintEl && field.dataset.hint) {
              hintEl.textContent = "Tipp: " + field.dataset.hint;
            }
          }
        });

        if (fb) {
          if (correctCount === fields.length) {
            fb.className = "feedback feedback--ok";
            fb.textContent = randomPraise(cardIdx) + " Alle " + fields.length + " Aufgaben stimmen!";
            markExerciseSolved(card);
          } else if (emptyCount === fields.length) {
            fb.className = "feedback feedback--try";
            fb.textContent = "Trage zuerst deine Ideen in die Felder ein – auch ein erster Versuch zählt!";
          } else {
            fb.className = "feedback feedback--try";
            fb.textContent =
              correctCount +
              " von " +
              fields.length +
              " stimmen schon! Schau bei den markierten Feldern auf den kleinen Tipp und probiere es noch einmal.";
          }
        }
      }

      if (checkBtn) checkBtn.addEventListener("click", checkAll);

      fields.forEach((field) => {
        field.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            checkAll();
          }
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          fields.forEach((field) => {
            field.value = "";
            field.classList.remove("is-correct", "is-try");
            const row = field.closest(".input-row");
            const hintEl = row ? row.querySelector(".row-hint") : null;
            if (hintEl) hintEl.textContent = "";
          });
          if (fb) {
            fb.className = "feedback";
            fb.textContent = "";
          }
          card.classList.remove("is-solved");
          updatePageProgress();
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Ampel-Check & Startseiten-Übersicht
     ------------------------------------------------------------------------ */

  function initAmpel() {
    const group = document.querySelector("[data-ampel]");
    const moduleId = document.body.dataset.moduleId;
    if (!group || !moduleId) return;

    const buttons = Array.from(group.querySelectorAll(".ampel-btn"));
    const savedEl = document.querySelector("[data-ampel-saved]");

    const messages = {
      green: "Super! Gespeichert als „Sitzt sicher“ – du kannst richtig stolz auf dich sein.",
      yellow: "Perfekt eingeordnet! Gespeichert als „Klappt mit Tipp“ – noch ein kurzes Üben und es sitzt.",
      red: "Ganz ehrlich ist am besten! Gespeichert als „Gemeinsam besprechen“ – wir schauen uns das in Ruhe zusammen an."
    };

    function apply(status, announce) {
      buttons.forEach((btn) => {
        const selected = btn.dataset.status === status;
        btn.classList.toggle("is-selected", selected);
        btn.setAttribute("aria-pressed", String(selected));
      });
      if (announce && savedEl && messages[status]) {
        savedEl.textContent = messages[status];
      }
    }

    const current = loadProgress()[moduleId];
    if (current && current.status) {
      apply(current.status, false);
      if (savedEl) savedEl.textContent = messages[current.status] || "";
    }

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = btn.dataset.status;
        saveModuleStatus(moduleId, st);
        apply(st, true);
      });
    });
  }

  function initOverview() {
    const cards = Array.from(document.querySelectorAll("[data-module-card]"));
    if (!cards.length) return;

    const progress = loadProgress();
    const readyCards = cards.filter((c) => c.classList.contains("module-card--ready"));
    let greenCount = 0;

    const statusLabel = {
      green: { text: "Sitzt sicher", cls: "status-tag status-tag--green" },
      yellow: { text: "Noch üben", cls: "status-tag status-tag--yellow" },
      red: { text: "Besprechen", cls: "status-tag status-tag--red" }
    };

    cards.forEach((card) => {
      const id = card.dataset.moduleCard;
      const entry = progress[id];
      const slot = card.querySelector("[data-progress-slot]");
      if (entry && entry.status && statusLabel[entry.status]) {
        if (slot) {
          slot.textContent = statusLabel[entry.status].text;
          slot.className = statusLabel[entry.status].cls;
        }
        if (entry.status === "green") greenCount += 1;
      }
    });

    document.querySelectorAll("[data-progress-counter]").forEach((el) => {
      el.textContent = greenCount + " von " + readyCards.length;
    });

    const filterTabs = Array.from(document.querySelectorAll("[data-filter]"));
    const searchInput = document.querySelector("[data-search]");
    const groups = Array.from(document.querySelectorAll("[data-group]"));
    let activeGroup = "all";

    function applyFilter() {
      const q = normalizeText(searchInput ? searchInput.value : "");
      groups.forEach((group) => {
        const gName = group.dataset.group;
        const groupMatch = activeGroup === "all" || activeGroup === gName;
        let visibleInGroup = 0;

        group.querySelectorAll("[data-module-card]").forEach((card) => {
          const textMatch = !q || normalizeText(card.textContent).includes(q);
          const show = groupMatch && textMatch;
          card.hidden = !show;
          if (show) visibleInGroup += 1;
        });

        group.querySelectorAll("[data-lb-block]").forEach((block) => {
          const anyVisible = Array.from(block.querySelectorAll("[data-module-card]")).some(
            (c) => !c.hidden
          );
          block.hidden = !anyVisible;
        });

        group.hidden = visibleInGroup === 0;
      });
    }

    filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeGroup = tab.dataset.filter || "all";
        filterTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", applyFilter);
    }
  }

  /* ------------------------------------------------------------------------
     8. Labor B1: Zahlenstrahl & Thermometer (-10 bis +10)
     ------------------------------------------------------------------------ */

  function initNumberlineLab() {
    const lab = document.querySelector('[data-lab="numberline"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const missionBox = lab.querySelector("[data-lab-mission]");

    const missions = [
      { start: -3, text: "Mission 1: Draußen hat es -3 °C. Es wird 5 °C wärmer (+5). Lande auf der richtigen Temperatur!", target: 2 },
      { start: 2, text: "Mission 2: Du bist im 2. Stock (+2) und fährst 5 Stockwerke nach unten (-5). Wo landest du?", target: -3 },
      { start: -4, text: "Mission 3: Abends hat es -4 °C. Über Nacht wird es 3 °C kälter (-3). Wohin wandert das Thermometer?", target: -7 }
    ];

    let missionIdx = 0;
    let startVal = -3;
    let currentVal = -3;
    let lastStep = 0;

    function fmt(n) {
      return n > 0 ? "+" + n : String(n);
    }

    function render() {
      const min = -10;
      const max = 10;
      const xStart = 42;
      const xEnd = 758;
      const toX = (v) => xStart + ((v - min) / (max - min)) * (xEnd - xStart);

      let ticks = "";
      for (let v = min; v <= max; v++) {
        const x = toX(v);
        const isZero = v === 0;
        const color = v < 0 ? "#1D8D9E" : v > 0 ? "#E3793F" : "#212121";
        ticks += `<line x1="${x}" y1="${isZero ? 62 : 70}" x2="${x}" y2="${isZero ? 106 : 98}" stroke="${color}" stroke-width="${isZero ? 3 : 1.5}"/>`;
        if (v % 2 === 0 || isZero) {
          ticks += `<text x="${x}" y="124" text-anchor="middle" font-family="Arial, sans-serif" font-size="${isZero ? 14 : 12}" font-weight="${isZero ? 700 : 400}" fill="${color}">${fmt(v)}</text>`;
        }
      }

      const cx = toX(currentVal);
      const sx = toX(startVal);
      const markerColor = currentVal < 0 ? "#1D8D9E" : currentVal > 0 ? "#E3793F" : "#212121";
      let arc = "";
      if (startVal !== currentVal) {
        const midX = (sx + cx) / 2;
        const arcColor = currentVal > startVal ? "#E3793F" : "#1D8D9E";
        arc = `<path d="M ${sx} 66 Q ${midX} 16 ${cx} 66" fill="none" stroke="${arcColor}" stroke-width="3" stroke-dasharray="6 4"/>`;
      }

      stage.innerHTML = `
        <svg viewBox="0 0 800 148" role="img" aria-label="Interaktiver Zahlenstrahl von -10 bis +10">
          <rect x="${xStart}" y="80" width="${toX(0) - xStart}" height="8" fill="#d7eef2"/>
          <rect x="${toX(0)}" y="80" width="${xEnd - toX(0)}" height="8" fill="#fae2d2"/>
          <line x1="${xStart - 12}" y1="84" x2="${xEnd + 12}" y2="84" stroke="#454445" stroke-width="2"/>
          <text x="${xStart}" y="22" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#1D8D9E">← kälter / Minus (nach links)</text>
          <text x="${xEnd}" y="22" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#E3793F">wärmer / Plus (nach rechts) →</text>
          ${ticks}
          ${arc}
          <circle cx="${sx}" cy="84" r="5" fill="#BE8A6B"/>
          <circle cx="${cx}" cy="84" r="11" fill="${markerColor}" stroke="#FFFFFF" stroke-width="3"/>
          <rect x="${cx - 26}" y="38" width="52" height="24" fill="${markerColor}"/>
          <text x="${cx}" y="54" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${fmt(currentVal)} °C</text>
        </svg>
      `;

      const diff = currentVal - startVal;
      readout.innerHTML =
        diff === 0
          ? `Startpunkt: <strong>${fmt(startVal)}</strong> – klicke unten auf einen Sprung!`
          : `Rechnung: <strong>(${fmt(startVal)}) ${diff > 0 ? "+ " + diff : "- " + Math.abs(diff)} = ${fmt(currentVal)}</strong>` +
            (lastStep !== 0 ? ` <span style="color:var(--ink-muted)">(letzter Schritt: ${fmt(lastStep)})</span>` : "");

      const m = missions[missionIdx];
      if (missionBox && m) {
        if (currentVal === m.target) {
          missionBox.className = "lab-mission is-done";
          missionBox.innerHTML =
            `<strong>Geschafft!</strong> Du bist genau bei <strong>${fmt(m.target)}</strong> gelandet. ` +
            (missionIdx < missions.length - 1
              ? `<button type="button" class="btn btn--primary btn--sm" style="margin-left:0.6rem" data-next-mission>Nächste Mission →</button>`
              : `Alle 3 Zahlenstrahl-Missionen gemeistert!`);
          const nextBtn = missionBox.querySelector("[data-next-mission]");
          if (nextBtn) {
            nextBtn.addEventListener("click", () => {
              missionIdx += 1;
              startVal = missions[missionIdx].start;
              currentVal = startVal;
              lastStep = 0;
              render();
            });
          }
        } else {
          missionBox.className = "lab-mission";
          missionBox.innerHTML = m.text;
        }
      }
    }

    lab.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = Number(btn.dataset.step);
        const next = Math.max(-10, Math.min(10, currentVal + delta));
        lastStep = next - currentVal;
        currentVal = next;
        render();
      });
    });

    const resetBtn = lab.querySelector("[data-lab-reset]");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        currentVal = startVal;
        lastStep = 0;
        render();
      });
    }
    render();
  }

  /* ------------------------------------------------------------------------
     9. Labor B2: Bruchrechnung & Dezimalzahl-Entdecker
     ------------------------------------------------------------------------ */

  function initFractionsLab() {
    const lab = document.querySelector('[data-lab="fractions"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const numSlider = lab.querySelector("[data-frac-num]");
    const denSlider = lab.querySelector("[data-frac-den]");
    const numLabel = lab.querySelector("[data-frac-num-label]");
    const denLabel = lab.querySelector("[data-frac-den-label]");

    function render() {
      const den = Number(denSlider.value);
      let num = Number(numSlider.value);
      if (num > den) {
        num = den;
        numSlider.value = String(den);
      }
      numSlider.max = String(den);
      if (numLabel) numLabel.textContent = String(num);
      if (denLabel) denLabel.textContent = String(den);

      const g = gcd(num, den);
      const sNum = num / g;
      const sDen = den / g;
      const dec = (num / den).toLocaleString("de-DE", { maximumFractionDigits: 4 });
      const pct = Math.round((num / den) * 1000) / 10;

      const barW = 660;
      const segW = barW / den;
      let segs = "";
      for (let i = 0; i < den; i++) {
        const filled = i < num;
        segs += `<rect x="${50 + i * segW}" y="38" width="${segW}" height="56" fill="${filled ? "#1D8D9E" : "#FFFFFF"}" stroke="#156d7b" stroke-width="2"/>`;
      }

      stage.innerHTML = `
        <svg viewBox="0 0 760 126" role="img" aria-label="Bruchstreifen ${num} von ${den}">
          <text x="50" y="24" font-family="Arial" font-size="14" font-weight="700" fill="#156d7b">Schokoladen-Riegel: ${num} von ${den} gleich großen Stücken sind markiert</text>
          ${segs}
          <text x="50" y="116" font-family="Arial" font-size="13" fill="#454445">0</text>
          <text x="710" y="116" text-anchor="end" font-family="Arial" font-size="13" fill="#454445">1 Ganzes (${den}/${den})</text>
        </svg>
      `;

      const simpText = g > 1 ? ` &nbsp;=&nbsp; gekürzt <strong>${sNum}/${sDen}</strong> (durch ${g})` : " (schon vollständig gekürzt)";
      readout.innerHTML =
        `Bruch: <strong>${num}/${den}</strong>${simpText} &nbsp;·&nbsp; Dezimalzahl: <strong>${dec}</strong> &nbsp;·&nbsp; Anteil: <strong>${String(pct).replace(".", ",")} %</strong>`;
    }

    numSlider.addEventListener("input", render);
    denSlider.addEventListener("input", render);
    lab.querySelectorAll("[data-frac-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [n, d] = btn.dataset.fracPreset.split("/").map(Number);
        denSlider.value = String(d);
        numSlider.max = String(d);
        numSlider.value = String(n);
        render();
      });
    });
    render();
  }

  /* ------------------------------------------------------------------------
     10. Labor B4 / K15: Prozent- & Rabatt-Rechner
     ------------------------------------------------------------------------ */

  function initPercentLab() {
    const lab = document.querySelector('[data-lab="percent"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const baseSlider = lab.querySelector("[data-pct-base]");
    const rateSlider = lab.querySelector("[data-pct-rate]");
    const baseLabel = lab.querySelector("[data-pct-base-label]");
    const rateLabel = lab.querySelector("[data-pct-rate-label]");
    const modeBtns = Array.from(lab.querySelectorAll("[data-pct-mode]"));
    let mode = lab.dataset.defaultMode || "part";

    function fmtEur(n) {
      return n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
    }

    function render() {
      const base = Number(baseSlider.value);
      const rate = Number(rateSlider.value);
      if (baseLabel) baseLabel.textContent = base + " €";
      if (rateLabel) rateLabel.textContent = rate + " %";

      const part = (base * rate) / 100;
      let fillPct = rate;
      let barColor = "#1D8D9E";
      let headline = "";
      let formula = "";

      if (mode === "discount") {
        fillPct = 100 - rate;
        barColor = "#009FBC";
        const neu = base - part;
        const factor = ((100 - rate) / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 });
        headline = `Rabatt -${rate} %: Du sparst ${fmtEur(part)} und zahlst noch ${100 - rate} %`;
        formula = `Neuer Preis: <strong>${base} € · ${factor} = ${fmtEur(neu)}</strong> &nbsp;(Ersparnis: ${fmtEur(part)})`;
      } else if (mode === "increase") {
        fillPct = 100;
        barColor = "#E3793F";
        const neu = base + part;
        const factor = ((100 + rate) / 100).toLocaleString("de-DE", { minimumFractionDigits: 2 });
        headline = `Erhöhung +${rate} %: Zu 100 % kommen ${fmtEur(part)} dazu (= ${100 + rate} %)`;
        formula = `Neuer Preis: <strong>${base} € · ${factor} = ${fmtEur(neu)}</strong> &nbsp;(Aufschlag: +${fmtEur(part)})`;
      } else {
        headline = `${rate} % von ${base} € (Akku- bzw. Balken-Anzeige)`;
        formula = `Prozentwert W: <strong>${base} € · ${rate} / 100 = ${fmtEur(part)}</strong>`;
      }

      const barW = 640;
      const filledW = (barW * Math.min(100, fillPct)) / 100;
      stage.innerHTML = `
        <svg viewBox="0 0 760 120" role="img" aria-label="${headline}">
          <text x="50" y="26" font-family="Arial" font-size="14" font-weight="700" fill="#156d7b">${headline}</text>
          <rect x="50" y="42" width="${barW}" height="44" fill="#FFFFFF" stroke="#1D8D9E" stroke-width="2.5"/>
          <rect x="50" y="42" width="${filledW}" height="44" fill="${barColor}"/>
          ${mode === "discount" ? `<rect x="${50 + filledW}" y="42" width="${barW - filledW}" height="44" fill="#E3793F" fill-opacity="0.45"/>` : ""}
          <text x="50" y="106" font-family="Arial" font-size="13" fill="#454445">0 %</text>
          <text x="370" y="106" text-anchor="middle" font-family="Arial" font-size="13" fill="#454445">50 %</text>
          <text x="690" y="106" text-anchor="end" font-family="Arial" font-size="13" fill="#454445">100 % (= ${base} €)</text>
        </svg>
      `;
      readout.innerHTML = formula;
    }

    baseSlider.addEventListener("input", render);
    rateSlider.addEventListener("input", render);
    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.pctMode;
        modeBtns.forEach((b) => {
          b.classList.toggle("btn--primary", b === btn);
          b.classList.toggle("btn--ghost", b !== btn);
        });
        render();
      });
    });
    render();
  }

  /* ------------------------------------------------------------------------
     11. Labor B5: Winkel-Entdecker (0° bis 180°)
     ------------------------------------------------------------------------ */

  function initAngleExplorerLab() {
    const lab = document.querySelector('[data-lab="angle-explorer"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const slider = lab.querySelector("[data-angle-slider]");
    const label = lab.querySelector("[data-angle-label]");

    function render() {
      const deg = Number(slider.value);
      if (label) label.textContent = deg + "°";

      let kind = "Spitzer Winkel (kleiner als 90°)";
      let color = "#1D8D9E";
      if (deg === 90) {
        kind = "Rechter Winkel (genau 90° – wie eine Buchecke!)";
        color = "#1b6e56";
      } else if (deg > 90 && deg < 180) {
        kind = "Stumpfer Winkel (größer als 90°, kleiner als 180°)";
        color = "#E3793F";
      } else if (deg === 180) {
        kind = "Gestreckter Winkel (genau 180° – eine gerade Linie!)";
        color = "#946549";
      }

      const cx = 360;
      const cy = 175;
      const len = 140;
      const rad = (deg * Math.PI) / 180;
      const x2 = cx + len * Math.cos(rad);
      const y2 = cy - len * Math.sin(rad);
      const arcR = 54;
      const ax = cx + arcR * Math.cos(rad);
      const ay = cy - arcR * Math.sin(rad);
      const largeArc = deg > 180 ? 1 : 0;

      stage.innerHTML = `
        <svg viewBox="0 0 720 210" role="img" aria-label="Winkel mit ${deg} Grad">
          <path d="M ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 ${largeArc} 0 ${ax.toFixed(1)} ${ay.toFixed(1)} L ${cx} ${cy} Z" fill="${color}" fill-opacity="0.32" stroke="${color}" stroke-width="2.5"/>
          <line x1="${cx}" y1="${cy}" x2="${cx + len}" y2="${cy}" stroke="#212121" stroke-width="3.5"/>
          <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="3.5"/>
          <circle cx="${cx}" cy="${cy}" r="5" fill="#212121"/>
          <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#212121">Scheitelpunkt S</text>
          <text x="${cx + 18}" y="${cy - 14}" font-family="Arial" font-size="16" font-weight="700" fill="${color}">${deg}°</text>
        </svg>
      `;
      readout.innerHTML = `Winkelgröße: <strong>${deg}°</strong> &nbsp;→&nbsp; Winkelart: <strong>${kind}</strong>`;
    }

    slider.addEventListener("input", render);
    lab.querySelectorAll("[data-angle-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        slider.value = btn.dataset.anglePreset;
        render();
      });
    });
    render();
  }

  /* ------------------------------------------------------------------------
     12. Labor K1: Die Term-Maschine
     ------------------------------------------------------------------------ */

  function initTermMachineLab() {
    const lab = document.querySelector('[data-lab="termmachine"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const slider = lab.querySelector("[data-x-slider]");
    const xLabel = lab.querySelector("[data-x-label]");
    const termButtons = Array.from(lab.querySelectorAll("[data-term-preset]"));

    const presets = {
      "3x+4": { a: 3, b: 4, label: "3 · x + 4", story: "3 Überraschungsboxen + 4 einzelne Hefte" },
      "2x+5": { a: 2, b: 5, label: "2 · x + 5", story: "2 Überraschungsboxen + 5 einzelne Hefte" },
      "4x+1": { a: 4, b: 1, label: "4 · x + 1", story: "4 Überraschungsboxen + 1 einzelnes Heft" }
    };

    let activeKey = "3x+4";
    let xVal = 3;

    function render() {
      const p = presets[activeKey];
      const result = p.a * xVal + p.b;
      if (xLabel) xLabel.textContent = String(xVal);

      let boxesSvg = "";
      for (let i = 0; i < p.a; i++) {
        const bx = 34 + i * 102;
        boxesSvg += `
          <g transform="translate(${bx}, 34)">
            <rect x="0" y="14" width="84" height="68" fill="#1D8D9E" stroke="#156d7b" stroke-width="2"/>
            <rect x="-4" y="4" width="92" height="16" fill="#009FBC" stroke="#156d7b" stroke-width="2"/>
            <line x1="42" y1="4" x2="42" y2="82" stroke="#FEF4EA" stroke-width="4"/>
            <rect x="20" y="34" width="44" height="28" fill="#FFFFFF"/>
            <text x="42" y="53" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#1D8D9E">${xVal}</text>
            <text x="42" y="102" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="13" fill="#454445">Box x</text>
          </g>
        `;
      }

      const plusX = 44 + p.a * 102;
      let itemsSvg = "";
      for (let j = 0; j < p.b; j++) {
        const ix = plusX + 42 + j * 42;
        itemsSvg += `
          <g transform="translate(${ix}, 54)">
            <rect x="0" y="0" width="32" height="44" fill="#E3793F" stroke="#c55f28" stroke-width="2"/>
            <line x1="6" y1="8" x2="6" y2="36" stroke="#FEF4EA" stroke-width="2"/>
            <text x="19" y="27" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">1</text>
          </g>
        `;
      }

      stage.innerHTML = `
        <svg viewBox="0 0 760 150" role="img" aria-label="Term ${p.label} für x gleich ${xVal} ergibt ${result}">
          <text x="34" y="22" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#156d7b">${p.story} (in jeder Box stecken ${xVal} Dinge)</text>
          ${boxesSvg}
          <text x="${plusX + 12}" y="82" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#212121">+</text>
          ${itemsSvg}
        </svg>
      `;

      readout.innerHTML =
        `Term: <strong>${p.label}</strong> &nbsp;→&nbsp; für <strong>x = ${xVal}</strong> einsetzen: ` +
        `<strong>${p.a} · ${xVal} + ${p.b} = ${p.a * xVal} + ${p.b} = ${result}</strong>`;
    }

    if (slider) {
      slider.addEventListener("input", () => {
        xVal = Number(slider.value);
        render();
      });
    }

    termButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeKey = btn.dataset.termPreset;
        termButtons.forEach((b) => {
          b.classList.toggle("btn--primary", b === btn);
          b.classList.toggle("btn--ghost", b !== btn);
        });
        render();
      });
    });

    render();
  }

  /* ------------------------------------------------------------------------
     13. Labor K5 / K7: Flächen- & Binom-Puzzle
     ------------------------------------------------------------------------ */

  function initAreaPuzzleLab() {
    const lab = document.querySelector('[data-lab="area-puzzle"]');
    if (!lab) return;

    const mode = lab.dataset.puzzleMode || "distributive";
    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const sA = lab.querySelector("[data-puzzle-a]");
    const sB = lab.querySelector("[data-puzzle-b]");
    const sC = lab.querySelector("[data-puzzle-c]");
    const lA = lab.querySelector("[data-puzzle-a-label]");
    const lB = lab.querySelector("[data-puzzle-b-label]");
    const lC = lab.querySelector("[data-puzzle-c-label]");

    function render() {
      const a = Number(sA.value);
      const b = Number(sB.value);
      if (lA) lA.textContent = String(a);
      if (lB) lB.textContent = String(b);

      if (mode === "binomial") {
        const scale = 26;
        const wA = a * scale;
        const wB = b * scale;
        const ox = 170;
        const oy = 32;
        const total = (a + b) * (a + b);

        stage.innerHTML = `
          <svg viewBox="0 0 720 ${oy + wA + wB + 36}" role="img" aria-label="Binomisches Quadrat (${a} + ${b}) hoch 2">
            <rect x="${ox}" y="${oy}" width="${wA}" height="${wA}" fill="#1D8D9E" stroke="#156d7b" stroke-width="2"/>
            <text x="${ox + wA / 2}" y="${oy + wA / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="16" font-weight="700" fill="#FFFFFF">a² = ${a * a}</text>
            <rect x="${ox + wA}" y="${oy}" width="${wB}" height="${wA}" fill="#009FBC" stroke="#156d7b" stroke-width="2"/>
            <text x="${ox + wA + wB / 2}" y="${oy + wA / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#FFFFFF">ab = ${a * b}</text>
            <rect x="${ox}" y="${oy + wA}" width="${wA}" height="${wB}" fill="#009FBC" stroke="#156d7b" stroke-width="2"/>
            <text x="${ox + wA / 2}" y="${oy + wA + wB / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#FFFFFF">ab = ${a * b}</text>
            <rect x="${ox + wA}" y="${oy + wA}" width="${wB}" height="${wB}" fill="#E3793F" stroke="#c55f28" stroke-width="2"/>
            <text x="${ox + wA + wB / 2}" y="${oy + wA + wB / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#FFFFFF">b² = ${b * b}</text>
            <text x="${ox + wA / 2}" y="${oy - 10}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#156d7b">a = ${a}</text>
            <text x="${ox + wA + wB / 2}" y="${oy - 10}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#c55f28">b = ${b}</text>
          </svg>
        `;
        readout.innerHTML =
          `<strong>(${a} + ${b})² = ${a + b}² = ${total}</strong> &nbsp;=&nbsp; ` +
          `<strong>${a * a}</strong> (a²) + <strong>${2 * a * b}</strong> (2ab) + <strong>${b * b}</strong> (b²) &nbsp;·&nbsp; ` +
          `<span style="color:var(--try)">Falle a² + b² wäre nur ${a * a + b * b}!</span>`;
      } else {
        const c = Number(sC.value);
        if (lC) lC.textContent = String(c);
        const scale = 34;
        const h = a * 26;
        const w1 = b * scale;
        const w2 = c * scale;
        const ox = 90;
        const oy = 36;

        stage.innerHTML = `
          <svg viewBox="0 0 720 ${oy + h + 40}" role="img" aria-label="Distributivgesetz ${a} mal (${b} + ${c})">
            <rect x="${ox}" y="${oy}" width="${w1}" height="${h}" fill="#1D8D9E" stroke="#156d7b" stroke-width="2"/>
            <text x="${ox + w1 / 2}" y="${oy + h / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="16" font-weight="700" fill="#FFFFFF">${a} · ${b} = ${a * b}</text>
            <rect x="${ox + w1}" y="${oy}" width="${w2}" height="${h}" fill="#E3793F" stroke="#c55f28" stroke-width="2"/>
            <text x="${ox + w1 + w2 / 2}" y="${oy + h / 2 + 6}" text-anchor="middle" font-family="Arial" font-size="16" font-weight="700" fill="#FFFFFF">${a} · ${c} = ${a * c}</text>
            <text x="${ox - 16}" y="${oy + h / 2 + 6}" text-anchor="end" font-family="Arial" font-size="15" font-weight="700" fill="#212121">${a}</text>
            <text x="${ox + w1 / 2}" y="${oy - 10}" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#156d7b">${b}</text>
            <text x="${ox + w1 + w2 / 2}" y="${oy - 10}" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#c55f28">${c}</text>
          </svg>
        `;
        readout.innerHTML =
          `<strong>${a} · (${b} + ${c})</strong> = <strong>${a} · ${b} + ${a} · ${c}</strong> = ${a * b} + ${a * c} = <strong>${a * (b + c)}</strong>`;
      }
    }

    sA.addEventListener("input", render);
    sB.addEventListener("input", render);
    if (sC) sC.addEventListener("input", render);
    render();
  }

  /* ------------------------------------------------------------------------
     14. Labor K8: Interaktiver Symmetrie-Spiegel (Achse & Punkt Z)
     ------------------------------------------------------------------------ */

  function initSymmetryLab() {
    const lab = document.querySelector('[data-lab="symmetry"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const sx = lab.querySelector("[data-sym-x]");
    const sy = lab.querySelector("[data-sym-y]");
    const modeBtns = Array.from(lab.querySelectorAll("[data-sym-mode]"));
    let mode = "axis";

    function render() {
      const ax = Number(sx.value);
      const ay = Number(sy.value);
      const px = mode === "axis" ? -ax : -ax;
      const py = mode === "axis" ? ay : -ay;

      const cx = 360;
      const cy = 140;
      const u = 32;
      const toX = (v) => cx + v * u;
      const toY = (v) => cy - v * u;

      let grid = "";
      for (let i = -5; i <= 5; i++) {
        grid += `<line x1="${toX(i)}" y1="${toY(3)}" x2="${toX(i)}" y2="${toY(-3)}" stroke="#E5E5E5" stroke-width="1"/>`;
      }
      for (let j = -3; j <= 3; j++) {
        grid += `<line x1="${toX(-5)}" y1="${toY(j)}" x2="${toX(5)}" y2="${toY(j)}" stroke="#E5E5E5" stroke-width="1"/>`;
      }

      stage.innerHTML = `
        <svg viewBox="0 0 720 280" role="img" aria-label="Symmetrie-Spiegel für Punkt A(${ax}|${ay})">
          ${grid}
          <line x1="${toX(-5)}" y1="${cy}" x2="${toX(5)}" y2="${cy}" stroke="#999" stroke-width="1.5"/>
          <line x1="${cx}" y1="${toY(3)}" x2="${cx}" y2="${toY(-3)}" stroke="${mode === "axis" ? "#E3793F" : "#999"}" stroke-width="${mode === "axis" ? 3.5 : 1.5}" ${mode === "axis" ? 'stroke-dasharray="8 5"' : ""}/>
          <line x1="${toX(ax)}" y1="${toY(ay)}" x2="${toX(px)}" y2="${toY(py)}" stroke="#454445" stroke-width="2" stroke-dasharray="5 4"/>
          ${mode === "point" ? `<circle cx="${cx}" cy="${cy}" r="7" fill="#E3793F"/><text x="${cx + 10}" y="${cy - 8}" font-family="Arial" font-size="14" font-weight="700" fill="#c55f28">Z(0|0)</text>` : `<text x="${cx + 10}" y="28" font-family="Arial" font-size="14" font-weight="700" fill="#c55f28">Spiegelachse</text>`}
          <circle cx="${toX(ax)}" cy="${toY(ay)}" r="8" fill="#1D8D9E"/>
          <text x="${toX(ax) - 10}" y="${toY(ay) - 12}" text-anchor="end" font-family="Arial" font-size="15" font-weight="700" fill="#156d7b">A(${ax}|${ay})</text>
          <circle cx="${toX(px)}" cy="${toY(py)}" r="8" fill="#009FBC"/>
          <text x="${toX(px) + 12}" y="${toY(py) - 12}" font-family="Arial" font-size="15" font-weight="700" fill="#00758b">A'(${px}|${py})</text>
        </svg>
      `;

      readout.innerHTML =
        mode === "axis"
          ? `<strong>Achsensymmetrie an der y-Achse:</strong> Aus <strong>A(${ax} | ${ay})</strong> wird <strong>A'(${px} | ${py})</strong> – nur das Vorzeichen von x dreht sich!`
          : `<strong>Punktsymmetrie am Zentrum Z(0 | 0):</strong> Aus <strong>A(${ax} | ${ay})</strong> wird <strong>A'(${px} | ${py})</strong> – beide Vorzeichen drehen sich (180°-Drehung)!`;
    }

    sx.addEventListener("input", render);
    sy.addEventListener("input", render);
    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.symMode;
        modeBtns.forEach((b) => {
          b.classList.toggle("btn--primary", b === btn);
          b.classList.toggle("btn--ghost", b !== btn);
        });
        render();
      });
    });
    render();
  }

  /* ------------------------------------------------------------------------
     15. Labor K11: Winkel-Detektiv an parallelen Geraden
     ------------------------------------------------------------------------ */

  function initParallelAnglesLab() {
    const lab = document.querySelector('[data-lab="parallel-angles"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const slider = lab.querySelector("[data-par-angle]");
    const label = lab.querySelector("[data-par-angle-label]");

    function render() {
      const alpha = Number(slider.value);
      const beta = 180 - alpha;
      if (label) label.textContent = alpha + "°";

      const rad = (alpha * Math.PI) / 180;
      const dx = 115 / Math.tan(rad);
      const topX = 380 + dx * 0.55;
      const botX = 380 - dx * 0.55;

      stage.innerHTML = `
        <svg viewBox="0 0 760 220" role="img" aria-label="Parallele Geraden geschnitten im Winkel ${alpha} Grad">
          <line x1="60" y1="68" x2="700" y2="68" stroke="#212121" stroke-width="3"/>
          <line x1="60" y1="158" x2="700" y2="158" stroke="#212121" stroke-width="3"/>
          <text x="688" y="58" font-family="Arial" font-size="14" font-weight="700" fill="#212121">g</text>
          <text x="688" y="148" font-family="Arial" font-size="14" font-weight="700" fill="#212121">h (g ∥ h)</text>
          <line x1="${(botX - dx * 0.45).toFixed(1)}" y1="205" x2="${(topX + dx * 0.45).toFixed(1)}" y2="18" stroke="#1D8D9E" stroke-width="3.5"/>
          <circle cx="${topX.toFixed(1)}" cy="68" r="4" fill="#212121"/>
          <circle cx="${botX.toFixed(1)}" cy="158" r="4" fill="#212121"/>
          <text x="${(topX + 34).toFixed(1)}" y="56" font-family="Arial" font-size="15" font-weight="700" fill="#c55f28">α = ${alpha}°</text>
          <text x="${(topX - 66).toFixed(1)}" y="56" font-family="Arial" font-size="15" font-weight="700" fill="#00758b">β = ${beta}°</text>
          <text x="${(topX - 66).toFixed(1)}" y="92" font-family="Arial" font-size="15" font-weight="700" fill="#c55f28">${alpha}° (X)</text>
          <text x="${(botX + 34).toFixed(1)}" y="146" font-family="Arial" font-size="15" font-weight="700" fill="#c55f28">${alpha}° (F / Z)</text>
          <text x="${(botX - 66).toFixed(1)}" y="146" font-family="Arial" font-size="15" font-weight="700" fill="#00758b">${beta}°</text>
        </svg>
      `;
      readout.innerHTML =
        `Alle orangefarbenen Winkel (Scheitel-, Stufen- &amp; Wechselwinkel) sind <strong>${alpha}°</strong> · ` +
        `Alle türkisen Nebenwinkel sind <strong>180° − ${alpha}° = ${beta}°</strong>!`;
    }

    slider.addEventListener("input", render);
    render();
  }

  /* ------------------------------------------------------------------------
     16. Labor K13: Die interaktive Balkenwaage
     ------------------------------------------------------------------------ */

  function initBalanceLab() {
    const lab = document.querySelector('[data-lab="balance"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const controls = lab.querySelector("[data-balance-controls]");
    const logEl = lab.querySelector("[data-balance-log]");
    const presetButtons = Array.from(lab.querySelectorAll("[data-eq-preset]"));

    const puzzles = [
      { id: "eq1", lx: 2, lc: 3, rx: 0, rc: 9, title: "2x + 3 = 9", xSol: 3 },
      { id: "eq2", lx: 3, lc: 2, rx: 0, rc: 11, title: "3x + 2 = 11", xSol: 3 },
      { id: "eq3", lx: 2, lc: 4, rx: 1, rc: 9, title: "2x + 4 = x + 9", xSol: 5 },
      { id: "eq4", lx: 3, lc: 1, rx: 1, rc: 7, title: "3x + 1 = x + 7", xSol: 3 }
    ];

    let currentPuzzle = puzzles[0];
    let state = { lx: 2, lc: 3, rx: 0, rc: 9 };
    let history = [];
    let tipMsg = "Wähle einen fairen Schritt für beide Waagschalen, bis links genau eine Box (x) allein steht!";

    function formatSide(x, c) {
      const parts = [];
      if (x > 0) parts.push(x === 1 ? "x" : x + "x");
      if (c > 0 || parts.length === 0) parts.push(String(c));
      return parts.join(" + ");
    }

    function drawPanItems(xCount, cCount, baseX) {
      let svg = "";
      let cursorX = baseX - 92;
      for (let i = 0; i < xCount; i++) {
        svg += `
          <rect x="${cursorX}" y="122" width="38" height="38" fill="#1D8D9E" stroke="#156d7b" stroke-width="2"/>
          <text x="${cursorX + 19}" y="146" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="16" font-weight="700" fill="#FFFFFF">x</text>
        `;
        cursorX += 42;
      }
      const startCubeX = Math.max(cursorX + 4, baseX - 90);
      for (let j = 0; j < cCount; j++) {
        const col = j % 5;
        const row = Math.floor(j / 5);
        const cx = startCubeX + col * 24;
        const cy = 140 - row * 22;
        svg += `<rect x="${cx}" y="${cy}" width="20" height="20" fill="#E3793F" stroke="#c55f28" stroke-width="1.5"/>`;
      }
      return svg;
    }

    function isSolved() {
      return state.lx === 1 && state.lc === 0 && state.rx === 0;
    }

    function render() {
      const eqStr = formatSide(state.lx, state.lc) + " = " + formatSide(state.rx, state.rc);

      stage.innerHTML = `
        <svg viewBox="0 0 760 225" role="img" aria-label="Balkenwaage im Gleichgewicht: ${eqStr}">
          <rect x="330" y="198" width="100" height="14" fill="#946549"/>
          <rect x="372" y="54" width="16" height="144" fill="#BE8A6B"/>
          <polygon points="380,34 394,56 366,56" fill="#1D8D9E"/>
          <rect x="145" y="54" width="470" height="10" fill="#946549"/>
          <line x1="185" y1="64" x2="105" y2="162" stroke="#946549" stroke-width="2"/>
          <line x1="185" y1="64" x2="265" y2="162" stroke="#946549" stroke-width="2"/>
          <rect x="85" y="162" width="200" height="12" fill="#BE8A6B"/>
          <line x1="575" y1="64" x2="495" y2="162" stroke="#946549" stroke-width="2"/>
          <line x1="575" y1="64" x2="655" y2="162" stroke="#946549" stroke-width="2"/>
          <rect x="475" y="162" width="200" height="12" fill="#BE8A6B"/>
          ${drawPanItems(state.lx, state.lc, 185)}
          ${drawPanItems(state.rx, state.rc, 575)}
          <text x="185" y="196" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#156d7b">${formatSide(state.lx, state.lc)}</text>
          <text x="380" y="188" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#212121">=</text>
          <text x="575" y="196" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#c55f28">${formatSide(state.rx, state.rc)}</text>
        </svg>
      `;

      if (isSolved()) {
        readout.innerHTML =
          `<strong style="color:var(--ok)">Geschafft! ${eqStr}</strong> – Eine Box wiegt genau <strong>${state.rc}</strong> Würfel! ` +
          `Probe für die Startgleichung (${currentPuzzle.title}): passt perfekt!`;
      } else {
        readout.innerHTML = `Aktuelle Gleichung: <strong>${eqStr}</strong> &nbsp;·&nbsp; <span style="color:var(--ink-muted)">${tipMsg}</span>`;
      }

      if (logEl) {
        logEl.innerHTML = history.map((line) => `<div>${line}</div>`).join("");
      }

      if (controls) {
        controls.innerHTML = "";
        const actions = [];
        if (state.rx > 0) actions.push({ label: "| - x (1 Box auf beiden Seiten weg)", fn: () => applyOp("subX", 1) });
        if (state.lc > 0) actions.push({ label: `| - ${state.lc} (${state.lc} Würfel auf beiden Seiten weg)`, fn: () => applyOp("subC", state.lc) });
        if (state.lc > 1) actions.push({ label: "| - 1 (1 Würfel auf beiden Seiten weg)", fn: () => applyOp("subC", 1) });
        if (state.lx > 1 && state.lc === 0 && state.rx === 0 && state.rc % state.lx === 0) {
          actions.push({ label: `| : ${state.lx} (beide Seiten gerecht durch ${state.lx} teilen)`, fn: () => applyOp("div", state.lx), accent: true });
        }

        actions.forEach((act) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = act.accent ? "btn btn--accent btn--sm" : "btn btn--primary btn--sm";
          btn.textContent = act.label;
          btn.disabled = isSolved();
          btn.addEventListener("click", act.fn);
          controls.appendChild(btn);
        });

        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "btn btn--ghost btn--sm";
        resetBtn.textContent = "Neu starten";
        resetBtn.addEventListener("click", () => loadPuzzle(currentPuzzle));
        controls.appendChild(resetBtn);
      }
    }

    function applyOp(type, val) {
      if (type === "subX" && state.lx >= val && state.rx >= val) {
        state.lx -= val;
        state.rx -= val;
        history.push(`<strong>| - x</strong> &nbsp;→&nbsp; ${formatSide(state.lx, state.lc)} = ${formatSide(state.rx, state.rc)}`);
        tipMsg = "Prima! Jetzt sind alle Boxen auf der linken Seite.";
      } else if (type === "subC" && state.lc >= val && state.rc >= val) {
        state.lc -= val;
        state.rc -= val;
        history.push(`<strong>| - ${val}</strong> &nbsp;→&nbsp; ${formatSide(state.lx, state.lc)} = ${formatSide(state.rx, state.rc)}`);
        tipMsg = state.lc === 0
          ? "Sehr gut! Links stehen jetzt nur noch Boxen. Wie bekommst du heraus, was EINE Box wiegt?"
          : "Weiter so! Du kannst noch weitere Würfel auf beiden Seiten wegnehmen.";
      } else if (type === "div") {
        state.lx = state.lx / val;
        state.rc = state.rc / val;
        history.push(`<strong>| : ${val}</strong> &nbsp;→&nbsp; ${formatSide(state.lx, state.lc)} = ${formatSide(state.rx, state.rc)}`);
      }
      render();
    }

    function loadPuzzle(p) {
      currentPuzzle = p;
      state = { lx: p.lx, lc: p.lc, rx: p.rx, rc: p.rc };
      history = [`Start: <strong>${p.title}</strong>`];
      tipMsg = "Wähle einen fairen Schritt für beide Waagschalen, bis links genau eine Box (x) allein steht!";
      presetButtons.forEach((b) => {
        b.classList.toggle("btn--primary", b.dataset.eqPreset === p.id);
        b.classList.toggle("btn--ghost", b.dataset.eqPreset !== p.id);
      });
      render();
    }

    presetButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = puzzles.find((p) => p.id === btn.dataset.eqPreset);
        if (found) loadPuzzle(found);
      });
    });

    loadPuzzle(puzzles[0]);
  }

  /* ------------------------------------------------------------------------
     17. Labor K16: Ausreißer-Test & Live-Boxplot
     ------------------------------------------------------------------------ */

  function initBoxplotLab() {
    const lab = document.querySelector('[data-lab="boxplot"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const slider = lab.querySelector("[data-outlier-slider]");
    const label = lab.querySelector("[data-outlier-label]");

    function render() {
      const topVal = Number(slider.value);
      if (label) label.textContent = topVal + " €";
      const data = [8, 10, 10, 12, 14, 16, topVal].sort((a, b) => a - b);
      const min = data[0];
      const q1 = data[1];
      const med = data[3];
      const q3 = data[5];
      const max = data[6];
      const mean = data.reduce((s, v) => s + v, 0) / data.length;

      const x0 = 54;
      const x1 = 706;
      const toX = (v) => x0 + (v / 65) * (x1 - x0);

      let ticks = "";
      for (let v = 0; v <= 60; v += 10) {
        const x = toX(v);
        ticks += `<line x1="${x}" y1="126" x2="${x}" y2="136" stroke="#454445" stroke-width="1.5"/>
          <text x="${x}" y="154" text-anchor="middle" font-family="Arial" font-size="12" fill="#454445">${v} €</text>`;
      }

      stage.innerHTML = `
        <svg viewBox="0 0 760 168" role="img" aria-label="Boxplot Taschengeld mit Ausreißer ${topVal} Euro">
          <line x1="${x0}" y1="131" x2="${x1}" y2="131" stroke="#454445" stroke-width="2"/>
          ${ticks}
          <line x1="${toX(min)}" y1="74" x2="${toX(q1)}" y2="74" stroke="#1D8D9E" stroke-width="3.5"/>
          <line x1="${toX(min)}" y1="54" x2="${toX(min)}" y2="94" stroke="#1D8D9E" stroke-width="3.5"/>
          <rect x="${toX(q1)}" y="44" width="${toX(q3) - toX(q1)}" height="60" fill="#eef7f8" stroke="#1D8D9E" stroke-width="3.5"/>
          <line x1="${toX(med)}" y1="44" x2="${toX(med)}" y2="104" stroke="#E3793F" stroke-width="5"/>
          <line x1="${toX(q3)}" y1="74" x2="${toX(max)}" y2="74" stroke="#1D8D9E" stroke-width="3.5"/>
          <line x1="${toX(max)}" y1="54" x2="${toX(max)}" y2="94" stroke="#1D8D9E" stroke-width="3.5"/>
          <circle cx="${toX(mean)}" cy="26" r="7" fill="#c55f28"/>
          <text x="${toX(mean)}" y="14" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#c55f28">Ø ${mean.toFixed(1).replace(".", ",")} €</text>
          <text x="${toX(med)}" y="119" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#E3793F">Median ${med} €</text>
        </svg>
      `;

      readout.innerHTML =
        `Datenliste: <strong>${data.join(" €, ")} €</strong><br>` +
        `Arithmetisches Mittel (Ø): <strong>${mean.toFixed(1).replace(".", ",")} €</strong> &nbsp;·&nbsp; ` +
        `Median (Mitte): <strong>${med} €</strong> &nbsp;·&nbsp; Spannweite: <strong>${max - min} €</strong>`;
    }

    slider.addEventListener("input", render);
    render();
  }

  /* ------------------------------------------------------------------------
     18. Labor K19: Interaktiver Satz des Thales
     ------------------------------------------------------------------------ */

  function initThalesLab() {
    const lab = document.querySelector('[data-lab="thales"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const slider = lab.querySelector("[data-thales-slider]");

    function render() {
      const posDeg = Number(slider.value);
      const rad = (posDeg * Math.PI) / 180;
      const mx = 360;
      const my = 195;
      const r = 150;
      const ax = mx - r;
      const bx = mx + r;
      const cx = mx - r * Math.cos(rad);
      const cy = my - r * Math.sin(rad);
      const alpha = Math.round(90 - posDeg / 2);
      const beta = 90 - alpha;

      stage.innerHTML = `
        <svg viewBox="0 0 720 232" role="img" aria-label="Thaleskreis mit rechtem Winkel am Punkt C">
          <path d="M ${ax} ${my} A ${r} ${r} 0 0 1 ${bx} ${my}" fill="#eef7f8" stroke="#009FBC" stroke-width="3.5"/>
          <polygon points="${ax},${my} ${bx},${my} ${cx.toFixed(1)},${cy.toFixed(1)}" fill="#FEF4EA" fill-opacity="0.85" stroke="#1D8D9E" stroke-width="3"/>
          <line x1="${ax}" y1="${my}" x2="${bx}" y2="${my}" stroke="#212121" stroke-width="3.5"/>
          <line x1="${mx}" y1="${my}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#BE8A6B" stroke-width="2" stroke-dasharray="5 4"/>
          <circle cx="${mx}" cy="${my}" r="4.5" fill="#212121"/>
          <circle cx="${ax}" cy="${my}" r="5" fill="#212121"/>
          <circle cx="${bx}" cy="${my}" r="5" fill="#212121"/>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8" fill="#E3793F"/>
          <text x="${ax - 14}" y="${my + 22}" font-family="Arial" font-size="15" font-weight="700" fill="#212121">A</text>
          <text x="${mx - 5}" y="${my + 22}" font-family="Arial" font-size="14" fill="#454445">M</text>
          <text x="${bx + 8}" y="${my + 22}" font-family="Arial" font-size="15" font-weight="700" fill="#212121">B</text>
          <text x="${cx.toFixed(1)}" y="${(cy - 20).toFixed(1)}" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#c55f28">C (γ = 90°!)</text>
        </svg>
      `;

      readout.innerHTML =
        `Egal wohin du C auf dem Halbkreis schiebst: <strong>α = ${alpha}°</strong>, <strong>β = ${beta}°</strong> → ` +
        `<strong>γ = 180° − ${alpha}° − ${beta}° = 90°</strong> (immer ein rechter Winkel!)`;
    }

    slider.addEventListener("input", render);
    render();
  }

  /* ------------------------------------------------------------------------
     Start
     ------------------------------------------------------------------------ */

  document.addEventListener("DOMContentLoaded", () => {
    initCopyLinks();
    initTermCards();
    initHintLadders();
    initMultipleChoice();
    initInputExercises();
    initAmpel();
    initOverview();
    initNumberlineLab();
    initFractionsLab();
    initPercentLab();
    initAngleExplorerLab();
    initTermMachineLab();
    initAreaPuzzleLab();
    initSymmetryLab();
    initParallelAnglesLab();
    initBalanceLab();
    initBoxplotLab();
    initThalesLab();
    updatePageProgress();
  });
})();
