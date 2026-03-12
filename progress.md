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

## Notes

- Frontend dev port is `6500`.
- Backend AI proxy port is `8787`.
- Current server already supports OpenAI-compatible endpoints, including Qwen-compatible mode.
- The current session explicitly does not want Playwright/browser-download work. Keep the skill's canvas/state-hook guidance, but skip the automated test loop unless the user asks again.
- Verified locally: `npm run build`, `npm run lint`, and `node --check server/index.js` pass after the formal-version refactor.
