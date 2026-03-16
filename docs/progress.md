Original prompt: 为科技馆触屏一体机做一个“答题 + AI 结合 + 互动性强”的项目 demo，用于给馆方演示。

## Current status

- The project has been moved toward a formal-version structure instead of a single-file demo.
- Frontend is now split into engine modules (`config`, `runtime`, `update`, `render`, `textState`) plus a separate `QuestionModal` overlay component.
- Core gameplay has shifted from falling-answer cards to popup AI questions that pause the boss fight until answered.
- Correct answers now unlock upgrades (weapon / shield / overdrive); wrong answers explain the reason before combat resumes.
- Backend now exposes `/api/ai/question` in addition to health / reaction / finale.
- Question pacing is now driven by Boss HP checkpoints instead of a fixed timer.
- Boss HP has been raised via a global multiplier so fights last long enough for the timed question flow.
- Ship crashes now trigger a revive question instead of immediate failure; answering lets the player relaunch.
- Weapon upgrades are now visually exposed through ship silhouette changes, stronger spread fire, and clearer HUD labeling (`MK-I` to `MK-IV`).

## Current TODO

- Continue tuning the new HP-checkpoint question rhythm, reward odds, and per-boss time-to-kill after live kiosk playtests.
- Replace the browser TTS stopgap with a more controlled exhibition voice pipeline if the kiosk needs consistent voice output.
- Review typography and asset sourcing for offline deployment; `src/index.css` still uses Google Fonts.
- Consider separating stage content seeds from fallback question data if the museum later needs curated theme packs.
- Consider removing the now-unused `/api/ai/question-batch` path if the project fully commits to admin-curated question banks.

## Notes

- Frontend dev port is `6500`.
- Backend AI proxy port is `8787`.
- Current server already supports OpenAI-compatible endpoints, including Qwen-compatible mode.
- The current session explicitly does not want Playwright/browser-download work. Keep the skill's canvas/state-hook guidance, but skip the automated test loop unless the user asks again.
- Verified locally: `npm run build`, `npm run lint`, `python -m compileall backend_py`, and FastAPI health checks pass after the backend migration.
- Admin can now generate questions with AI and save them directly into SQLite; duplicate prompts/content are skipped server-side.
- Game startup no longer batch-generates questions from AI. It now loads configured question banks from backend bootstrap and consumes them during play.
- Admin UI and question modal visible strings were localized to Chinese for stage labels, reward labels, language labels, source badges, status badges, and loading copy.
- Re-verified after the localization pass: `npm run build` and `npm run lint` both pass. Playwright remains intentionally skipped for this session.
- Game question selection is now randomized per stage: the stage-specific pool is shuffled into a deck, consumed without immediate repeats, and reshuffled only after that deck is exhausted.
- Re-verified after the randomization change: `npm run build` and `npm run lint` both pass.
- Menu/start, stage-clear, and restart CTA rendering was refactored to use centered shared button drawing. Stage clear now has an explicit next-stage button with matching hitbox instead of the old "click anywhere" behavior.
- Boss silhouettes were redesigned from abstract circular forms toward clearer aircraft / carrier-like hulls so the enemies read more like machines instead of wheels.
- Re-verified after the button and boss visual pass: `npm run build`, `npm run lint`, and `python -m compileall backend_py` all pass.
- Boss propulsion polish continued in src/game/rendering/combat.ts: stage-specific thruster trails were added so the interceptor, bomber, and carrier silhouettes read more like flying machines in motion.
- Re-verified after the propulsion visual pass: 
pm run build, 
pm run lint, and python -m compileall backend_py all pass.
- Boss attack design was reworked around clearer archetypes instead of one pattern per stage: stage 1 now cycles through lock-on, scissors, and drop-line attacks; stage 2 through fan pressure, column denial, and barrage sweeps; stage 3 through grid walls, pincer traps, and array volleys.
- Telegraphs now match those archetypes more closely, including warning columns for denial patterns and distinct line previews for precision / pincer attacks.
- Re-verified after the boss behavior pass: `npm run build`, `npm run lint`, and `python -m compileall backend_py` all pass.
- Gameplay polish pass focused on stronger game feel rather than new systems: added stage intro grace/countdown, richer HUD status, low-HP danger vignette, overdrive frame glow, and more informative stage-clear summaries.
- Player weapon progression was retuned so damage/cadence scale upward more naturally with upgrades instead of feeling flat after the first reward.
- Re-verified after the gameplay polish pass: 
pm run build, 
pm run lint, and python -m compileall backend_py all pass.

