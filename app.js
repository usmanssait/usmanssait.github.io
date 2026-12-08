(() => {
  const bundle = window.VERIDESK_BUNDLE;
  const engine = window.VeriDeskEngine;
  if (!bundle || !engine) return;

  const agent = new engine.VeriDeskAgent(bundle.docs);

  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const starterView = document.getElementById("starter-view");
  const chatStream = document.getElementById("chat-stream");
  const btnNewChat = document.getElementById("btn-new-chat");

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function enterConversationMode() {
    starterView.classList.add("hidden");
    chatStream.classList.remove("hidden");
    btnNewChat.classList.remove("hidden");
  }

  function resetChat() {
    chatStream.innerHTML = "";
    chatStream.classList.add("hidden");
    starterView.classList.remove("hidden");
    btnNewChat.classList.add("hidden");
    chatInput.value = "";
    chatInput.focus();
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
      ? `<span class="pill pill-refused">Not in handbook</span>`
      : `<span class="pill pill-grounded">Verified</span>`;

    const piiPill =
      resp.pii_redactions && resp.pii_redactions.length > 0
        ? `<span class="pill pill-pii">Personal details hidden</span>`
        : "";

    const bodyText = resp.refused
      ? "I don't know. Verified department information isn't available for that question."
      : escapeHtml(resp.answer.split("\n\nSource:")[0]);

    const citationsHtml =
      !resp.refused && resp.citations && resp.citations.length > 0
        ? `<div class="citations-box">
            ${resp.citations
              .map(
                (c) => `
              <details class="citation-details">
                <summary>Source · ${escapeHtml(c.doc_title || "Department Handbook")} — ${escapeHtml(c.section)}</summary>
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
        <div class="assistant-bubble">
          <div class="pill-strip">${statusPill}${piiPill}</div>
          <div>${bodyText}</div>
          ${citationsHtml}
        </div>
      </div>
    `;

    chatStream.appendChild(row);
    chatStream.scrollTop = chatStream.scrollHeight;
  }

  function handleQuestion(rawQuestion) {
    const q = rawQuestion.trim();
    if (!q) return;
    enterConversationMode();
    const resp = agent.answer(q);
    appendUserBubble(resp.sanitized_query || q);
    appendAssistantBubble(resp);
  }

  chatForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    const val = chatInput.value;
    chatInput.value = "";
    handleQuestion(val);
  });

  document.querySelectorAll(".starter-card").forEach((card) => {
    card.addEventListener("click", () => handleQuestion(card.dataset.prompt || ""));
  });

  btnNewChat.addEventListener("click", resetChat);
})();
