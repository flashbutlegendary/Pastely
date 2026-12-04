# Pastely Design System (`DESIGN.md`)

> **Version:** 1.2.0 Proposal  
> **Direction:** Precision Digital Utility — Dark-first charcoal, electric blue signature, expressive typography, restrained depth.

---

## 1. Visual Identity & Core Principles

Pastely is a fast, private, cross-device clipboard and text/OCR/voice transfer utility. It should feel like a **precision instrument**—akin to Raycast, Linear, or a modern hardware-inspired tool—rather than a generic SaaS dashboard.

- **Dark-First Charcoal:** Deep neutral charcoal (`#090A0F`) avoids the muddy navy cast of generic dark themes and makes electric blue pop cleanly.
- **Electric Blue Signature:** `#2563EB` / `#3B82F6` is reserved for primary actions, active states, focus rings, and the share-code identity. No purple/emerald/amber rainbow clutter.
- **Polished Light Theme:** Built on crisp cool-alabaster (`#F8FAFC`) and pure white (`#FFFFFF`) elevated surfaces with slate hairlines—not a naive color inversion.
- **Restraint Over Decoration:** No decorative dot grids, no floating aurora blobs, no multi-color text gradients, and no excessive glassmorphism.

---

## 2. Color Token System

All surface, border, and text tokens map to CSS custom properties in `style.css` so light and dark modes stay 100% consistent.

### Dark Theme (Default)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#090A0F` | Page background |
| `--bg-surface` | `#11131C` | Primary cards, Studio Console, modals |
| `--bg-subtle` | `#181B28` | Inputs, nested panels, inactive tabs |
| `--bg-hover` | `#202436` | Hover states, secondary button hover |
| `--bg-glass` | `rgba(17, 19, 28, 0.82)` | Sticky navbar & modal backdrop |
| `--border-default` | `rgba(255, 255, 255, 0.08)` | Hairline borders |
| `--border-strong` | `rgba(255, 255, 255, 0.16)` | Hover & active borders |
| `--text-primary` | `#F4F6FB` | Headings, primary copy, code text |
| `--text-secondary` | `#9CA3B8` | Descriptions, labels, nav links |
| `--text-muted` | `#6B7280` | Placeholders, captions, timestamps |

### Light Theme
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | Page background |
| `--bg-surface` | `#FFFFFF` | Primary cards, Studio Console, modals |
| `--bg-subtle` | `#F1F5F9` | Inputs, nested panels, inactive tabs |
| `--bg-hover` | `#E2E8F0` | Hover states, secondary button hover |
| `--bg-glass` | `rgba(248, 250, 252, 0.85)` | Sticky navbar & modal backdrop |
| `--border-default` | `rgba(15, 23, 42, 0.09)` | Hairline borders |
| `--border-strong` | `rgba(15, 23, 42, 0.18)` | Hover & active borders |
| `--text-primary` | `#0F172A` | Headings, primary copy, code text |
| `--text-secondary` | `#475569` | Descriptions, labels, nav links |
| `--text-muted` | `#64748B` | Placeholders, captions, timestamps |

### Brand & Semantic Accents
| Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--brand-primary` | `#3B82F6` | `#2563EB` | Primary CTAs, active tabs, key accents |
| `--brand-hover` | `#2563EB` | `#1D4ED8` | Primary button hover |
| `--brand-tint` | `rgba(59, 130, 246, 0.12)` | `rgba(37, 99, 235, 0.08)` | Active pills, subtle badges |
| `--focus-ring` | `0 0 0 2px rgba(59, 130, 246, 0.45)` | `0 0 0 2px rgba(37, 99, 235, 0.35)` | `:focus-visible` ring |
| `--status-success` | `#10B981` | `#059669` | Encryption verified, copy success |
| `--status-danger` | `#EF4444` | `#DC2626` | Errors, destructive delete actions |

---

## 3. Typography System

- **UI & Display:** `Instrument Sans` (`400`, `500`, `600`, `700`)
- **Code & Share Codes:** `Geist Mono` (`400`, `500`, `600`, `700`) with `font-variant-numeric: tabular-nums`

| Role | Size / Line-Height | Weight | Tracking | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Hero H1** | `clamp(2.25rem, 5vw, 3.5rem)` / `1.08` | `700` | `-0.03em` | Crisp neutral text; single electric-blue accent span |
| **Page Title (H1)** | `1.75rem` (`28px`) / `1.2` | `700` | `-0.02em` | Used on Create, Receive, History, Security |
| **Section / Card Title** | `1.125rem` (`18px`) / `1.3` | `600` | `-0.01em` | Clear hierarchy without shouty caps |
| **Body** | `0.9375rem` (`15px`) / `1.55` | `400` | `0` | Comfortable reading width (`max-w-2xl`) |
| **Form Label** | `0.8125rem` (`13px`) / `1.4` | `500` | `0` | Sentence case; replaces tiny `10px` uppercase labels |
| **Monospace Editor** | `0.875rem` (`14px`) / `1.6` | `400` | `0` | `Geist Mono` inside paste/view areas |
| **Caption / Meta** | `0.75rem` (`12px`) / `1.4` | `500` | `0` | Minimum readable size across the app |

---

## 4. Spacing, Sizing & Layout Rules

