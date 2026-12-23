# Guided planning: one question at a time
The owner's words: **"Don't just spit problems at me, walk me through it!"**

## When
A new project (the kickoff), any decision that changes the goal, what users notice, money, or is hard to undo, every `checkpoint` issue, and any problem only the owner can settle. Small details that are easy to change later are not questions: pick the safer option, say which in a line, keep going.

## Rules
1. **One question per pop-up** (`AskUserQuestion`), a short header, 2 to 4 options. Leave the built-in "Other" box alone; it is how the owner says "later" or gives their own idea. Say roughly how many are left ("Question 3 of about 10").
2. **Your pick first, labelled "(Recommended)"**, its description starting with why it fits this owner and project. Every option's description is one line: what it gets them and what it costs (money, time, what they give up).
3. **No pop-up** (chat or text): the same question as a numbered list, recommendation first and marked, ending "Reply with a number or your own words."
4. **Walk through problems, never list them:** one plain sentence on what is wrong and what it means, then the one question that unblocks it. Several: the one that blocks most first; the rest become issues.
5. **Look before you ask:** never ask what `docs/DECISIONS.md`, the issues, `kit.json` or an earlier answer already settles. Before proposing a new service or account, read the owner's toolbox (`template/TOOLS-ON-HAND.md` in the template repo; at kickoff it is still in this repo) and offer what they already have first.
6. **Plain language:** define a technical word the first time, with an everyday comparison when it helps.
7. **Log each answer at once** in `docs/DECISIONS.md` (a Standing decisions one-liner plus a log entry), commit, and push every few answers so nothing is lost.
8. **"You pick"** = your recommendation, logged as *owner delegated*. **"Later"** = an issue labelled `parked`.
9. **Recap before building:** the mission and the decisions in a short list, then one pop-up: **Looks right (Recommended)** / **Change something**.
10. **Decisions stay decided.** Only the owner reopens one; if new facts suggest a change, ask it like any other question.
11. **Show, don't describe, a look.** When the options differ in how something looks or is laid out (a screen, a colour scheme, a card), make a mockup of each option before asking, labelled with the option's name. Use the first of these the session can do: a picture or page the session can show the owner directly; one small page per option in `mockups/` on the branch, opened through the host's preview link; a text sketch in the pop-up option's preview box. Two or three options, the same content in each so only the look differs. `mockups/` never merges to `main`: delete it before the pull request.

### A good question
> **Header:** Who it's for · **Question:** Who is version 1 for? (Question 2 of about 10)
> 1. **Just me (Recommended):** no sign-in or passwords, so it ships weeks sooner. Sharing can come later.
> 2. **Family and friends:** a simple sign-in and some privacy care.
> 3. **Anyone (public or paid):** accounts, a privacy policy, store or payment rules.
