# Mahjong bot: brief for the coding agent

## Current state
- `newbot.ts`: easy / medium / hard decisions; `minFan` configurable, default 0.
- `newbotAdapter.ts`: engine adapter (tile codes, `View`, claims, scorer).
- `newbot.sim.ts`: seeded bot-only simulator.
- `botLevel` is a room setting on `GameState` (easy / medium / hard, default medium).
- All levels respect any `minFan` (0 to 8 or custom). Level only changes decision quality.
- Knitted hands are covered in `shanten`.
- `shanten` is cached.

## Tasks, in order
1. Connect the game engine and its real scorer. Do not duplicate scoring logic in the bot.
2. Add knitted hands to `shanten`, with tests.
3. Build a seeded bot-only simulator: same deals, rotated seats.
4. Plan toward `minFan` earlier (matters when it is 8), for medium and hard.
5. Improve hard one change at a time; keep a change only if simulations show a gain.
6. Measure speed per decision; cache `shanten` if too slow.

## Rules
- The bot reads only `View`. Never pass it the wall or other concealed hands.
- Keep `bun run src/lib/newbot.test.ts` passing and type-check in strict mode.
- Design original code; do not transcribe the analyzed binary.

## Report back
Changed files, test output, simulation results (games, win rate, average score, deal-in rate
per level, at minFan 0 and 8), decision time, and known limitations.