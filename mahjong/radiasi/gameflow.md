# Start, Deal, & Round Rotation Specification

Implement and fix the game-start, wall-break, dealing, flower-replacement, and round/dealer rotation rules according to standard MCR specifications.

## 1. Initial Dealer Determination (Hand 1 / East Wind)
- All 4 players (seats `0, 1, 2, 3`) roll 2 dice at the start of the match. Host is assigned as the player 0, then assign random.
- The highest roll becomes East (Dealer) for Hand 1.
- On a tie for the highest roll, re-roll only among the tied players until a single winner is determined.
- Derive each player's seat wind counter-clockwise (CCW) from `dealerSeat`:
  - `offset = (seat - dealerSeat + 4) % 4`
  - `0` = East, `1` = South, `2` = West, `3` = North.

## 2. Wall Selection & Wall Break
- Using `totalDice` (sum of the 2 dice), map `totalDice % 4` relative to `dealerSeat` to select the wall:
  - `1, 5, 9, 13` -> Dealer / East wall
  - `2, 6, 10, 14` -> South wall
  - `3, 7, 11, 15` -> West wall
  - `4, 8, 12, 16` -> North wall
- On the selected wall, count `d = totalDice` stacks/columns (2 tiles tall each) inward and break at that point. Do NOT apply modulo `% 4` again to the stack count. --> since this is digital version, i only use one layer, so rendered tile means two stacked tiles. so just remove 2,2,2,1.
- Normal deal and draw direction: counter-clockwise (CCW: East -> South -> West -> North).
- Replacement / dead-wall draws: pull from the opposite end/side from normal draws (maintain separate `frontIndex` and `backIndex` / `replacementIndex` pointers in state).
- Since this is digital version and i only render one closed tile, add state if the draw is even then remove the tile if not then it stay rendered.

## 3. Dealing Tiles
- Rounds 1-3: deal 4 tiles per player in CCW order (`4-4-4-4` x 3 = 12 tiles each). So the player hand is added per 4 tiles, including flower tiles.
- Round 4: deal 1 tile per player in CCW order (`1-1-1-1` = 13 tiles each). So the player hand is added the final tiles, including flower tiles.
- Dealer extra draw: Dealer draws 1 additional tile (14 tiles for Dealer, 13 for non-dealers). So the dealer hand is added the final tiles, including flower tiles.
- Auto-sort may run after it completed the 13 or 14 tile in hand.

## 4. Flower Tiles & Replacement Draws (Before First Discard)
- Process in strict CCW order starting from Dealer (East -> South -> West -> North).
- For each player `p`:
  - Move all flower tiles (`isFlower(t)`) from `p`'s hand to `p`'s exposed flower area.
  - Draw replacement tiles equal to the number of revealed flowers.
  - Loop if any newly drawn replacement tile is also a flower, until `p` holds no flower tiles.
- Only after all 4 players finish flower replacement does Dealer take the first discard to enter normal play.

## 5. Dealer & Round (Prevailing Wind) Rotation
- Rotate `dealerSeat` **every hand**, NOT every 4 hands.
- Prevalent (round) wind rotates every 4 hands (1 full 4-seat cycle).
- Match structure (16 hands total):
  - Hands 1-4: East prevailing wind (`dealerSeat` rotates `0 -> 1 -> 2 -> 3`)
  - Hands 5-8: South prevailing wind (`dealerSeat` rotates `0 -> 1 -> 2 -> 3`)
  - Hands 9-12: West prevailing wind (`dealerSeat` rotates `0 -> 1 -> 2 -> 3`)
  - Hands 13-16: North prevailing wind (`dealerSeat` rotates `0 -> 1 -> 2 -> 3`)
- After Hand 16 (North wind completes), end the match and compute final standings.
- On a drawn/wall-exhausted hand (no winner), still advance rotation to the next hand under standard MCR.
- This can be on settings whether the game want to start 1 round only, 4 round (1 cycle) or 16 round (4 seat cycle)

## 6. State Machine Fixes Required in `room.ts`
- In `nextGame()`:
  - Advance `dealerSeat = (dealerSeat + 1) % 4`.
  - Increment `handInMatch` (0-indexed) and set `prevailingWind = Math.floor(handInMatch / 4) % 4`.
  - Remove the bug where dealer only rotates when `nextGameInRound % ROUNDS_PER_WIND === 0` (`ROUNDS_PER_WIND = 4`), which kept seat 0 as dealer for games 1-4 and only switched to South at game 5.
- In `startGame()`:
  - Set `turnSeat = dealerSeat`.
  - Recompute `seatWind` for all seats from `dealerSeat`.
- Add unit/integration tests verifying:
  - Hand 1-4 all have distinct dealers while keeping `prevailingWind = East`.
  - Hand 5 switches `prevailingWind` to `South` without pinning `dealerSeat` to 0.
  - Wall-break index uses `totalDice` stacks on the `% 4`-selected wall.
  - Chained flower replacement draws resolve in CCW order before Dealer's first discard.





