/**
 * Review Integrity Gate — illustrative prototype.
 * Classification is rule-based and inspectable. There is no model API.
 * All records are labelled fixtures, not live patient data.
 */

const RULES = {
  closeDateDays: 21,
  materialDateDays: 90,
  strongOverlap: 0.45,
};

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "is", "was",
  "for", "after", "than", "more", "now", "at", "it", "this", "that",
  "with", "from", "are", "be", "as", "by",
]);

const PAIRS = [
  {
    id: "pair-1",
    title: "Synthetic control — exact stable source ID",
    patternNote: "Explicitly synthetic control record. Not a patient story.",
    synthetic: true,
    reviewA: {
      label: "Review A",
      source: "Internal QA fixture",
      feedRowId: "fixture-row-a",
      stableSourceId: "SYN-CTRL-4419",
      clinicKey: "synthetic",
      clinicKo: "합성 대조 기록",
      clinicEn: "Synthetic Control Clinic",
      procedure: "Control procedure (synthetic)",
      date: "2026-01-01",
      excerpt: "Identical control text used only to prove exact-ID matching. Not a patient story.",
      recoveryStage: "none",
    },
    reviewB: {
      label: "Review B",
      source: "Internal QA fixture",
      feedRowId: "fixture-row-b",
      stableSourceId: "SYN-CTRL-4419",
      clinicKey: "synthetic",
      clinicKo: "합성 대조 기록",
      clinicEn: "Synthetic Control Clinic",
      procedure: "Control procedure (synthetic)",
      date: "2026-01-01",
      excerpt: "Identical control text used only to prove exact-ID matching. Not a patient story.",
      recoveryStage: "none",
    },
  },
  {
    id: "pair-2",
    title: "Braun Plastic Surgery — rhinoplasty similarity",
    patternNote: "Inspired by visible Braun / rhinoplasty coverage patterns. Not claimed as a duplicate.",
    synthetic: false,
    reviewA: {
      label: "Review A",
      source: "GBG review index (illustrative)",
      feedRowId: "gbg-hash-a17",
      stableSourceId: null,
      clinicKey: "braun",
      clinicKo: "브라운성형외과",
      clinicEn: "Braun Plastic Surgery",
      procedure: "Rhinoplasty",
      date: "2025-11-04",
      excerpt: "The bridge looks more balanced now. Breathing through the left side feels easier after the first month.",
      recoveryStage: "month-one",
    },
    reviewB: {
      label: "Review B",
      source: "GBG review index (illustrative)",
      feedRowId: "gbg-hash-b04",
      stableSourceId: null,
      clinicKey: "braun",
      clinicKo: "브라운성형외과",
      clinicEn: "Braun Plastic Surgery",
      procedure: "Nose reshaping",
      date: "2025-11-08",
      excerpt: "Bridge looks more balanced in photos. Breathing on the left side is easier about a month later.",
      recoveryStage: "month-one",
    },
  },
  {
    id: "pair-3",
    title: "NANA Plastic Surgery — possible cross-source collision",
    patternNote: "Inspired by visible NANA / nose surgery patterns across surfaces. Not claimed as a duplicate.",
    synthetic: false,
    reviewA: {
      label: "Review A",
      source: "Clinic site review module (illustrative)",
      feedRowId: "widget-8821",
      stableSourceId: null,
      clinicKey: "nana",
      clinicKo: "나나성형외과",
      clinicEn: "NANA Plastic Surgery",
      procedure: "Nose surgery",
      date: "2025-09-18",
      excerpt: "Tip rotation is subtler than I expected. Cast came off on day 7 and the swelling dropped quickly.",
      recoveryStage: "cast-off-week",
    },
    reviewB: {
      label: "Review B",
      source: "Naver blog snippet (illustrative)",
      feedRowId: "naver-post-3301",
      stableSourceId: null,
      clinicKey: "nana",
      clinicKo: "나나성형외과",
      clinicEn: "NANA Plastic Surgery",
      procedure: "Nose surgery",
      date: "2025-09-19",
      excerpt: "The tip rotation is subtler than expected. Cast off on day 7; swelling dropped quickly.",
      recoveryStage: "cast-off-week",
    },
  },
  {
    id: "pair-4",
    title: "POP Plastic Surgery — distinct recovery timelines",
    patternNote: "Inspired by visible POP / eyelid surgery patterns. Same clinic is not identity.",
    synthetic: false,
    reviewA: {
      label: "Review A",
      source: "GBG review index (illustrative)",
      feedRowId: "gbg-hash-c30",
      stableSourceId: null,
      clinicKey: "pop",
      clinicKo: "팝성형외과",
      clinicEn: "POP Plastic Surgery",
      procedure: "Eyelid surgery (upper blepharoplasty)",
      date: "2025-02-11",
      excerpt: "Week one: tightness along the lid and morning swelling. Cold compress helped more than pain medication.",
      recoveryStage: "acute-week-one",
    },
    reviewB: {
      label: "Review B",
      source: "GBG review index (illustrative)",
      feedRowId: "gbg-hash-d81",
      stableSourceId: null,
      clinicKey: "pop",
      clinicKo: "팝성형외과",
      clinicEn: "POP Plastic Surgery",
      procedure: "Eyelid surgery (double eyelid)",
      date: "2025-08-22",
      excerpt: "At four months the incision line is faint. Makeup sits normally and the fold looks settled.",
      recoveryStage: "late-scar-maturation",
    },
  },
];

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function tokens(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

function overlapCoefficient(textA, textB) {
  const setA = new Set(tokens(textA));
  const setB = new Set(tokens(textB));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  setA.forEach((word) => {
    if (setB.has(word)) intersection += 1;
  });
  return intersection / Math.min(setA.size, setB.size);
}

function sharedTokens(textA, textB) {
  const setB = new Set(tokens(textB));
  const seen = new Set();
  const shared = [];
  tokens(textA).forEach((word) => {
    if (setB.has(word) && !seen.has(word)) {
      seen.add(word);
      shared.push(word);
    }
  });
  return shared;
}

function procedureFamily(procedure) {
  const value = procedure.toLowerCase();
  if (/rhino|nose/.test(value)) return "nose";
  if (/eyelid|blephar|double eyelid/.test(value)) return "eyelid";
  if (/control/.test(value)) return "control";
  return value;
}

function daysBetween(dateA, dateB) {
  const ms = Math.abs(Date.parse(dateA) - Date.parse(dateB));
  return Math.round(ms / 86400000);
}

function formatDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

/**
 * Conservative classifier.
 * AUTO-DUPLICATE requires identical stable source IDs.
 * Strong wording overlap can only create a HOLD.
 * Clinic/procedure match alone is never enough to suppress.
 */
function classifyPair(reviewA, reviewB) {
  const signals = [];

  if (
    reviewA.stableSourceId &&
    reviewB.stableSourceId &&
    reviewA.stableSourceId === reviewB.stableSourceId
  ) {
    signals.push("Exact stable source ID " + reviewA.stableSourceId);
    return {
      outcome: "AUTO_DUPLICATE",
      outcomeLabel: "AUTO-DUPLICATE",
      rationale:
        "Both records share the same stable source ID. That is the only condition that auto-suppresses. This pair is a synthetic control, not a patient story.",
      signals,
    };
  }

  const sameClinic = reviewA.clinicKey === reviewB.clinicKey;
  const sameProcedure = procedureFamily(reviewA.procedure) === procedureFamily(reviewB.procedure);
  const dateGap = daysBetween(reviewA.date, reviewB.date);
  const overlap = overlapCoefficient(reviewA.excerpt, reviewB.excerpt);
  const shared = sharedTokens(reviewA.excerpt, reviewB.excerpt);
  const crossSource = reviewA.source !== reviewB.source;
  const recoveryDiffers = reviewA.recoveryStage !== reviewB.recoveryStage;
  const datesClose = dateGap <= RULES.closeDateDays;
  const datesMateriallyApart = dateGap >= RULES.materialDateDays;
  const strongContent = overlap >= RULES.strongOverlap;

  if (sameClinic) signals.push("Same clinic key (" + reviewA.clinicEn + ")");
  if (sameProcedure) signals.push("Same procedure family (" + procedureFamily(reviewA.procedure) + ")");
  if (crossSource) signals.push("Different syndication sources");
  if (strongContent && shared.length) {
    signals.push("Shared wording: " + shared.slice(0, 8).join(", "));
  }
  if (datesClose) signals.push("Dates " + dateGap + " day(s) apart");
  if (datesMateriallyApart) signals.push("Material date gap: " + dateGap + " days");
  if (recoveryDiffers) {
    signals.push(
      "Recovery details differ (" + reviewA.recoveryStage + " vs " + reviewB.recoveryStage + ")"
    );
  }
  if (!reviewA.stableSourceId && !reviewB.stableSourceId) {
    signals.push("No stable source ID on either record");
  }

  if (sameClinic && sameProcedure && strongContent && datesClose) {
    if (crossSource) {
      return {
        outcome: "HOLD_FOR_REVIEW",
        outcomeLabel: "HOLD FOR REVIEW",
        rationale:
          "A closely matching recovery story appears on two syndication surfaces for the same clinic and procedure. That is a possible cross-source collision. An editor must decide; the gate will not delete either story.",
        signals,
      };
    }
    return {
      outcome: "HOLD_FOR_REVIEW",
      outcomeLabel: "HOLD FOR REVIEW",
      rationale:
        "Clinic, procedure, and wording overlap strongly, and the dates are close. There is no stable source ID to prove these are the same record, so this stays in an editorial queue. Similarity is not treated as fraud.",
      signals,
    };
  }

  return {
    outcome: "KEEP_SEPARATE",
    outcomeLabel: "KEEP SEPARATE",
    rationale:
      "Clinic and procedure match, which is common in Gangnam coverage. The visit dates and recovery details describe different moments. Weak or context-only similarity is not enough to merge or suppress a patient story.",
    signals,
  };
}

function outcomeClass(outcome) {
  if (outcome === "AUTO_DUPLICATE") return "outcome--auto";
  if (outcome === "HOLD_FOR_REVIEW") return "outcome--hold";
  return "outcome--keep";
}

function renderReview(review) {
  const stable = review.stableSourceId
    ? escapeHtml(review.stableSourceId)
    : "None (feed row " + escapeHtml(review.feedRowId) + ")";

  return (
    '<article class="compare-col">' +
      '<p class="compare-label">' + escapeHtml(review.label) + "</p>" +
      '<dl>' +
        '<div class="field"><dt>Source</dt><dd>' + escapeHtml(review.source) + "</dd></div>" +
        '<div class="field"><dt>Stable source ID</dt><dd class="source-id">' + stable + "</dd></div>" +
        '<div class="field"><dt>Clinic</dt><dd>' +
          '<span class="clinic-ko" lang="ko">' + escapeHtml(review.clinicKo) + "</span>" +
          '<span class="clinic-en"> (' + escapeHtml(review.clinicEn) + ")</span>" +
        "</dd></div>" +
        '<div class="field"><dt>Procedure</dt><dd>' + escapeHtml(review.procedure) + "</dd></div>" +
        '<div class="field"><dt>Date</dt><dd><time datetime="' +
          escapeHtml(review.date) + '">' + escapeHtml(formatDate(review.date)) +
        "</time></dd></div>" +
        '<div class="field"><dt>Excerpt</dt><dd class="excerpt">“' +
          escapeHtml(review.excerpt) + "”</dd></div>" +
      "</dl>" +
    "</article>"
  );
}

function renderCard(pair, result, index) {
  const signals = result.signals
    .map((signal) => "<li>" + escapeHtml(signal) + "</li>")
    .join("");

  const article = document.createElement("article");
  article.className = "result-card" + (pair.synthetic ? " is-synthetic" : "");
  article.setAttribute("aria-labelledby", pair.id + "-title");
  article.innerHTML =
    '<header class="result-head">' +
      '<div>' +
        '<span class="outcome ' + outcomeClass(result.outcome) + '">' +
          escapeHtml(result.outcomeLabel) +
        "</span>" +
        '<h3 class="pair-title" id="' + pair.id + '-title">' + escapeHtml(pair.title) + "</h3>" +
      "</div>" +
      '<p class="pair-meta">Pair ' + (index + 1) + " of " + PAIRS.length + "</p>" +
    "</header>" +
    '<div class="compare">' +
      renderReview(pair.reviewA) +
      renderReview(pair.reviewB) +
    "</div>" +
    '<div class="card-foot">' +
      '<p class="signals-label">Matched signals</p>' +
      '<ul class="signals">' + signals + "</ul>" +
      '<div class="rationale">' +
        "<h3>Rationale</h3>" +
        "<p>" + escapeHtml(result.rationale) + "</p>" +
      "</div>" +
      '<p class="illustrative-tag">' + escapeHtml(pair.patternNote) + "</p>" +
    "</div>";
  return article;
}

function $(id) {
  return document.getElementById(id);
}

function setProgress(text) {
  $("progress").textContent = text;
}

function setSummary(counts) {
  document.querySelector('[data-summary="scanned"]').textContent = counts.scanned;
  document.querySelector('[data-summary="auto"]').textContent = counts.auto;
  document.querySelector('[data-summary="holds"]').textContent = counts.holds;
  document.querySelector('[data-summary="keep"]').textContent = counts.keep;
}

function resetSummary() {
  setSummary({ scanned: "—", auto: "—", holds: "—", keep: "—" });
}

function setSteps(activeIndex, done) {
  const items = $("scan-steps").querySelectorAll("li");
  items.forEach((item, index) => {
    item.classList.toggle("is-active", index === activeIndex && !done);
    item.classList.toggle("is-done", done || index < activeIndex);
  });
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function countOutcomes(classified) {
  return classified.reduce(
    (counts, item) => {
      counts.scanned += 1;
      if (item.result.outcome === "AUTO_DUPLICATE") counts.auto += 1;
      else if (item.result.outcome === "HOLD_FOR_REVIEW") counts.holds += 1;
      else counts.keep += 1;
      return counts;
    },
    { scanned: 0, auto: 0, holds: 0, keep: 0 }
  );
}

async function runCheck() {
  const runBtn = $("run-btn");
  const resetBtn = $("reset-btn");
  const results = $("results");
  const empty = $("empty-state");

  runBtn.disabled = true;
  resetBtn.hidden = true;
  results.replaceChildren();
  empty.classList.add("is-hidden");
  resetSummary();

  const classified = PAIRS.map((pair) => ({
    pair,
    result: classifyPair(pair.reviewA, pair.reviewB),
  }));

  if (reduceMotion()) {
    setProgress("Scanning four illustrative pairs…");
    classified.forEach((item, index) => {
      results.appendChild(renderCard(item.pair, item.result, index));
    });
    setSteps(PAIRS.length - 1, true);
  } else {
    for (let index = 0; index < classified.length; index += 1) {
      const item = classified[index];
      setSteps(index, false);
      setProgress("Scanning pair " + (index + 1) + " of 4 — " + item.pair.title);
      await delay(750);
      results.appendChild(renderCard(item.pair, item.result, index));
    }
    setSteps(PAIRS.length - 1, true);
  }

  const counts = countOutcomes(classified);
  setSummary(counts);
  setProgress(
    "Check complete. " +
      counts.auto + " auto-duplicate, " +
      counts.holds + " editorial holds, " +
      counts.keep + " keep separate."
  );
  resetBtn.hidden = false;
  resetBtn.focus();
}

function resetCheck() {
  $("run-btn").disabled = false;
  $("reset-btn").hidden = true;
  $("results").replaceChildren();
  $("empty-state").classList.remove("is-hidden");
  resetSummary();
  setSteps(-1, false);
  setProgress("Ready to scan four illustrative pairs.");
  $("run-btn").focus();
}

function init() {
  $("run-btn").addEventListener("click", runCheck);
  $("reset-btn").addEventListener("click", resetCheck);
}

if (typeof document !== "undefined") {
  init();
}
