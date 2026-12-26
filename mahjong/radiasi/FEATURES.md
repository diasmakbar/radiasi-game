# Original Game Features (Mahjong 13 Tiles v6.1.3)

Source: `mahjong/original game/ANALYSIS.md` and `NPC-LOGIC.md`.
Mark each item KEEP or THROW. Suggested defaults are in the last column.

## A. Core rules and flow

| # | Feature | Suggested |
|---|---------|-----------|
| A1 | 4-player Mahjong, 136-tile deck (3 suits 1-9, honors 30-36, 4 copies each) | KEEP |
| A2 | 8 flower tiles (41-48) as bonus tiles, auto-replaced from end of wall | KEEP |
| A3 | Dealer starts with 14 tiles, others 13 | KEEP |
| A4 | 16-game round: 4 prevailing winds x 4 games, dealer passes after 4 games | KEEP |
| A5 | Seat winds (East/South/West/North) assigned per player | KEEP |
| A6 | Prevailing wind cycles East, South, West, North | KEEP |
| A7 | Dice roll for seat/deal | KEEP |
| A8 | Wall/supply, dead wall/seabed, draw from end for kong replacement | KEEP |
| A9 | Actions: chow (right player only), pong, kong (open/closed/added), robbing the kong, self-draw win | KEEP |
| A10 | Claim priority: pong/kong beats chow | KEEP |
| A11 | Flower replacement (auto) | KEEP |
| A12 | Discard suggestion toggle | KEEP |
| A13 | Hand auto-sort | KEEP |
| A14 | Save/resume round data | THROW (Firebase holds state) |

## B. Scoring (Chinese Official / MCR)

| # | Feature | Suggested |
|---|---------|-----------|
| B1 | 81 fan names (English + Traditional + Simplified Chinese) | KEEP |
| B2 | 80 fan values (88/64/48/32/24/16/12/8/6/4/2/1) | KEEP |
| B3 | Scoring formula: self-draw (8+fan)x3; discard 8x3+fan; losers -(8+fan) or -8 | KEEP |
| B4 | Minimum 8 fan to win | KEEP |
| B5 | Special-hand patterns: Nine Gates, Thirteen Orphans, Seven Pairs, Chained Seven Pairs, Honors and Knitted, Seven Honors and Knitted, Pure/Triple-Suited Terminal Chows, Little Four Winds, Little Three Dragons, Knitted Straight | KEEP |
| B6 | Settlement view: per-player fan list, round score, total score, self-drawn, chucks, wastes, coins | KEEP |
| B7 | Coins currency | DECIDE |
| B8 | Statistics (win/loss, win rate, highest score) | DECIDE |
| B9 | Standard mode points list | DECIDE |

## C. AI / bots

| # | Feature | Suggested |
|---|---------|-----------|
| C1 | Model-matching AI (SModelMatchResult, 55-entry total-tiles table, 80-entry fan value table) | KEEP |
| C2 | Special-hand handling in AI (IDs 1, 2, 5, 6, 39, 40) | KEEP |
| C3 | Fair info: AI sees only wall count, discards, melds | KEEP |
| C4 | Kong decision (shipped JudgeGangOrNot is a no-op) | DECIDE (implement or skip) |
| C5 | AI voice gender randomization | THROW |

## D. UI screens and views

| # | Feature | Suggested |
|---|---------|-----------|
| D1 | Main menu | KEEP (landing page) |
| D2 | Game scene: 4 seats, hand, discards, melds, flowers | KEEP |
| D3 | Help view with full guide text (English + Traditional + Simplified Chinese) | KEEP |
| D4 | Settings view: language (en/zh/ar), sound on/off, SFX volume, game speed, discard suggestion, Arabic numerals | KEEP |
| D5 | Settlement view (JiesuanView) | KEEP |
| D6 | Situation view | DECIDE |
| D7 | Analyse view | DECIDE |
| D8 | Visible tile view | DECIDE |
| D9 | Inquiry panel | DECIDE |
| D10 | Chi select panel | KEEP |
| D11 | Cpgh panel (chow/pong/gang/hu) | KEEP |
| D12 | Menu (quit, setting, help, situation, exposed, complete) | KEEP |
| D13 | Top score display | KEEP |
| D14 | Win/lose animations, flower effects, dice animations | KEEP |
| D15 | Arabic numeral tile variant | DECIDE |

## E. Settings and localization

| # | Feature | Suggested |
|---|---------|-----------|
| E1 | English | KEEP |
| E2 | Simplified Chinese | KEEP |
| E3 | Traditional Chinese | KEEP |
| E4 | Arabic | DECIDE |
| E5 | Sound on/off | KEEP |
| E6 | SFX volume | KEEP |
| E7 | Game speed | KEEP |
| E8 | Discard suggestion | KEEP |
| E9 | Arabic numerals for English characters | DECIDE |

## F. Audio and visuals

| # | Feature | Suggested |
|---|---------|-----------|
| F1 | Voice lines (boy/girl per tile, chi/peng/gang/hu) | DECIDE |
| F2 | Sound effects (dice, draw, handin, push, huangpai) | KEEP |
| F3 | Fonts: arial, Marker Felt, fangzheng_beiwei fanti/jianti | KEEP |
| F4 | Tile images (wan/tong/tiao/zi, flowers, dice, table) | KEEP |

## G. Meta / platform (original Android app)

| # | Feature | Suggested |
|---|---------|-----------|
| G1 | AdMob + UMP consent | THROW |
| G2 | Vungle ads | THROW |
| G3 | Liftoff ads | THROW |
| G4 | Play Games leaderboards | THROW |
| G5 | Share via mail/WeChat/Facebook/Sina | THROW |
| G6 | Privacy options button | THROW |
| G7 | Rate me | THROW |
| G8 | Contact us (email) | THROW |
| G9 | PairIP license check | THROW |
| G10 | Version display | KEEP |

## New features requested for the web version

| # | Feature | Status |
|---|---------|--------|
| N1 | Landing page | Requested |
| N2 | Create room | Requested |
| N3 | Join room | Requested |
| N4 | Help button | Requested |
| N5 | Auto-add bots when joined players < 4 | Requested |
| N6 | Hand drawn by system, auto-sort | Requested |
| N7 | Auto change flowers/animals tile | Requested |
| N8 | Multiplayer via Firebase | Requested |

## Open questions

1. "Animals" tiles: the original has 8 flowers only (41-48). Do you want 4 animal tiles added (cat, mouse, rooster, centipede), or keep flowers only?
2. Coins and statistics: keep as local score tracking, or drop them?
3. Voice lines: keep the boy/girl voice clips, or drop audio voices and keep only SFX?
4. Arabic language: keep, or English + Chinese only?
