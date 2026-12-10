# LEDGA Design System

Brand palette (centralised in css/theme.css): navy #071D42, teal #087E91, green #00B86B, background #F4F7FA, text #142033 / #687589, border #E4EAF0. Logo assets (Concept 3, cropped from the approved reference): assets/ledga-logo.png, ledga-logo-compact.png, ledga-emblem.png, ledga-logo-on-dark.png, favicon.png, icon-192.png. Older token values below are superseded by css/theme.css.

This document is the source of truth for LEDGA's visual tokens. Components should use CSS custom properties rather than hardcoded colors.

## Color Tokens

### Primary

- `--color-primary-900`: `#3D2B1F` — deep ink brown for dark text and high-contrast backgrounds.
- `--color-primary-700`: `#A8553F` — accessible terracotta for the main brand color and primary buttons. The requested `#CC785C` was darkened because white text on it measures only 3.28:1; this shade measures 5.20:1.
- `--color-primary-500`: `#D97757` — warm coral-orange for interactive and hover states.

### Supporting / Neutral

- `--color-soft-accent`: `#F4E9DD` — soft warm cream for light sections and card fills.
- `--color-gray-900`: `#1F1B16` — warm near-black body text.
- `--color-gray-600`: `#6B5F54` — warm gray-brown secondary text.
- `--color-gray-300`: `#D9CFC2` — warm borders and muted content on dark surfaces.
- `--color-gray-100`: `#F7F3EC` — warm page and section background.
- `--color-white`: `#FFFFFF`.

### Semantic Financial States

These values are fixed and must not be themed to the brand palette:

- `--color-success`: `#1E8E5A` — completed or positive financial state.
- `--color-warning`: `#B7791F` — upcoming or attention-required payment.
- `--color-danger`: `#C0362C` — overdue or negative financial state.

Green, amber, and red are reserved for financial meaning and must never be used decoratively.

## Usage Rules

- Primary CTA buttons use `--color-primary-700` with white text; hover uses `--color-primary-500`.
- Links, focus outlines, active navigation, and selected controls use `--color-primary-500` or `--color-primary-700`.
- Light section backgrounds and fills use `--color-soft-accent` or `--color-gray-100`.
- Do not hardcode palette hex values in components or styles. Add a token here before introducing a new color.
- All interactive controls need a visible `:focus-visible` outline.

## Typography

Use the existing modern system sans-serif stack. Body text is 16px with a 1.6 line height. Headings use the existing responsive scale: approximately 48px / 32px for H1 and 32px / 24px for H2 on desktop / mobile.

## Accessibility

The contrast ratio of `--color-primary-700` on white is 5.20:1. The contrast ratio of `--color-gray-900` on `--color-gray-100` is 15.48:1. Both meet the 4.5:1 body-text target.

Respect `prefers-reduced-motion: reduce` and never rely on color alone to communicate financial status.
