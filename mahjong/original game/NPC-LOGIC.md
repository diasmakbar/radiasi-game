# NPC Logic — Mahjong 13 Tiles (v6.1.3)

Target: `lib/arm64-v8a/libMyGame.so` (Cocos2d-x C++). All symbols below are from the
stripped ELF's dynamic symbol table; addresses are file/virtual addresses in the `.so`.

> Evidence basis: static disassembly of `CNpc`, `CPlayer`, `CMjModelEnum`, `CMjModelFixed`,
> `GameScene` NPC frame handlers, plus the `.rodata`/`.data` tables they read.
> No runtime execution. Items marked *(inferred)* are derived from code/table layout.

---

## 1. Class model

```
CPlayer  (base: hand, melds, AI table, fan scoring)
  └─ CNpc  (AI player; constructor CNpc::CNpc(int id, CMjManager*))
```

- `CNpc` adds only three methods of its own:
  - `CNpc::DecisionMakeGroupDead()` — main "what do I do with this hand" decision
  - `CNpc::VistaDeadsAndHands(...)` — builds the visible-tile view (dead groups + hands)
  - `CNpc::JudgeGangOrNot(int*)` — **stub that always returns false** (0x72f2dc: `mov w8, wzr; and w0, w8, #1; ret`).
    So the NPC never declares a kong through this path; kong handling is elsewhere
    (`PlayerCanZimoGang`, `PlayerCanTianGang`, `IsZiMoMingGang`, `HasAnke`).
- Everything else the NPC does is inherited from `CPlayer` (the same code the human player uses
  for hints/validation), driven by `GameScene`'s NPC frame handlers.

---

## 2. The AI table (`SModelMatchResult`)

The NPC's "brain" is a vector of candidate hand-completion models, one per fan/pattern ID.
`SModelMatchResult` layout (from its constructor at `0x70c174`):

| Offset | Type | Meaning |
|--------|------|---------|
| `0`  | `int`   | model / fan ID (0..80) |
| `4`  | `int`   | flag (0/1) |
| `8`  | `int`   | default `14` (tiles in a full hand) |
| `12` | `float` | score / quality value |
| `16` | `vector<int>` | tile set A |
| `40` | `vector<int>` | tile set B (the "matched" set used by the sort) |
| `64` | `vector<int>` | tile set C |
| `88` | `int`   | extra flag |
| `96` | `vector<int>` | tile set D |

Two comparators sort the table:

- **`SModelMatchResult_Sort_byMatched`** (`0x730bf4`): compares `vector.size()` at offset `40`
  (number of matched tiles), tie-break on the `float` at offset `12`.
- **`SModelMatchResult_Sort_byMatchedAndTotal`** (`0x72f99c`): looks up `total` from the table at
  `0x45cc74` indexed by the model ID at offset `0`, computes `matched / total` (float division),
  compares that ratio, tie-break on the `float` at offset `12`.

### 2.1 "Total tiles" table (`0x45cc74`, 55 entries)

Indexed by model/fan ID. Values are the number of tiles the pattern needs (3 per triplet/quad
because the 4th tile is the claimed one):

```
id:  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54
val: 9 14 14 14 14 14 14 12  9  9 12  9  9 12  9  9  9  9 12 11  9  9  8  9 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 12  9  6  6  3  3 12  9  6 14 14 14  0  0
```

Sanity checks: Nine Gates (1) = 14, Thirteen Orphans (2) = 14, Seven Pairs (40) = 14,
Closed Quad (45) = 3, Two Closed Quads (43) = 6, All Closed Triplets (47) = 12,
Three Closed Triplets (48) = 9, Two Closed Triplets (49) = 6, One Suit Only (50) = 14.

### 2.2 Fan value table (duplicated at `0x45b020`, `0x45cb30`, `0x45d98c`, `0x45e484`)

80 ints, same order as the 81 fan-name records (see `ANALYSIS.md` §4.2). Used by the fan scorer
(`JudgeNotAiFan` / `JudgeNotAiFanBase`) and by the AI's score field.

---

## 3. NPC decision flow

### 3.1 Turn loop (GameScene frame handlers)

```
Update_Frame_Npc_Out_MjPai            (0x6e3adc)  → CPlayer::DropMjPai() → ActivePlayerDropPai(tile) → OnePlayerOutMjPai()
Update_Frame_Npc_ChiPengGang          (0x6e35c4)  → claim state machine (see 3.3)
Update_Frame_Npc_SIMULATIVE_Out_MjPai_QIANGGANGHU (0x6e3a0c) → simulate discard for robbing-the-kong
Update_Frame_Npc_Hu                   (0x6ed280)  → NPC win
Update_Frame_Buhua                    (0x6e395c)  → flower replacement
Update_Frame_SingleBuHua              (0x6e3b64)  → single flower replacement
Update_Frame_Send_MjPai               (0x6e3bd4)  → send tile
Update_Frame_Player_Op                (0x6e3dbc)  → human operation
```