-- updated/answered
## 1. Ready Gate & Seat Assignment
- **Start / Ready flow:** Require a Start/Ready confirmation for **all human players** both at match start and before each subsequent round/hand.
- **Seat assignment:**
  - Host is always **seat `0`** (bottom / East in Hand 1).
  - Remaining human players and bots fill available seats (`1, 2, 3`) with randomized order among non-host seats (keep seats fixed for the match).
- **Seat wind:** Derive `seatWind` from `dealerSeat` (`(seat - dealerSeat + 4) % 4`) and also expose/store it on `PlayerState` (or snapshot) so UI/replay rendering doesn't have to reconstruct historical winds.

## 2. Dice Roll & Sprite Animation
- **Roll order:** Automatic RNG roll in sequence: **Host -> other human players -> bots** (randomize order within multi-human or multi-bot groups if needed).
- **Tie-break:** Auto re-roll only among tied players until a single highest roller wins `dealerSeat` for Hand 1.
- **Assets:** Inspect the original game folder for `dice.png` (horizontal strip) and `dice_npc0_*.png` / `dice_npc1_*.png` / `dice_npc2_*.png`. Crop/frame from the sprite sheet (or use the pre-split PNGs if already extracted) for the roll animation.
- **Wall-break indicator:** Render the 4-wall dice-modulo legend around the `"wall"` label (example for `dice = 8`, `dealerSeat = 0`):
  ```text
        3, 7
  *4, 8* wall  2, 6
        1, 5
  ```
  Highlight/bold the broken side (`*4, 8*` in this example).

## 3. Wall Indexing, Single-Layer Rendering & Dealing
- **Agent sanity-check required (do not hardcode tile numbers):** Each wall side has 18 stacks (36 tiles), and dealing `4x4x3 + 4x1 + 1 = 53` tiles spans ~27 stacks. Derive `frontIndex` and `replacementIndex` from the actual wall array/ring buffer rather than hardcoded `17`/`18` assumptions, and verify the exact break offset for `dice = 8` on the North wall.
- **Single-layer digital wall visual:**
  - Each rendered wall slot represents **2 stacked tiles** (top + bottom).
  - Track per-stack remaining count (`2 -> 1 -> 0`) or `remainingInStack` rather than global draw parity so normal draws and replacement/Kong draws cannot desync.
- **Deal & auto-sort:**
  - Deal in CCW order: `4-4-4-4` x 3 (12 each), `1-1-1-1` (13 each), then Dealer `+1` (14). Include flowers during dealing.
  - Trigger **auto-sort animation (`0.5s`)** only after each player reaches their initial 13/14 tiles.

## 4. Flower Pass & Replacement Draws
- After the initial deal + `0.5s` sort, run a strict **CCW flower pass** starting from Dealer (`East -> South -> West -> North`).
- Move revealed flowers to the player's flower tray and draw replacement tiles from the dead-wall/replacement pointer; loop if a replacement tile is also a flower.
- **Agent check on dead-wall consumption:** Ensure replacement/flower draws decrement the replacement end cleanly and keep the rendered stack state in sync with remaining wall tiles before Dealer's first discard.

## 5. Round / Dealer Rotation & Match Length
- **Lobby setting:** Add **Match Length** alongside bot and minimum fan settings: `1`, `4`, or `16` hands (default `16`).
- **Between hands (`1`, `4`, `16`):** Reset table/concealed state (`an-gang`/closed), require Ready from all humans again, re-roll dice for the new hand, and advance `dealerSeat` CCW (previously South/right becomes the new dealer).
- **Explicit decision to confirm (rule conflict):**
  - Your earlier doc rotates `dealerSeat` every hand even on a dealer win, whereas standard MCR keeps dealer on win (and your note mentions previously South/right becoming dealer). Have the agent make this a single explicit rule helper (`rotateDealerOnWin: boolean`) and confirm which default you want before locking tests.

## 6. State Model & Scoring Modal History
- **Clarification on `gameInRound` vs `handInMatch`:** Don't just blindly rename—keep/record **both** dimensions clearly in match history/state:
  - `prevailingWind` (East / South / West / North)
  - `handInMatch` / `roundNumber` (1..N within the match)
  - `gameInRound` (index within the current wind/cycle, if still used)
  - Store per-hand `RoundScoreRecord` entries (hand index, prevailing wind, dealerSeat, winner/draw, fan breakdown, total) and remove any truly unused legacy `round` field only after migrating readers.
- **Scoring modal:** Support viewing **(a) the current hand**, **(b) a dropdown/picker for previous hands**, and **(c) the full match cumulative total**.

## 7. Tests (`bun`)
- Add `gameflow.test.ts` runnable via `bun test` (without breaking existing standalone tests).
- Cover: seat assignment & `seatWind`, dice tie re-roll, wall-break & replacement pointer separation, `0.5s`/deal counts, CCW flower loops, multi-hand (`1`/`4`/`16`) rotation, and per-hand + match score aggregation.

