# CreativeOS — Phase 1 ONLY (Windows / PowerShell)

Phase 1 = foundation only: Next.js + TypeScript + Tailwind + shadcn/ui, responsive dark-mode dashboard, functional navigation.
Phase 2 is NOT started.

## 1) Inspect your Windows environment — run in PowerShell
```powershell
$PSVersionTable.PSVersion
node -v
npm -v
npx -v
git --version
code --version
```
You need: Node 20+ (this build was tested on Node 24.22.1 / npm 10.9.4), Git, VS Code.
If Node is missing: install LTS from https://nodejs.org , close/reopen PowerShell, re-run the checks.

## 2) Create the project (skip if you are using the ZIP I sent)
```powershell
cd $HOME\Desktop
npx create-next-app@latest creativeos --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
cd creativeos
npx shadcn@latest init -d
npx shadcn@latest add card badge button separator avatar progress --yes
npm install lucide-react next-themes
```

## 3) If using the ZIP I sent
```powershell
cd $HOME\Downloads
Expand-Archive .\creativeos-phase1.zip -DestinationPath $HOME\Desktop -Force
cd $HOME\Desktop\creativeos
npm install
```

## 4) Run + test
```powershell
npm run lint
npm run build
npm run dev
# Open http://localhost:3000
# Test: Dashboard / Projects / Calendar / Analytics / Settings in the sidebar,
# mobile-width menu, and the sun/moon toggle in the top bar.
# Production test:
# Ctrl+C, then:
npm run build
npm run start
# Open http://localhost:3000 again
```

Expected build routes: /  /projects  /calendar  /analytics  /settings — all Static, build succeeds, lint clean.
