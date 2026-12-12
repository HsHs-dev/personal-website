/** A small, original illustration of the desk Hassan described. */
export function HomeDesk() {
  return (
    <figure className="home-desk" aria-hidden="true">
      <svg viewBox="0 0 640 440" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="327" cy="210" rx="272" ry="179" fill="var(--desk-halo)" />
        <ellipse cx="326" cy="375" rx="267" ry="22" fill="var(--desk-shadow)" />
        <rect x="190" y="53" width="284" height="193" rx="13" fill="var(--desk-screen-frame)" />
        <rect x="201" y="64" width="262" height="169" rx="5" fill="var(--desk-screen)" />
        <circle cx="332" cy="58" r="2" fill="var(--desk-metal)" />
        <rect x="214" y="79" width="69" height="5" rx="2.5" fill="var(--desk-note)" />
        <rect x="214" y="94" width="119" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="214" y="105" width="91" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="214" y="126" width="12" height="4" rx="2" fill="var(--desk-accent)" />
        <rect x="233" y="126" width="111" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="214" y="137" width="101" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="214" y="159" width="12" height="4" rx="2" fill="var(--desk-note)" />
        <rect x="233" y="159" width="128" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="214" y="170" width="83" height="4" rx="2" fill="var(--desk-screen-line)" />
        <rect x="385" y="95" width="60" height="70" rx="4" fill="var(--desk-screen-panel)" />
        <path d="M394 149L406 132L414 140L428 115L438 126" stroke="var(--desk-chart)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M318 246L307 283H356L345 246" fill="var(--desk-metal)" />
        <path d="M294 283H369" stroke="var(--desk-screen-frame)" strokeWidth="8" strokeLinecap="round" />
        <path d="M463 92L516 101L509 164L457 154L463 92Z" fill="var(--desk-note)" />
        <path d="M472 111L500 116M470 123L496 128M468 135L489 139" stroke="var(--desk-ink)" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
        <path d="M43 286C132 271 227 266 326 270C432 273 521 274 598 289L628 365C424 401 214 401 12 366L43 286Z" fill="var(--desk-wood)" />
        <path d="M44 286C210 303 441 303 598 289" stroke="var(--desk-wood-edge)" strokeWidth="4" />
        <path d="M73 367L61 408M563 369L579 406" stroke="var(--desk-wood-leg)" strokeWidth="12" strokeLinecap="round" />
        <path d="M60 407H191M455 407H579" stroke="var(--desk-wood-leg)" strokeWidth="9" strokeLinecap="round" />
        <path d="M52 302L168 291L222 326L101 341L52 302Z" fill="var(--desk-laptop)" />
        <path d="M51 302L168 291L164 294L59 304L107 334L101 341L52 306L51 302Z" fill="var(--desk-laptop-edge)" />
        <path d="M81 307L162 300" stroke="var(--desk-laptop-light)" strokeWidth="2" strokeLinecap="round" opacity=".8" />
        <path d="M249 295L416 294L440 325L264 328L249 295Z" fill="var(--desk-keyboard)" />
        <path d="M262 301L410 300M268 309L418 308M274 317L424 316" stroke="var(--desk-key)" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M307 323L378 322" stroke="var(--desk-key-highlight)" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M490 299C490 286 500 280 511 281C523 282 531 291 531 303V321C531 329 525 334 517 334H506C496 334 490 328 490 319V299Z" fill="var(--desk-mouse)" />
        <path d="M510 284V300" stroke="var(--desk-mouse-line)" strokeWidth="2" strokeLinecap="round" />
        <path d="M490 315C465 336 458 351 434 352C413 354 398 344 385 333" stroke="var(--desk-cable)" strokeWidth="3" strokeLinecap="round" />
        <path d="M551 297C550 291 555 286 562 286H572C579 286 584 291 583 297L579 326C578 333 572 337 565 336C558 335 554 331 553 325L551 297Z" fill="var(--desk-glass)" />
        <path d="M552 302H582" stroke="var(--desk-water)" strokeWidth="4" strokeLinecap="round" />
        <path d="M559 289L557 298" stroke="var(--desk-glint)" strokeWidth="2" strokeLinecap="round" />
        <path d="M202 301C192 318 190 330 202 340C215 350 230 343 230 331" stroke="var(--desk-cable)" strokeWidth="3" strokeLinecap="round" />
        <path d="M177 321L184 326M180 317L187 322" stroke="var(--desk-cable)" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M112 354L158 346" stroke="var(--desk-pen)" strokeWidth="5" strokeLinecap="round" />
        <path d="M151 347L160 345L155 352" fill="var(--desk-pen-tip)" />
      </svg>
    </figure>
  );
}
