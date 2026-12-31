# Data-Intelligence Sweep — December 2026

Run date: 2026-12-07 (first Monday of the month; confirmed via `date -u`
before starting, per the task's own gate). First-Monday automated sweep of
`data/curated/investment-inputs/`. Honesty rails from `README.md` and
`REFRESH.md` apply throughout: awarded ≠ received; announced ≠ awarded;
appropriations/authorized ceilings are not awards; unverifiable amounts stay
null; recipient HQ ≠ project site; closed programs are historical.

This sweep starts fresh from `main` per the delivery rules. Three prior
sweeps (`sweep/2026-09`, `sweep/2026-10`, `sweep/2026-11`) remain open,
unmerged draft PRs (#288, #356, #416) as of this run — none of their
proposed changes or candidate rows are in `main`, so this sweep independently
re-checked from main's actual committed baselines, not from any draft's
state. Where a prior sweep's own finding is still the most relevant context
(e.g. the foundation-990 datalake index, or the still-pending Sept 2026
Railyards proposal), this report says so explicitly rather than re-deriving
it.

**DCEO Capital Appropriations (item 5) is out of scope this month.** The task
only requires that check in January, April, July, and October; December is
not one of those months, so it was not run. Next scheduled check: January
2027.

## Delta table

| # | Source | Result | Action taken |
|---|---|---|---|
| 1 | CDG rounds | Nothing new since the June 2026 round | No changes |
| 2 | Chicago Prize | Nothing new since the Dec 2025 "Reclaiming Chicago" winner; 2025 finalist $650K matching-grant figure gains one more corroborating (but still non-primary) source | No changes |
| 3 | Foundation 990s | **No newer datalake index exists** — the latest available index is still the same 2026-10-28 snapshot the November sweep fully processed; nothing new to check | No changes |
| 4 | Megaprojects | **5 confirmed updates** across 4 rows, all legislative/financing/site developments from the last 5 weeks (Amtrak's Bridgeport reversal, Bally's $560M financing, One Central's revival, the Illinois stadium-authority bill, and a new Michael Reese stadium pitch) | New proposed-updates CSV, no direct edits |
| 5 | DCEO Capital Appropriations | Not a check month (Jan/Apr/Jul/Oct only) | Skipped |

---

## 1. CDG rounds — nothing new

No City of Chicago Community Development Grant round was found announced
after the already-captured **June 2026** round (~$42.5M, 56 projects) and on
or before 2026-12-07.

**Reachability:** `chicago.gov` remained unresolvable from this session
(`getaddrinfo ENOTFOUND`) for direct fetches, consistent with every prior
sweep — a network-policy block on this host specifically, not a site outage
(other hosts, e.g. the IRS e-file S3 datalake, resolved and fetched fine
this session). All CDG findings rest on WebSearch's indexed snippets, not a
direct fetch of `chicago.gov/cdg` or the CDG finalists page.

Two pieces of search evidence point the same direction — no round between
June and December 2026:

- A third-party grant aggregator's listing, itself dated **2026-12-02** (5
  days before this sweep), shows the *next* CDG Medium application deadline
  as **2027-02-16** — consistent with the program's known semi-annual
  (~February/~August) cycle and with no round having been announced in the
  interim.
- Targeted searches for a September/October/November/December 2026 CDG
  award announcement returned no matching result; the only Chicago-dated
  late-2026 source found was the same aggregator's forward-looking
  application listing, not an award announcement.

Not independently confirmed by a direct `chicago.gov` fetch (same
reachability gap as every prior sweep) — a maintainer with unblocked network
access could close this out with one fetch of `chicago.gov/cdg`.

---

## 2. Chicago Prize — nothing new; one more corroborating source for the finalist figure

No evidence of any Chicago Prize activity (new call for applications, new
finalists, new winner) since the December 2025 "Reclaiming Chicago" award,
already in `chicago_prize.csv`. Targeted searches for a 2026/2027 Chicago
Prize round, and for Pritzker Traubert Foundation Chicago Prize news dated
after the 2025 winner, returned nothing.

**The 2025 finalists' $650,000 matching-grant figure** (left blank in the
CSV since August 2026 for lack of a primary source) is now corroborated by a
*third* independent source this sweep: a City Club of Chicago event page
(June 11, 2025) explicitly states each of the four 2025 finalists is
eligible for the $10M Chicago Prize itself **or** a $650,000 matching-fund
grant, naming Cottage Grove Corridor Collective and Renaissance 95 among
them — consistent with the November 2026 sweep's own finding (ABC7 +
City Club) and with the already-captured CSV rows. **Still not added to the
CSV**, per the "unverifiable amounts stay null" rule: `ptfound.org` and
`cityclub-chicago.org` both remain network-blocked from this session
(`getaddrinfo ENOTFOUND` on both), so this is still search-snippet evidence
of a primary source's content, not a direct read of that source. A
maintainer with unblocked access could likely close this out in one fetch.

