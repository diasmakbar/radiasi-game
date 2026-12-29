# Mahjong Start, Deal, and Round Rotation Plan

## Scope
Implement and test game-start, dice/dealer selection, wall ring, dealing, flower replacement, Kong replacement, ready gate, kick guards, dealer/prevailing-wind rotation, match length, and score history.

## Locked Decisions
- Host is always seat `0`. Seats `1..3` randomize for other humans and bots. Seats fixed for match.
- Hand 1 dealer comes from highest 2-dice roll. Ties re-roll only tied players.
- Hand 2+ dealer advances CCW per rotation rule. Dice select wall-break only.
- `rotateDealerOnWin` default `false`. Dealer keeps seat on dealer win. Non-dealer win and wall-exhausted draw advance dealer CCW.
- Match length is `1`, `4`, or `16` completed hands. Prevailing wind rotates every 4 hands. Match length 4 is 4 hands under East.
- Wall is 4 sides x 18 stacks x 2 tiles. Seat-to-side: `0 BOTTOM`, `1 RIGHT`, `2 TOP`, `3 LEFT`.
- Local stack order: BOTTOM left-to-right, RIGHT bottom-to-top, TOP right-to-left, LEFT top-to-bottom.
- `breakSide = sideAtOffsetCCW(dealerSide, (totalDice - 1) % 4)`.
- Build 72-stack CCW ring from `breakSide` at offset `d = totalDice`.
- Front draws move CCW from break point. Replacement draws pull from ring back. No fixed dead-wall cap.
- Track `remainingInStack` (`2 -> 1 -> 0`) so normal and replacement draws stay synced.
- Deal CCW: `4-4-4-4` x 3, `1-1-1-1`, dealer `+1`. Include flowers.
- Auto-sort after full deal completes.
- Flower pass: strict CCW from dealer after sort. Move flowers to tray, draw replacements from back pointer, loop.
- Kongs: concealed, added, and claimed get replacement draws. No replacement if opponent wins by Robbing the Kong.
- Ready gate: all connected humans ready; bots auto-ready; auto-start. Disconnected human blocks start. No bot replacement on disconnect.
- Kick: any human starts vote; all non-target humans must agree; target becomes bot; seat stays; allowed in lobby and active hand; add self-kick and double-vote guards.
- State adds `handInMatch`, `matchLength`, `rotateDealerOnWin`, `seatWind` on `PlayerState`, wall ring state, dice state, ready state, `RoundScoreRecord[]`.
- `RoundScoreRecord` stores all 4 score deltas, cumulative totals, winner fan breakdown, and total.
- Scoring modal shows current hand, previous hands, and match total.
- Engine and tests first. Wall/dice animations after tests. `/dev/mahjong-sim` deferred.

## Files
- `mahjong/radiasi/src/lib/types.ts`
- `mahjong/radiasi/src/lib/room.ts`
- `mahjong/radiasi/src/pages/Lobby.tsx`
- `mahjong/radiasi/src/pages/Room.tsx`
- `mahjong/radiasi/src/lib/gameflow.test.ts`

## Key Changes
1. Extend `GameState` and `PlayerState` with match, wall ring, dice, ready, and history fields.
2. Add pure wall/ring and dice helpers in `room.ts` or a new `gameflow.ts`.
3. Rework `startGame()` for seat setup, dice dealer, ring build, structured deal, sort, and CCW flower pass.
4. Replace `autoFlowers()` `wall.pop()` with replacement pointer.
5. Update `drawTile()` and Kong flows to use front and back ring pointers.
6. Rework `nextGame()` for `handInMatch`, match length, prevailing wind, dealer rotation, dice wall break, reset, and ready gate.
7. Add ready state actions and auto-start when all required humans ready.
8. Harden `voteKick()` guards without changing seat behavior.
9. Persist score records after each hand.
10. Update Lobby and Room UI for match length, ready state, wind display, and scoring history.
11. Add `gameflow.test.ts` runnable with `bun test`.

## Test Coverage
- Seat assignment and `seatWind`.
- Dice roll and tie re-roll.
- Wall ring mapping and break for all `dealerSeat` and `totalDice`.
- Front and replacement pointer separation and stack decrement.
- Deal counts including flowers.
- CCW flower loops from dealer.
- Kong replacement draws and robbed-kong case.
- Dealer rotation for dealer win, non-dealer win, and draw.
- Match lengths `1`, `4`, `16`.
- Ready gate with disconnected human.
- Kick guards.
- `RoundScoreRecord` and match totals.
