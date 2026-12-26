# Mahjong 13 Tiles (v6.1.3) — Game Logic Analysis

Target: `mahjong/mahjong+13+tiles-real+mahjong_6.1.3_APKPure.xapk`
Package: `com.poesysoul.mahjong13tiles_anzhuo` · versionCode 35 · minSdk 24 · targetSdk 36
Engine: **Cocos2d-x 3.x (C++)** — game logic lives in `lib/arm64-v8a/libMyGame.so` (15.6 MB, stripped ELF aarch64).
Java layer is only the Cocos2d-x shell + ads/Play Games glue.

> Evidence basis: static analysis of the shipped APK/XAPK (ELF symbols, `.rodata`/`.data` tables,
> disassembly of `CMjManager`/`CPlayer`/`GameScene`, DEX string/class inventory, asset names).
> No runtime execution. Items marked *(inferred)* are derived from code/table layout, not observed at runtime.

---

## 1. Room / table model

- **Single-player vs 3 AI opponents.** No online multiplayer, no server, no login/account, no room codes.
  The only "room" concept is the local 4-seat table (`GameScene` + `CMjManager` + 4 `CPlayer`/`CNpc` objects).
- **Seats:** 4 players — `You` (player 0, bottom), `Right` (player 1), `Opposite` (player 2), `Left` (player 3).
  Strings: `You / Right / Opposite / Left` (zh: 玩家 / 右手 / 對門 / 左手).
- **Seat winds:** each player has a seat wind (East/South/West/North). `GameScene::NewRound` assigns
  distinct seat winds to the 4 players (randomizes if duplicates are detected).
- **Dealer (庄家):** one player is dealer; dealer starts with **14 tiles**, others with **13**.
  Dealer marker assets: `zhuangjia_0/1/2.png`.
- **Round structure:** one round = **16 games** (`16 games(one round) highest score`, format `%s wind %s round(%d/16)`).
  Prevailing wind cycles East → South → West → North, changing every 4 games (dealer passes after 4 games).
  Game ends after all 4 players have been dealer 4 times (16 games).
- **Dice:** `dice.png`, `dice_npc0..3_0..8.png`, `dice.wav` — dice roll animation for seat/deal.
- **Table UI:** `center_big_baipai.png` (center discard area), `player0_hand_pai_*`, `player0_pushdown_*`,
  `duimian_pushdown_*`, `left_pushdown_*`, `right_pushdown_*`, `leftright_pushdown_*` (per-seat discard rows),
  `player0_flower_pai_1..8.png` (flower tiles), `player02_angang.png`, `left_right_angang.png` (concealed kong).

---

## 2. Deck / tile encoding

Tile IDs are integers. Ranges confirmed from `CMjManager::Shuffle` (deck build) and
`CPlayer::DealMjPai` (flower check `41..48`):

| Range | Suit | Count | Notes |
|-------|------|-------|-------|
| `1..9`   | Characters (萬 / wan) | 9 | `wan_%d` |
| `11..19` | Dots (筒 / tong)      | 9 | `tong_%d` |
| `21..29` | Bamboo (條 / tiao)    | 9 | `tiao_%d` |
| `30..36` | Honors (字 / zi)       | 7 | `zi_%d` — 4 winds + 3 dragons |
| `41..48` | Flowers (花)           | 8 | `player0_flower_pai_%d.png` |

- **Deck build (`CMjManager::Shuffle`):** loops `1..9`, `11..19`, `21..29`, `30..36`, pushing **4 copies**
  of each → **136 tiles** (34 types × 4). Flowers `41..48` are handled separately (bonus tiles, not in the
  136-tile wall; `CPlayer::HasFlowerPai` / `OutFlowerPai` / `DealMjPai` check `41..48`).
- **Shuffle:** `srand(time(NULL))` then `RANDOM(0, 99)`-based shuffle; also randomizes per-player
  "sex" (`CPlayer::randSex`) for voice lines.
- **Tile name format:** `%s_%s_%d.png` (e.g. `player0_hand_pai_wan_1.png`), with an Arabic-numeral variant
  `%s_%s_%d_arabic.png` (setting `GetEnglishCharacterArabic`).
- **Honor mapping (inferred from `zi_1..7` + MCR order):** 1–4 = East/South/West/North winds,
  5–7 = Red/Green/White dragons (exact order not confirmed from code).

---

## 3. Hands, wall, deal, and actions

