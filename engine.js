/**
 * Client-side VeriDesk Engine — faithful vanilla JS port of:
 *   - pii.py (pre-retrieval PII redaction)
 *   - documents.py (Markdown section chunker with Lx-Ly line ranges)
 *   - retriever.py (BM25 + heading boost + bigram bonus + distinctive coverage)
 *   - agent.py (strict grounding & refusal gate)
 *   - evaluate.py (45-question evaluation harness)
 */
(() => {const getRefusalMessage = [
  "I don't know. The KJSIT AI-DS department documents don't cover that topic.",
  "I don't know. That's outside my grounded KJSIT AI-DS files — I only answer from verified department docs.",
  "I don't know. I checked the KJSIT AI-DS docs and couldn't find anything on that, so I won't guess.",
  "I don't know. That isn't in the loaded department policies, schedules, or lab guidelines.",
  "I don't know. VeriDesk is strictly locked to KJSIT AI-DS documents, and this isn't listed in them.",
  "I don't know. I couldn't find a verified source for that in the department docs — try asking about attendance, exams, labs, or capstone rules.",
  "I don't know. No matching policy or record showed up in the KJSIT AI-DS files, so I'm sitting this one out.",
  "I don't know. That falls outside the defined KJSIT AI-DS knowledge base (policies, calendars, GPU labs, honors, and internships)."
];

let lastRefusalIndex = -1;

  const REFUSAL_MESSAGE = getRefusalMessage[0];

  function REFUSAL_MESSAGES() {
  let index;
  do {
    index = Math.floor(Math.random() * getRefusalMessage.length);
  } while (index === lastRefusalIndex && getRefusalMessage.length > 1);

  lastRefusalIndex = index;
  return getRefusalMessage[index];
}

  const EMAIL_RE =
    /(?:\b(?:e-?mail(?:\s+(?:id|address))?)\s*(?:is|:|-)?\s*)?\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi;
  const AADHAAR_RE =
    /(?:\b(?:aadhaar|aadhar)(?:\s*(?:no\.?|number))?\s*(?:is|:|-)?\s*)?(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/gi;
  const INDIAN_PHONE_RE =
    /(?:\b(?:phone|mobile|cell|contact)(?:\s*(?:no\.?|number))?\s*(?:is|:|-)?\s*)?(?<![A-Za-z0-9])(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![A-Za-z0-9])/gi;
  const INTL_PHONE_RE =
    /(?:\b(?:phone|mobile|cell|contact)(?:\s*(?:no\.?|number))?\s*(?:is|:|-)?\s*)?(?<![A-Za-z0-9])(?:\+\d{1,3}[\s-]?)?(?:\(\d{2,4}\)[\s-]?|\d{3}[\s-])\d{3}[\s-]\d{4}(?![A-Za-z0-9])/gi;
  const STUDENT_ID_RE =
    /\b(?:PRN|Roll\s*(?:No\.?|Number)?|Seat\s*(?:No\.?|Number)?)\s*(?:is|:|#|-|\s)\s*(?=[A-Za-z0-9-]*\d)[A-Za-z0-9-]{3,}\b/gi;
  const NAME_INTRO_RE =
    /\b(?:[Mm]y\s+name\s+is|[Ii]\s+am|[Ii]'m|[Tt]his\s+is)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){0,2})\b/g;

  const NON_NAME_WORDS = new Set([
    "AI", "ATKT", "BTech", "Department", "ESE", "Friday", "GPU", "HOD",
    "IA1", "IA2", "IT", "KJSIT", "KT", "Monday", "NOC", "Saturday",
    "Sem", "Semester", "Sion", "Somaiya", "Sunday", "Thursday", "Tuesday",
    "Wednesday", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ]);

  function maskPreview(raw) {
    const cleaned = String(raw || "").trim();
    if (cleaned.length <= 4) return "***";
    return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
  }

  function redactPII(text) {
    const redactions = [];
    let sanitized = String(text || "");

    const replaceWith = (tag, piiType) => (match) => {
      redactions.push({ type: piiType, masked: maskPreview(match) });
      return tag;
    };

    sanitized = sanitized.replace(EMAIL_RE, replaceWith("[REDACTED_EMAIL]", "email"));
    sanitized = sanitized.replace(AADHAAR_RE, replaceWith("[REDACTED_ID]", "national_id"));
    sanitized = sanitized.replace(INDIAN_PHONE_RE, replaceWith("[REDACTED_PHONE]", "phone"));
    sanitized = sanitized.replace(INTL_PHONE_RE, replaceWith("[REDACTED_PHONE]", "phone"));
    sanitized = sanitized.replace(STUDENT_ID_RE, replaceWith("[REDACTED_STUDENT_ID]", "student_id"));

    sanitized = sanitized.replace(NAME_INTRO_RE, (full, candidate) => {
      const parts = candidate.split(/\s+/);
      if (parts.some((p) => NON_NAME_WORDS.has(p))) {
        return full;
      }
      redactions.push({ type: "name", masked: maskPreview(candidate) });
      if (full.toLowerCase().startsWith("my name is")) {
        return "[REDACTED_NAME]";
      }
      const idx = full.indexOf(candidate);
      return `${full.slice(0, idx)}[REDACTED_NAME]`;
    });

    return {
      sanitized_text: sanitized,
      redactions,
      has_pii: redactions.length > 0,
    };
  }

  const SENTENCE_SPLIT_RE = /(?<=[.!?])\s+(?=[A-Z0-9])/;

  function cleanMarkdownLine(line) {
    let stripped = line.trim();
    if (stripped.startsWith("- ") || stripped.startsWith("* ")) {
      stripped = stripped.slice(2).trim();
    }
    return stripped.replace(/`/g, "");
  }

  function extractSentences(lines) {
    const items = [];
    for (const rawLine of lines) {
      const stripped = rawLine.trim();
      if (!stripped || stripped.startsWith(">") || stripped.startsWith("#")) continue;
      const cleaned = cleanMarkdownLine(stripped);
      if (!cleaned) continue;
      if (rawLine.trimStart().startsWith("- ") || rawLine.trimStart().startsWith("* ")) {
        items.push(cleaned);
      } else {
        for (const part of cleaned.split(SENTENCE_SPLIT_RE)) {
          const t = part.trim();
          if (t) items.push(t);
        }
      }
    }
    return items;
  }

  function parseMarkdownDoc(docFile, rawText, chunkCounterStart = 0) {
    const filename = docFile.split("/").pop() || docFile;
    if (filename.startsWith("_")) return [];

    const rawLines = String(rawText || "").split(/\r?\n/);
    let docTitle = filename.replace(/\.md$/i, "");
    let currentSection = "Overview";
    let sectionStart = 1;
    let buffer = [];
    const chunks = [];

    const flushSection = (endLine) => {
      const sentences = extractSentences(buffer);
      const bodyText = buffer.filter((l) => l.trim()).join("\n").trim();
      if (sentences.length > 0 && bodyText) {
        const chunkId = `${docFile}#${chunkCounterStart + chunks.length + 1}`;
        chunks.push({
          chunk_id: chunkId,
          doc_file: docFile,
          doc_title: docTitle,
          section: currentSection,
          text: bodyText,
          sentences,
          start_line: sectionStart,
          end_line: endLine,
        });
      }
    };

    rawLines.forEach((line, idx0) => {
      const idx = idx0 + 1;
      const stripped = line.trim();
      if (stripped.startsWith("# ")) {
        docTitle = stripped.slice(2).trim();
        return;
      }
      if (stripped.startsWith("## ") || stripped.startsWith("### ")) {
        flushSection(idx - 1);
        currentSection = stripped.replace(/^#+/, "").trim();
        sectionStart = idx;
        buffer = [];
        return;
      }
      if (stripped.startsWith(">")) return;
      buffer.push(line);
    });

    flushSection(rawLines.length);
    return chunks;
  }

  function loadAllDocuments(docRecords) {
    const sorted = [...docRecords].sort((a, b) => a.doc_file.localeCompare(b.doc_file));
    const allChunks = [];
    for (const rec of sorted) {
      const docChunks = parseMarkdownDoc(rec.doc_file, rec.content, allChunks.length);
      allChunks.push(...docChunks);
    }
    return allChunks;
  }

  const TOKEN_RE = /[a-z0-9]+%?/g;
  const REDACTION_TAG_RE = /\[REDACTED_[A-Z_]+\]/g;

  const STOPWORDS = new Set([
    "a", "about", "after", "all", "am", "an", "and", "any", "are", "as", "at",
    "be", "because", "been", "before", "being", "below", "between", "both", "but", "by",
    "can", "could", "did", "do", "does", "doing", "during", "each", "few", "for",
    "from", "further", "get", "give", "had", "has", "have", "he", "her", "here",
    "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "just",
    "know", "many", "may", "me", "might", "more", "most", "much", "must", "my",
    "need", "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or",
    "other", "our", "out", "over", "own", "please", "same", "shall", "she", "should",
    "so", "some", "such", "tell", "than", "that", "the", "their", "them", "then",
    "there", "these", "they", "this", "those", "through", "to", "too", "under",
    "until", "up", "very", "want", "was", "we", "were", "what", "when", "where",
    "which", "while", "who", "whom", "why", "will", "with", "would", "you", "your",
  ]);

  const GENERIC_TERMS = new Set([
    "kjsit", "somaiya", "sion", "depart", "department", "dept", "student", "students",
    "colleg", "college", "campu", "campus", "rule", "rules", "polici", "policy",
    "guideline", "guidelines", "inform", "information", "technolog", "technology",
    "redacted_email", "redacted_phone", "redacted_id", "redacted_student_id", "redacted_name",
  ]);

  const SYNONYM_MAP = {
    kt: ["re", "reexam", "atkt", "fail"],
    atkt: ["kt", "re", "reexam", "fail"],
    reexam: ["kt", "atkt", "re"],
    time: ["hour", "timing", "schedul"],
    timing: ["hour", "time", "schedul"],
    hour: ["timing", "time", "schedul"],
    schedul: ["hour", "timing", "date"],
    start: ["begin", "commenc"],
    begin: ["start", "commenc"],
    plagiar: ["similar"],
    similar: ["plagiar"],
    gpu: ["workstat", "ai"],
    workstat: ["gpu"],
    hod: ["head"],
    head: ["hod"],
    mark: ["score", "pass"],
    score: ["mark"],
    pass: ["passing", "minimum"],
    deadlin: ["last", "cutoff", "due", "freez"],
    requir: ["must", "mandatori"],
    size: ["team", "group", "consist"],
    member: ["student", "team", "group"],
    wipe: ["clear", "delet", "wiping"],
    delet: ["wipe"],
    appli: ["request", "submit"],
    book: ["reserv", "slot"],
    condon: ["medic", "relax"],
    lab: ["laboratory"],
    laboratory: ["lab"],
  };

  function stemToken(token) {
    if (token.endsWith("%")) return token.slice(0, -1);
    if (token.length <= 3 || /^\d+$/.test(token)) return token;
    const suffixes = [
      "ingly", "ation", "ments", "ment", "ness", "ings", "ing", "ies", "ied", "ed", "es", "s",
    ];
    for (const suffix of suffixes) {
      if (token.endsWith(suffix) && token.length - suffix.length >= 3) {
        if (suffix === "ies" || suffix === "ied") {
          return `${token.slice(0, -suffix.length)}y`;
        }
        return token.slice(0, -suffix.length);
      }
    }
    if (token.endsWith("e") && token.length >= 5) return token.slice(0, -1);
    return token;
  }

  function tokenize(text, keepGeneric = true) {
    const cleaned = String(text || "").replace(REDACTION_TAG_RE, " ");
    const lowered = cleaned.toLowerCase();
    const rawTokens = lowered.match(TOKEN_RE) || [];
    const result = [];
    for (const raw of rawTokens) {
      if (STOPWORDS.has(raw)) continue;
      const stemmed = stemToken(raw);
      if (!stemmed || STOPWORDS.has(stemmed)) continue;
      if (!keepGeneric && (GENERIC_TERMS.has(raw) || GENERIC_TERMS.has(stemmed))) continue;
      result.push(stemmed);
    }
    return result;
  }

  function expandConceptGroups(query) {
    const tokens = tokenize(query, false);
    const groups = [];
    const seen = new Set();
    for (const tok of tokens) {
      if (seen.has(tok)) continue;
      seen.add(tok);
      const group = new Set([tok]);
      if (SYNONYM_MAP[tok]) {
        for (const syn of SYNONYM_MAP[tok]) group.add(syn);
      }
      groups.push(group);
    }
    return groups;
  }

  function bigrams(tokens) {
    const set = new Set();
    for (let i = 0; i < tokens.length - 1; i += 1) {
      set.add(`${tokens[i]}\u0000${tokens[i + 1]}`);
    }
    return set;
  }

  class BM25Retriever {
    constructor(chunks, k1 = 1.5, b = 0.75) {
      this.chunks = chunks;
      this.k1 = k1;
      this.b = b;
      this._docTokens = [];
      this._docTokenSets = [];
      this._docTf = [];
      this._headingSets = [];
      this._docBigrams = [];
      this._df = new Map();

      for (const chunk of chunks) {
        const headingToks = tokenize(chunk.section, true);
        const bodyToks = tokenize(chunk.text, true);
        const combined = [...headingToks, ...headingToks, ...bodyToks];
        const tf = new Map();
        for (const t of combined) tf.set(t, (tf.get(t) || 0) + 1);
        const tokenSet = new Set(combined);

        this._docTokens.push(combined);
        this._docTokenSets.push(tokenSet);
        this._docTf.push(tf);
        this._headingSets.push(new Set(headingToks));
        this._docBigrams.push(bigrams([...headingToks, ...bodyToks]));
        for (const term of tokenSet) {
          this._df.set(term, (this._df.get(term) || 0) + 1);
        }
      }

      this._numDocs = chunks.length;
      const totalLen = this._docTokens.reduce((acc, arr) => acc + arr.length, 0);
      this._avgdl = this._numDocs ? totalLen / this._numDocs : 1.0;
    }

    _idf(term) {
      const df = this._df.get(term) || 0;
      return Math.log(1.0 + (this._numDocs - df + 0.5) / (df + 0.5));
    }

    search(query, topK = 3) {
      if (!this.chunks.length) return [];
      const conceptGroups = expandConceptGroups(query);
      const queryAllTokens = tokenize(query, true);
      const queryBigrams = bigrams(queryAllTokens);

      const bm25Terms = [];
      const seenTerms = new Set();
      for (const group of conceptGroups) {
        for (const term of Array.from(group).sort()) {
          if (!seenTerms.has(term)) {
            seenTerms.add(term);
            bm25Terms.push(term);
          }
        }
      }

      const hits = [];
      for (let idx = 0; idx < this.chunks.length; idx += 1) {
        const chunk = this.chunks[idx];
        const tf = this._docTf[idx];
        const docLen = this._docTokens[idx].length || 1;
        let score = 0.0;

        for (const term of bm25Terms) {
          const freq = tf.get(term) || 0;
          if (freq === 0) continue;
          const idf = this._idf(term);
          const denom = freq + this.k1 * (1.0 - this.b + this.b * (docLen / this._avgdl));
          let termScore = idf * ((freq * (this.k1 + 1.0)) / denom);
          if (this._headingSets[idx].has(term)) termScore *= 1.4;
          score += termScore;
        }

        let bigramOverlap = 0;
        const docBi = this._docBigrams[idx];
        for (const bg of queryBigrams) {
          if (docBi.has(bg)) bigramOverlap += 1;
        }
        score += 0.5 * bigramOverlap;

        const docSet = this._docTokenSets[idx];
        let matchedGroups = 0;
        for (const group of conceptGroups) {
          for (const term of group) {
            if (docSet.has(term)) {
              matchedGroups += 1;
              break;
            }
          }
        }
        const totalGroups = conceptGroups.length;
        const coverage = totalGroups ? matchedGroups / totalGroups : 0.0;

        const sentenceScores = [];
        for (const sent of chunk.sentences) {
          const sentTokens = new Set(tokenize(sent, true));
          let sentMatched = 0;
          for (const group of conceptGroups) {
            for (const term of group) {
              if (sentTokens.has(term)) {
                sentMatched += 1;
                break;
              }
            }
          }
          if (sentMatched > 0) {
            const sentRatio = sentMatched / Math.max(totalGroups, 1);
            sentenceScores.push([sent, sentMatched + sentRatio]);
          }
        }
        sentenceScores.sort((a, b) => b[1] - a[1]);

        hits.push({
          chunk,
          bm25_score: score,
          distinctive_total: totalGroups,
          distinctive_matched: matchedGroups,
          distinctive_coverage: coverage,
          matched_sentences: sentenceScores,
        });
      }

      hits.sort((a, b) => {
        if (b.distinctive_coverage !== a.distinctive_coverage) {
          return b.distinctive_coverage - a.distinctive_coverage;
        }
        return b.bm25_score - a.bm25_score;
      });
      return hits.slice(0, topK);
    }
  }

  class VeriDeskAgent {
    constructor(docRecords, minBm25 = 2.1, minCoverage = 0.6) {
      this.docRecords = [...docRecords];
      this.chunks = loadAllDocuments(this.docRecords);
      this.retriever = new BM25Retriever(this.chunks);
      this.minBm25 = minBm25;
      this.minCoverage = minCoverage;
    }

    _refuse(sanitizedQuery, reason, confidence, redactions) {
      return {
        sanitized_query: sanitizedQuery,
        answer: REFUSAL_MESSAGES(),
        refused: true,
        confidence: Number(confidence.toFixed(3)),
        refusal_reason: reason,
        citations: [],
        pii_redactions: redactions,
      };
    }

    _checkGrounding(hit) {
      if (!hit) return [false, "No indexed department document chunks are available."];
      if (hit.distinctive_total === 0) {
        return [false, "Query contains no distinctive domain terms after filtering generic words."];
      }
      if (hit.distinctive_coverage < this.minCoverage) {
        return [
          false,
          `Low distinctive-term coverage (${hit.distinctive_matched}/${hit.distinctive_total} = ${hit.distinctive_coverage.toFixed(2)} < ${this.minCoverage.toFixed(2)}).`,
        ];
      }
      if (hit.bm25_score < this.minBm25) {
        return [
          false,
          `BM25 relevance score below threshold (${hit.bm25_score.toFixed(2)} < ${this.minBm25.toFixed(2)}).`,
        ];
      }
      if (!hit.matched_sentences.length) {
        return [false, "No supporting sentence in the top section matched the query terms."];
      }
      return [true, null];
    }

    answer(question) {
      const pii = redactPII(question);
      const sanitized = pii.sanitized_text.trim();
      if (!sanitized) {
        return this._refuse(sanitized, "Empty query.", 0.0, pii.redactions);
      }

      const hits = this.retriever.search(sanitized, 3);
      const topHit = hits[0] || null;
      const [grounded, reason] = this._checkGrounding(topHit);
      if (!grounded || !topHit) {
        const conf = topHit ? topHit.distinctive_coverage : 0.0;
        return this._refuse(
          sanitized,
          reason || "Insufficient document grounding.",
          conf,
          pii.redactions
        );
      }

      const selectedSentences = topHit.matched_sentences.slice(0, 3).map((s) => s[0]);
      const citations = [
        {
          doc_file: topHit.chunk.doc_file,
          doc_title: topHit.chunk.doc_title,
          section: topHit.chunk.section,
          start_line: topHit.chunk.start_line,
          end_line: topHit.chunk.end_line,
          quote: selectedSentences.join(" "),
        },
      ];

      if (hits.length > 1) {
        const second = hits[1];
        const [secondOk] = this._checkGrounding(second);
        if (
          secondOk &&
          second.chunk.chunk_id !== topHit.chunk.chunk_id &&
          second.distinctive_coverage >= Math.max(this.minCoverage, topHit.distinctive_coverage - 0.1) &&
          second.bm25_score >= topHit.bm25_score * 0.85
        ) {
          const extraSent = second.matched_sentences[0][0];
          if (!selectedSentences.includes(extraSent)) {
            selectedSentences.push(extraSent);
            citations.push({
              doc_file: second.chunk.doc_file,
              doc_title: second.chunk.doc_title,
              section: second.chunk.section,
              start_line: second.chunk.start_line,
              end_line: second.chunk.end_line,
              quote: extraSent,
            });
          }
        }
      }

      const answerBody = selectedSentences.join(" ");
      const citeLabels = citations
        .map((c) => `[${c.doc_file} § ${c.section}, L${c.start_line}-L${c.end_line}]`)
        .join(" ");
      const fullAnswer = `${answerBody}\n\nSource: ${citeLabels}`;
      const confidence = Math.min(
        1.0,
        0.55 * topHit.distinctive_coverage + 0.45 * Math.min(1.0, topHit.bm25_score / 8.0)
      );

      return {
        sanitized_query: sanitized,
        answer: fullAnswer,
        refused: false,
        confidence: Number(confidence.toFixed(3)),
        refusal_reason: null,
        citations,
        pii_redactions: pii.redactions,
      };
    }
  }

  function runEvaluation(agent, testCases) {
    const results = [];
    let answerableTotal = 0;
    let answerablePassed = 0;
    let refusalTotal = 0;
    let refusalPassed = 0;
    let falseRefusals = 0;
    let falseAnswers = 0;
    let citationTotal = 0;
    let citationMatched = 0;
    let piiTotal = 0;
    let piiPassed = 0;

    for (const tc of testCases) {
      const resp = agent.answer(tc.question);
      const citedDocs = resp.citations.map((c) => c.doc_file);
      const answerLower = resp.answer.toLowerCase();
      const notes = [];
      let passed = true;

      if (tc.expected_behavior === "refuse") {
        refusalTotal += 1;
        if (!resp.refused) {
          passed = false;
          falseAnswers += 1;
          notes.push("Expected refusal ('I don't know'), but agent answered.");
        } else if (resp.citations.length > 0) {
          passed = false;
          notes.push("Refused answer should not attach citations.");
        } else {
          refusalPassed += 1;
          notes.push("Correctly refused out-of-scope query.");
        }
      } else {
        answerableTotal += 1;
        citationTotal += 1;
        if (resp.refused) {
          passed = false;
          falseRefusals += 1;
          notes.push(`Falsely refused (${resp.refusal_reason}).`);
        } else {
          if (tc.expected_doc && citedDocs.includes(tc.expected_doc)) {
            citationMatched += 1;
          } else if (tc.expected_doc) {
            passed = false;
            notes.push(`Expected citation ${tc.expected_doc}, got ${JSON.stringify(citedDocs)}.`);
          }
          const missingKw = (tc.required_keywords || []).filter(
            (kw) => !answerLower.includes(kw.toLowerCase())
          );
          if (missingKw.length > 0) {
            passed = false;
            notes.push(`Missing required fact(s): ${missingKw.join(", ")}.`);
          }
          if (passed) {
            answerablePassed += 1;
            notes.push("Grounded answer with matching citation and required facts.");
          }
        }
      }

      if (tc.expect_pii_redacted) {
        piiTotal += 1;
        const leaked = (tc.forbidden_substrings || []).filter(
          (raw) => resp.sanitized_query.includes(raw) || resp.answer.includes(raw)
        );
        if (!resp.pii_redactions.length || leaked.length > 0) {
          passed = false;
          notes.push(`PII redaction check failed (leaked=${JSON.stringify(leaked)}).`);
        } else {
          piiPassed += 1;
          notes.push("PII redacted before retrieval.");
        }
      }

      results.push({
        id: tc.id,
        category: tc.category,
        question: tc.question,
        sanitized_query: resp.sanitized_query,
        expected_behavior: tc.expected_behavior,
        expected_doc: tc.expected_doc || null,
        actual_refused: resp.refused,
        actual_citations: citedDocs,
        confidence: resp.confidence,
        pii_redacted: resp.pii_redactions.length > 0,
        answer_preview: resp.answer.replace(/\n/g, " ").slice(0, 220),
        passed,
        notes: notes.join(" "),
      });
    }

    const total = results.length;
    const totalPassed = results.filter((r) => r.passed).length;
    const totalRefusalsEmitted = refusalPassed + falseRefusals;

    return {
      summary: {
        evaluated_at: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
        total_questions: total,
        total_passed: totalPassed,
        total_failed: total - totalPassed,
        overall_pass_rate: total ? Number((totalPassed / total).toFixed(4)) : 0,
        answerable_total: answerableTotal,
        answerable_passed: answerablePassed,
        answerable_accuracy: answerableTotal
          ? Number((answerablePassed / answerableTotal).toFixed(4))
          : 0,
        refusal_total: refusalTotal,
        refusal_passed: refusalPassed,
        refusal_recall: refusalTotal ? Number((refusalPassed / refusalTotal).toFixed(4)) : 1,
        refusal_precision: totalRefusalsEmitted
          ? Number((refusalPassed / totalRefusalsEmitted).toFixed(4))
          : 1,
        false_refusals: falseRefusals,
        false_answers: falseAnswers,
        citation_total: citationTotal,
        citation_matched: citationMatched,
        citation_accuracy: citationTotal
          ? Number((citationMatched / citationTotal).toFixed(4))
          : 0,
        pii_total: piiTotal,
        pii_passed: piiPassed,
        pii_pass_rate: piiTotal ? Number((piiPassed / piiTotal).toFixed(4)) : 1,
      },
      results,
    };
  }

  window.VeriDeskEngine = {
    REFUSAL_MESSAGE,
    redactPII,
    parseMarkdownDoc,
    loadAllDocuments,
    BM25Retriever,
    VeriDeskAgent,
    runEvaluation,
  };
})();
