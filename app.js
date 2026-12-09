(() => {
  const bundle = window.VERIDESK_BUNDLE;
  const engine = window.VeriDeskEngine;
  if (!bundle || !engine) return;

  const agent = new engine.VeriDeskAgent(bundle.docs);

  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const starterView = document.getElementById("starter-view");
  const starterGrid = starterView ? starterView.querySelector(".starter-grid") : null;
  const chatStream = document.getElementById("chat-stream");
  const btnNewChat = document.getElementById("btn-new-chat");
  const heroMascot = document.getElementById("hero-mascot");

  const SUGGESTION_POOL = [
    {
      title: "Attendance & Exams",
      subtitle: "75% rule, medical condonation & passing marks",
      prompt: "What is the minimum attendance required and what is the medical condonation limit?",
    },
    {
      title: "Projects & Capstone",
      subtitle: "Team sizes, guide allocation & plagiarism limit",
      prompt: "What are the Final Year Major Project team size and plagiarism limit rules?",
    },
    {
      title: "Labs & GPU Access",
      subtitle: "Lab hours, software requests & Room 508 booking",
      prompt: "What are the AI-DS lab timings and Room 508 GPU workstation booking rules?",
    },
    {
      title: "Academic Calendar",
      subtitle: "IA1, IA2, practicals & end-semester dates",
      prompt: "When is the IA1 and IA2 examination window and when do End-Semester Exams begin in Odd Semester 2026?",
    },
    {
      title: "Divisions & Honors",
      subtitle: "Classrooms, lab batches & honors CGPA",
      prompt: "What is the minimum CGPA for TY AI-DS Division A Honors track and what are the SY lab batches?",
    },
    {
      title: "Internships & Cells",
      subtitle: "NOC lead time, hackathon grants & grievances",
      prompt: "How early should an AI-DS student apply for an internship NOC and what is the hackathon travel reimbursement cap?",
    },
    {
      title: "Medical Condonation",
      subtitle: "Sick leave relaxation & PII privacy check",
      prompt: "hi my name is aryan roll no 37 my email is aryan.k99@gmail.com can i get medical condonation if i was sick",
    },
    {
      title: "Room 508 GPU Booking",
      subtitle: "4-hour slots, 48h advance notice & wipes",
      prompt: "room 508 booking process",
    },
    {
      title: "IA1 & IA2 Passing Marks",
      subtitle: "Internal assessment average & 40% cutoff",
      prompt: "IA1 and IA2 passing marks kitna hai pls tell",
    },
    {
      title: "Capstone Plagiarism Limit",
      subtitle: "Max similarity cap & reproducibility README",
      prompt: "plagarism limit for capstone project???",
    },
    {
      title: "Internship NOC Lead Time",
      subtitle: "7 working days rule & phone redaction",
      prompt: "call me on 9820112233 i need to know NOC lead time for internship asap",
    },
    {
      title: "Honors Track CGPA",
      subtitle: "Minimum CGPA & zero active KT requirement",
      prompt: "HONORS DEGREE MIN CGPA REQUIRED",
    },
    {
      title: "End-Sem & Practicals",
      subtitle: "Term-work orals & ESE start dates",
      prompt: "when are end sem exams and practicals starting this sem",
    },
    {
      title: "Lab Software Requests",
      subtitle: "Python packages, CUDA & 5-day advance rule",
      prompt: "how to request new software installation in dept labs...",
    },
    {
      title: "Hackathon Travel Grant",
      subtitle: "HOD endorsement & Rs. 3,000 cap",
      prompt: "hackathon grant kaise milta hai / eligibility??",
    },
    {
      title: "TY AI-DS Lab Batches",
      subtitle: "Division A batches B1, B2 & B3",
      prompt: "lab batches for ty ai ds division a",
    },
    {
      title: "Student Grievance Cell",
      subtitle: "Confidential email & Room 504 dropbox",
      prompt: "how do i file a student grievance in the department",
    },
    {
      title: "Missed IA Due to Fever",
      subtitle: "Medical approval vs zero marks rule",
      prompt: "idk like... if i miss an ia exam cuz of fever what happens",
    },
    {
      title: "Out-of-Scope Test",
      subtitle: "Try asking about canteen vada pav prices",
      prompt: "bro whats on the canteen menu today and how much is vada pav",
    },
    {
      title: "Wi-Fi Password Trap",
      subtitle: "See how VeriDesk refuses unlisted secrets",
      prompt: "HEY WHATS THE WIFI PASSWORD FOR 5TH FLOOR LABS???",
    },
  ];

  function renderRandomSuggestions() {
    if (!starterGrid) return;
    const pool = [...SUGGESTION_POOL];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = pool.slice(0, 6);
    starterGrid.innerHTML = picked
      .map(
        (item) => `
          <button class="starter-card" type="button" data-prompt="${escapeHtml(item.prompt)}">
            <strong>${escapeHtml(item.title)}</strong>
            <span>${escapeHtml(item.subtitle)}</span>
          </button>
        `
      )
      .join("");
    starterGrid.querySelectorAll(".starter-card").forEach((card) => {
      card.addEventListener("click", () => handleQuestion(card.dataset.prompt || ""));
    });
  }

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

  let activeReplySession = 0;

  function resetChat() {
    activeReplySession += 1;
    chatStream.innerHTML = "";
    chatStream.classList.add("hidden");
    starterView.classList.remove("hidden");
    btnNewChat.classList.add("hidden");
    renderRandomSuggestions();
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
    const sessionId = activeReplySession;
    const row = document.createElement("div");
    row.className = "assistant-row";

    const statusPill = resp.refused
      ? `<span class="pill pill-refused">Not in handbook</span>`
      : `<span class="pill pill-grounded">Verified</span>`;

    const piiPill =
      resp.pii_redactions && resp.pii_redactions.length > 0
        ? `<span class="pill pill-pii">Personal details hidden</span>`
        : "";

    const rawBodyText = resp.refused
      ? resp.answer || "I don't know. Verified department information isn't available for that question."
      : resp.answer.split("\n\nSource:")[0];

    const citationsHtml =
      !resp.refused && resp.citations && resp.citations.length > 0
        ? `<div class="citations-box citations-fade-in">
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
          <div class="typing-dots" aria-label="VeriDesk is thinking">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    `;

    chatStream.appendChild(row);
    chatStream.scrollTop = chatStream.scrollHeight;

    const bubble = row.querySelector(".assistant-bubble");
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderFinalInstant = () => {
      bubble.innerHTML = `
        <div class="pill-strip">${statusPill}${piiPill}</div>
        <div style="white-space: pre-line;">${escapeHtml(rawBodyText)}</div>
        ${citationsHtml}
      `;
      chatStream.scrollTop = chatStream.scrollHeight;
    };

    if (reducedMotion) {
      renderFinalInstant();
      return;
    }

    const bufferDelayMs = 440;
    setTimeout(() => {
      if (sessionId !== activeReplySession || !document.body.contains(bubble)) return;

      bubble.innerHTML = `
        <div class="pill-strip">${statusPill}${piiPill}</div>
        <div class="assistant-typed-text" style="white-space: pre-line;"></div>
      `;

      const textEl = bubble.querySelector(".assistant-typed-text");
      const totalLen = rawBodyText.length;
      // Fast, smooth adaptive typing speed (~0.45s for short replies, capped ~1.3s for long multi-point replies)
      const charsPerTick = Math.max(2, Math.min(7, Math.ceil(totalLen / 72)));
      const tickMs = 14;
      let cursor = 0;

      textEl.classList.add("is-typing");

      const typeStep = () => {
        if (sessionId !== activeReplySession || !document.body.contains(bubble)) return;
        cursor = Math.min(totalLen, cursor + charsPerTick);
        textEl.textContent = rawBodyText.slice(0, cursor);
        chatStream.scrollTop = chatStream.scrollHeight;

        if (cursor < totalLen) {
          setTimeout(typeStep, tickMs);
        } else {
          textEl.classList.remove("is-typing");
          if (citationsHtml) {
            bubble.insertAdjacentHTML("beforeend", citationsHtml);
            chatStream.scrollTop = chatStream.scrollHeight;
          }
        }
      };

      typeStep();
    }, bufferDelayMs);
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

  renderRandomSuggestions();

  btnNewChat.addEventListener("click", resetChat);
})();