`GameScene::NpcDecideCpgh(CPlayer*)` (`0x6ed050`) is the claim entry point:

1. Checks `IsItemInVector` for chi/peng/gang results.
2. Sets the player's operation state (`[player+3384]`) to `3` or `4`.
3. Calls `CNpc::DecisionMakeGroupDead()`.
4. Calls `GameScene::JudgeHu(player, ...)`.
5. If no action → `GameScene::PlayerGiveupChipenggang()`.

### 3.2 Discard decision — `CPlayer::DropMjPai()` (`0x74076c`)

```
if ([this+164] != 0)  → skip straight to adjustAITable_ForNpcDropOrCpg
else:
    GetAllModelMatchResult(...)          // enumerate all candidate models
    InitAiTable()                        // build the AI table
    adjustAITable_ForNpcDropOrCpg(...)   // adjust for NPC discard/claim
    GetExcellentGroups(...)              // best group decomposition
    GetTiles_Exclude_AItable_FirstModelNeed(...)  // tiles NOT needed by the top model
    → pick a discard from that set
```

`GetTiles_Exclude_AItable_FirstModelNeed` (`0x7403a4`) is the key "what to throw" function:
it takes the top model from the AI table and returns the hand tiles that are **not** part of
that model's needed set. The NPC discards from those "useless" tiles.

### 3.3 Claim decision — `CNpc::DecisionMakeGroupDead()` (`0x72db2c`)

```
if (!CMjManager::HasSupplyPai()) return;          // wall empty → no claim
if ([this+208] == 0) VistaDeadsAndHands(...)      // build visible-tile view
else                 <other view path>
adjustAITable_ForNpcDropOrCpg(...)
if (top model id ∈ {1, 2, 5, 6, 40, 39})          // special hands:
    // 1=Nine Gates, 2=Thirteen Orphans, 5=Seven Honors and Knitted,
    // 6=Honors and Knitted, 40=Seven Pairs, 39=Chained Seven Pairs
    → special handling
GetTiles_Exclude_AItable_FirstModelNeed(...)
GetExcellentGroups(...)
IsCompleteHand(...)
```

`GameScene::Update_Frame_Npc_ChiPengGang` (`0x6e35c4`) then executes the chosen claim:

```
state [scene+3384] == 4 or 3:
    HandInOneMjPai(tile)                 // take the claimed tile
    HasZimoGangMingpai / GetZimoGangMingpai
    ChangeFrameState(13)
    DeadOneGroup(...)                    // form the meld
    PlayerCanZimoGang()
    GetPlayerCpgOpS()
    PlayerGotoCpghOperation(player, ops)
    IsRobGang(tile)
    ActivePlayerHandInPaiReserve(true)
```

### 3.4 AI table maintenance

