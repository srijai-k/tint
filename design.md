# Tint design rules

Built from the reference shots the user picked (Dec 2026). Picture 3 ("Sound
Intelligence / Featured Sounds / Music Library") is the base for everything.
Picture 1 gives the player and lyrics, picture 4 the "what's the vibe?" screen.
Nothing outside these references.

## Room
- Every screen is dark: warm near-black `#0C0A0B`. No light theme.
- Colour comes from two places only: the mood or album art as soft light
  behind the content, and the copper "made for you" card. Everything else is greyscale.

## Type (Geist)
- Screen titles: two lines, 30/34, semibold, -0.02em. Line 1 white, line 2 grey
  (`rgba(255,255,255,0.42)`): "Sound / Intelligence", "Music / Library".
- Big numbers: 46, regular, with a small grey unit after (18h 42m, 24 tracks).
- Card titles 15 medium white. Meta 13 regular grey. Values in meta are white.
- Spaced caps label (11, semibold, +0.4em) only above the featured title.
- No serif, no italic, no Inter.

## Surfaces
- Cards: radius 30, gradient from `#1D191A` (top) to `#141112` (bottom),
  1px `rgba(255,255,255,0.05)` edge, padding 22. A small `›` or `↗` top right
  in grey when the card opens something.
- Made-for-you card: copper gradient `#231716 → #3F2620 → #6A3D2C`, warm glow, dotted
  arc motif. Used for the made-for-you playlist entry and listening stats.
- Chips: pill, `rgba(255,255,255,0.07)`, tiny round avatar + 12px text.
- No visible grid lines, no hairline tables, no boxed layouts.

## Controls
- Round icon buttons 44, filled `#1C1819`, grey icon (search, back, more).
- Primary action: white pill or white circle with a near-black icon.
- Secondary: filled dark pill `#1C1819` with white text. No outline buttons.
- Tab bar: one small capsule at the bottom centre, `#1A1718`, round 48px icon
  slots; the active slot is `#2B2627` with a white icon.

## Media
- Album art: rounded squares (radius 14-28) in lists and the player; round
  discs in the featured carousel and library cards.
- Featured screen: blurred album art fills the background, dimmed to the room.

## Motion
- Things rise and fade in (expo-out). Discs and the dial glide, never jump.
