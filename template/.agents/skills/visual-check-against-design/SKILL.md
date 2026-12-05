---
name: visual-check-against-design
description: Checks a UI change against its design reference (a design frame, mock-up or screenshot) and records the result. Use when a task implements or polishes a screen, popup, dialog or theme, when a design id is mentioned, or before marking a design as implemented. Covers finding the reference, taking measurements, viewports, themes, languages, screenshots and the pull request evidence. Read-only on the design tool.
---

# Check a UI change against its design

## 1. Find the reference

1. The change's `design.md` and `proposal.md` (Design field) name the reference: a design id, a link, or an image in the repository.
2. The design tool is **read-only** for you. Do not write, rename, comment or change a status there. Writes of any kind need the maintainer's explicit approval for that exact item.
3. If you cannot read the reference (no access, no tool), say so and mark the item `blocked`. Do not draw the layout from memory or by eye.

## 2. Take values from the reference

Read, do not estimate: sizes, spacing, radii, typography, token names, icon names and states (default, hover, focus, disabled).

- Colours come from tokens only. Map each reference colour to its token.
- Do not invent product commands or screens. If the reference lacks something the code needs, list it in the report.
- Decisions already accepted live in `docs/adr/` and in the change. Do not reopen them.

## 3. Implement, then measure

Prefer assertions on measurable values over screenshots: bounding box width of a panel, computed CSS custom properties, focus order, visible text per locale.

## 4. Run it at the standard sizes

Use the project's viewport helper for three sizes (for example 1280x720, 1024x640 and 1280x557). Also check light and dark themes, every shipped language (longer strings must not overflow or clip), and keyboard use: Tab order, Esc, Enter.

## 5. Take screenshots for comparison

Save one screenshot per viewport and theme into a gitignored artifacts folder and compare it with the reference side by side. Do not commit screenshots unless the task names a folder for them. Do not add pixel-golden UI tests unless the task asks.

## 6. Record the result

- Pull request description: one row per reference with what was taken from where, what still differs, and the viewports, themes and languages you ran.
- Claim "implemented" only when no known difference remains. Otherwise keep the current status and list the differences.
- Never set an approval or "ready" status in the design tool yourself. The maintainer's yes in chat comes first.
