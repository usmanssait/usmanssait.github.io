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
  const heroMascot = document.getElementById("hero-mascot");

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pulseMascot() {
    if (!heroMascot) return;
    heroMascot.classList.add("is-thinking");
    setTimeout(() => heroMascot.classList.remove("is-thinking"), 500);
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

  function mascotAvatarHtml() {
    return `
      <span class="mascot-orb mascot-sm" aria-hidden="true">
        <span class="mascot-texture"></span>
        <span class="mascot-sheen"></span>
        <span class="mascot-rim"></span>
        <svg class="mascot-eyes" viewBox="0 0 64 30" fill="none">
          <path class="eye-left" d="M12.5 22.5 C12.2 21.8, 17.6 8.2, 19 8.2 C20.4 8.2, 25.8 21.8, 25.5 22.5 C25.2 23.1, 21.2 18.6, 19 18.6 C16.8 18.6, 12.8 23.1, 12.5 22.5 Z" fill="#FFFFFF" />
          <path class="eye-right" d="M38.5 22.5 C38.2 21.8, 43.6 8.2, 45 8.2 C46.4 8.2, 51.8 21.8, 51.5 22.5 C51.2 23.1, 47.2 18.6, 45 18.6 C42.8 18.6, 38.8 23.1, 38.5 22.5 Z" fill="#FFFFFF" />
        </svg>
      </span>
    `;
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
      ? escapeHtml(resp.answer || "I don't know. Verified department information isn't available for that question.")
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
      ${mascotAvatarHtml()}
      <div class="assistant-content">
        <div class="assistant-bubble">
          <div class="pill-strip">${statusPill}${piiPill}</div>
          <div style="white-space: pre-line;">${bodyText}</div>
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
    pulseMascot();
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
