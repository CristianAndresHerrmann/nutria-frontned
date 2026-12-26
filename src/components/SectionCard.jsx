// `compact` es para una pantalla con muchas tarjetas, como la del plan (T100): menos
// separación, y el subtítulo al lado del título.
const SIZES = {
  normal: { header: 'p-5', titles: '', subtitle: 'mt-1', body: 'p-5' },
  compact: { header: 'px-5 py-3', titles: 'flex flex-wrap items-baseline gap-x-3 gap-y-1', subtitle: '', body: 'px-5 py-3.5' },
};

// Con `id`, la tarjeta es el destino de un salto dentro de la página (`goToPlace`).
function SectionCard({ id, icon, title, subtitle, compact = false, children }) {
  const size = compact ? SIZES.compact : SIZES.normal;
  return (
    <section
      id={id}
      className="min-w-0 rounded-2xl border border-line bg-white shadow-card focus:outline-2 focus:outline-primary"
    >
      {title && (
        <header className={`flex items-start gap-3 border-b border-line ${size.header}`}>
          {icon && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint-50 [&_img]:size-4.5">
              {icon}
            </span>
          )}
          <div className={`min-w-0 break-words ${size.titles}`}>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className={`min-w-0 text-body-sm text-muted ${size.subtitle}`}>{subtitle}</p>}
          </div>
        </header>
      )}
      <div className={`min-w-0 break-words ${size.body}`}>{children}</div>
    </section>
  );
}

export default SectionCard;
