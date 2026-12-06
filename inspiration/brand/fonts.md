# Cribl brand fonts (source: brand guidelines, pasted by user 2026-12-04)

## Primary: Wix Madefor (Google Fonts)
- **Wix Madefor Display**: longer headlines/subheads (7+ words), large-format copy. Weights 400, 500, 600, 700, 800.
- **Wix Madefor Text**: body copy, emails, CTA buttons, product UI. Weights 400-800, with italics.
- Guideline: prefer lighter weights (Regular, Medium, Semibold). Bold sparingly, 1-2 words per phrase.

## Secondary accent: Space Grotesk (Google Fonts)
- Weights 300-700.
- Use for: emphasized words in headlines (1-2 max), short subheads (5-6 words max), eyebrows/labels (3-4 words max), design accents in diagrams.
- Eyebrows/labels: tracking about +10-20%.
- Not for large areas of copy; default to Wix when copy length varies.
- Marketing only, not product UI.

## Code
- Product code: Source Code Pro.
- "Terminal green" on dark backgrounds pairs with Ubuntu Mono.

## Emphasis techniques
- Mix Light/Regular with Semibold/Bold to emphasize a word or phrase.
- Mix Wix with Space Grotesk, especially for code/dev references.
- Box highlight: a solid palette color (or subtle tint) behind a word or phrase.

## Notes for this app
- Google Fonts `<link>` is the guideline's suggested embed; in this app prefer bundling the fonts (e.g. @fontsource npm packages) so they load inside the sandboxed iframe and are available when drawing share images to canvas.
