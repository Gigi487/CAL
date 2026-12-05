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

## Overview

**Creative North Star: "La Dispensa"**

Cal is a pantry at night. The ground is dark aubergine, the ink is mozzarella, and the only colours that carry meaning come from three staples on the shelf: bresaola for protein, semola for carbohydrate, olio for fat, with acqua for water. The day is a jar that fills from the bottom in those layers toward a dashed goal line, and the one number that matters sits on a single inverted plate beside it. Everything else is set like a nutrition label or a pantry inventory: one grotesque, tabular figures, hairline rules.

Density is that of a well-set label: tight rows, generous separation between groups, nothing boxed that a ruled line can hold. Structure is Material 3 (navigation bar, top app bar, outlined fields, filled and tonal buttons, modal bottom sheets, 48 dp targets) dressed entirely in the pantry palette. Dark is the primary theme; light is the same system with the plate inverted to aubergine. All frontmatter `px` values are density-independent: dp for layout, sp for type.

Honesty is a visual property here. Provenance is drawn as line form, estimates are dashed, and going past a goal is stated without alarm colour. Motion has one authored moment, the pour of new layers into the jar; every other change is a 150 to 250 ms state transition, and "Rimuovi animazioni" turns all of it into cuts. The direction explicitly rejects the Activity-style calorie ring flanked by three rainbow macro cards.

**Key Characteristics:**
- Aubergine ground, mozzarella ink, three food-derived data colours that are also the macronutrient legend.
- Semola gold is the single action colour: filled buttons, the Scanner pill, focus, caret, selected states.
- One inverted plate per screen carries the headline figure.
- Archivo only, ranked by weight and size, tabular figures for every number.
- Flat: depth by tone steps and hairline rules, never shadows.
- Provenance as line form on a fixed column; every progress bar starts on one shared rail.
- One authored motion (the jar pour); spring press feedback with haptics; everything collapses to cuts under reduced motion.

## Colors

A dark aubergine pantry with warm mozzarella ink, one gold action colour, and three staple colours that double as the macro legend; light theme mirrors every role on flour paper.

