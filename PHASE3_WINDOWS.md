# CreativeOS — Phase 3 on Windows (Git + GitHub + Vercel)

Phase 3 had no code changes (only the README), so there was no ZIP to
unzip — that's why this file wasn't in the repo until it was added for
completeness. Everything below is what was actually done on
2026-11-30, in order.

## 1. Git

Git was already installed, but its folder was missing from PATH
(`git` was "not recognized"). Fixed by adding the Git `cmd` folder to
the session + User PATH. Verified:

```
git --version   ->  git version 2.56.1.windows.1
```

Git identity (set once, globally):

```
git config --global user.name "Rafe Ajaz"
git config --global user.email rafe0001@users.noreply.github.com
```

Note: on this PC always use `npm.cmd` / `npx.cmd` in PowerShell —
plain `npm` / `npx` are blocked by the execution policy.

## 2. GitHub backup

- Repo created on github.com: **rafe0001/creativeos** (Public)
- First push from `Desktop\creativeos`:

```
git add .
git commit -m "CreativeOS - Phase 1 and 2 functional workspace"
git push
```

Root commit `35db8ca`, 42 files.

## 3. Vercel live deploy

- Signed up at vercel.com (Hobby / free plan), imported the
  `rafe0001/creativeos` repo with the default Next.js settings, Deploy.
- Live at **https://creativeos-topaz.vercel.app**
- Auto-deploy verified: pushing the README commit `2fe122d` triggered
  a new Production deployment automatically (Ready in ~15s) — every
  `git push` to `main` now redeploys the live site.

Phase 3 complete: Git PATH fix + GitHub backup + Vercel live deploy +
auto-deploy, all verified 2026-11-30.