| Function | Address | Role |
|----------|---------|------|
| `CPlayer::InitAiTable` | `0x737748` | Build the AI table from `GetAllModelMatchResult` |
| `CPlayer::RefreshAiTable_WhenHandInOrDeadGroup` | `0x7334bc` | Refresh after a claim or meld |
| `CPlayer::adjustAITable_ForNpcDropOrCpg` | `0x73384c` | Adjust after NPC discard/claim; checks specific fan IDs (37, 15, 38, 40, 2, 51, …) and calls `ChangeAiTable_MineTileExposed_or_NotExposedButFixed` |
| `CPlayer::ChangeAiTable_NotMineTileExposed_or_HandinOneTile` | `0x7352f0` | Another player's tile exposed / a tile claimed |
| `CPlayer::ChangeAiTable_MineTileExposed_or_NotExposedButFixed` | `0x737930` | Own tile exposed or fixed |
| `CPlayer::GetTiles_Exclude_AItable_FirstModelNeed` | `0x7403a4` | Tiles not needed by the top model (discard candidates) |
| `CPlayer::GetAllModelMatchResult` | `0x737434` | Enumerate all model match results (loops model IDs 1..40, then 50..51) |
| `CPlayer::GetSomeModelMatchResult` | `0x734328` | Evaluate one model ID |
| `CPlayer::JudgeModelComplete` | `0x737f4c` | Is the hand complete for a model |
| `CPlayer::JudgeNotAiFan` / `JudgeNotAiFanBase` | `0x73e4d4` / `0x73aeac` | Fan scoring (non-AI) |
| `CPlayer::GetExcellentGroups` | `0x716d3c` | Best group decomposition |
| `CMjModelEnum::GetExcellentGroups` | `0x716d3c` | Enumerate best groups |
| `CMjModelFixed::GetExcellentMatch` | `0x70a2c8` | Fixed-pattern match (special hands) |
| `CMjModelEnum::IsCompleteHand` | `0x71b840` | Complete-hand check |
| `CMjModelEnum::GetModelItemId` | `0x71b258` | Model item ID from a tile vector |
| `CMjModelEnum::GetStraightItemId` | `0x71bc44` | Straight item ID |
| `CMjModelEnum::GetStraightAdv` / `GetGroupNodeAdv` | `0x71684c` / `0x7178a0` | Tree search for best decomposition |
| `CMjModelEnum::GetEnumExcellentTreeNode` / `GetFixedExcellentTreeNode` | `0x717c74` / `0x7193d0` | Tree search nodes |
| `CMjModelEnum::FindPotentialEnumTiles_AlreadyHadOne` / `AlreadyHadZero` | `0x71cae8` / `0x71d278` | Find tiles that complete a hand (waits) |
| `CMjModelEnum::GetAlivePaiRemoveFixedGroupAndCompleteGroup` | `0x71b624` | Remaining tiles after fixed groups |
| `CPlayer::GetAlivePaiRemoveFixedGroupAndCompleteGroup` | `0x738ee0` | Same, per player |
| `CPlayer::GetPairStraightNumByDis` | `0x73f778` | Pair/straight counting |
| `CPlayer::GetLianliuNum` / `GetYibangaoNum` / `GetLaoshaofuNum` / `GetXixiangfengNum` | `0x73def0` / `0x73dbb4` / `0x73e07c` / `0x73dd40` | Fan-counting helpers (连六, 一般高, 老少副, 喜相逢) |
| `CPlayer::Juezhang` | `0x73adcc` | "Last tile" (绝张) detection |
| `CPlayer::GetSpecialVisualPaiNum` / `GetSpecialUnvisualPaiNum` | `0x7392b4` / `0x7393a4` | Special tile counting |
| `CPlayer::GetMjPaiLeftNum_NpcCanSee` | `0x72b6ec` | Tiles left that the NPC can see (wall + discards + melds) |
| `CPlayer::GetLastAlivePai` | `0x73f74c` | Last live tile |
| `CPlayer::GetAllPai_ExceptPengGang` | `0x73a968` | All tiles except pong/gang |
| `CPlayer::GetAllPai_RemoveChi_AndGangNeed3Pai` | `0x73aab4` | All tiles minus chi and gang-need-3 |
| `CPlayer::SomePai_CanMakeStraightOrTriplet` | `0x73a698` | Tiles that can form straight/triplet |
| `CPlayer::RemoveSomePai_CanMakeGroup` | `0x7390fc` | Remove tiles that can make a group |
| `CPlayer::MakeStraight` | `0x73fd5c` | Make straight |
| `CPlayer::DeadOneGroup` | `0x735740` | Form a meld (dead group) |
| `CPlayer::PlayerCanChi` / `GetChiResult` / `GetPengResult` / `GetGangResult` | `0x739de4` / `0x73a478` / `0x73a5a0` / `0x73ac88` | Claim availability |
| `CPlayer::KeChi` / `KePeng` / `KeGang` | `0x732834` / `0x73266c` / `0x732dd8` | Execute claim |
| `CPlayer::PlayerCanQiangPengGangChi` | `0x739bbc` | Claim priority (pong/kong beats chow) |
| `CPlayer::PlayerCanTianGang` / `PlayerCanZimoGang` / `IsZiMoMingGang` / `HasAnke` | `0x7399f8` / `0x739a20` / `0x7397f4` / `0x7398f8` | Kong checks |
| `CPlayer::IsRobGang` / `JudgeRobHu` / `JudgeZimo` | `0x7396ac` / `0x737e54` / `0x738e30` | Win checks |
| `CPlayer::HandInOneMjPai` / `HandOutOneMjPai` / `DealMjPai` / `DropMjPai` | `0x73502c` / `0x735690` / `0x733414` / `0x74076c` | Tile movement |
| `CPlayer::HasFlowerPai` / `OutFlowerPai` | `0x7394f0` / `0x7395a4` | Flower handling |
| `CPlayer::SortHandPai` | `0x732618` | Sort hand |
| `CPlayer::randSex` | `0x7325dc` | Random voice gender |

---

## 4. How the NPC "thinks" (reconstructed algorithm)

1. **Enumerate models.** `GetAllModelMatchResult` loops model IDs `1..40` then `50..51`
   (the main fan patterns) and calls `GetSomeModelMatchResult` for each. Each result is an
   `SModelMatchResult` with the model ID, matched tile count, total tiles needed (from the
   `0x45cc74` table), a float score, and tile vectors.
