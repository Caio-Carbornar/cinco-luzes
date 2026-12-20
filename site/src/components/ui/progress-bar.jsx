/**
 * Barra de progresso em blocos (SegmentedProgress), adaptada ao CSS do site: um bloco por item.
 * Os blocos se preenchem em sequência ao abrir e sobem em onda sob o mouse (style.css, ".segments").
 * tips: texto da dica de cada bloco (data-tip).
 */
export function SegmentedProgress({ value, segments, label, tips = [] }) {
  return (
    <div className="segments" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={segments} aria-valuenow={value}
      aria-valuetext={`${value} de ${segments}`}>
      {Array.from({ length: segments }, (_, i) => <i key={i} data-filled={i < value || undefined} data-tip={tips[i]} style={{ "--i": i }} />)}
    </div>
  );
}