- **Base Unit:** `4px` / `8px` grid.
- **Container Widths:**
  - App shell max-width: `1120px` (`max-w-6xl`), `px-4 sm:px-6`.
  - Studio Console & Create/History: `max-w-3xl` (`768px`).
  - Receive / Auth / Key Prompt: `max-w-md` (`448px`).
- **Radius Scale:**
  - Inputs, buttons, tabs: `10px` (`rounded-[10px]` / `rounded-xl`).
  - Primary cards & modals: `16px` (`rounded-2xl`).
  - Pills & badges: `9999px` (`rounded-full`).
- **Density:** Keep vertical padding tight (`p-5 sm:p-6` on cards, `gap-4` between form groups) so the primary action is always visible above the fold.

---

## 5. Component Specifications

- **Buttons:**
  - *Primary:* Solid `--brand-primary`, `#FFFFFF` text, `font-semibold`, `min-h-[44px]`, subtle `inset 0 1px 0 rgba(255,255,255,0.15)`.
  - *Secondary:* `--bg-subtle`, `1px solid --border-default`, `--text-primary`, hover `--bg-hover`.
  - *Ghost / Danger:* Transparent background; `--status-danger` text with `rgba(239, 68, 68, 0.1)` hover tint.
- **Inputs & Textareas:**
  - `--bg-subtle` fill, `1px solid --border-default`, `10px` radius, `px-3.5 py-2.5`.
  - Focus: `--bg-surface` fill, `border-color: --brand-primary`, `--focus-ring`.
  - Icons inside inputs must be vertically centered (`top-1/2 -translate-y-1/2`).
- **Segmented Tabs (Studio Console):**
  - `--bg-subtle` track (`p-1`, `rounded-xl`, `1px solid --border-default`).
  - Active tab: `--bg-surface` (in light) or `--brand-primary` (in dark) with crisp contrast, `font-semibold`.
- **Cards:**
  - Solid `--bg-surface` with `1px solid --border-default`—no heavy drop shadows in dark mode; subtle `0 1px 3px rgba(15,23,42,0.06)` in light mode.
- **Modals & Sticky Navbar:**
  - Selective glassmorphism: `background: var(--bg-glass); backdrop-filter: blur(12px);` with `1px solid --border-default`.
- **Navigation:**
  - Desktop & Mobile share the same core destinations (`Create`, `Receive`, `History`, `Security`) plus utility actions (`Theme`, `GitHub`, `Support` styled in neutral/blue rather than amber).

---

## 6. Share-Code Component Design

The 6-character share code is Pastely's signature interaction:
- **Display (Success / View):** Large `Geist Mono` (`clamp(2rem, 6vw, 3.25rem)`), `font-bold`, `tracking-[0.18em]`, `tabular-nums`, solid `--text-primary` (no fading gradient text) inside a `--bg-subtle` container with one-click Copy and QR trigger.
- **Input (Quick Receive & `#/join`):** Unified 6-cell `.code-digit-input` grid using `width: clamp(2.5rem, 11vw, 3.25rem)` and `height: clamp(3.25rem, 13vw, 4rem)` so all 6 cells fit comfortably on `360px` mobile screens without horizontal overflow.

---

## 7. States: Loading, Success, Error & Empty

- **Loading:** Clean inline spinner or subtle skeleton shimmer (`--bg-subtle` to `--bg-hover`) matching exact content dimensions.
- **Success:** Crisp `--status-success` check icon + brief confirmation state (e.g., button label swaps to `Copied` for `1.5s`).
- **Error:** `1px solid rgba(239, 68, 68, 0.25)` banner with `rgba(239, 68, 68, 0.08)` tint, `--status-danger` icon, and clear recovery copy.
- **Empty State (History):** Centered icon in `--bg-subtle` badge, concise 1-line explanation, and a single Primary CTA (`Create First Paste`). Expired items remain deletable.

---

## 8. Motion & Interaction Guidelines

- **Timing:** `150ms–200ms` with `cubic-bezier(0.16, 1, 0.3, 1)` for UI transitions (tabs, hover, focus, modals).
- **Restraint:** No continuous pulsing dots or floating background animations.
- **Reduced Motion:** Respect `@media (prefers-reduced-motion: reduce)` by disabling all transitions and transforms.

---

## 9. Responsive Behaviour

- **Desktop (`>= 1024px`):** Full horizontal navbar, 2-column form options, comfortable `max-w-3xl` Studio Console.
- **Tablet (`640px–1023px`):** Collapsible mobile menu, preserved 2-column option grids.
- **Mobile (`< 640px`):** Single-column stacked controls, `44px` minimum touch targets on all buttons/links, fluid 6-digit code cells, and horizontally scrollable Studio tabs with clean padding.

---

## 10. Accessibility & Contrast

- **Contrast:** All primary text meets WCAG AA (`>= 4.5:1` for body, `>= 3:1` for large headings). Minimum font size is `12px`.
- **Keyboard:** Visible `:focus-visible` rings (`--focus-ring`) on every interactive element; full `Tab` and `Arrow` key support in the 6-digit code input.
- **Semantics:** Proper `role="tablist"`, `aria-selected`, `aria-label`, and `aria-expanded` attributes.
