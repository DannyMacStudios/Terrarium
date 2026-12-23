---
name: decide
description: Walk the owner through one decision or problem, one pop-up question at a time with a recommended option, and log the answer. Use when the owner says "help me decide", "walk me through", "what should I do about", or when a problem only the owner can settle comes up.
argument-hint: "[what to decide]"
---
# Walk me through it: $ARGUMENTS
Follow `kit/guides/planning.md` (you need only its "Rules" section for one decision).
1. Search `docs/DECISIONS.md` (Standing decisions, then grep the log) and the open issues. Already decided: say so in one line and stop.
2. One question per pop-up, recommendation first, each option one line: what it gets the owner and what it costs.
3. A problem: one plain sentence on what is wrong and what it means for them, then the one question that unblocks it. Several: the one that blocks most first; the rest become issues.
4. "You pick" = take your recommendation, logged as *owner delegated*. "Later" = an issue labelled `parked`.
5. Log the answer at once: a one-liner in Standing decisions (replace any line it changes) and a log entry. Confirm it back in one line.