- Gameplay director was rebuilt around Boss HP checkpoints (`10% / 20% / 30% / 50%` cumulative damage) instead of timed question interrupts; knowledge gates now open only after the battlefield enters a safer window.
- Stage questions are now pulled from the full global pool instead of stage-tagged sub-pools, and the reward shown in the modal is assigned by runtime rather than bound to the stored question.
- Stage question failure flow now uses two attempts: the first mistake allows one retry, the second mistake spends the gate and continues combat without granting the queued upgrade.
- Touch-only cleanup removed the temporary dash/graze layer from active gameplay; combat focus is back on movement, question timing, firepower upgrades, shield recovery, and the 10-second overdrive burst.
- Firepower progression now only improves cadence, later bosses received a much wider HP spread, and overdrive presentation was strengthened with a dedicated screen-wide effect.
- Re-verified after the HP-gate/reward-system refactor: `npm run lint`, `npm run build`, and `python -m compileall backend_py` all pass. Playwright remains intentionally skipped for this session.
- The previous note about skipping Playwright is no longer current for this thread; the user explicitly requested the develop-web-game test loop.
- Found and fixed a Boss HP gate bug: when damage crossed a question threshold before the scene was considered safe, the runtime pinned HP to the gate floor and silently discarded excess damage. The runtime now stores overflow damage and reapplies it after the question resolves.
- Battle HUD was reduced to a compact top layout (stage/score, boss/threat, player status) and backend-loading messages are no longer shown as large battle-time banners.
- Playwright skill loop was exercised against the live dev server using the provided client script. Verified artifacts:
  - `output/web-game/gate-1/shot-0.png` and `state-0.json` show the first knowledge gate opening at 297 / 330 HP (exactly 90%).
  - `output/web-game/battle-hud-3/shot-0.png` shows the simplified combat HUD during active battle.
