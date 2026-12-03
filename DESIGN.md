---
name: campus-care-liquid-glass
version: 1.0
description: >
  Design system for the University Maintenance and Complaint Management System
  (Northern University Bangladesh). Apple Liquid Glass inspired: dark frosted glass
  cards and controls floating over a full-page campus photo. Web adaptation of the
  principles in Apple's "Adopting Liquid Glass". Not an official Apple system.
colors:
  ink: "#ffffff"
  ink-secondary: "rgba(255,255,255,0.84)"
  scrim: "linear-gradient(rgba(6,14,30,0.20), rgba(6,14,30,0.34))"
  page-fallback: "#1b3f7a"
  glass-tint: "rgba(14,24,44,0.50)"
  glass-border: "rgba(255,255,255,0.30)"
  glass-highlight-top: "rgba(255,255,255,0.50)"
  glass-highlight-bottom: "rgba(255,255,255,0.14)"
  glass-blue-tint: "rgba(0,76,180,0.72)"
  glass-solid-fallback: "#1d2a44"
  glass-blue-solid-fallback: "#0a4aa8"
  on-light-chip: "#0b2a5b"
  status-submitted: { bg: "#e6edff", text: "#1d3f9e" }
  status-assigned: { bg: "#efe6ff", text: "#4b2b9a" }
  status-in-progress: { bg: "#fff1d6", text: "#7a4a00" }
  status-resolved: { bg: "#dcf5e3", text: "#1b5e34" }
  focus-ring: "#ffffff"
typography:
  family: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif'
  display: { size: 48px, weight: 600, line-height: 1.05, tracking: -0.02em }
  stat: { size: 44px, weight: 600, tracking: -0.02em }
  title: { size: 24px, weight: 600 }
  section: { size: 20px, weight: 600 }
  body-large: { size: 19px, weight: 400, line-height: 1.45 }
  body: { size: 17px, weight: 500 }
  meta: { size: 14px, weight: 400 }
  chip: { size: 13px, weight: 500 }
rounded:
  hero-card: 48px
  card: 44px
  stat-card: 40px
  row: 32px
  icon-tile: 16px
  pill: 999px
spacing:
  page-max-width: 1120px
  page-padding: 24px
  card-padding-hero: "36px 40px 40px"
  card-padding-list: 12px
  button-gap-below-card: 12px
  section-gap: 40px
  button-height: 64px
  nav-height: 64px
  icon-button: 44px
motion:
  spring: "transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.3)"
  hover-scale: 1.03
  press-scale: 0.97
---

# Campus Care: Liquid Glass design system

## 1. Visual theme

A calm, premium interface where **content sits on a real campus photo** and the
**controls float above it as dark frosted glass**. Glass is the functional layer
(navigation, cards that hold actions, buttons). The photo is the content layer.
Everything else is white text, generous spacing, and very round corners.

Mood: quiet, modern, trustworthy. No bright colour blocks, no heavy gradients,
no neon. The only strong colour is the blue-tinted primary action and the status chips.

## 2. Background

- Full-page photo of Northern University Bangladesh (`/assets/campus.jpg`).
- CSS: `background: var(--scrim), url(/assets/campus.jpg) center / cover no-repeat fixed var(--page-fallback);`
- Always keep the scrim. It keeps white text readable on the bright sky.
- Use a photo at 1920px wide or more in production. The demo photo is 1238px and looks soft on large screens.

## 3. The glass recipe (the core token)

Use one class for every glass surface. Do not invent variants.

```css
.glass {
  position: relative;
  overflow: hidden;
  background:
    linear-gradient(115deg,
      rgba(255,255,255,.28) 0%, rgba(255,255,255,.04) 38%,
      rgba(255,255,255,.10) 62%, rgba(255,255,255,.24) 100%),
    rgba(14,24,44,.50);
  -webkit-backdrop-filter: blur(22px) saturate(170%);
  backdrop-filter: blur(22px) saturate(170%);
  border: 1px solid rgba(255,255,255,.30);
  box-shadow:
    inset 1.5px 1.5px 0 rgba(255,255,255,.50),
    inset -1.5px -1.5px 0 rgba(255,255,255,.14),
    0 18px 44px rgba(0,0,0,.30);
}
/* vertical light streak, like the reference image */
.glass::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: 62%; width: 14%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.14), transparent);
  filter: blur(6px); pointer-events: none;
}
/* primary action: same recipe, blue tint */
.glass.blue {
  background:
    linear-gradient(115deg,
      rgba(255,255,255,.34) 0%, rgba(255,255,255,.04) 40%,
      rgba(255,255,255,.12) 65%, rgba(255,255,255,.28) 100%),
    rgba(0,76,180,.72);
}
```

Fallbacks (required):

```css
@media (prefers-reduced-transparency: reduce) {
  .glass { background: #1d2a44; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .glass.blue { background: #0a4aa8; }
  .glass::after { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .btn, .row { transition: none; }
  .btn:hover, .btn:active { transform: none; }
}
```

Limit: real Liquid Glass refraction is not possible in CSS. This recipe approximates the
look with blur, edge highlights, a light streak and shadow.

