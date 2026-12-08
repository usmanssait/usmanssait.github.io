(() => {
  const bundle = window.VERIDESK_BUNDLE;
  const engine = window.VeriDeskEngine;
  if (!bundle || !engine) return;

  const STORAGE_DOCS_KEY = "veridesk_custom_docs_v1";
  const STORAGE_DRAFTS_KEY = "veridesk_drafts_v1";

  let customDocs = [];
  try {
    customDocs = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || "[]");
    if (!Array.isArray(customDocs)) customDocs = [];
  } catch {
    customDocs = [];
  }

  let drafts = [];
  try {
    drafts = JSON.parse(localStorage.getItem(STORAGE_DRAFTS_KEY) || "[]");
    if (!Array.isArray(drafts)) drafts = [];
  } catch {
    drafts = [];
  }

  let allDocs = [...bundle.docs, ...customDocs];
  let agent = new engine.VeriDeskAgent(allDocs);
  let activeEvalReport = bundle.pythonEval;
  let evalFilter = "all";

  const indexedStatus = document.getElementById("indexed-status");
  const holoCardStats = document.getElementById("holo-card-stats");
  const railDocsCount = document.getElementById("rail-docs-count");
  const railQueueCount = document.getElementById("rail-queue-count");
  const railEvalCount = document.getElementById("rail-eval-count");
  const chatStream = document.getElementById("chat-stream");
  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const docsList = document.getElementById("docs-list");
  const docViewer = document.getElementById("doc-viewer");
  const approvalList = document.getElementById("approval-list");
  const publishedPreview = document.getElementById("published-preview");
  const reviewerInput = document.getElementById("reviewer-name");
  const evalKpis = document.getElementById("eval-kpis");
  const evalList = document.getElementById("eval-list");
  const addDocModal = document.getElementById("add-doc-modal");
  const newDocName = document.getElementById("new-doc-name");
  const newDocContent = document.getElementById("new-doc-content");

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function saveDrafts() {
    localStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(drafts));
  }

  function updateStatsUI() {
    if (railDocsCount) railDocsCount.textContent = String(allDocs.length);
    indexedStatus.textContent = `${allDocs.length} Docs Indexed · ${agent.chunks.length} Sections · Client-Side BM25`;
    if (activeEvalReport && activeEvalReport.summary) {
      const s = activeEvalReport.summary;
      if (railEvalCount) railEvalCount.textContent = `${s.total_passed}/${s.total_questions}`;
      if (holoCardStats) {
        holoCardStats.textContent = `${allDocs.length} DOCS · ${s.total_passed}/${s.total_questions} EVAL · KJSIT AI-DS`;
      }
    }
  }

  function rebuildAgent() {
    allDocs = [...bundle.docs, ...customDocs];
    agent = new engine.VeriDeskAgent(allDocs);
    updateStatsUI();
    renderDocsList();
  }

  function switchTab(tabName) {
    document.querySelectorAll(".rail-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".view-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `tab-${tabName}`);
    });
  }

  function appendUserBubble(text) {
    const row = document.createElement("div");
    row.className = "user-row";
    row.innerHTML = `<div class="user-bubble">${escapeHtml(text)}</div>`;
    chatStream.appendChild(row);
    chatStream.scrollTop = chatStream.scrollHeight;
  }

  function appendAssistantBubble(resp) {
    const row = document.createElement("div");
    row.className = "assistant-row";

    const statusPill = resp.refused
      ? `<span class="pill pill-refused">Refused · I don't know</span>`
      : `<span class="pill pill-grounded">Grounded · ${Math.round(resp.confidence * 100)}%</span>`;
    const piiPill =
      resp.pii_redactions && resp.pii_redactions.length > 0
        ? `<span class="pill pill-pii">PII Redacted (${resp.pii_redactions.length})</span>`
        : "";

    const bodyText = escapeHtml(resp.answer.split("\n\nSource:")[0]);
    const refusalDiag =
      resp.refused && resp.refusal_reason
        ? `<div class="refusal-diag">Refusal Gate: ${escapeHtml(resp.refusal_reason)}</div>`
        : "";

    const citationsHtml =
      resp.citations && resp.citations.length > 0
        ? `<div class="citations-box">
            ${resp.citations
              .map(
                (c) => `
              <details class="citation-details" open>
                <summary>${escapeHtml(c.doc_file)} § ${escapeHtml(c.section)} (L${c.start_line}-L${c.end_line})</summary>
                <p class="citation-quote">${escapeHtml(c.quote)}</p>
              </details>
            `
              )
              .join("")}
          </div>`
        : "";

    row.innerHTML = `
      <div class="agent-dot" aria-hidden="true">V</div>
      <div class="assistant-content">
        <div class="msg-meta">VeriDesk · ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
        <div class="assistant-bubble">
          <div class="pill-strip">${statusPill}${piiPill}</div>
          <div>${bodyText}</div>
          ${refusalDiag}
          ${citationsHtml}
          <div class="msg-actions">
            <button class="btn-queue-draft" type="button">Queue for Approval</button>
          </div>
        </div>
      </div>
    `;

    const queueBtn = row.querySelector(".btn-queue-draft");
    queueBtn.addEventListener("click", () => {
      drafts.push({
        draft_id: Math.random().toString(16).slice(2, 10),
        created_at: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
        status: "pending",
        sanitized_query: resp.sanitized_query,
        answer: resp.answer,
        refused: resp.refused,
        reviewer: null,
        review_note: null,
      });
      saveDrafts();
      renderApprovalQueue();
      queueBtn.disabled = true;
      queueBtn.textContent = "Queued ✓";
    });

    chatStream.appendChild(row);
    chatStream.scrollTop = chatStream.scrollHeight;
  }

  function handleQuestion(rawQuestion) {
    const q = rawQuestion.trim();
    if (!q) return;
    switchTab("chat");
    const resp = agent.answer(q);
    appendUserBubble(resp.sanitized_query || q);
    appendAssistantBubble(resp);
  }

  function renderDocsList() {
    docsList.innerHTML = allDocs
      .map(
        (doc, idx) => `
      <button class="doc-item-btn" type="button" data-doc-idx="${idx}">
        <span>${escapeHtml(doc.doc_file)}</span>
        <span style="font-size:11px; color:var(--text-muted);">View</span>
      </button>
    `
      )
      .join("");

    docsList.querySelectorAll(".doc-item-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        docsList.querySelectorAll(".doc-item-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        const doc = allDocs[Number(btn.dataset.docIdx)];
        if (doc) docViewer.textContent = doc.content;
      });
    });
  }

  function buildPublishedMarkdown() {
    const approved = drafts.filter((d) => d.status === "approved");
    if (!approved.length) return "";
    return (
      "# Published KJSIT AI-DS Campus FAQ\n\n" +
      approved
        .map(
          (d) =>
            `## Q: ${d.sanitized_query}\n\n${d.answer}\n\n- Draft ID: ${d.draft_id}\n- Approved By: ${d.reviewer}\n${
              d.review_note ? `- Note: ${d.review_note}\n` : ""
            }\n---`
        )
        .join("\n\n")
    );
  }

  function renderApprovalQueue() {
    const pending = drafts.filter((d) => d.status === "pending");
    if (railQueueCount) railQueueCount.textContent = String(pending.length);

    if (!pending.length) {
      approvalList.innerHTML = `<div class="sub-card"><p>No pending drafts. Click "Queue for Approval" on any chat reply.</p></div>`;
    } else {
      approvalList.innerHTML = pending
        .map(
          (d) => `
        <div class="sub-card" data-draft-id="${escapeHtml(d.draft_id)}">
          <div class="pill-strip">
            <span class="pill pill-pii">Draft #${escapeHtml(d.draft_id)}</span>
            ${d.refused ? '<span class="pill pill-refused">Refused</span>' : '<span class="pill pill-grounded">Grounded</span>'}
          </div>
          <h4>${escapeHtml(d.sanitized_query)}</h4>
          <p style="margin-bottom:8px;">${escapeHtml(d.answer)}</p>
          <input class="input-sm draft-note" type="text" placeholder="Optional reviewer note..." style="margin-bottom:8px;" />
          <div style="display:flex; gap:8px;">
            <button class="btn-primary-sm btn-approve" type="button">Approve &amp; Publish</button>
            <button class="btn-secondary-sm btn-reject" type="button">Reject</button>
          </div>
        </div>
      `
        )
        .join("");

      approvalList.querySelectorAll("[data-draft-id]").forEach((card) => {
        const id = card.dataset.draftId;
        const noteEl = card.querySelector(".draft-note");
        card.querySelector(".btn-approve").addEventListener("click", () => {
          const item = drafts.find((x) => x.draft_id === id);
          if (item) {
            item.status = "approved";
            item.reviewer = reviewerInput.value.trim() || "AI-DS Faculty Reviewer";
            item.review_note = noteEl.value.trim() || null;
            saveDrafts();
            renderApprovalQueue();
          }
        });
        card.querySelector(".btn-reject").addEventListener("click", () => {
          const item = drafts.find((x) => x.draft_id === id);
          if (item) {
            item.status = "rejected";
            item.reviewer = reviewerInput.value.trim() || "AI-DS Faculty Reviewer";
            item.review_note = noteEl.value.trim() || "Rejected";
            saveDrafts();
            renderApprovalQueue();
          }
        });
      });
    }

    const pub = buildPublishedMarkdown();
    publishedPreview.textContent = pub || "No approved FAQ entries published yet.";
  }

  function renderEval() {
    if (!activeEvalReport || !activeEvalReport.summary) return;
    const s = activeEvalReport.summary;
    evalKpis.innerHTML = `
      <div class="kpi-box"><div class="kpi-val">${s.total_passed}/${s.total_questions} (${(s.overall_pass_rate * 100).toFixed(1)}%)</div><div class="kpi-lbl">Overall Pass Rate</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.refusal_passed}/${s.refusal_total} (${(s.refusal_recall * 100).toFixed(1)}%)</div><div class="kpi-lbl">Refusal Recall</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.citation_matched}/${s.citation_total} (${(s.citation_accuracy * 100).toFixed(1)}%)</div><div class="kpi-lbl">Citation Accuracy</div></div>
      <div class="kpi-box"><div class="kpi-val">${s.pii_passed}/${s.pii_total} (${(s.pii_pass_rate * 100).toFixed(1)}%)</div><div class="kpi-lbl">PII Redaction</div></div>
    `;

    const rows = activeEvalReport.results.filter((r) => {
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

  // Event bindings
  chatForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    const val = chatInput.value;
    chatInput.value = "";
    handleQuestion(val);
  });

  document.querySelectorAll(".prompt-chip").forEach((chip) => {
    chip.addEventListener("click", () => handleQuestion(chip.dataset.prompt || ""));
  });

  document.querySelectorAll(".rail-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("btn-open-queue").addEventListener("click", () => switchTab("approval"));

  document.getElementById("btn-export-faq").addEventListener("click", () => {
    const content =
      buildPublishedMarkdown() ||
      "# Published KJSIT AI-DS Campus FAQ\n\nNo entries have been approved in the queue yet.\n";
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "published_faq.md";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("btn-add-doc").addEventListener("click", () => {
    addDocModal.classList.remove("hidden");
  });
  document.getElementById("btn-close-modal").addEventListener("click", () => {
    addDocModal.classList.add("hidden");
  });
  document.getElementById("btn-cancel-modal").addEventListener("click", () => {
    addDocModal.classList.add("hidden");
  });

  document.getElementById("btn-save-doc").addEventListener("click", () => {
    let fname = newDocName.value.trim();
    const content = newDocContent.value.trim();
    if (!fname || !content) return;
    if (!fname.endsWith(".md")) fname += ".md";
    if (fname.startsWith("_")) {
      alert("Files starting with '_' are ignored by the indexer per _RULES_FOR_ADDING_DATA.md.");
      return;
    }
    const docFile = `Doc/${fname}`;
    customDocs = customDocs.filter((d) => d.doc_file !== docFile);
    customDocs.push({ doc_file: docFile, filename: fname, content });
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(customDocs));
    rebuildAgent();
    docViewer.textContent = content;
    switchTab("docs");
    addDocModal.classList.add("hidden");
  });

  document.getElementById("btn-view-rules").addEventListener("click", () => {
    docViewer.textContent = bundle.rules.content;
  });

  document.getElementById("btn-reset-docs").addEventListener("click", () => {
    customDocs = [];
    localStorage.removeItem(STORAGE_DOCS_KEY);
    rebuildAgent();
    docViewer.textContent = "Reset to the 10 default Doc/ files.";
  });

  document.getElementById("btn-run-live-eval").addEventListener("click", () => {
    activeEvalReport = engine.runEvaluation(agent, bundle.testQuestions);
    updateStatsUI();
    renderEval();
  });

  document.querySelectorAll(".eval-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".eval-filter").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      evalFilter = btn.dataset.ef;
      renderEval();
    });
  });

  rebuildAgent();
  renderApprovalQueue();
  renderEval();
})();
