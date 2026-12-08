/**
 * The site's logo, drawn once for every place it appears: the header and the
 * docs layout (Logo.astro) and the social cards (src/pages/og/_card.ts).
 * A shield holding three claw strokes: policy-bounded agents.
 */
export const logo = {
  width: 32,
  height: 32,
  paths: [
    // Shield outline
    "M16 2.6l10.4 4.1v8.6c0 6.2-4.4 11.3-10.4 13.7C10 26.6 5.6 21.5 5.6 15.3V6.7L16 2.6z",
    // Three claw strokes inside the shield
    "M11.1 11.4c1.1 2.6 1.9 5.3 2.1 8.1h2.1c-.2-2.9-1-5.6-2.1-8.1h-2.1z",
    "M15 11.4c1.1 2.6 1.9 5.3 2.1 8.1h2.1c-.2-2.9-1-5.6-2.1-8.1H15z",
    "M18.9 11.4c1.1 2.6 1.9 5.3 2.1 8.1h2.1c-.2-2.9-1-5.6-2.1-8.1h-2.1z",
  ],
};