- **Hand sizes:** dealer 14, others 13. After any chow/pong/kong/draw the player discards to return to 13.
- **Wall / supply:** `CMjManager::GetOnePai`, `GetTwoPai`, `GetFourPai`, `GetOnePaiReverse` (draw from end
  of wall for kong replacement), `GetSupplyPaiNum`, `HasSupplyPai`, `HasSeabedPai`, `DropPaiJoinSeabed`.
- **Dead wall / seabed:** `CMjDeadGroup`, `MakeSeeMapBySeabedAndDeadGroup`, `GetMjPaiLeftNum_NpcCanSee`.
- **Actions:**
  - **Chow (吃):** only the player to the right of the discarder; `CPlayer::PlayerCanChi`, `GetChiResult`, `KeChi`.
  - **Pong (碰):** any player; `GetPengResult`, `KePeng`.
  - **Kong (杠):** `GetGangResult`, `KeGang`, `PlayerCanZimoGang`, `PlayerCanTianGang`, `IsZiMoMingGang`,
    `ZimoGangMingPai`, `HasZimoGangMingpai`, `SetZimoGangMingpai`.
  - **Priority:** pong/kong beats chow (`PlayerCanQiangPengGangChi`).
  - **Robbing the kong (抢杠和):** `JudgeRobHu`, `IsRobGang`, `ContinueRobHu`.
  - **Self-draw win (自摸):** `JudgeZimo`.
  - **Flower replacement:** `HasFlowerPai`, `OutFlowerPai`, `DealMjPai` (draw replacement from end of wall).
- **Win check:** `CPlayer::JudgeModelComplete`, `GetAllModelMatchResult`, `GetSomeModelMatchResult`,
  `CMjModelEnum::IsCompleteHand`, `CMjModelFixed::GetExcellentMatch`.
- **AI:** `CNpc::DecisionMakeGroupDead`, `JudgeGangOrNot`, `VistaDeadsAndHands`;
  `CPlayer::InitAiTable`, `adjustAITable_ForNpcDropOrCpg`, `RefreshAiTable_WhenHandInOrDeadGroup`,
  `GetTiles_Exclude_AItable_FirstModelNeed`, `ChangeAiTable_*`.
- **Discard suggestion:** `CGameData::GetDiscardSuggestOpen` / `SetDiscardSuggestOpen` (setting toggle).

---

## 4. Scoring — Chinese Official (MCR) fan system

The game implements the **Chinese Official (MCR / 国标麻将) 81-fan** scoring system.

### 4.1 Fan name table (81 records, 192 bytes each)

Located in `.rodata` starting at `0x45ea76`. Each record = 3 × 64-byte strings:
**English name**, **Traditional Chinese**, **Simplified Chinese**.

