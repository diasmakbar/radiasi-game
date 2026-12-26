# Original vs Our Build — What Separates "Us" from "Them", and What We Missed

Source: `mahjong/original game/extracted/base/assets` (655 files) and `libMyGame.so` disassembly.
Our build: `mahjong/radiasi/`.

---

## 1. What separates "us" (player 0) from "them" in the original

The original does **not** use one tile set for all seats. It has four distinct asset families,
one per seat, with different sizes and pre-rotated art:

| Seat | Hand backs | Hand tile body | Discard tile | Discard body | Glyphs |
|------|-----------|----------------|--------------|--------------|--------|
| **You (player 0, bottom)** | `player0_hand_baipai.png` (128×202) | `player0_hand_baipai.png` | `player0_pushdown_*` (100×126) | `player0_pushdown_baipai.png` (126×192) | `player0_hand_pai_*` (200×250) |
| **Opposite (duimian, top)** | `duimian_hand.png` (102×156) | — (backs only) | `duimian_pushdown_*` (74×94) | `duimian_pushdown_baipai.png` (104×158) | `duimian_pushdown_*` |
| **Left** | `left_hand.png` (70×170) | — (backs only) | `left_pushdown_*` (102×58, **pre-rotated**) | `leftright_pushdown_baipai.png` (126×110) | `left_pushdown_*` |
| **Right** | `right_hand.png` (70×170) | — (backs only) | `right_pushdown_*` (102×58, **pre-rotated**) | `leftright_pushdown_baipai.png` (126×110) | `right_pushdown_*` |

Key differences:

- **You** get the full-size glyph tiles (200×250) on the `player0_hand_baipai` body, plus
  `player0_flower_pai_*` flowers.
- **Them** get only **tile backs** (`duimian_hand`, `left_hand`, `right_hand`) — never glyphs.
- **Left/right discards are pre-rotated** in the art (102×58 landscape), not rotated by code.
- **Opposite discards are smaller** (74×94) than yours (100×126).
- **Concealed kong** has two assets: `player02_angang.png` (you + opposite) and
  `left_right_angang.png` (left + right).
- **Dealer marker**: `zhuangjia_0/1/2.png` (3 frames).
- **Dice**: `dice.png` + `dice_npc0/2/3_0..8.png` (9 frames per NPC).
- **Action buttons**: `chow_up/down`, `pung_up/down`, `kong_up/down`, `pass_up/down`,
  `self_drawn_up/down`, `win_up/down`, `point0/4/8_up/down`.
- **Settlement**: `winlost_up/down`, `topscore_up/down`, `round_statics_up/down`,
  `complete_scoringhands_up/down`, `feng_ju_*`.
- **Flower effect**: `flower_effect_0..4.png`.
- **Table bar**: `table_bar_0/1.png`.

---

## 2. What we missed — visual

| # | Gap | Original | Ours | Intentional? |
|---|-----|----------|------|--------------|
| V1 | Per-seat tile sets | 4 asset families, different sizes | one `player0_*` set for all seats | No — we only decrypted `player0_*` |
| V2 | Pre-rotated side discards | `left_pushdown_*` / `right_pushdown_*` (102×58) | CSS `rotate(90deg)` on `player0_pushdown_*` | No — shortcut |
| V3 | Opposite discard size | `duimian_pushdown_*` (74×94) | same size as yours | No |
| V4 | `leftright_pushdown_baipai.png` | shared body for left/right discards | unused | No |
| V5 | `duimian_pushdown_baipai.png` | body for opposite discards | unused | No |
| V6 | Concealed kong art | `player02_angang.png`, `left_right_angang.png` | unused | No |
| V7 | Dealer marker | `zhuangjia_0/1/2.png` | assets copied, never rendered | No |
| V8 | Dice | `dice.png` + `dice_npc*` | `dice.png` copied, never rendered | No |
| V9 | Action buttons | `chow/pung/kong/pass/self_drawn/win` art | word-art buttons + chi select panel | Fixed |
| V10 | Settlement art | `winlost`, `topscore`, `round_statics`, `complete_scoringhands` | plain modal | No |
| V11 | Flower effect | `flower_effect_0..4.png` | none | No |
| V12 | Table bar | `table_bar_0/1.png` | plain bar | No |
| V13 | Active seat highlight | `DrawFourPlayerWind` + per-seat wind | text only, no highlight | No |
| V14 | `cal_table_bg.png` | 2208×1242 table bg | copied, unused (we use `game_bg.png`) | No |

---

## 3. What we missed — logic

| # | Gap | Original | Ours | Intentional? |
|---|-----|----------|------|--------------|
| L1 | **Min 8 fan not enforced** | `JudgeHu` checks `[player+3344] - [player+3440] < 0` → fail | `declareWin` never checks `meetsMinimum`; UI only shows "(needs 8)" | No — bug |
| L2 | **Concealed kong (暗杠)** | `PlayerCanZimoGang` (from hand) | only open kong from a discard | No |
| L3 | **Added kong (补杠)** | `PlayerCanTianGang` | none | No |
| L4 | **Robbing the kong (抢杠和)** | `JudgeRobHu` / `IsRobGang` | `robbingKong` hardcoded `false` | No |
| L5 | **Last tile / last draw / last claim** | `妙手回春`, `海底捞月`, `和绝张` | `lastTile*` hardcoded `false` | No |
| L6 | **Wait type (edge/closed/single)** | `边张`, `坎张`, `单调将` | `waitType` hardcoded `"none"` | No |
| L7 | **Bot chow** | AI can chow | `botClaim` only considers `pung`/`kong` | No |
| L8 | **Bot concealed kong** | AI can kong | `botTurn` never declares a kong | No |
| L9 | **Kick button placement** | — | only rendered on the top seat (`top.id`), not left/right | No — bug |
| L10 | **Dealer marker** | `zhuangjia_*` | never rendered | No |
| L11 | **Dice roll** | `dice_npc*` animation | never rendered | No |
| L12 | **Settlement fan breakdown** | per-player fan list | plain score list | No |
| L13 | **Flower replacement animation** | `flower_effect_*` | instant | No |
| L14 | **`meetsMinimum` in bot win** | AI checks 8 fan | `botTurn` wins on any complete hand | No |

---

## 4. What we did keep (and why)

- 136-tile deck + 32 flowers, 4 copies each.
- Dealer 14 / others 13, 16-game round, prevailing wind every 4 games, seat winds.
- Auto flower replacement from the end of the wall.
- Chow (right player only), pong, kong (open), claim priority (hu > pong/kong > chow).
- Self-draw win, discard win.
- MCR fan scoring (81 names, 80 values + flower), `(8+fan)×3` / `8×3+fan` / `-(8+fan)` / `-8`.
- Bots fill empty seats, simple discard heuristic, fair info.
- Kick vote (unanimous among other humans).
- Help text, Situation, Analyse, Visible tiles modals.

---

## 5. Priority fix list

1. **L1** — enforce `meetsMinimum` in `declareWin` (and `botTurn`). Without it, any complete hand wins.
2. **L9** — kick button on left/right seats too.
3. **V1/V2/V3** — decrypt and use the per-seat asset families (`duimian_*`, `left_*`, `right_*`),
   drop the CSS rotation.
4. **L2/L3** — concealed kong and added kong.
5. **L4/L5/L6** — robbing the kong, last-tile flags, wait type.
6. **L7/L8** — bot chow and bot kong.
7. **V7/V8** — dealer marker and dice.
8. **V9/V10** — action button art and settlement art.
