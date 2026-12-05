---
name: Cal
description: A personal Android nutrition log where every day is a pantry jar that fills in layers.
colors:
  ground: "#141017"
  surface-1: "#1C1720"
  surface-2: "#26202B"
  surface-3: "#302935"
  line: "#3A3240"
  line-soft: "#241E28"
  ink: "#F4EFE7"
  ink-2: "#B9AFBD"
  ink-3: "#978C9C"
  semola: "#E9B949"
  semola-text: "#E9B949"
  olio: "#9DB24C"
  bresaola: "#E0677C"
  acqua: "#6BB8E8"
  on-accent: "#141017"
  accent-soft: "#3A3022"
  error: "#FF7A59"
  error-soft: "#3D1F1A"
  warning: "#F0A04B"
  warning-soft: "#3A2A18"
  plate-bg: "#F4EFE7"
  plate-ink: "#141017"
  plate-ink-2: "#5C5161"
  plate-line: "#DDD3C8"
  scrim: "rgba(8,6,10,0.62)"
  nav-bar: "#1C1720"
  nav-indicator: "#3A3022"
  skeleton-highlight: "#2E2733"
  ground-light: "#F6F1EA"
  surface-1-light: "#FFFDF9"
  surface-2-light: "#EEE7DE"
  surface-3-light: "#E4DBD0"
  line-light: "#D8CEC2"
  line-soft-light: "#E9E1D7"
  ink-light: "#1C1620"
  ink-2-light: "#574D5C"
  ink-3-light: "#6E6473"
  semola-light: "#E0A62E"
  semola-text-light: "#8A5F0B"
  olio-light: "#7E9A2C"
  bresaola-light: "#D2566F"
  acqua-light: "#3D93CC"
  on-accent-light: "#1C1620"
  accent-soft-light: "#F5E4BC"
  error-light: "#C2412A"
  error-soft-light: "#F8DED6"
  warning-light: "#A85E0C"
  warning-soft-light: "#F7E3C9"
  plate-bg-light: "#1C1620"
  plate-ink-light: "#F6F1EA"
  plate-ink-2-light: "#B9AFBD"
  plate-line-light: "#3A3240"
  scrim-light: "rgba(28,22,32,0.45)"
  nav-bar-light: "#FFFDF9"
  nav-indicator-light: "#F5E4BC"
  skeleton-highlight-light: "#F6F0E8"
typography:
  display:
    fontFamily: "Archivo"
    fontSize: "64px"
    fontWeight: 800
    lineHeight: "64px"
    letterSpacing: "-2.4px"
  numeral:
    fontFamily: "Archivo"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "38px"
    letterSpacing: "-1px"
  headline:
    fontFamily: "Archivo"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: "32px"
    letterSpacing: "-0.5px"
  title-large:
    fontFamily: "Archivo"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "26px"
    letterSpacing: "-0.2px"
  title:
    fontFamily: "Archivo"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "22px"
    letterSpacing: "-0.1px"
  body:
    fontFamily: "Archivo"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "21px"
    letterSpacing: "0px"
  body-strong:
    fontFamily: "Archivo"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "21px"
    letterSpacing: "0px"
  body-small:
    fontFamily: "Archivo"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
    letterSpacing: "0px"
  label:
    fontFamily: "Archivo"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "16px"
    letterSpacing: "0.1px"
  caption:
    fontFamily: "Archivo"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.1px"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
  xxxl: "32px"
  gutter: "20px"