| # | English | Traditional | Simplified |
|---|---------|-------------|------------|
| 0 | Knitted through | 組合龍 | 组合龙 |
| 1 | Nine gates | 九蓮寶燈 | 九莲宝灯 |
| 2 | Thirteen orphans | 十三幺 | 十三幺 |
| 3 | Twin edge sequences plus center pair | 一色雙龍會 | 一色双龙会 |
| 4 | Three suits edge sequences plus center pair | 三色雙龍會 | 三色双龙会 |
| 5 | Seven honors and knitted | 七星不靠 | 七星不靠 |
| 6 | Honors and knitted | 全不靠 | 全不靠 |
| 7 | Four step triplets | 一色四節高 | 一色四节高 |
| 8 | Three step triplets | 一色三節高 | 一色三节高 |
| 9 | Three suits step triplets | 三色三節高 | 三色三节高 |
| 10 | Four same sequences | 一色四同順 | 一色四同顺 |
| 11 | Three same sequences | 一色三同順 | 一色三同顺 |
| 12 | Three suits sequences | 三色三同順 | 三色三同顺 |
| 13 | Four step sequences | 一色四步高 | 一色四步高 |
| 14 | Three step sequences | 一色三步高 | 一色三步高 |
| 15 | Three suits step sequences | 三色三步高 | 三色三步高 |
| 16 | Three suits through | 花龍 | 花龙 |
| 17 | All suit through | 清龍 | 清龙 |
| 18 | Big four winds | 四風會 | 四风会 |
| 19 | Little four winds | 小四風會 | 小四风会 |
| 20 | Three winds | 三風刻 | 三风刻 |
| 21 | Big three dragons | 大三元 | 大三元 |
| 22 | Little three dragons | 小三元 | 小三元 |
| 23 | Three suits triplets | 三同刻 | 三同刻 |
| 24 | All green | 綠一色 | 绿一色 |
| 25 | All honors | 字一色 | 字一色 |
| 26 | All ternimals | 清幺九 | 清幺九 |
| 27 | All terminals or honors | 混幺九 | 混幺九 |
| 28 | All even | 全雙刻 | 全双刻 |
| 29 | Large three only | 全大 | 全大 |
| 30 | Medium three only | 全中 | 全中 |
| 31 | Small three only | 全小 | 全小 |
| 32 | Less than five | 小於五 | 小于五 |
| 33 | Number 5 in each set | 全帶五 | 全带五 |
| 34 | More than five | 大於五 | 大于五 |
| 35 | Symmetric tiles only | 推不倒 | 推不倒 |
| 36 | All triplets | 碰碰和 | 碰碰和 |
| 37 | Terminals or honors in each set | 全帶幺 | 全带幺 |
| 38 | Simple sequence hand | 平和 | 平和 |
| 39 | Chained seven pairs | 連七對 | 连七对 |
| 40 | Seven pairs | 七對 | 七对 |
| 41 | Four quads | 四槓 | 四杠 |
| 42 | Three quads | 三槓 | 三杠 |
| 43 | Two closed quads | 雙暗槓 | 双暗杠 |
| 44 | Two open quads | 雙明槓 | 双明杠 |
| 45 | Closed quad | 暗槓 | 暗杠 |
| 46 | Open quad | 明槓 | 明杠 |
| 47 | All closed triplets | 四暗刻 | 四暗刻 |
| 48 | Three closed triplets | 三暗刻 | 三暗刻 |
| 49 | Two closed triplets | 雙暗刻 | 双暗刻 |
| 50 | One suit only | 清一色 | 清一色 |
| 51 | One suit plus honors | 混一色 | 混一色 |
| 52 | Five types | 五門齊 | 五门齐 |
| 53 | Lack of one suit | 缺一門 | 缺一门 |
| 54 | All simples | 斷幺 | 断幺 |
| 55 | No honor | 無字 | 无字 |
| 56 | Four tiles collection | 四歸一 | 四归一 |
| 57 | Two same sequences | 一般高 | 一般高 |
| 58 | Two suits sequences | 喜相逢 | 喜相逢 |
| 59 | Chain six | 連六 | 连六 |
| 60 | Edge sequences pair | 老少副 | 老少副 |
| 61 | Two suits triplets | 雙同刻 | 双同刻 |
| 62 | Avoid points | 無番和 | 无番和 |
| 63 | Prevailing wind triplet | 圈風刻 | 圈风刻 |
| 64 | Game wind triplet | 門風刻 | 门风刻 |
| 65 | Dragon triplet | 箭刻 | 箭刻 |
| 66 | Two dragon triplets | 雙箭刻 | 双箭刻 |
| 67 | Terminal or non-special wind triplet | 幺九刻 | 幺九刻 |
| 68 | Last drawn tile | 妙手回春 | 妙手回春 |
| 69 | Supplemental tile of melding quad | 槓上開花 | 杠上开花 |
| 70 | Last discarded tile | 海底撈月 | 海底捞月 |
| 71 | Others' tiles in each set | 全求人 | 全求人 |
| 72 | Self tiles only | 不求人 | 不求人 |
| 73 | Last tile other than revealed | 和絕張 | 和绝张 |
| 74 | Appended tile to melded triplet | 搶槓和 | 抢杠和 |
| 75 | No melding | 門前清 | 门前清 |
| 76 | Self- draw | 自摸 | 自摸 |
| 77 | One tile wait for a edge sequence | 邊張 | 边张 |
| 78 | One tile wait for a holed sequence | 坎張 | 坎张 |
| 79 | One tile wait for a pair | 單調將 | 单调将 |
| 80 | Flower tile | 花牌 | 花牌 |

### 4.2 Fan value table (80 ints at `0x45b020`)

Values in the same order as fan records 0–79 (Flower tile is handled separately):

