// Adaptación horizontal de los trazados originales de Notika.
export function Glasses() {
  return (
    <g fill="currentColor">
      <g stroke="currentColor" fill="none" strokeWidth="31" strokeLinecap="round">
        <path d="M81 192H99M245 192H267M413 192H431" />
        <circle cx="169" cy="192" r="68" /><circle cx="343" cy="192" r="68" />
      </g>
      <circle cx="169" cy="192" r="17.5" />
      <path d="M319 196L336 213L369 179" fill="none" stroke="var(--violet)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
      <use href="/notika.svg#Destello" />
    </g>
  );
}

export function Brand() {
  return (
    <svg role="img" aria-label="Notika" viewBox="60 30 870 260" width="150" height="48" fill="currentColor">
      <Glasses />
      <use href="/notika.svg#Notika" transform="translate(404 -187) scale(1.09)" />
    </svg>
  );
}