components:
  button-filled:
    backgroundColor: "{colors.semola}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-filled-large:
    backgroundColor: "{colors.semola}"
    textColor: "{colors.on-accent}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "56px"
  button-tonal:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-outlined:
    backgroundColor: "transparent"
    textColor: "{colors.semola-text}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.semola-text}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.error}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  button-danger-text:
    backgroundColor: "transparent"
    textColor: "{colors.error}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "48px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "34px"
  chip-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.semola-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "34px"
  segmented-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.semola-text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "44px"
  text-field:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "52px"
  top-app-bar:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    height: "64px"
  nav-bar:
    backgroundColor: "{colors.nav-bar}"
    textColor: "{colors.ink-2}"
    typography: "{typography.caption}"
    height: "80px"
  nav-indicator:
    backgroundColor: "{colors.nav-indicator}"
    rounded: "{rounded.pill}"
    width: "64px"
    height: "32px"
  nav-scanner:
    backgroundColor: "{colors.semola}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    width: "64px"
    height: "44px"
  list-row:
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    padding: "10px 20px"
    height: "56px"
  card:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.lg}"
    padding: "16px"
  quick-action:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.lg}"
    height: "70px"
  write-entry:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "60px"
  write-row:
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    padding: "12px 20px"
  write-row-heavy:
    textColor: "{colors.warning}"
    typography: "{typography.body-strong}"
    padding: "12px 20px 12px 17px"
  notice:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "12px"
  notice-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "12px"
  snackbar:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.plate-ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    padding: "8px 8px 8px 16px"
    height: "52px"
  sheet:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    rounded: "28px"
  dialog:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "28px"
    padding: "24px"
  remaining-plate:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.plate-ink}"
    typography: "{typography.display}"
    rounded: "{rounded.xl}"
    padding: "18px 18px 14px"
  weight-plate:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.plate-ink}"
    typography: "{typography.display}"
    rounded: "{rounded.xl}"
    padding: "16px 20px 18px"
  day-jar:
    backgroundColor: "{colors.surface-1}"
    rounded: "22px"
    width: "112px"
    height: "206px"
  day-jar-compact:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.md}"
    width: "52px"
    height: "112px"
  macro-rail:
    backgroundColor: "{colors.surface-2}"
    rounded: "4px"
    height: "8px"
  macro-band:
    backgroundColor: "{colors.surface-2}"
    rounded: "2px"
    height: "4px"
---

# Design System: Cal

<!-- impeccable:design-map -->
Name: Cal
Colors: primary: semola #E9B949; secondary: olio #9DB24C; tertiary: error #FF7A59; neutral: ground #141017; primary: semola-text #E9B949; primary: on-accent #141017; primary: accent-soft #3A3022 (+49 more in the sidecar)
Fonts: Archivo (display, numeral, headline, title-large, title, body, body-strong, body-small, label, caption)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 20px, xxl 24px, xxxl 32px, gutter 20px
Radius: sm 8px, md 12px, lg 16px, xl 20px, pill 999px
North Star: "La Dispensa"
Rules:
- The Pantry Legend Rule. Bresaola is protein, semola is carbohydrate, olio is fat, acqua is water, everywhere: jar layers, rails, meal bands, shelf columns, chip dots, swatches.
- The One Plate Rule. A screen carries at most one inverted plate (mozzarella in dark, aubergine in light), and it holds the figure that matters: "kcal rimanenti" on Home, the day's water on Acqua, the last weighing on Peso.
- The No-Verdict Rule. Going past a goal is stated, never alarmed: "kcal oltre l'obiettivo", "+12 g oltre l'obiettivo" in apricot on the macro rows, a 3 dp ink mark at the end of the rail, the hatched excess in the jar.
- The One Grotesque Rule. Archivo is the only typeface.
- The Tabular Figure Rule. Every number that sits in a column, updates in place, or is compared (plate, macro rows, nutrient table and strip, meal kcal, chart readouts, times) sets tabular figures.
- The Reader's Scale Rule. Type is sp and follows the system font size up to 1.6x.
- The Shared Rail Rule. Every progress bar on a screen starts at the same x: a 116 dp label column, a 12 dp gap, then the bar to the gutter.
- (+6 more)
Don't:
- Don't add box shadows or Material elevation to any surface; raise by tone.
- Don't introduce a second typeface, an uppercase label style, or type below the 12 sp caption.
- Don't add a second action colour; bresaola, olio and acqua are data colours and appear on a control only to name the thing it measures.
- Don't place more than one inverted plate on a screen.
- Don't colour-code provenance, and don't use the dashed line for anything but goals and AI estimates.
- Don't use paprika or any red to describe how much someone ate or how far past a goal they are.
- Don't shrink figures to fit a narrow screen or a large font scale; wrap or regroup by whole cells.
- Don't build an Activity-style calorie ring with three rainbow macro cards.
Full: .impeccable/design-full.md (read a section when you need its detail)
