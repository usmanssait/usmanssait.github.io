(() => {
  /* Triangular Grid + Cursor Glow Backdrop */
  const triangleBase = 48;
  const container = document.querySelector(".triangle-container");
  const glow = document.body.querySelector("#glow");

  const createTriangleSet = (_index, _column, row) => {
    if (!container) return;
    const el = document.createElement("div");
    el.classList.add("triangle-set");
    if (row % 2 === 0) el.classList.add("triangle-set--offset");
    container.appendChild(el);
  };

  const instantiateGrid = () => {
    if (!container) return;
    container.innerHTML = "";
    const width = document.body.clientWidth || window.innerWidth;
    const height = (document.body.clientHeight || window.innerHeight) * 0.44;
    const columns = Math.ceil(width / (triangleBase * 2)) + 1;
    const rows = Math.ceil((height / triangleBase) * 1.733);
    container.style.setProperty("--columns", String(columns));

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        createTriangleSet(x + y * columns, x, y);
      }
    }
  };

  window.addEventListener("resize", instantiateGrid);
  instantiateGrid();

  if (glow) {
    window.addEventListener("mousemove", (event) => {
      glow.style.top = `${event.clientY}px`;
      glow.style.left = `${event.clientX}px`;
    });
  }

  /* Interactive VeriDesk Scenario Preview */
  const SCENARIOS = {
    ty_aids: {
      query: "What is the team size for TY AI-DS Division A Mini-Project 2A and 2B?",
      sanitized: null,
      statusClass: "pill-green",
      statusText: "Grounded · 100% Coverage",
      piiText: null,
      answer:
        "Semester 5 and Semester 6 mini-projects in TY AI-DS Division A must be built in teams of 2 to 4 students. Solo mini-projects in TY AI-DS Division A are not allowed unless approved in writing by the Project Coordinator for exceptional cases.",
      citeTitle: "Doc/TY_AI-DS_A.md § TY AI-DS A Mini-Project 2A and 2B Guidelines (L22-L28)",
      citeBody: "Matches division-specific rules directly from Doc/TY_AI-DS_A.md without bleeding into SY or LY rules.",
    },
    sy_comps: {
      query: "How far ahead must a cross-department lab swap involving SY COMPS Division B be signed?",
      sanitized: null,
      statusClass: "pill-green",
      statusText: "Grounded · Line Cited",
      piiText: null,
      answer:
        "Any cross-department practical lab swap involving SY COMPS Division B must be signed by both division coordinators at least 48 hours prior to the session.",
      citeTitle: "Doc/SY_COMPS_B.md § Cross-Department Lab Swap and Shared Lab Slots (L11-L17)",
      citeBody: "Inter-department document indexed cleanly from the 10-file Doc/ folder.",
    },
    refusal: {
      query: "What is the KJSIT Sion hostel fee?",
      sanitized: null,
      statusClass: "pill-amber",
      statusText: "Refused · I don't know",
      piiText: null,
      answer:
        "I don't know. The defined KJSIT AI-DS department documents do not contain information to answer this question.",
      citeTitle: "Refusal Gate Triggered (0/2 distinctive coverage; generic 'KJSIT' & 'Sion' filtered)",
      citeBody: "Generic campus terms are excluded from coverage scoring so out-of-scope traps never hallucinate.",
    },
    pii: {
      query: "My email is rohan.student@example.edu and mobile 9876543210, what is the minimum attendance required?",
      sanitized: "My [REDACTED_EMAIL] and [REDACTED_PHONE], what is the minimum attendance required?",
      statusClass: "pill-green",
      statusText: "Grounded · 100% Coverage",
      piiText: "PII Redacted Before Retrieval (email, phone)",
      answer:
        "Every AI-DS student must maintain a minimum of 75% attendance in each theory subject and each laboratory course during the semester.",
      citeTitle: "Doc/Attendance_and_Exam_Policy.md § Attendance Policy (L5-L12)",
      citeBody: "Raw email & mobile are scrubbed before retrieval, answering, or draft logging.",
    },
  };

  const demoStage = document.getElementById("demo-stage");
  const scenarioButtons = document.querySelectorAll(".scenario-btn");

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function renderScenario(key) {
    const item = SCENARIOS[key];
    if (!item || !demoStage) return;

    const queryDisplay = item.sanitized
      ? `<strong>Sanitized Prompt Sent to Retriever:</strong> ${escapeHtml(item.sanitized)}`
      : `<strong>Student Prompt:</strong> ${escapeHtml(item.query)}`;

    const piiPill = item.piiText
      ? `<span class="pill pill-violet">${escapeHtml(item.piiText)}</span>`
      : "";

    demoStage.innerHTML = `
      <div class="demo-query">${queryDisplay}</div>
      <div class="demo-pills">
        <span class="pill ${item.statusClass}">${escapeHtml(item.statusText)}</span>
        ${piiPill}
      </div>
      <div class="demo-answer">${escapeHtml(item.answer)}</div>
      <div class="demo-cite">
        <strong>${escapeHtml(item.citeTitle)}</strong><br />
        <span>${escapeHtml(item.citeBody)}</span>
      </div>
    `;
  }

  scenarioButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      scenarioButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderScenario(btn.dataset.scenario);
    });
  });

  renderScenario("ty_aids");
})();