## 4. Layout rules

1. **Card, then button.** An action that belongs to a card is a separate full-width
   glass pill placed directly **below** the card with a 12px gap, never inside it.
   Examples: hero card then "New complaint", tracking card then "View details",
   list card then "See all complaints".
2. **Concentric corners.** Inner radius = outer radius minus padding.
   List card: 44px radius, 12px padding, 32px rows.
3. **Glass only on the top layer.** Nav bar, cards that carry actions, buttons, filter bar.
   Do not put glass on text-only page sections or on top of other glass.
4. **Never stack glass on glass.** A glass button may sit next to a glass card, not inside it.
   Rows inside a glass card use a plain hover tint (`rgba(255,255,255,.14)`), not new glass.
5. Page container: max-width 1120px, centered, 24px side padding. Section gap 40px.
6. Floating nav: sticky, `top: 16px`, pill shape, always above content.
7. Floating filter bar: sticky, `bottom: 20px`, two glass groups (All/Open/Resolved and Filter/Sort).
   Group controls that do similar things together, separate groups by a gap.
8. Section headers use title-case ("Recent Reports", "Your Complaints").

## 5. Components

**Nav bar**: glass pill, 12px vertical padding, product name left, segmented tabs,
search and notification as 44px round glass buttons, avatar as a white circle with dark initial.
Selected tab: `rgba(255,255,255,.30)` pill with a 1px top highlight.

**Hero card**: glass, radius 48px, padding 36px 40px 40px, max-width 580px.
Small greeting (17px, secondary), display title, one-sentence status line.

**Stat card**: glass, radius 40px, padding 24px 30px. Label 15px secondary, number 44px.

**Tracking card**: glass, radius 48px. Title, location and assigned staff line, status chip,
then a 4-step stepper: Submitted, Assigned, In Progress, Resolved.
Done step: white dot with dark number. Pending step: translucent dot with a white border.

**List card**: glass, radius 44px, 12px padding, header 20px, rows 32px radius.
Row = 48px icon tile (pale colour, dark stroke icon), title 17px, meta 14px, status chip.

**Buttons**: full-width pill, height 64px, 17px weight 500, white text, glass recipe.
One blue-tint primary per screen. Hover scale 1.03, press scale 0.97, spring easing.

**Status chips**: pale solid background with dark text (see colour tokens). They stay
opaque on purpose, so status is readable on any photo.

**Icons**: 24px outline icons, 1.8px stroke, round caps. Every icon-only button needs an `aria-label`.

## 6. Complaint status model

| Status | Meaning | Chip |
|---|---|---|
| Submitted | Student sent the complaint | `status-submitted` |
| Assigned | Admin assigned maintenance staff | `status-assigned` |
| In Progress | Staff is working on it | `status-in-progress` |
| Resolved | Fixed, student notified | `status-resolved` |

Priority (admin only): Low, Medium, High, Urgent. Show as a small chip, never as a new glass surface.

## 7. Screens to build with this system

- **Student**: login/register, dashboard (this demo), new complaint form (building/room, category,
  description, photo), complaint detail with status history.
- **Admin**: dashboard with counts, complaint table with filters (category, location, status),
  assign staff, change priority, unresolved monitor.
- **Maintenance staff**: assigned list, status update, progress notes, mark resolved.

Forms: glass card, fields with `rgba(255,255,255,.12)` fill, 1px `rgba(255,255,255,.3)` border,
56px height, 20px radius, white text. Submit is the single blue glass button below the card.
Tables (admin): put on one glass card with 32px-radius rows, never one glass card per row.

## 8. Accessibility

- Body text must be white on glass with at least 4.5:1 contrast. Keep the scrim and the 0.50 tint.
  If a photo is brighter, raise the tint, do not lower the text size.
- Visible focus: `outline: 3px solid #fff; outline-offset: 3px` on every button and link.
- Respect `prefers-reduced-transparency` and `prefers-reduced-motion` (section 3).
- Touch targets are 44px or larger.
- Never use colour alone for status. Always show the status word in the chip.
- Test with a bright photo, a dark photo, and with transparency reduced.

## 9. Do and don't

Do
- Use the single `.glass` recipe for all glass.
- Put the action button below its card.
- Keep one primary (blue glass) button per view.
- Keep copy short, sentence-like, and in plain language ("Projector not working").

Don't
- Don't put glass on glass, or glass on text-only sections.
- Don't add custom blurs, coloured glows, or bright gradients.
- Don't make buttons small. Primary and card buttons are 64px high pills.
- Don't use more than the four status colours.
- Don't use emoji as icons.

## 10. Agent prompt

> Build the page using `DESIGN.md`. Use the `.glass` class for every card, nav, and button.
> Place each card's action as a full-width glass pill directly below the card with a 12px gap.
> Use the campus photo as a fixed full-page background with the scrim. Use the status chip
> colours exactly. Include the reduced-transparency and reduced-motion fallbacks.
> Stack: HTML, CSS, JavaScript frontend; Node.js and Express backend.