```
12, 88, 88, 64, 16, 24, 12, 48, 24, 8,
48, 24, 8, 32, 16, 6, 8, 16, 88, 64,
12, 88, 64, 16, 88, 64, 64, 32, 24, 24,
24, 24, 12, 16, 12, 8, 6, 4, 2, 88,
24, 88, 32, 8, 4, 2, 1, 64, 16, 2,
24, 6, 6, 1, 2, 1, 2, 1, 1, 1,
1, 2, 8, 2, 2, 2, 6, 1, 8, 8,
8, 6, 4, 4, 8, 2, 1, 1, 1, 1
```

These match the standard MCR fan values (88/64/48/32/24/16/12/8/6/4/2/1) for all 80 entries,
with one observed deviation: index 4 (三色双龙会 / Three-Suited Terminal Chows) is **16** here
(standard MCR is 64). *(observed from table; may be an intentional variant or a data bug)*

### 4.3 Scoring formula (from in-game guide text)

```
Winner:
  Win by self-drawing:        (8 + points) × 3
  Win through chucking:       8 × 3 + points
Loser:
  Win by self-drawing:        -(8 + points)
  Chucker:                    -(8 + points)
  Non-chucker:                -8
```

- **Base 8 points** + sum of fan points. Self-draw: each of the 3 losers pays `8 + fan`.
  Discard win: the chucker pays `8 + fan`, the other two pay `8` each.
- **Minimum 8 fan** to win (`JudgeNotAiFan` / `JudgeNotAiFanBase`; `Avoid points` = 无番和 = 8).
- **Settlement UI:** `JiesuanView` (结算 = settlement) shows per-player fan list, `round score:%d`,
  `total score:%d`, `self-drawn:%d`, `chucks:%d`, `wastes:%d`, `coins:%d`.
- **Coins / stats:** `player_coins_num.save`, `player0_statistics.save`, `LoadPlayer0Statistics`,
  `SavePlayer0Statistics`, `OneGameFinish_SaveTotalPoints`, `LoadStanderdModePointsList`.

### 4.4 Special-hand pattern tables (`.data`)

Exported C++ tables used by the hand-matcher (`CMjModelEnum` / `CMjModelFixed`):

| Symbol | Address | Purpose |
|--------|---------|---------|
| `ZUHELONG_TABLE` | `0xebac38` | Knitted straight (组合龙) tile patterns |
| `JIULIANBAODENG_TABLE` | `0xebad10` | Nine Gates (九莲宝灯) pattern |
| `SHISANYAO_TABLE` | `0xebadc4` | Thirteen Orphans (十三幺) pattern |
| `YISESHUANGLONGHUI_TABLE` | `0xebae34` | Pure Terminal Chows (一色双龙会) |
| `SANSESHUANGLONGHUI_TABLE` | `0xebaee8` | Three-Suited Terminal Chows (三色双龙会) |
| `BUKAO_TABLE` | `0xebaf9c` | Honors and Knitted (全不靠 / 七星不靠) |
| `XIAOSIFENGHUI_TABLE` | `0xebb23c` | Little Four Winds (小四风会) |
| `XIAOSANYUAN_TABLE` | `0xebb2fc` | Little Three Dragons (小三元) |
| `FIXED_MODEL_TABLE_TABLE` | `0xebb368` | Fixed pattern table |
| `FANXING_TABLE_COLUMN_ROW_AND_ITEM_NUM` | `0xebb420` | Fan-pattern table dimensions |
| `ENUM_MODEL_ITEM_TABLE` | `0xebb75c` | Enumeration model item table |
| `ENUM_MODEL_ITEM_NUM` | `0xebb9f0` | Enumeration model item count (55) |
| `STRAIGHT_MODEL` | `0xebba18` | Straight (sequence) model IDs |
| `STRAIGHT_MODEL_ITEM_NUM` | `0xebba6c` | Straight model count (21) |
| `MODEL_ENUM_TABLE` | `0xebba70` | Model enum IDs |
| `QINGYISE_MODEL_ENUM_TABLE` | `0xebc754` | Full Flush (清一色) enum table |
| `HUNYISE_MODEL_ENUM_TABLE` | `0xebc814` | Half Flush (混一色) enum table |
| `MODEL_TABLE_TABLE` | `0xebc928` | Model table |
| `WU_FAN_MODEL` | `0xebc9b0` | No-fan (无番) model IDs 0..55 |
| `WUFAN_MODEL_ITEM_NUM` | `0xebca8c` | No-fan model count (55) |

---

## 5. Guides / tutorial text (in-game Help)

