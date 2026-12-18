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
      .replace(/\s+/g, "")
      .replace(/,/g, ".")
      .replace(/^\+/, "")
      .replace(/(\d)\*([a-z])/g, "$1$2")
      .replace(/([a-z])\*(\d)/g, "$2$1");
  }

  function parseMathNumber(raw) {
    if (raw == null) return NaN;
    const s = String(raw)
      .trim()
      .replace(/[–—−]/g, "-")
      .replace(/[€°c%\s]/gi, "")
      .replace(",", ".");
    if (!s) return NaN;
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
        return Number.isFinite(eNum) && Math.abs(uNum - eNum) < 0.001;
      });
    }
    const uNorm = normalizeMathExpr(userRaw);
    if (!uNorm) return false;
    return options.some((opt) => normalizeMathExpr(opt) === uNorm);
  }

  /* ------------------------------------------------------------------------
     1. Direktlink kopieren (für schnelles Verschicken in der Nachhilfe)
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
     2. Seiten-Fortschritt (zählt gelöste Übungsblöcke auf der aktuellen Seite)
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
        msgEl.textContent = "Los geht’s – probiere zuerst das Labor oder Stufe 1 aus!";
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
     5. Multiple-Choice-Übungen (fehlerfreundlich mit individuellem Tipp)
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
     7. Ampel-Check auf Modul-Seiten + Übersicht-Synchronisation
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
     8. Interaktives Labor B1: Zahlenstrahl & Thermometer-Sprünge (-10 bis +10)
     ------------------------------------------------------------------------ */

  function initNumberlineLab() {
    const lab = document.querySelector('[data-lab="numberline"]');
    if (!lab) return;

    const stage = lab.querySelector("[data-lab-stage]");
    const readout = lab.querySelector("[data-lab-readout]");
    const missionBox = lab.querySelector("[data-lab-mission]");

    const missions = [
      {
        start: -3,
        text: "Mission 1: Draußen hat es -3 °C. Die Sonne kommt raus und es wird 5 °C wärmer (+5). Lande auf der richtigen Temperatur!",
        target: 2
      },
      {
        start: 2,
        text: "Mission 2: Du bist im 2. Stock (+2) und fährst 5 Stockwerke nach unten (-5). In welchem Untergeschoss landest du?",
        target: -3
      },
      {
        start: -4,
        text: "Mission 3: Am Abend hat es -4 °C. Über Nacht kühlt es noch einmal um 3 °C ab (-3). Wohin wandert das Thermometer?",
        target: -7
      }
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
        <svg viewBox="0 0 800 148" role="img" aria-label="Interaktiver Zahlenstrahl von -10 bis +10, aktueller Stand ${fmt(currentVal)}">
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
      const opText =
        diff === 0
          ? `Startpunkt: <strong>${fmt(startVal)}</strong> – klicke unten auf einen Sprung!`
          : `Rechnung: <strong>(${fmt(startVal)}) ${diff > 0 ? "+ " + diff : "- " + Math.abs(diff)} = ${fmt(currentVal)}</strong>` +
            (lastStep !== 0 ? ` <span style="color:var(--ink-muted)">(letzter Schritt: ${fmt(lastStep)})</span>` : "");
      readout.innerHTML = opText;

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
     9. Interaktives Labor K1: Die Term-Maschine (Überraschungsboxen)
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
     10. Interaktives Labor K13: Die interaktive Balkenwaage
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
          <!-- Standfuß & Balken -->
          <rect x="330" y="198" width="100" height="14" fill="#946549"/>
          <rect x="372" y="54" width="16" height="144" fill="#BE8A6B"/>
          <polygon points="380,34 394,56 366,56" fill="#1D8D9E"/>
          <rect x="145" y="54" width="470" height="10" fill="#946549"/>
          <!-- Aufhängung links -->
          <line x1="185" y1="64" x2="105" y2="162" stroke="#946549" stroke-width="2"/>
          <line x1="185" y1="64" x2="265" y2="162" stroke="#946549" stroke-width="2"/>
          <rect x="85" y="162" width="200" height="12" fill="#BE8A6B"/>
          <!-- Aufhängung rechts -->
          <line x1="575" y1="64" x2="495" y2="162" stroke="#946549" stroke-width="2"/>
          <line x1="575" y1="64" x2="655" y2="162" stroke="#946549" stroke-width="2"/>
          <rect x="475" y="162" width="200" height="12" fill="#BE8A6B"/>
          <!-- Gegenstände -->
          ${drawPanItems(state.lx, state.lc, 185)}
          ${drawPanItems(state.rx, state.rc, 575)}
          <!-- Beschriftung unter den Schalen -->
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
        logEl.innerHTML = history
          .map((line) => `<div>${line}</div>`)
          .join("");
      }

      if (controls) {
        controls.innerHTML = "";
        const actions = [];
        if (state.rx > 0) {
          actions.push({ label: "| - x (1 Box auf beiden Seiten weg)", fn: () => applyOp("subX", 1) });
        }
        if (state.lc > 0) {
          actions.push({
            label: `| - ${state.lc} (${state.lc} Würfel auf beiden Seiten weg)`,
            fn: () => applyOp("subC", state.lc)
          });
        }
        if (state.lc >= 1 && state.lc !== 1) {
          actions.push({ label: "| - 1 (1 Würfel auf beiden Seiten weg)", fn: () => applyOp("subC", 1) });
        }
        if (state.lx > 1 && state.lc === 0 && state.rx === 0 && state.rc % state.lx === 0) {
          actions.push({
            label: `| : ${state.lx} (beide Seiten gerecht durch ${state.lx} teilen)`,
            fn: () => applyOp("div", state.lx),
            accent: true
          });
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
      if (type === "subX") {
        if (state.lx >= val && state.rx >= val) {
          state.lx -= val;
          state.rx -= val;
          history.push(`<strong>| - x</strong> &nbsp;→&nbsp; ${formatSide(state.lx, state.lc)} = ${formatSide(state.rx, state.rc)}`);
          tipMsg = "Prima! Jetzt sind alle Boxen auf der linken Seite.";
        }
      } else if (type === "subC") {
        if (state.lc >= val && state.rc >= val) {
          state.lc -= val;
          state.rc -= val;
          history.push(`<strong>| - ${val}</strong> &nbsp;→&nbsp; ${formatSide(state.lx, state.lc)} = ${formatSide(state.rx, state.rc)}`);
          tipMsg = state.lc === 0
            ? "Sehr gut! Links stehen jetzt nur noch Boxen. Wie bekommst du heraus, was EINE Box wiegt?"
            : "Weiter so! Du kannst noch weitere Würfel auf beiden Seiten wegnehmen.";
        }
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
    initTermMachineLab();
    initBalanceLab();
    updatePageProgress();
  });
})();
