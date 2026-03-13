Original prompt: 为科技馆触屏一体机做一个“答题 + AI 结合 + 互动性强”的项目 demo，用于给馆方演示。

## Current status

- The project has been moved toward a formal-version structure instead of a single-file demo.
- Frontend is now split into engine modules (`config`, `runtime`, `update`, `render`, `textState`) plus a separate `QuestionModal` overlay component.
- Core gameplay has shifted from falling-answer cards to popup AI questions that pause the boss fight until answered.
- Correct answers now unlock upgrades (weapon / shield / overdrive); wrong answers explain the reason before combat resumes.
- Backend now exposes `/api/ai/question` in addition to health / reaction / finale.
- Question pacing has been slowed down to one stage question every `15s`.
- Boss HP has been raised via a global multiplier so fights last long enough for the timed question flow.
- Ship crashes now trigger a revive question instead of immediate failure; answering lets the player relaunch.
- Weapon upgrades are now visually exposed through ship silhouette changes, stronger spread fire, and clearer HUD labeling (`MK-I` to `MK-IV`).

## Current TODO

- Tune formal gameplay pacing: boss HP gates, popup frequency, reward values, weapon scaling, and shield penalties.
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
