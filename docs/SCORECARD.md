# The scorecard
*The same seven measurements after every work window, so one window can be compared with the next. It advises. The owner's keep or undo decides.*

Run it with `node tools/scorecard.js`. It plays the world's rules by command, with no browser, so the numbers are the same on any computer. The measurements are fixed: a window may not change what a line measures to make its own number look better. Adding a line is a decision for the owner.

| Line | What it measures | Better is |
| :-- | :-- | :-- |
| Alive at a glance | The longest wait, over ten new jars, before anything visibly moves | Lower. Over 5 seconds is a fail |
| Things to do | Ways a player can change the world | Higher |
| Living things | Kinds of plant and creature in the jar | Higher |
| Rules of the world | Rules the world follows, each with a test | Higher, as long as each can be seen in play |
| Life while away | How long a closed jar keeps changing before it stands still | Higher |
| Room to grow | Minutes of looked-after play before the last new thing appears | Higher |
| Weight | What a phone has to download | Lower. Over 150 kB needs a reason |

## Two checks beside the numbers
- **All checks green:** `node kit/check.js` says `ALL GOOD`. A window with a failing check does not merge.
- **The real-device checklist** in `RULES.md`: only a person holding a phone can tick these.

## What the scorecard cannot see
Whether the jar is nice to look at, and whether anyone would come back to it. That is what the keep or undo vote is for.
