# CreativeOS — Phase 2 (Windows / PowerShell)

Phase 2 scope (agreed by starting Phase 2 after Phase 1 was confirmed):
Make every Phase 1 page functional with data saved on the device (localStorage).
No account, no cloud database, no backend — that would be a later phase.

What works now:
- Dashboard: live counts/progress from your real projects + events
- Projects: add, search, filter, change status, drag progress slider, delete — all saved
- Calendar: real month view (prev/next), dots for events + project due dates, add/delete events
- Analytics: live totals, average progress, projects-by-status — updates from Projects
- Settings: display name + workspace name save, Dark/Light/System theme buttons, reset to sample data

## Install on Windows (replace your Phase 1 folder)
IMPORTANT: your Phase 1 test data was in the browser, not the folder, so replacing the folder is safe.
But the Phase 1 dev server must be stopped first (Ctrl+C in its PowerShell window).

```powershell
cd $HOME\Downloads
Expand-Archive .\creativeos-phase2.zip -DestinationPath $HOME\Desktop -Force
cd $HOME\Desktop\creativeos
npm.cmd install
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```
Open http://localhost:3000 in Chrome.

## Test checklist
1. Projects: add a project, drag its progress to 50%, refresh the page — it is still there.
2. Dashboard: counts changed to match.
3. Calendar: add an event, see its dot + list entry.
4. Analytics: totals match your projects.
5. Settings: change display name, Save, refresh — still saved. Try Light theme, then Dark.