The Help view (`HelpView`, `help_backgroud_top/bottom.png`, `mainmenu_help_title_*`) contains
English + Traditional + Simplified Chinese guide text. Key English passages:

**Game overview**
> Mahjong is a game that entails four players. At the start of the game, a player is the dealer.
> The meaning of the dealer lies in that he can have 14 tiles, while other players can only have 13 ones.
> The game is over after each of the four players has acted as the dealer in turn for four times.

**Objective**
> The purpose of Mahjong is to gather together four sequences or triplets with 14 tiles, plus a couple of
> pairs (few special combinations are not composed of sequences and triplets, see the introduction about
> combinations below). Each sequence or triplet is composed of three tiles, while the pair of two same tiles.
> The so-called sequence consists of three tiles of consecutive numbers, such as Character Three, Character
> Four and Character Five, while the so-called triplet of three same tiles. The one that first gathers
> together four sequences or triplets and a couple of pairs (or special combinations) wins. The other three
> must give the winner money in different amounts according to points.

**Turn flow / chow-pong-kong**
> At the start of the game, the dealer discards the most useless tile, while all other three players are
> entitled to have the discarded tile. The dealer's opponent on the right (player on the right) has the
> right to chow, pong or kong that tile, while the other two players can only pong or kong it. To chow
> means that if you want to gather together a sequence, and you already have two tiles of the sequence,
> for example, you already have Bamboo Four and Bamboo Five, while your opponent on the left happens to
> discard Bamboo Three, you can chow it to gather together a sequence. To pong means that if you want to
> gather together a triplet, and you already have two tiles of the triplet, for instance, you have had two
> tiles of Dot Nine, you can pong if anyone discards Dot Nine. To kong means that if you already have a
> closed triplet, say, you already have three tiles of Character Five, you can kong if anyone discards
> Character Five. If the players want to chow, pong and kong at the same time, the one wanting to pong or
> kong has the priority. Anyone that chows, pongs or kongs must expose the tiles chowed, ponged or konged
> without making any change. If one discards a tile, but nobody chows, pongs or kongs, the opponent on the
> right can withdraw a tile from the stack, which is called drawing. There is another situation of kong:
> if you have an triplet (exposed or closed), say, you already have three tiles of Dragon Green but you
> draw a tile of Dragon Green when drawing, you can also kong. The player konging tiles must withdraw a
> tile from the end of the stack. Of course, no matter whether you chow, pong or draw, you must discard a
> tile after the action to maintain 13 tiles.

**Ready hand / waits**
> After the tiles in your hand are all useful and you only need the fourteenth one to win, and now you are
> in the stage of ready hand. For example, you have gathered together three sequences, a triplet and a tile
> of East Wind, you can declare a win if anyone discards or you self-draw a tile of East Wind (you have to
> gather together special tiles in case of winning special combinations). In many cases, you can wait for
> more than one necessary tile, which will grant you more opportunities to win. For example, if you have
> gathered together two sequences, a triplet and a couple of pairs, and there remains an incomplete sequence
> of Character Two and Character Three, you may wait for Character One or Character Four to win.

**Scoring rules**
> Winner: Win by self-drawing: (8+ points) × 3, Win through chucking by others: 8 × 3 + points
> Loser: Win by self-drawing: -(8+points), Chucker: -(8+points), Non-chucker: -8

