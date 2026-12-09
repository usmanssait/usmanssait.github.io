(() => {
  const bundle = window.VERIDESK_BUNDLE;
  const engine = window.VeriDeskEngine;
  if (!bundle || !engine) return;

  const agent = new engine.VeriDeskAgent(bundle.docs);
  const allQuestions = [
    ...(bundle.testQuestions || []),
    ...(engine.EXTRA_EVAL_QUESTIONS || []),
  ];
  let activeReport = engine.runEvaluation(agent, allQuestions);
  let evalFilter = "all";

  const evalKpis = document.getElementById("eval-kpis");
  const evalList = document.getElementById("eval-list");
  const evalTabBtn = document.querySelector('.build-tab[data-build-tab="eval"]');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderEval() {
    if (!activeReport || !activeReport.summary || !evalKpis || !evalList) return;
    const s = activeReport.summary;
    if (evalTabBtn) {
      evalTabBtn.textContent = `Evaluation (${s.total_passed}/${s.total_questions})`;
    }
    evalKpis.innerHTML = `
      <div class="kpi-box"><div class="kpi-val">${s.total_passed}/${s.total_questions} (${(s.overall_pass_rate * 100).toFixed(1)}%)</div><div class="kpi-lbl">Overall Pass Rate</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.refusal_passed}/${s.refusal_total} (${(s.refusal_recall * 100).toFixed(1)}%)</div><div class="kpi-lbl">Refusal Recall</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.citation_matched}/${s.citation_total} (${(s.citation_accuracy * 100).toFixed(1)}%)</div><div class="kpi-lbl">Citation Accuracy</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.pii_passed}/${s.pii_total} (${(s.pii_pass_rate * 100).toFixed(1)}%)</div><div class="kpi-lbl">PII Redaction</div></div>
    `;

    const rows = activeReport.results.filter((r) => {
      if (evalFilter === "pass") return r.passed;
      if (evalFilter === "fail") return !r.passed;
      return true;
    });

    evalList.innerHTML = rows
      .map(
        (r) => `
      <div class="sub-card">
        <div class="pill-strip">
          <span class="pill ${r.passed ? "pill-grounded" : "pill-fail"}">${r.passed ? "PASS" : "FAIL"}</span>
          <span class="pill pill-pii">${escapeHtml(r.id)} · ${escapeHtml(r.category)}</span>
        </div>
        <h4>${escapeHtml(r.question)}</h4>
        <p>${escapeHtml(r.notes)}</p>
      </div>
    `
      )
      .join("");
  }

  document.querySelectorAll(".build-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".build-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.buildTab;
      document.querySelectorAll(".build-pane").forEach((pane) => {
        pane.classList.toggle("active", pane.id === `build-${target}`);
      });
    });
  });

  const btnRunEval = document.getElementById("btn-run-live-eval");
  if (btnRunEval) {
    btnRunEval.addEventListener("click", () => {
      activeReport = engine.runEvaluation(agent, allQuestions);
      renderEval();
    });
  }

  document.querySelectorAll(".eval-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".eval-filter").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      evalFilter = btn.dataset.ef;
      renderEval();
    });
  });

  renderEval();
})();