### Primary
- **Semola Gold** (#E9B949; light #E0A62E): the single action and focus colour, and the carbohydrate layer. Filled buttons, the Scanner pill in the navigation bar, focused field borders, caret and text selection, switch track when on, the moving-average line in the weight chart.
- **Semola Text** (#E9B949; light #8A5F0B): semola used as text or line art on the ground: text buttons, outlined-button labels, section-title actions, selected-chip and selected-segment labels, icons in quick actions and ruled text actions, the avatar initial. In light theme it darkens to toasted semola so text keeps contrast; fills keep #E0A62E.
- **Semola Wash** (#3A3022; light #F5E4BC): the selected container. Selected chips and segments, the navigation indicator pill (`nav-indicator` carries the same value).
- **Aubergine on Gold** (#141017; light #1C1620): text and icons on semola fills.

### Secondary
The pantry legend. Data colours, not decoration.
- **Bresaola Rose** (#E0677C; light #D2566F): protein. Bottom layer of the jar and of every stacked column or band, protein rail and swatch.
- **Olio Green** (#9DB24C; light #7E9A2C): fat. Top layer of the jar, fat rail and swatch.
- **Acqua Blue** (#6BB8E8; light #3D93CC): water. The water quick-action icon, the water rail on the Acqua screen.

### Tertiary
Status, used sparingly and only for real states.
- **Apricot** (#F0A04B; light #A85E0C) on **Apricot Wash** (#3A2A18; light #F7E3C9): suspect or unusual values to check. Flagged field borders at 2 dp, flagged table rows, flagged provenance marks, warning notices, and a guessed amount that weighs on the day (an ≈ estimate of a food at 300 kcal per 100 g or more in the sentence rows); and, as the one data use the owner asked for, the "+12 g oltre l'obiettivo" status of a macro row past its goal, so the overshoot reads at a glance.
- **Paprika** (#FF7A59; light #C2412A) on **Paprika Wash** (#3D1F1A; light #F8DED6): failures and destructive actions only. Error field borders and messages, error notices and snackbars, the danger button.

### Neutral
- **Aubergine Night** (#141017; light Flour Paper #F6F1EA): the screen ground under everything, including pinned footers.
- **Aubergine Shelf** (#1C1720; light #FFFDF9): first tone step. Field fill, quick-action tiles, sheets, jar interior, navigation bar (`nav-bar`), cards.
- **Raised Aubergine** (#26202B; light #EEE7DE): second step. Tonal buttons, icon-button and stepper fills, notices, dialogs, rail and band tracks, avatar, empty-state icon disc.
- **Top Aubergine** (#302935; light #E4DBD0): third step, rare. Switch track when off, busy camera shutter.
- **Aubergine Rule** (#3A3240; light #D8CEC2): hairline dividers, outlines of chips, outlined buttons, segmented controls and resting fields, jar border, sheet handle.
- **Faint Rule** (#241E28; light #E9E1D7): the quieter divider between list rows, table rows, chart gridlines, the navigation bar and footer top edges.
- **Mozzarella Ink** (#F4EFE7; light #1C1620): primary text and icons, the dashed goal line, the over-goal mark on a rail.
- **Lilac Ash** (#B9AFBD; light #574D5C): secondary text, units, inactive navigation, provenance marks.
- **Dusk Ash** (#978C9C; light #6E6473): tertiary text, placeholders, chart axes, meal times, chevrons.
- **Mozzarella Plate** (#F4EFE7, ink #141017, secondary ink #5C5161, rule #DDD3C8; light inverts to plate #1C1620, ink #F6F1EA, secondary #B9AFBD, rule #3A3240): the inverted plate and the snackbar.
- **Night Scrim** (rgba(8,6,10,0.62); light rgba(28,22,32,0.45)): behind sheets and dialogs.
- **Loading Shelf** (#2E2733; light #F6F0E8): skeleton blocks.

### Named Rules
**The Pantry Legend Rule.** Bresaola is protein, semola is carbohydrate, olio is fat, acqua is water, everywhere: jar layers, rails, meal bands, shelf columns, chip dots, swatches. Colours come from the theme's macro mapping, never picked per screen, and stacks always run bresaola at the bottom, then semola, then olio.

**The One Plate Rule.** A screen carries at most one inverted plate (mozzarella in dark, aubergine in light), and it holds the figure that matters: "kcal rimanenti" on Home, the day's water on Acqua, the last weighing on Peso. The snackbar borrows the plate tone as Material's inverse surface; it is transient and does not count.

**The No-Verdict Rule.** Going past a goal is stated, never alarmed: "kcal oltre l'obiettivo", "+12 g oltre l'obiettivo" in apricot on the macro rows, a 3 dp ink mark at the end of the rail, the hatched excess in the jar. Paprika is reserved for failures and never describes how much someone ate; apricot marks values that need checking and, as its one data use, the over-goal status of a macro row.

## Typography

**Display Font:** Archivo (bundled with the app, weights 400 to 800)
**Body Font:** Archivo
**Label/Mono Font:** Archivo, with tabular figures for numbers

**Character:** One sturdy grotesque doing every job, ranked by weight and size steps of about 1.18. Heavy and tightly tracked at the top for figures, plain and open in running text, so the screen reads like a printed label rather than a dashboard.

### Hierarchy
- **Display** (800, 64/64 sp, -2.4): the plate figure only (Home, Acqua, Peso). It is already large, so it holds its size at large system font scales (`maxFontSizeMultiplier` 1) and fits to width down to 0.6 only for extreme values.
- **Numeral** (700, 34/38 sp, -1): the kcal total on meal and food detail screens.
- **Headline** (700, 26/32 sp, -0.5): screen titles and the Home greeting ("Buon pomeriggio, Luca").
- **Title Large** (700, 20/26 sp, -0.2): section titles ("Pasti"), sheet and dialog titles.
- **Title** (600, 17/22 sp, -0.1): top app bar title, the kcal figure on a meal row, empty-state title, large button label.
- **Body** (400, 15/21 sp) and **Body Strong** (600, 15/21 sp): running text and field input; row titles, macro names, table values, medium button labels.
- **Body Small** (400, 13/18 sp): subtitles, secondary row lines, notices, snackbar, insight line.
- **Label** (600, 13/16 sp, +0.1): chips, segmented buttons, text actions, field labels, plate footer figures.
- **Caption** (500, 12/16 sp, +0.1): navigation labels, units, grid cell names, quick-action labels, legends. Caption is the floor; nothing is set smaller.

### Named Rules
**The One Grotesque Rule.** Archivo is the only typeface. Rank comes from weight and size; there is no second family, no italic voice, no uppercase label style.

**The Tabular Figure Rule.** Every number that sits in a column, updates in place, or is compared (plate, macro rows, nutrient table and strip, meal kcal, chart readouts, times) sets tabular figures.

**The Reader's Scale Rule.** Type is sp and follows the system font size up to 1.6x. Layouts answer a larger scale by wrapping and regrouping by whole cells, never by shrinking numbers; only the 64 sp plate figure holds still.

## Layout

Portrait phone, edge-to-edge: screens draw under the system bars on the ground colour and pad content with the insets. The horizontal gutter is 20 dp on every screen; spacing steps are 4, 8, 12, 16, 20, 24 and 32 dp, with tight gaps inside a group (2 to 8 dp) and 12 to 16 dp between groups.

Rows are the default container. List rows are at least 56 dp (meal rows 72 dp), divided by Faint Rule hairlines and padded 20 dp horizontally. Secondary nutrients form one ruled strip (hairline top and bottom, hairline between cells) instead of tiles. Chip rows scroll horizontally and bleed to the screen edge with the 20 dp gutter as padding.

The bottom of the screen belongs to the navigation bar (80 dp plus the system inset). Snackbars float 12 dp above it; pinned footers sit on the ground colour behind a Faint Rule hairline with the primary action full width.

### Named Rules
**The Shared Rail Rule.** Every progress bar on a screen starts at the same x: a 116 dp label column, a 12 dp gap, then the bar to the gutter. Macro rows, meal bands and their P · C · G figures all align to this rail.

**The Whole Cell Rule.** Grids reflow by whole cells, never by shrinking contents: quick actions run four across and regroup two by two under 340 dp of width; the nutrient strip shows only the nutrients known for the day, up to five cells in one row (four at system font sizes of 1.15x and above), and wraps three per row beyond that, closing an incomplete last row with empty ruled cells.

**The Fixed Provenance Column Rule.** In nutrient tables the source marks live in a fixed 46 dp column at the right edge, headed "Fonte", after 96 dp value columns, so where a number comes from reads down one line.

## Elevation & Depth

The system is flat. Depth is tonal: ground, then Aubergine Shelf, then Raised Aubergine, then Top Aubergine, with hairline rules dividing rather than lifting. Sheets and dialogs separate from the screen by the scrim and their tone, not by a shadow. The only shadow in the app is a soft text shadow under the hint on the live camera viewfinder, where text sits on an uncontrolled image.

### Named Rules
**The Tone-Not-Shadow Rule.** Raise a surface by stepping its tone (Shelf for fields, tiles, sheets and the jar; Raised for tonal buttons, notices, dialogs and tracks). No box shadow and no Material elevation on any surface.

**The Hairline Rule.** Rows, strips and footers are divided by one-device-pixel hairlines in Aubergine Rule or Faint Rule. Two heavier rules exist: a 2 dp ink rule under a nutrient table header, and a double hairline in plate rule above the plate's footer.

## Shapes

Corners step with the size of the thing: 8 dp for chips, editable table cells and skeletons; 12 dp for fields, notices, the snackbar and the compact jar; 16 dp for cards, quick-action tiles and the camera guide; 20 dp for the plate; 22 dp for the hero jar; 28 dp for sheets (top corners) and dialogs. Full pills are for pressable controls and bars: buttons, the navigation indicator, the Scanner pill, segmented buttons, the "Aggiungi" pill on empty meals, rail and band tracks. Avatars, stepper buttons and the empty-state icon disc are circles. Legend swatches are small rounded squares (12 dp at radius 3 beside macro names, 8 to 10 dp at radius 2 in chips and legends), not dots.

Three line geometries carry meaning. The goal is always a dashed line (1.5 dp stroke, 5 on 4 off) in the jar, across the shelf chart and in its legend: ink at 0.7 to 0.75 opacity over empty space, Aubergine on Gold at 0.85 where it crosses the jar's layers. Energy past the goal in the jar is a 45° hatch (1.5 dp Aubergine on Gold strokes every 7 dp at 30%) over the layer colours. Provenance is a short horizontal mark whose form, not colour, names the source.

### Named Rules
**The Line-Form Provenance Rule.** A solid 4 dp bar is "Letto dall'etichetta"; a solid bar with a gap is "Letto dall'AI sull'etichetta"; a thin 1 dp line is "Da database"; a double line is "Calcolato"; a dashed line is "Stimato dall'AI"; a dotted line is "Inserito da te" or "Aggiunta rapida". Marks are 18 dp wide (14 dp inline in rows), drawn in Lilac Ash, apricot when the value is flagged, and explained by a legend listing only the forms present.

**The Pill-Is-For-Pressing Rule.** Pill radius belongs to pressable controls and to bars. Containers stay between 12 and 28 dp, and chips are squared at 8 dp so they never read as buttons.

## Components

### Buttons
Confident pills that do one thing each.
- **Shape:** full pill (999 dp); 48 dp tall, 56 dp for the large primary action in footers and sheets; 22 dp side padding (12 dp for text buttons); Lucide icon at 20 dp, stroke 2, 8 dp before the label.
- **Primary (filled):** semola fill, aubergine label; a light haptic tick on press. One per screen region, usually the footer action ("Aggiungi al diario").
- **Tonal:** Raised Aubergine fill, ink label; secondary actions and empty-state actions.
- **Outlined:** transparent with a 1 dp Aubergine Rule outline, semola-text label.
- **Text:** transparent, semola-text label; dialog cancel, inline actions.
- **Danger:** Paprika Wash fill, paprika label; only for destructive confirmation.
- **Danger text:** transparent, paprika label and icon, 12 dp side padding like the text button; for a destructive action that a confirmation dialog follows ("Elimina pesata" in the weight sheet, under the filled save). The dialog's confirm stays the filled danger button, so the paprika fill appears only at the moment of decision.
- **Press / Disabled / Loading:** every press goes through one pressable that adds the Android ripple (mozzarella at 10% in dark, aubergine at 8% in light) and a spring scale to 0.97 (damping 22, stiffness 420, mass 0.6); disabled drops to 0.45 opacity; loading swaps the icon for a spinner in the label colour.
- **Icon buttons:** 48 dp circles with 24 dp Lucide icons at stroke 1.9, transparent by default, Raised Aubergine when tonal or selected, semola when filled; press scale 0.92.

### Chips
- **Style:** 34 dp tall inside a 48 dp touch row, 8 dp corners, 12 dp side padding, 1 dp Aubergine Rule outline, label type in ink; optional 16 dp icon in Lilac Ash or an 8 dp legend swatch.
- **State:** selected fills and outlines in Semola Wash, adds a 16 dp check and turns the label semola-text; selection haptic, no ripple. Used for filters, units, periods and meal choice, always in horizontally scrolling rows.

### Segmented buttons
A 44 dp pill outlined in Aubergine Rule, segments split by 2 px hairlines; the selected segment fills Semola Wash with a semola-text label.

### Cards / Containers
- **Corner Style:** 16 dp.
- **Background:** Aubergine Shelf, or Raised Aubergine for a second level.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** none.
- **Internal Padding:** 16 dp.
- **Use:** only for a tonal summary block on detail screens (food, meal, goals, the observations of a day or a week). Home and lists use ruled rows instead; the daily insight is a ruled line, not a card.

### Quick actions
Four logging cells under the strip: Aubergine Shelf tiles, 70 dp tall, 16 dp corners, 8 dp apart, a 24 dp Lucide icon in semola-text (acqua for water) over a centred caption ("Scrivi", "Scansiona", "Cerca", "+250 ml"); light haptic. Further actions sit in one ruled row of text actions with 18 dp semola-text icons, divided by vertical hairlines.

### Inputs / Fields
- **Style:** outlined Material field, Aubergine Shelf fill, 12 dp corners, 52 dp minimum height (96 dp multiline), 14 dp side padding, 1 dp Aubergine Rule border; label above in label type and Lilac Ash, help below in caption.
- **Focus:** border goes to 2 dp semola; caret and selection are semola.
- **Error / Flagged:** error is a 2 dp paprika border with the message in paprika caption below; a suspect value is a 2 dp apricot border and never auto-corrected. Numeric fields accept "12,5" and "12.5".
- **Steppers:** 52 dp Raised Aubergine circles with Minus and Plus at 20 dp either side of the field; selection haptic.
- **Switch rows:** 64 dp rows, title in body-strong with help in body-small; track semola when on, Top Aubergine when off.
- **Editable table cells:** 40 dp boxes with 8 dp corners, right-aligned tabular value and the unit in caption.

### Navigation
- **Bar:** custom Material navigation bar, 80 dp plus the system inset, Aubergine Shelf with a Faint Rule hairline on top; five destinations: "Home", "Diario", "Scanner", "Progressi", "Profilo".
- **Items:** 24 dp Lucide icons (stroke 2.1 active, 1.8 at rest) above caption labels; active is ink with a 64 by 32 dp Semola Wash indicator pill that fades and widens in from 0.6 over 200 ms; inactive is Lilac Ash; selection haptic, press scale 0.94, tabs cross-fade.
- **Scanner:** the centre destination is a filled semola pill, 64 by 44 dp, aubergine icon at 26 dp, medium haptic. It opens the full-screen camera rather than a tab and never shows a selected state.
- **Top app bar:** 64 dp; back arrow icon button, title in title type with an optional body-small subtitle in Lilac Ash, up to three icon actions. On Home the bar is the day navigator: "Oggi" with the date, previous and next arrows, calendar and the avatar.
- **Section titles:** title-large heading with an optional semola-text text action on the right, 48 dp tall.

### Feedback
- **Notices:** inline, 12 dp corners, 12 dp padding, 18 dp Lucide icon; info and offline on Raised Aubergine with Lilac Ash text, warning on Apricot Wash and error on Paprika Wash with ink text and the icon in the status colour.
- **Snackbar:** plate tone, 12 dp corners, 52 dp minimum, 12 dp from the screen edges; body-small message with a body-strong action such as "Annulla"; enters with a 200 ms fade-up and leaves with a 150 ms fade-down; error snackbars use Paprika Wash.
- **Empty states:** centred, a 56 dp Raised Aubergine disc with a 26 dp icon, title, body in Lilac Ash (max 320 dp) and a tonal action.
- **Skeletons:** Loading Shelf blocks at 8 dp corners with a slow 900 ms opacity pulse, static under reduced motion.

### Write entry and sentence rows ("Scrivi cosa hai mangiato")
- **Write entry:** at the top of a meal, a pressable that looks like a field: Aubergine Shelf fill, 1 dp Aubergine Rule border, 12 dp corners, 60 dp minimum, 16 dp sides; a 20 dp PencilLine in semola-text, then "Scrivi cosa hai mangiato" in body-strong over a one-line caption in Dusk Ash. Light haptic, press scale 0.98. It opens the full-screen write screen with the keyboard up; the sentence is never typed in place.
- **Write screen:** a multiline field under the top bar, the meal chips and a date chip preselected from the sentence (with a body-small "Pasto e giorno presi dalla frase: «ieri sera»" line), then the rows to confirm, and three example sentences as tappable body-small lines in Lilac Ash while the field is empty. Footer: the total in tabular body-strong ("≈ 820 kcal", ≈ when any amount is a guess) over the count in caption ("3 voci"), and the large filled "Aggiungi a Pranzo".
- **Food row:** ruled list row, 20 dp sides, 12 dp vertical, Faint Rule hairline. Name in body-strong (tap to change the food) over the words as written in caption Lilac Ash, with "imparato da te" when a learned rule chose the food; on the right the amount in tabular body-strong, prefixed "≈ " when Cal guessed it, and the kcal in tabular caption under it. Under that, when the amount was guessed, the Poco / Normale / Tanto chips (one-off, they teach nothing); then a 104 dp grams field (one decimal, "g" or "ml" suffix) with 40 dp change and remove icon buttons in Lilac Ash, kept as one group on the right under the amount. The chips never break across lines: when they and the group do not fit side by side (a 412 dp phone), the group moves to its own line.
- **Heavy estimate:** a guessed amount of a food at 300 kcal per 100 g or more (oil, butter, cheese, nuts, sugar, sauces) is the only row that is highlighted: a 3 dp apricot left edge (the row's padding drops to 17 dp so the text stays on the gutter), the amount in apricot, and the caption "Molto calorico: controlla la quantità." in apricot. Every other estimate keeps only its ≈, so the highlight stays rare enough to mean something.
- **Unmatched row:** the words in quotes, "Non trovato nel tuo database" in caption, and a tonal "Cerca «…»" button that opens the search already filled. A sentence with no food at all shows an info notice and a "Cerca nel database" button, never an error.
- **In the diary:** an entry logged from a guess keeps "≈" before its amount until the user sets the quantity.

### Observations
Neutral sentences computed on the phone from the logged numbers, never advice. The day's observation on Home is a ruled line with a chevron that opens the Observations screen; the meal screen carries an "Osservazioni" card (tonal level 2) under the composition. The Observations screen: the day's sentences in a tonal card, then the meals as list rows (meal name, its first observation as the subtitle, chevron to the meal), then the last seven days in a second card, closing with the body-small note that these describe the numbers and are not medical advice. Each sentence is a body-small bullet line with its figures inline, in ink when it notes something going well and in Lilac Ash otherwise; no icons, no colour, no scores.

### Sheets and dialogs
- **Bottom sheet:** Aubergine Shelf with 28 dp top corners, a 36 by 4 dp handle in Aubergine Rule, title-large header; height follows content up to 90%; springs in (damping 26, stiffness 260), closes on scrim tap, Back, or a swipe past 120 dp.
- **Dialog:** Raised Aubergine, 28 dp corners, 24 dp padding, text cancel plus filled or danger confirm. Reserved for decisions that must interrupt, mainly destructive ones.

### Day Jar (signature)
The day as a pantry jar: 112 by 206 dp in the Home hero (52 by 112 dp compact in the Diario header and progress shelf), 1.5 dp Aubergine Rule border, Aubergine Shelf interior. Energy from each macro stacks bottom-up in bresaola, semola, olio toward the dashed goal line. The goal sits on the line as a tag, centred: the figure in tabular caption Lilac Ash (up to 1.3x font scale) on an Aubergine Shelf chip, 20 dp tall with 6 dp side padding and 4 dp corners; each half of the line starts its dashes 4 dp from the tag, so both sides break evenly. Compact jars draw the line alone. Past the goal the jar rescales so the whole day fits, the goal line follows with the same spring and turns Aubergine on Gold, and the energy above it keeps its layer colours under the diagonal hatch. When an entry is saved the new layers pour in and settle with one soft overshoot (spring damping 17, stiffness 150, mass 1); under reduced motion they cut to place.

### Remaining Plate (signature)
The one inverted plate: mozzarella in dark, aubergine in light, 20 dp corners, 18 dp padding. The display figure counts to its new value in about 260 ms (cubic ease-out, instant under reduced motion) above "kcal rimanenti" or "kcal oltre l'obiettivo" in body-strong; a footer behind a double plate-rule hairline reads "consumed / goal kcal" and the percentage in tabular label type.

**The weight plate (Peso).** Peso's one inverted plate, same tone and 20 dp corners, padded 16 dp top, 20 dp sides, 18 dp bottom, lines 2 dp apart, no footer rule. It reads the end of the line on the chart. Top to bottom: a body-small caption in plate secondary ink ("Ultima pesata, ieri, 07:30"; "Prima pesata" with a single day of data); the display figure, always with one decimal ("89,9"), with the unit in title-large, held at font scale 1 and fitted to width down to 0.6; a pace line in body-strong plate ink ("In calo · −1,0 kg a settimana", the least-squares slope through the weighings of the last four weeks), or, before three days of weighings a week apart, the body-small plate-secondary note "Il ritmo settimanale compare dopo 7 giorni di pesate"; then, in body-small plate-secondary ink, the step from the weighing before ("−0,3 kg dalla pesata precedente (1 dic)", or "Come la pesata precedente (…)"). While a weighing is selected on the trend chart the plate reads it instead: caption = the day and time ("Domenica 15 novembre · 07:10"), figure = that weighing, body-strong its step from the weighing before, and body-small its note or "Tocca qui per tornare all'ultima pesata". In that state the whole plate is a button that returns to the last weighing: plate-rule ripple, no press scale, a selection haptic.

### Macro rows, bands and the nutrient strip
Three rows on the shared rail: a 12 dp swatch and body-strong name in the label column; consumed in body-strong over "/ goal g · %" in body-small Lilac Ash, with "mancano 97 g" in Lilac Ash or "+12 g oltre l'obiettivo" in apricot on the right; an 8 dp rail in the macro colour on a Raised Aubergine track, with a 3 dp ink end mark when over. Meal rows repeat the composition as a 4 dp band from the same rail. The nutrient strip shows only nutrients known for the day, caption name over body-strong tabular value, sodium riding under salt, partial sums prefixed "≥".

### Nutrient table (Conferma)
EU declaration order; names in body-strong, sub-rows ("di cui saturi", "di cui zuccheri", kJ) indented 14 dp in body-small Lilac Ash; values right-aligned and tabular with the unit in caption; Faint Rule between rows, a 2 dp ink rule under the header; the fixed "Fonte" column of provenance marks on the right, and a legend underneath. Flagged rows tint Apricot Wash when read-only.

### Weekly history (Peso)
The period's weighings grouped by calendar week, newest first, 30 rows at a time with a "Mostra altre" text button. Week headers are label type in Lilac Ash ("Questa settimana", "Settimana scorsa", "16–22 nov"), with "media 72,6 kg" in tabular body-small Lilac Ash on the right when the week holds more than one weighing. Rows follow the list-row frame (56 dp minimum, 20 dp padding, Faint Rule hairline) but lead with the day in body rather than body-strong ("Lunedì 30 novembre"), time · note in body-small Lilac Ash under it, and the weight in tabular body-strong on the right. Tap edits in the sheet, long press asks to delete; the row of the weighing selected on the chart is tinted Aubergine Shelf. Rows take the ripple without a press scale.

### Charts
- **Shelf chart ("la mensola"):** each day is a column stacked in the jar's layer order (at most 28 dp wide, 3 dp top corner), Faint Rule gridlines, Dusk Ash axis, the dashed goal line with its legend ("obiettivo 2.400 kcal"); tapping a column dims the others to 45% and writes its reading above the plot.
- **Trend chart (weight, "il tracciato"):** weight over a real time axis, 220 dp of plot plus the tick area, full width inside the gutter.
  - *Periods:* a segmented control offers only the periods the data fills: "1 mese", "3 mesi", "1 anno" each appear once the first weighing is older than the window, "Tutto" always; with one choice there is no control. The default is "3 mesi" when available, otherwise "Tutto". Under it, body-small Lilac Ash states the window and the count ("6 set – 4 dic 2026 · 50 pesate"). No period ever opens on an empty chart, so there is no empty-period state.
  - *Window:* trailing periods end today. "Tutto" starts on the first weighing and ends today, unless the quiet stretch since the last weighing is longer than the data itself; then it ends with the data, so old weighings are not pushed into a corner. The window is never narrower than a week; a shorter span sits centred in its week.
  - *Value axis:* on the right edge, caption-size Dusk Ash figures (following font scale up to 1.3x) on round Faint Rule gridlines across the plot, at least 2 kg (4 lb) wide so a flat month is not drawn as a mountain range.
  - *Time axis:* no vertical gridlines; each kept tick is a 4 dp Aubergine Rule mark under the plot with its label beneath. Under ten days every day; up to six weeks every seventh day counted back from the end, the month under it where it changes; beyond that the first of each month, the year under it where it changes. "oggi" is always kept when inside the window, in strong (bold) ink. Labels that would touch are dropped, keeping the most recent.
  - *Marks:* one 2.5 dp semola monotone curve with round caps and joins passes through every weighing in time order (same-day weighings in the order they were logged); being monotone it never swings above or below the two weighings it joins, so it shows no weight nobody had. It breaks across pauses longer than 28 days. Each weighing is a 3.5 dp semola dot ringed 1.5 dp in the ground while weighings stand at least 9 dp apart on average; packed tighter, the line alone carries them (a weighing alone in its run keeps its dot). The last weighing ends the line in a 5.5 dp semola dot ringed 2 dp in the ground: the plate's figure. No moving average is drawn: a trailing average lags a change by days and runs beside the weighings instead of through them.
  - *Selection:* a tap, or a horizontal drag along the plot, snaps to the nearest weighing with a selection haptic each time it reaches a new one; tapping the selected weighing again lets it go. Selected: a 1 dp Dusk Ash vertical guide, a 5.5 dp ink dot ringed in the ground, the line and the other dots at 50%. The reading is written on the plate, not above the plot. For screen readers the chart is adjustable, stepping weighing by weighing.
  - *Motion:* changing period fades the new plot in over 200 ms; none under reduced motion.
  - *Legend:* none: there is one series, and the plate names what it shows.
- **Split bar:** a 14 dp, 8 dp-cornered bar of energy shares with swatch labels underneath.

### Scanner viewfinder
Camera chrome is theme-independent: mozzarella icons and labels on black, 48 dp icon buttons (close, torch, gallery) on an aubergine scrim at 55%, and one 16 dp-cornered guide frame with a 2 dp mozzarella outline that turns semola while a barcode is looked up. There are no modes: a barcode is read on its own as soon as it enters the frame, and the round shutter (semola ring, mozzarella core) reads the nutrition table in the frame. Under the frame, a body-strong hint ("Inquadra il codice a barre o la tabella nutrizionale") over a body-small line in mozzarella at 82%, both with a soft text shadow.

## Do's and Don'ts

### Do:
- **Do** take every colour from the theme palette and its `-light` counterpart, and macro colours from the pantry mapping (bresaola protein, semola carbohydrate, olio fat, acqua water).
- **Do** keep every touch target at least 48 dp; draw smaller visuals (34 dp chips, 32 dp indicator) inside a 48 dp hit area.
- **Do** set tabular figures on every number in a column, a total, or a value that updates.
- **Do** start every progress bar on the shared rail (116 dp label column plus 12 dp gap from the 20 dp gutter).
- **Do** show where each value comes from with a line-form provenance mark in a fixed right column, plus a legend of the forms present.
- **Do** divide content with hairline rules and tone steps; use a card only for a tonal summary block on a detail screen.
- **Do** route every press through the shared pressable (ripple, 0.97 spring scale, haptic where it confirms an action) and keep state transitions between 150 and 250 ms.
- **Do** honour "Rimuovi animazioni": springs and timings drop to zero duration and the jar's layers cut to place.
- **Do** state over-goal values neutrally ("kcal oltre l'obiettivo", the macro rows' over status in apricot, the jar's hatch) and flag suspect values in apricot without correcting them.

### Don't:
- **Don't** add box shadows or Material elevation to any surface; raise by tone.
- **Don't** introduce a second typeface, an uppercase label style, or type below the 12 sp caption.
- **Don't** add a second action colour; bresaola, olio and acqua are data colours and appear on a control only to name the thing it measures.
- **Don't** place more than one inverted plate on a screen.
- **Don't** colour-code provenance, and don't use the dashed line for anything but goals and AI estimates.
- **Don't** use paprika or any red to describe how much someone ate or how far past a goal they are.
- **Don't** shrink figures to fit a narrow screen or a large font scale; wrap or regroup by whole cells.
- **Don't** build an Activity-style calorie ring with three rainbow macro cards.