## 8. Local Simulation Page (Pre-Prod)
- Build a local-only debug/simulation route (e.g., `/dev/mahjong-sim` or gated behind dev flag, excluded from prod nav/commits until verified) with:
  - Controls for `matchLength` (`1 | 4 | 16`), seed/manual `dice`, `dealerSeat`, and forced flower hands.
  - Step-by-step playback (`Step Deal`, `Step Flowers`, `Force Win/Draw`, `Next Hand`) + live wall `frontIndex` / `replacementIndex` readout.
  - Preview of the Scoring Modal across current hand, prior hands, and match total.





# Recap: Agent Questions & Decisions Needed (`gameflow.md`)

1. **Host Seat vs. Dice Dealer**
   - *Context:* Host stays at seat `0` (bottom), but highest dice roll selects East for Hand 1.
   - Keep seat `0` fixed for the UI layout.
   - Assign `dealerSeat` from the highest dice roll for Hand 1.

2. **New Hand Dice Role**
   - *Context:* Dice re-roll occurs on new hands after advancing `dealerSeat` counter-clockwise.
   - Use the dice roll to select the wall-break position only on Hand 2 and later.
   - Do not overwrite `dealerSeat` with the dice roll.

3. **Dealer Rotation on Win**
   - *Context:* Standard MCR keeps the dealer on a win, while earlier notes rotated every hand.
   - Expose `rotateDealerOnWin` in the match configuration.
   - Set a single default value and verify it in tests.

4. **Match Length**
   - *Context:* Configurable match length controls when the match ends.
   - Set match length to the maximum number of completed hands (win or wall-exhausted draw).
   - End the match after 1, 4, or 16 hands according to the selected setting.

5. **Replacement Draws and Kongs**
   - *Context:* Replacement draws must stay synchronized with remaining wall tiles.
   - Draw replacement tiles from the back of the wall while tiles remain. Do not use a hard lock cap.
   - Apply replacement draws to all legal Kong declarations (concealed, added, claimed) and flower reveals.
   - Do not grant a replacement draw if an opponent wins by Robbing the Kong.

6. **Wall Stack Numbering**
   - *Context:* Each of the 4 wall sides has 18 stacks (72 stacks total).
   - Map each seat to a wall side in counter-clockwise order: 0 -> BOTTOM, 1 -> RIGHT, 2 -> TOP, 3 -> LEFT.
   - Compute dealerSide = seatToSide[dealerSeat].
   - Compute breakSide = sideAtOffsetCCW(dealerSide, (totalDice - 1) % 4) (so 1,5,9,13 = dealer side, 2,6,10,14 = next CCW side, and so on).
   - Define the local stack order on each side from its counter-clockwise entry edge to its exit edge:
      BOTTOM: left to right (0..17).
      RIGHT: bottom to top (0..17).
      TOP: right to left (0..17).
      LEFT: top to bottom (0..17).
   - Build the 72-stack ring in counter-clockwise order starting at breakSide and its break offset d = totalDice (clamped or wrapped across the ring).
   - Map every ring slot back to (side, localStackIndex) via a lookup table so frontIndex and replacementIndex stay valid for any dealerSeat and any breakSide.
   - Keep front draws and replacement back draws on the same cyclic ring.

7. **Ready Gate, Disconnects, and Kick Action**
   - *Context:* Lobby and in-match readiness must handle human players and disconnects safely.
   - Start the hand automatically when all required players are ready. Do not require a separate Host Start click.
   - Keep the current match state and seat slot on player disconnect. Do not auto-replace with a bot or abort the room.
   - Inspect the existing kick control and document its actor rule, post-kick seat state, and allowed phase (lobby vs. active hand).

8. **Auto-Sort Timing**
   - *Context:* Hand sorting runs for `0.5s` after initial dealing.
   - Trigger auto-sort after the full initial deal completes to avoid overlapping animations.

9. **UI Scope vs. Engine First**
   - *Context:* Delivery order for state logic and visual assets.
   - Implement and test the state machine and scoring engine first.
   - Wire wall and dice sprite animations after core tests pass.

10. **Local Simulation Page (`/dev/mahjong-sim`)**
    - *Context:* Pre-production verification UI.
    - Gate the simulation page behind a dev flag.
    - Complete `gameflow.test.ts` first, then include or defer the page per release scope.

11. **State Fields and `seatWind`**
    - *Context:* Match tracking across hands and winds.
    - Add `handInMatch` alongside `prevailingWind` and keep `gameInRound` until callers migrate.
    - Store derived `seatWind` on `PlayerState` and recompute it on every `startGame()`.

12. **Scoring Modal History**
    - *Context:* Post-hand and match-level score inspection.
    - Persist `RoundScoreRecord[]` per hand in match state.
    - Support viewing the current hand, previous hands, and the full match total.
