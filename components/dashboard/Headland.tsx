/** A small two-ink coastal engraving for Home. The foreground uses the theme's
 *  paper and ink colors so the line work also reads on the night palette. */
export function Headland() {
  return (
    <svg className="home-headland" viewBox="0 0 550 156" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="ark-cliff" width="4" height="7" patternTransform="rotate(25)" patternUnits="userSpaceOnUse">
          <path d="M1 0v7" stroke="currentColor" strokeWidth="1.3" />
        </pattern>
        <pattern id="ark-sea" width="107" height="13" patternUnits="userSpaceOnUse">
          <path d="M1 1h22m4 0h6m10 8h20m6 0h3M19 5h44m14-2h23M2 12h9m80 0h16" stroke="currentColor" strokeWidth=".75" />
        </pattern>
        <path id="ark-pine" d="M0 0v-3l-5 1 3-4-2 1 2-4-1 1 3-10L3-8 2-9l2 4-2-1 3 4-4-1v3Z" />
      </defs>
      <circle cx="332" cy="53" r="24" fill="var(--sky-disc)" />
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path opacity=".35" strokeWidth=".8" d="M45 89h83m12 0h34M214 53h57m-28-4h50m-34-4h13m70-17h30m-16-4h24m65 25h75m-48-4h42m-22-4h11M120 75h47m17 0h27m81-9h30m14 0h24" />
        <path opacity=".18" fill="currentColor" d="M0 116l70-12 14 2 37-14 12 1 43-11 16 6 29-11 8 1 12-6 30 11 17-3 18 3 25-8 10 2 34-12 49 24 126 13v16Z" />
        <path opacity=".3" fill="currentColor" d="M0 118l68-6 22-7 35-6 17 4 31-8 29 6 18 3 44-12 17 4 45-12 22 3 16 11 48 6v14Z" />
        <path fill="var(--sky-paper)" d="M0 118h550v40H0" stroke="none" />
        <path opacity=".58" d="M0 118h400m-282 8h57m35 4h28m-72 9h100m36 5h71m-35-6h66m-240 13h52m-8-29h27m46 3h82" strokeWidth=".9" />
        <path fill="url(#ark-sea)" opacity=".6" stroke="none" d="M0 119h550v40H0z" />
        {/* Sail and birds */}
        <path fill="currentColor" d="M242 124h23l-5 3h-14Zm12-4h-10l10-18Z" />
        <path d="M254 123v-22l8 20h-5m18-80q5-2 9 3 1-5 6-6m-24-6q3-1 6 2 1-3 4-4m12 26q3-1 6 2 1-3 4-4" strokeWidth="1.25" />
        {/* Lighthouse and keeper's cottage */}
        <g transform="translate(407 0)" strokeWidth="1.5" fill="var(--sky-paper)">
          <path d="M-11 83-6 40H6l5 43Z" />
          <path d="M0 41h6l5 42H5Z" stroke="none" fill="url(#ark-cliff)" />
          <path d="M-10 39h20l-3 4H-7zm3-1V28H7v10Z" />
          <path d="M-9 28 0 22l9 6Zm9-6v-4m-10 21v-5h20v5M-3 29v5m6-5v5m-10 16H7l1 7H-8zM-1 64v3m0 8v6" fill="currentColor" />
          <path d="M13 85V72l8-7h17l9 8v12Z" />
          <path d="m21 65 7 8h19l-9-8Zm-2 12v3m13-3v3m7-3v3" fill="currentColor" />
          <path d="M-44 86v-7l33-5m-24 9v-7m12 6v-7" />
        </g>
        <g fill="currentColor" stroke="none">
          <use href="#ark-pine" transform="translate(356 94) scale(.8)" />
          <use href="#ark-pine" transform="translate(366 91) scale(1.25)" />
          <use href="#ark-pine" transform="translate(374 90)" />
          <use href="#ark-pine" transform="translate(463 84) scale(1.4)" />
          <use href="#ark-pine" transform="translate(475 87) scale(1.8)" />
          <use href="#ark-pine" transform="translate(488 89) scale(1.15)" />
          <use href="#ark-pine" transform="translate(510 90) scale(2.3)" />
          <use href="#ark-pine" transform="translate(530 92) scale(3.6)" />
          <use href="#ark-pine" transform="translate(548 95) scale(2.9)" />
        </g>
        <path d="m302 126 14-9 10-1 8-14 18-5 3-6 21-6 9-1 11-5 22 3 8-2 28 2 16-3 26 6 30-6 24 6v54l-91-9-73-6Z" fill="var(--sky-paper)" />
        <path fill="url(#ark-cliff)" d="m302 126 20-6 13-17 17-5 5-6 36-8 12 3 25-4 27 5-19 22-73 15Z" />
        <path fill="currentColor" d="m307 125 19-6 10-15 11-3-15 20 18-3 9-20 19-8-12 15 15-8-5 12 20-16 25-4-25 17 20-3 40-14 28-6 66 4v69H396l16-11-29-1-4-6-35-2 15-6Z" />
        <path stroke="var(--sky-paper)" strokeWidth="1.2" d="m349 128 48-12 14-10 52-14m-81 42 22-5 5-6 47-13 16-9 56-11m-124 53 34-7 25-14 60-17m-88 45 53-22 56-15m-73 37 53-19 26-5m-40 22 40-10" opacity=".7" />
        <path fill="currentColor" d="m276 137 14-7 8 4 7-1 7 4Zm48 12 9-6 12-1 14 6Z" />
      </g>
    </svg>
  );
}
