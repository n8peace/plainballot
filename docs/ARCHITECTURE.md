# How Plain Ballot is built

Two separate projects: **research** happens ahead of time in [open-election-data](https://github.com/n8peace/open-election-data) and produces open data with a free API; **the site** reads those files and matches them to a voter in the browser. No AI runs between a voter's dials and their results.

```mermaid
flowchart LR
  subgraph Research["Research (open-election-data repo)"]
    L["Official candidate list<br/>npm run ca:list"] --> I["Contest inputs<br/>data/research/"]
    I --> A["3 independent agents<br/>Claude Code · Codex · API model"]
    A --> V{"Quote found on the<br/>cited page?"}
    V -- no --> X[Dropped]
    V -- yes --> C{"Agents agree?"}
    C -- "not yet" --> A
    C -- yes --> P["Open data + free API<br/>ODbL"]
  end

  subgraph Site["The site (plainballot.com)"]
    U["Voter: issues + dials<br/>or their own words"] --> M
    AD["Address"] --> G["Census geocoder → districts<br/>lib/address/census.ts"]
    G --> B["Contests for those districts<br/>lib/ballot/"]
    P --> B
    B --> M["Matching (arithmetic, in the browser)<br/>lib/match.ts"]
    M --> R["Ballot with fit %, reasons, quotes"]
  end

  R -- "Not right?" --> Q["GitHub issue → fresh agents recheck<br/>open-election-data"]
  Q --> P
  N["Nightly: refetch every source<br/>open-election-data"] --> P
```

## The pieces

| Piece | What it does | Code |
|---|---|---|
| Dials | 18 issues, each end worded the way its supporters would say it | [lib/issues.ts](../lib/issues.ts) |
| Own words | A small model reads a voter's sentence into dial settings. It names sides in words; code converts them to numbers. | [lib/ai/interpret.ts](../lib/ai/interpret.ts) |
| Districts | U.S. Census geocoder and California community college boundaries turn an address into district keys like `ca/cd-10` and `ca/ccd-san-mateo-county` | [lib/address/census.ts](../lib/address/census.ts) |
| Ballot | Researched contests matched by district, in printed-ballot order. A sample ballot fills in when nothing's researched. | [lib/ballot/](../lib/ballot/) |
| Matching | Weighted distance between a voter's dial and each choice's position. Unknown positions are left out, never guessed. | [lib/match.ts](../lib/match.ts) |
| Research | Agents, agreement rules and quote checks | [open-election-data](https://github.com/n8peace/open-election-data) |
| Protection | Rate limits, bot checks, spend caps, size and time limits | [docs/security.md](security.md) |

## Held positions

When a quote is no longer on its source page, the research data can take the position down and mark it held. The marker sits on the choice, next to `stances`, keyed by issue id:

```json
{
  "name": "Pat Example",
  "stances": {},
  "held": {
    "housing": { "reason": "source-changed", "sourceUrl": "https://example.com/issues" }
  }
}
```

- `held` is optional. Leave it out when nothing is held; data without it works as it always has.
- `reason` is always `"source-changed"`.
- `sourceUrl` is the address the position had, and must start with `http://` or `https://`. Don't add the side, the claim or the quote.
- Move the issue out of `stances` when you hold it, and back when the quote returns. If an issue is in both, held wins and the position is dropped on load.
- Keep the issue in the contest's `issues` list, or the site has no row to show the label on.

**A bad hold must not be published.** The research repo's build should stop with an error on an unknown `reason`, a missing or non-web `sourceUrl`, or an unknown issue id. If one gets through anyway, the site logs it and keeps the race and every candidate:

- Bad `reason` or `sourceUrl`: the issue is still held, with the label and no link.
- Unknown issue id, or a `held` that isn't an object: we can't tell which position is held. The race shows no match to anyone, and each issue where that candidate has no position shows the held label, because any of them could be the held one.

Race pages (`/r/...`) are cached for 24 hours, so an old quote can stay on one for up to a day after its hold is published.

The site shows "Source changed. We are rechecking this." with a link to the original source ([lib/types.ts](../lib/types.ts), `HELD_LABEL`). A held position is never scored. If it is on an issue the voter set, nobody in that race gets a fit, a leader or a pick, and the race says "No best match shown. We are rechecking a source in this race." (`rechecking` in [lib/match.ts](../lib/match.ts)). AI assistants get it as `held`, apart from `positions`.

## Checks on every change

| Check | Runs | Catches |
|---|---|---|
| Tests, types, lint | Every push and pull request ([ci.yml](../.github/workflows/ci.yml)) | Broken matching, and asymmetry: mirrored dials must give mirrored results ([tests/neutrality.test.ts](../tests/neutrality.test.ts)) |
| Bias review | Pull requests, except drafts and automated dependency updates ([bias-check.yml](../.github/workflows/bias-check.yml)) | Loaded wording, one-sided logic, selective research. Three models from different companies; blocks when two agree on a serious concern. |