No evidence found of a 2027 Chicago Prize call; this is consistent with the
~2-3 year cadence noted by prior sweeps (2020 → 2023 → 2025).

---

## 3. Foundation 990s — no newer datalake index published; nothing to check

**Method:** `projects.propublica.org` remains unresolvable from this
session (same block noted by every prior sweep since August). The IRS
e-file S3 datalake (`gt990datalake-rawdata.s3.amazonaws.com`) was directly
reachable and listable via `curl` (bucket listing, not a blocked host).
Listed `Indices/990xmls/` directly: the most recent cumulative index file is
still **`index_all_years_efiledata_xmls_created_on_2026-10-28`** (csv/json/
parquet, all last-modified 2026-10-28T06:42:13Z) — **no newer index has been
published since the November 2026 sweep used this exact same file.**

Because the November sweep already fully streamed and grepped this identical
index for all 13 tracked EINs (reported per-EIN in `sweeps/2026-11-findings.md`:
12 of 13 confirmed no newer filing beyond the October baseline; Chicago
Community Trust had one newer filing, extracted to
`sweeps/2026-11-candidate-foundation-grants.csv`, still an open,
unresolved $9,979,984 reconciliation gap in an unmerged draft PR), re-running
the identical grep against the identical file this sweep would reproduce
identical results. Skipped that redundant work rather than re-downloading
and re-grepping a 3.3GB file byte-identical to what a prior sweep already
processed — a maintainer should treat November's per-EIN table as still
current as of 2026-12-07.

