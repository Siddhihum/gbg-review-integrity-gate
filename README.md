# Gangnam Beauty Guide — Review Integrity Gate

Internal editorial QA prototype for syndicated medical reviews. It screens a small illustrative snapshot for **duplicate candidates** before publication. It does not decide that similar wording is fraud, and it does not delete patient stories.

Open `index.html` in a browser. There is no build step, package, or API.

## Problem

Review indexes in this market often show the same clinic and procedure many times. Syndication can also reprint a story across a clinic widget, a blog snippet, and a guide feed. A publication gate needs to catch **exact identity collisions** without treating ordinary similarity as proof of duplication.

## Conservative rules

`classifyPair` in `app.js` is a transparent rule function, not a model call.

1. **Exact stable source ID → auto-suppress.** Both records must carry the same durable origin ID. This is the only automatic action. The demo uses an explicitly synthetic control record (`SYN-CTRL-4419`).
2. **Strong similarity without stable identity → editorial hold.** Same clinic key, same procedure family, close dates, and high wording overlap can open a review task. If the sources differ, the hold is labelled as a possible cross-source collision.
3. **Weak or context-only similarity → keep separate.** Shared clinic or procedure is expected. Materially different dates and recovery details keep the stories apart.

Policy shown in the UI: *Semantic similarity can create a review task. It can never delete a patient story.*

Feed-row hashes are **not** treated as identity.

## Illustrative data

All four pairs are labelled fixtures inspired by publicly visible Gangnam Beauty Guide review patterns:

- Synthetic control (exact ID)
- 브라운성형외과 / Braun Plastic Surgery, rhinoplasty
- 나나성형외과 / NANA Plastic Surgery, nose surgery
- 팝성형외과 / POP Plastic Surgery, eyelid surgery

No displayed candidate is claimed to be an actual duplicate.

## Limitations

- Four hand-built pairs, not a live feed
- Token overlap, not meaning
- Clinic matching uses a demo `clinicKey`, not a real alias table
- No image, video, or author identity checks
- No persistence, permissions, or audit trail

## Production next steps

- **Source IDs:** require durable origin identifiers; never auto-suppress on feed hashes
- **Clinic alias table:** map Korean names, English names, and abbreviations to one clinic entity
- **Content / media fingerprints:** near-duplicate text and image hashes for candidate generation
- **Embeddings for candidate generation only:** retrieve likely pairs; never auto-delete on cosine similarity
- **Human review queue:** holds become editorial work items with keep / merge / suppress actions
- **Audit log:** who decided, on which signals, with the original records retained
