/** Companion to the Home headland, drawn in the same two inks. */
export function Observatory() {
  return (
    <svg aria-hidden="true" className="atlas-sky" viewBox="0 0 452 154" fill="none">
      <defs>
        <pattern id="atlas-hatch" patternUnits="userSpaceOnUse" width="4" height="7" patternTransform="rotate(28)">
          <path d="M1 0v7" stroke="currentColor" strokeWidth="1.2" />
        </pattern>
        <path id="atlas-tree" d="M0 0v-4l-6 2 4-7-3 2 4-8-2 1 3-12 4 13-2-2 3 8-2-1 3 6-5-2v4Z" />
      </defs>
      <circle cx="231" cy="58" r="24" fill="var(--sky-disc)" />
      <path d="M138 120Q135 20 275 9m-95 83Q222-17 407 40m-26 48q-30-46-87-50" stroke="currentColor" strokeDasharray="2 4" opacity=".42" />
      <g fill="currentColor">
        <path d="M166 32l1.6 6.4L174 40l-6.4 1.6L166 48l-1.6-6.4L158 40l6.4-1.6zm210-16 1 5 5 1-5 1-1 5-1-5-5-1 5-1z" />
        <circle cx="117" cy="69" r="2" /><circle cx="254" cy="12" r="2.5" /><circle cx="400" cy="63" r="2" />
        <circle cx="294" cy="28" r="1.6" /><circle cx="201" cy="42" r="1.5" /><circle cx="154" cy="74" r="1.5" />
        <path d="m0 126 108-35 21 4 55-18 13 6 15-2 40 17 37-23 41-4 32 9 51-19 39 11v82H0Z" opacity=".13"/>
        <path d="m0 139 106-29 41 7 43-19 14 5 31-10 17 6 40-14 65 16 49-21 46 13v61H0Z" opacity=".27" />
      </g>
      <g stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="var(--sky-paper)">
        <path d="M275 113V72h75v38Zm-2-40v-5h78v5ZM278 68a34 34 0 0 1 68 0Z" />
        <path d="M316 35q-16 6-18 33h-20q0-28 31-34ZM276 76h16v32h-16Z" fill="url(#atlas-hatch)" />
        <path d="M300 68q0-24 16-33 12 7 14 33Z" />
        <path d="M314 68q0-22 5-30 11 9 11 30Z" fill="currentColor" />
        <path d="m327 47 28-19 6 10-30 16Z" />
        <path d="m350 29 6-4 9 14-7 4Zm-49 72V81h9v20Zm18-6V81h9v14Zm17 0V81h7v14Z" fill="currentColor"/>
        <path d="M243 114V98h33v16Zm-3-16 12-9h23v9Zm113 7V93h28v15Z" />
        <path d="M251 101v8m10-8v8m101-11v6m10-6v6" strokeWidth="3" />
      </g>
      <g fill="currentColor">
        <use href="#atlas-tree" transform="translate(204 127) scale(1.1)" />
        <use href="#atlas-tree" transform="translate(221 128) scale(1.6)" />
        <use href="#atlas-tree" transform="translate(234 117)" />
        <use href="#atlas-tree" transform="translate(389 111) scale(1.35)" />
        <use href="#atlas-tree" transform="translate(404 111) scale(1.8)" />
        <use href="#atlas-tree" transform="translate(428 109) scale(2.75)" />
        <use href="#atlas-tree" transform="translate(447 106) scale(1.7)" />
        <path d="m44 154 102-24 40 3 43-20 27-3 42-10 31-6 38 10 35-5 50-12v67Z" />
      </g>
      <path d="m60 154 123-18 43-18 51-9-38 13-19 15-32 17Zm214 0 36-18 17-16 41-14-17 13-29 25-19 10Z" fill="var(--sky-paper)" />
      <path d="m60 154 123-18 43-18 51-9-38 13-19 15-32 17Zm214 0 36-18 17-16 41-14-17 13-29 25-19 10Z" fill="url(#atlas-hatch)" />
      <path d="m214 150 31-17 12-1 42-25m-44 43 33-14 18-17 38-14m0 44 43-25 60-22m-67 48 50-22 32-8m-33 32 33-11" stroke="var(--sky-paper)" opacity=".76" />
    </svg>
  );
}