**No CSV changes made.** The Chicago Community Trust reconciliation gap
flagged in November remains open and unresolved in its own unmerged draft
(`sweep/2026-11`, PR #416) — this sweep does not duplicate or re-litigate
that finding, only confirms there is nothing newer to add to it.

**Scope caveat, same as every prior sweep:** this only reflects what the
datalake has indexed and published; a filing e-filed but not yet indexed
would not appear here regardless of its actual filing date.

---

## 4. Megaprojects — 5 confirmed updates, unusually active window

Checked all priority volatile projects (Bears, One Central, Lincoln
Yards/Foundry Park, White Sox Railyards, IQMP/PsiQuantum, Bronzeville
Lakefront, Obama Center, Bally's Casino) plus a lighter pass on other
tracked projects, for anything dated between November 2, 2026 (the last
sweep) and today. This was an unusually news-dense five-week window —
Illinois' fall veto session and a cluster of stadium-adjacent announcements
produced five distinct, well-sourced developments, detailed in
`sweeps/2026-12-proposed-updates-developments_major.csv` (5 rows, 4
existing CSV rows touched). All are proposed as `investment_note` additions
for maintainer review, per the "no amount edits without 2-source
confirmation" delivery rule — none are applied directly, and none change any
`announced_investment_usd` or `status_2026` value in the committed CSV.

### Confirmed updates (see the proposed-updates CSV for full text and sourcing)

1. **White Sox "Railyards" (row: White Sox South Loop Ballpark Proposal at
   The 78)** — On Nov 24, 2026, Amtrak dropped its plan to relocate its
   maintenance operations from the South Loop rail yard to Bridgeport, after
   the Federal Railroad Administration pulled ~$659M in grant funding for
   the move. That South Loop yard was the specific parcel the Sept 2026
   sweep's own (still unapplied) proposed update identified as the
   precondition enabling Justin Ishbia's "Railyards" stadium pitch. 5-source
   confirmed (Sun-Times, WTTW, Mass Transit magazine, Fox32, Construction
   Review Online). No official declaration that the stadium concept itself
   is dead — only that the land-freeing mechanism it depended on no longer
   applies.

2. **Bally's Chicago Casino** — On Nov 17, 2026, Bally's announced a $560M
   financing package ($500M second-lien term loan + $60M from GLPI) to repay
   debt and fund completion of the Chicago casino, reaffirming an early-2027
   opening target. 4-source confirmed. Does **not** report the Aug 2026
   video-gambling-terminal dispute with the City as resolved — that remains
   open per available coverage.

3. **One Central** — Revived Nov 30/Dec 1, 2026 by Landmark Development with
   a materially scaled-down design (no construction over active rail,
   cutting the state-financing ask from ~$6.5B to under $2B via a different
   mechanism, "RREDI"), dropping the earlier Big Ten-attraction concept, and
   adding a new, Bears-unendorsed pitch for a standalone 70,000-seat domed
   stadium north of Soldier Field. 4-source confirmed (Axios, The Real Deal,
   WTTW, Yahoo Sports).

4. **Chicago Bears Stadium (Hammond, IN row)** — On Dec 3, 2026, the Illinois
   General Assembly passed the "Municipal Stadium Authority Act" (Senate
   Amendment 2 to HB 881; Senate 38-18, House 80-26-1), sent to Gov. Pritzker
   (expected, not yet confirmed, to sign as of this sweep). The Act lets
   Cook County municipalities of 70,000+ population form stadium authorities
   for pro teams, commits no state construction funding, and explicitly does
   not settle the Bears' site choice among Arlington Heights, a Chicago
   site, or Hammond. 4+ source confirmed (CBS Chicago, Sun-Times, WBEZ, NBC
   Chicago). Flagged for a maintainer: this may warrant its own tracked row
   rather than a note buried on the Hammond-specific row, since the Act
   applies generically to any qualifying Cook County municipality — not
   proposed as a new row this sweep, only flagged.

5. **Bronzeville Lakefront (Michael Reese stadium pitch)** — On Nov 12,
   2026, Capri Investment Group and GRIT Chicago unveiled an unsolicited
   $10B, 100-acre proposal combining the Michael Reese site, adjacent
   Prairie Shores, and McCormick Place Marshaling Yard air rights around a
   75,000-seat domed Bears stadium — layered on top of, not replacing, the
   existing $3.8B GRIT Bronzeville Lakefront buildout this row already
   tracks. 4-source confirmed (Sun-Times, WTTW, Axios, Construction Review
   Online). **Entity-identity caveat flagged for a maintainer:** this sweep
   could not confirm whether "GRIT Chicago" as named in this Nov 12 pitch is
   the identical consortium member already in this row's `lead_developers`
   field, or a same-named but distinct grouping — worth resolving before
   this note ships.

### Checked, no additional change found

- **Foundry Park / Lincoln Yards** — No news dated after the Oct 21, 2026
  groundbreaking already captured in the November sweep's (still unmerged)
  proposed update. Consistent with a multi-year, multi-phase buildout with
  no near-term milestone expected this soon after groundbreaking.
- **IQMP / PsiQuantum** — No construction-progress news found dated in this
  window; most recent indexed coverage still describes the Sept 2025
  groundbreaking and ongoing Phase 1 target (2027). A gap in available
  search results more likely than a gap in actual project activity.
- **Northwestern Memorial Cancer Tower** — A demolition permit for the
  existing basement at 330 E. Erie St. has been issued (contractor named:
  Lindahl Brothers), consistent with the "late 2026" timeline flagged as
  unconfirmed by the November sweep, but no source found confirms demolition
  has actually begun as of this sweep. Still unconfirmed, not proposed as an
  edit.
- **Obama Presidential Center** — No material news found; consistent with
  already-tracked "opened" status.
- **Bronzeville Lakefront's own park/infrastructure track** (distinct from
  the stadium pitch above) — No Q4 2026 completion news found for the
  2-acre park previously tracked as targeting that window.

### Secondary pass (remaining lower-priority projects)

No in-window status-change news found for: Southbridge, Riverline/Southbank,
Advocate Health South Side, Ogden Commons, Fulton Labs, Pullman hotel, 1000M,
43 Green, Halsted Landing/Pointe, Inherent L3C, Salesforce Tower, Bank of
America Tower, 1901 Project (beyond already-captured Sept 2026 design
detail), LaSalle Street Reimagined, Chase Tower Renovation, James R.
Thompson Center/Google.

---

## 5. DCEO Capital Appropriations — not a check month

Per the task's own schedule, this check runs only in January, April, July,
and October. December 2026 is not one of those months, so it was skipped
entirely this sweep. Next scheduled check: January 2027.

---

## Files changed this sweep

- `data/curated/investment-inputs/sweeps/2026-12-findings.md` — this report
- `data/curated/investment-inputs/sweeps/2026-12-proposed-updates-developments_major.csv` —
  new, 5 proposed `investment_note` additions across 4 existing
  `developments_major.csv` rows, for a human reviewer

No changes to `cdg_awards.csv`, `chicago_prize.csv`, any committed foundation
grants file, `developments_major.csv` itself, or
`dceo_capital_appropriations.csv` — nothing cleared this sweep's
verification bar for a direct edit this cycle. `npm run
data:export:investment` was **not** run — no curated input file that the
exporter reads changed.

**Standing note for whichever draft PR a maintainer reviews first:** four
consecutive sweeps (`sweep/2026-09` #288, `sweep/2026-10` #356, `sweep/2026-11`
#416, and this one) are now open as unmerged draft PRs, each building
independently from `main` per the delivery rules rather than from a prior
sweep's unreviewed state. None conflict at the file level (each sweep writes
its own dated files under `sweeps/`), but several proposed `developments_major.csv`
updates are now stacked in sequence across three of them (e.g. the Sept 2026
Railyards proposal, the Oct/Nov 2026 Foundry Park groundbreaking proposals,
and this sweep's Amtrak/Bally's/One Central/Bears-legislation/Michael-Reese
proposals) — a maintainer applying these will likely want to review and
merge them in chronological order rather than cherry-pick, since several of
this month's findings (e.g. the Railyards setback) directly follow from
facts a still-open prior draft proposed but never landed.