**Fan descriptions** (69 English descriptions in `.rodata`, e.g.):
- "A hand with four quad melds (regardless of open or close)"
- "A hand with all four winds be triplets or quads"
- "A hand with three winds be triplets or quads, and rest of wind be pair"
- "A hand with a triplet or quad of prevailing wind"
- "A hand with a triplet or quad of game wind"
- "A hand with all three dragons be triplets or quads"
- "A hand with seven pairs. Four identical tiles can be treated as two pairs"
- "A hand with four sequences and number tile pair"
- "A hand consisting of only green tiles"
- "A hand with three sequences 123, 456 and 789 by one suits"
- "A hand with two successive sequences in a suit"
- "A hand with two sequences 123 and 789 in a suit"
- "A hand with two identical sequences"
- "A hand with four identical sequences"
- "A hand with three identical sequences"
- "A hand with four number triplets or quads in one suit with successive numbers"
- "A hand with three number triplets or quads in one suit with successive numbers"
- "A hand with four sequences in one suit with number difference 1 or 2"
- "A hand with three sequences in one suit with number difference 1 or 2"
- "A hand with following form of 9 tiles: number 1, 4 or 7 of one suit; number 2, 5 or 8 of another suit; number 3, 6 or 9 of remained suit"
- "A hand with three sequences 123, 456 and 789 by three suits"
- "A hand with two 'edge sequences pair' and pair of number 5 with three suits"
- "A hand with three same number sequences in all three suits"
- "A hand with three number triplets or quads in three suits with successive numbers"
- "A hand with three sequences in three suit with number difference by 1"
- "A hand consisting of fourteen tiles from these 16 tiles: number 1, 4 or 7 of one suit; number 2, 5 or 8 of another suit; number 3, 6 or 9 of remained suit; and all honor tiles"
- "A hand consisting of tiles whose picture is point-symmetric"
- "A hand with same four tiles, other than melded quad"
- "A hand without melding (other than closed quad) and completed by drawing a tile"
- "A hand without melding (other than closed quad) and completed by discarded tile"
- "A hand completion by draw"
- "A hand completion with the situation there are only one tile name to complete, because you have the incomplete sequence in edge (12 or 89)"
- "A hand completion with the situation there are only one tile name to complete, because you have the incomplete sequence lacking center (like 24 or 79)"
- "A hand completion with the situation there are only one tile name to complete, because you have the incomplete pair"

---

## 6. Architecture summary

```
APK (base) ── AndroidManifest: AppActivity (org.cocos2dx.cpp.AppActivity)
  ├─ Java/Kotlin layer (DEX)
  │   ├─ org.cocos2dx.lib.*        Cocos2d-x Android shell (GLSurfaceView, audio, WebView, etc.)
  │   ├─ org.cocos2dx.cpp.AppActivity  ads (AdMob/UMP), Play Games leaderboards, share, privacy
  │   ├─ com.pairip.*              Play Integrity / license check wrapper
  │   ├─ com.google.android.gms.*  Play Games / Ads
  │   ├─ com.vungle.ads.*          Vungle ads
  │   └─ ads_mobile_sdk / Liftoff   ads mediation
  ├─ Native (arm64-v8a/libMyGame.so)
  │   ├─ Cocos2d-x 3.x engine (2d, audio, physics, etc.)
  │   ├─ Game logic: CMjManager, CPlayer, CNpc, CMjModelEnum, CMjModelFixed, CMjDeadGroup
  │   ├─ UI: GameScene, GameMainUI, UIMainMenu, UIBase, SettingView, JiesuanView, HelpView, ...
  │   ├─ Data: CGameData (settings, coins, stats, round save)
  │   └─ Fan tables: 81 fan names + 80 fan values + special-hand pattern tables
  └─ Assets (base/assets, 655 files, ~46 MB)
      ├─ 503 PNG (tiles, table, buttons, dice, flowers, UI)
      ├─ 84 WAV (tile names, actions, dice, win/lose)
      └─ 4 TTF (arial, Marker Felt, fangzheng_beiwei fanti/jianti)
```

- **No network gameplay.** `INTERNET`/`ACCESS_NETWORK_STATE` are for ads/Play Games only.
- **Persistence:** local save files (`player_coins_num.save`, `player0_statistics.save`, round data).
- **Settings:** language (en/zh/ar), sound on/off, SFX volume, game speed, discard suggestion,
  Arabic numerals for English characters.
- **Ads/consent:** AdMob + UMP consent, Vungle, Liftoff; privacy options button; Play Games leaderboards.

---

## 7. Evidence & limitations

- **Observed (static):** ELF symbols, `.rodata`/`.data` tables, disassembly of `Shuffle`/`DealMjPai`/
  `NewRound`/`JudgeHu`/`NextRound`, DEX class/string inventory, asset names, manifest, APK signature.
- **Inferred:** honor tile ID order (1–4 winds, 5–7 dragons), exact fan-to-value index mapping
  (by table order), seat-wind field offset, "8" base score constant.
- **Not available:** JADX decompilation of DEX (no JADX JAR / Java 17+), native decompilation
  (no Ghidra/Hopper/IDA/Kuna), runtime execution.
- **REA Evidence:** `inspect-apk-signature` succeeded (v2+v3, cert `CN=Android, O=Google Inc.`,
  sha256 `7d040428bb2f9e874ef350e3db707e5edf6a31f018696f5b4b99d82d85ba3c12`).
  `inspect-android-package` blocked on missing `REA_JADX_MCP_JAR`.
