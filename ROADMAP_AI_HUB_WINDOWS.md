# AI Hub — external engines in the Studio (owner-only)

The Studio's local engines (AnimateDiff, Wan 2.1) run automatically
on the owner's PC. The **AI Hub** adds the big hosted AIs — Muse,
Gemini, ChatGPT — as *request* engines, because subscriptions work
inside their own apps, not inside websites:

- A consumer subscription (e.g. Gemini Pro) unlocks that company's
  app. It is not API access; a website cannot call it. API keys are
  a separate, per-use paid product.
- Muse's media generation lives in Muse chat — there is no key
  or endpoint a website could install.
- Claude (Anthropic) generates no images or videos at all, so it
  is not an engine here; the Hub's "ChatGPT" means Sora in the
  ChatGPT app.

## How a Hub job flows

1. In the Studio, pick an AI Hub engine (visible **only** to the
   owner's own sign-in — invited members never see these options)
   and queue the request with a prompt.
2. Generate the result where it lives:
   - **Muse** — ask in Muse chat; Muse sends the file back.
   - **Gemini** — generate in the Gemini app (Veo). Use the Google
     account that holds the Pro subscription:
     **vincenzo171217@gmail.com**.
   - **ChatGPT** — generate in the ChatGPT app (Sora).
3. Back in the Studio queue, press **Attach result file** on the
   job and pick the downloaded file. It uploads to the same cloud
   gallery as local generations, the job flips to *succeeded*, and
   the asset is labelled with its engine.
4. **Cancel** on a queued Hub job abandons the request.

## Rules that keep this safe

- The local worker **never claims Hub jobs** (`params.engine` in
  `muse` / `gemini` / `chatgpt`); it scans past them, so a waiting
  Hub request cannot block local jobs queued behind it.
- Hub jobs live in the owner's own account space (row-level
  security) — project invites share projects, never the Hub.
- Nothing about the site becomes public: sign-in is still
  required for everything.

## Team mode (next)

The Hub is the socket the external AIs plug into. Team jobs —
one task flowing through several AIs, each doing the stage it is
best at (script -> stills -> motion -> polish -> voice ->
assembly) — build on top of it.