- Added a dev-only `window.__game_test_api` hook so Playwright can inspect runtime/modal state directly without shipping a production-only control surface.
- Question state rendering was cleaned up: battle HUD now only renders during active combat, the question overlay is reduced to a dim background plus a small loading pill, and the stage-clear/game-over layers no longer stack with combat HUD.
- Automated state tests in `output/web-game/system-check/summary.json` verified the two-strike stage-question flow: the first wrong answer retries, the second wrong answer consumes the gate without granting reward, and combat resumes with the next threshold armed.
- Automated transition tests in `output/web-game/stage-intro-check-3/` verified stage-clear to stage-2 progression after the latest HUD cleanup. The first pass revealed a new bug where the player auto-fired during stage intro and damaged the Boss before countdown end; this is now fixed by suppressing firing during intro/redeploy calm windows.
- `render_game_to_text` now clamps the reported knowledge-gate index to the stage maximum; verified in `output/web-game/stage-clear-textstate/state.json`, which now reports `index: 4` instead of the previous impossible `5` on stage-clear.
- Re-verified after the intro-fire and UI cleanup pass: `npm run lint`, `npm run build`, the skill Playwright client (`output/web-game/post-ui-check-3`), and the custom stage intro regression capture all pass with no console errors.
- Stage-question gating no longer waits for a projectile-safe window. It now opens as soon as the Boss crosses a knowledge-gate HP floor, while still avoiding stage-intro / redeploy transitions. Verified in `output/web-game/bugfix-check-2/summary.json`, where a live `sentinel-lock` telegraph still transitions straight into `mode: "question"` at 297 / 330 HP.
- Battle touch controls were tightened to long-press only. A tap no longer moves the ship, while a held press still retargets correctly; verified by Playwright in `output/web-game/bugfix-check-2/summary.json` (`playerAfterTap` stayed `800`, `playerAfterHold` moved to `1376`).
- Boss attacks now spawn active hazard zones (`beam` / `column`) in addition to bullet projectiles, and those hazards carry real collision/damage. Verified in `output/web-game/bugfix-check-2/boss-hazard.png` and `summary.json`, where the Titan array pattern produced three live column hazards and dropped player HP from 3 to 1 on contact.
- Hazard pressure was then tuned back down after live feedback: several secondary beam hazards were removed, remaining hazard widths/durations were shortened, damage was reduced to `1`, and Boss attack cooldowns were lengthened per stage.
- Post-tuning verification in `output/web-game/hazard-tuning-check/summary.json` shows Titan array still produces three visible hazard columns but now only reduces HP from 3 to 2 on contact instead of collapsing the player immediately; no console errors were introduced.
- Stage-1 `sentinel-lock` was previously unfair because both the preview lines and the fired beam were using the player's live position, which created effective perfect tracking. It has been converted to a snapshot lock: the Boss now records a target point when telegraphing begins, previews that fixed point, then fires at that stored coordinate.
- The same lock attack also received a longer telegraph (`720ms` normal / `560ms` enraged) and a shorter beam lifetime (`120ms`) so touch players have a real dodge window.
- Verified in `output/web-game/lock-fix-check-2/summary.json`: with the lock point fixed at x=800 and the player moved to x=1260 before the shot resolves, player HP stays at 3 and only the old locked coordinate is attacked.
- Overdrive DPS was reduced by cutting the volley from 4 shots to 2, lowering overdrive shot damage from `7` to `4`, slowing the overdrive cadence from `82ms` to `124ms`, and trimming projectile speed/radius slightly so it still feels distinct without vaporizing bosses.
- Verified in `output/web-game/overdrive-tuning-check/summary.json`: with overdrive forced active against a fresh stage-1 boss, boss HP drops from `330` to `298` after 1 second (32 damage) instead of collapsing instantly. `npm run lint`, `npm run build`, and the skill Playwright client (`output/web-game/overdrive-client-check`) all pass after the change.
- Gameplay voice playback is now fully muted on the game side for the kiosk build: managed TTS is configured as `null` during bootstrap, and `speakText()` is a no-op so answer explanations/finale summaries no longer trigger browser speech.
- Question results now enforce a 3-second explanation lock regardless of correct/wrong outcome. The modal shows a dedicated explanation card, a visible progress bar, and a disabled continue CTA until the lock expires.
- Reward direction was tightened after live feedback that shield/overdrive were crowding out firepower upgrades. Standard rewards now bias harder toward `weapon`, recover the weapon flow if the player missed an early weapon gate, and still keep `overdrive` in the third slot.
- Non-bullet Boss skills were visually upgraded: live beam/column hazards now emit pulses on spawn and render with brighter endpoints, scanning bars, and clearer source/impact markers so they read as active skills instead of plain lines.
- Automated validation was re-enabled for this thread. `output/web-game/reward-explainer-check-2/summary.json` confirms:
  - reward sequence across one stage is `weapon -> weapon -> overdrive -> weapon`
  - the result CTA stays locked immediately and after 1 second, then unlocks after 3 seconds
  - speech invocation count stayed at `0`
  - weapon level rose `1 -> 2 -> 3 -> 3 -> 4`
- Visual artifacts for this pass:
  - `output/web-game/reward-explainer-check-2/question-explainer-locked.png` shows the upgraded explanation card with the corrected `3s` countdown
  - `output/web-game/reward-explainer-check-2/boss-hazard-visuals.png` shows the strengthened beam/column hazard rendering
  - `output/web-game/explanation-hazard-client-2/state-0.json` is the latest required skill-client capture after the final patch
- A follow-up combat polish pass focused on readability rather than new mechanics:
  - the top HUD was compacted again, with shorter battle-state copy (`下次门限`, `状态 长按移动`) and a dedicated pending-reward chip in the boss panel instead of extra full-width text
  - the bottom combat message bar was narrowed so it stops competing with the player ship
  - the transient stage/reward banner was reduced into a thinner status strip to avoid covering the boss silhouette
  - the overdrive full-screen overlay was softened by cutting glow alpha, reducing frame thickness, and spacing scanlines farther apart
- `render_game_to_text` now also reports `bossHazards` plus a small `buffs` block (`overdriveActive`, `overdriveMs`, `pendingReward`) so automated checks can reason about active hazard skills and buff windows without scraping the canvas.
- Verified after the HUD/overlay polish pass:
  - `npm run lint`
  - `npm run build`
  - the skill Playwright client capture in `output/web-game/hud-polish-client-2/shot-0.png`
  - the corresponding text-state snapshot in `output/web-game/hud-polish-client-2/state-0.json`