2. **Score & sort.** `Sort_byMatchedAndTotal` ranks by `matched / total` (completion ratio),
   tie-break on the float score. `Sort_byMatched` ranks by raw matched count.
3. **Pick the best model.** The top entry is the "target hand" the NPC is building toward.
4. **Discard.** `GetTiles_Exclude_AItable_FirstModelNeed` returns hand tiles that are **not**
   needed by the top model; the NPC discards from that set (preferring the least useful tile).
5. **Claim.** `DecisionMakeGroupDead` checks whether a chi/peng/gang improves the model match
   (via `adjustAITable_ForNpcDropOrCpg` and `GetExcellentGroups`), then `NpcDecideCpgh` /
   `Update_Frame_Npc_ChiPengGang` executes the claim. Special hands (IDs 1, 2, 5, 6, 39, 40)
   get dedicated handling.
6. **Win.** `JudgeZimo` / `JudgeRobHu` / `JudgeModelComplete` decide whether to declare a win.
7. **Fair information.** `GetMjPaiLeftNum_NpcCanSee` counts only tiles the NPC could see
   (wall + discards + melds), so the AI does not peek at opponents' hands.
8. **Kong.** `CNpc::JudgeGangOrNot` is a stub returning false; kong decisions go through the
   inherited `CPlayer` checks (`PlayerCanZimoGang`, `PlayerCanTianGang`, `IsZiMoMingGang`, `HasAnke`).

### 4.1 Special-hand handling

`DecisionMakeGroupDead` branches on the top model ID:

| ID | Fan | Handling |
|----|-----|----------|
| 1  | Nine Gates (九莲宝灯) | special path |
| 2  | Thirteen Orphans (十三幺) | special path |
| 5  | Seven Honors and Knitted (七星不靠) | special path |
| 6  | Honors and Knitted (全不靠) | special path |
| 39 | Chained Seven Pairs (连七对) | special path |
| 40 | Seven Pairs (七对) | special path |

`CMjModelFixed::GetExcellentMatch` (`0x70a2c8`) handles the fixed-pattern (special) hands via a
match tree (`CMatchTreeNode`, `GetMatchTreeNodeComplete_Complete`, `GetMatchTreeNodeComplete_AbsentOne`).

---

## 5. Replication notes (online multiplayer + NPC fill)

To reuse this NPC design in a multiplayer game where NPCs fill empty seats:

- **State the NPC needs:** its own hand, all melds (own + others), all discards, the wall count,
  the round/prevailing wind, its seat wind, and the dealer flag. That is exactly what
  `GetMjPaiLeftNum_NpcCanSee` and `VistaDeadsAndHands` read — no hidden information.
- **Model table:** port the 55-entry "total tiles" table (`0x45cc74`) and the 80-entry fan value
  table (`0x45b020`). The AI's ranking is `matched / total` then score.
- **Core loop per NPC turn:**
  1. `enumerateModels(hand, melds)` → list of `{modelId, matched, total, score, tiles}`
  2. sort by `matched/total` desc, then `score` desc
  3. `discard = first tile in hand not in topModel.tiles`
  4. on a claim opportunity: evaluate `chi/peng/gang` candidates, accept if the new top model's
     ratio improves (or if it completes the hand)
  5. on a win opportunity: `isCompleteHand` + `fan >= 8` → declare win
- **Special hands:** implement the fixed-pattern matcher for Nine Gates, Thirteen Orphans,
  Seven Pairs, Chained Seven Pairs, Honors and Knitted, Seven Honors and Knitted.
- **Fairness:** only feed the NPC visible information (wall count, discards, melds), never
  opponents' concealed tiles.
- **Kong:** the shipped NPC's `JudgeGangOrNot` is a no-op; if you want kong-capable NPCs,
  implement the `PlayerCanZimoGang` / `PlayerCanTianGang` / `IsZiMoMingGang` checks yourself.

---

## 6. Evidence & limitations

- **Observed (static):** ELF symbols, `SModelMatchResult` ctor layout, both sort comparators,
  the `0x45cc74` total-tiles table, `CNpc::JudgeGangOrNot` stub, `DecisionMakeGroupDead` /
  `DropMjPai` / `NpcDecideCpgh` / `Update_Frame_Npc_*` call graphs, `GetMjPaiLeftNum_NpcCanSee`.
- **Inferred:** exact meaning of the `float` at offset 12 (score/quality), the `[this+164]` and
  `[this+208]` flags, the special-hand ID set, and the "discard from excluded set" heuristic.
- **Not available:** JADX decompilation (no JADX JAR / Java 17+), native decompilation
  (no Ghidra/Hopper/IDA/Kuna), runtime execution. The NPC's exact tie-breaking and the
  `adjustAITable_ForNpcDropOrCpg` fan-ID branches are only partially reconstructed.
