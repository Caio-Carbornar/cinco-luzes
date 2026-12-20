// "CINCO LUZES" com as letras da logo (logo/logo.svg): cinco em cada linha, como as luzes da largada.
// Segue o modo claro/escuro pelas cores do site.
const CINCO = [
  "M66 10H28L10 28V72L28 90H66", // C
  "M10 10H62M36 10V90M10 90H62", // I
  "M10 100V0M62 100V0M10 12L62 88", // N
  "M66 10H28L10 28V72L28 90H66", // C
  "M28 10H62V72L44 90H10V28z", // O
];
const LUZES = [
  "M10 0V90H66", // L
  "M10 0V72L28 90H44L62 72V0", // U
  "M6 10H62V24L10 76V90H66", // Z
  "M66 10H10V90H66M10 50H58", // E
  "M66 10H24L10 24V38L22 50H50L62 62V76L48 90H6", // S
];
const line = (letters) => letters.map((d, i) => <path key={i} transform={`translate(${i * 89})`} d={d} />);

export default function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 470 236" fill="none" strokeWidth="20" strokeMiterlimit="3" aria-hidden="true">
      <g transform="translate(42) skewX(-10)">
        <g stroke="var(--ink)">{line(CINCO)}</g>
        <g stroke="var(--red)" transform="translate(0 136)">{line(LUZES)}</g>
      </g>
    </svg>
  );
}
