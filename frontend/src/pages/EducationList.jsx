import { Link } from "react-router-dom";
import { ArrowRight, ChartLine, Cube, Target, Lightning, GraduationCap } from "@phosphor-icons/react";

const TOPICS = [
  {
    id: "rsi",
    title: "RSI — Relative Strength Index",
    icon: ChartLine,
    summary:
      "Mide el momentum del precio. Valores bajo 30 indican sobreventa; sobre 70, sobrecompra.",
    category: "Indicador",
  },
  {
    id: "macd",
    title: "MACD — Moving Average Convergence Divergence",
    icon: ChartLine,
    summary:
      "Detecta cambios de tendencia con la diferencia entre dos EMAs (12 y 26) más su señal (9).",
    category: "Indicador",
  },
  {
    id: "vwap",
    title: "VWAP — Volume Weighted Average Price",
    icon: Lightning,
    summary:
      "Precio promedio del día ponderado por volumen. Referencia institucional para entradas.",
    category: "Indicador",
  },
  {
    id: "bollinger",
    title: "Bollinger Bands",
    icon: ChartLine,
    summary:
      "Bandas de volatilidad: SMA20 ± 2σ. Útiles para detectar breakouts y reversiones.",
    category: "Indicador",
  },
  {
    id: "stop-loss",
    title: "Stop Loss — Cómo proteger capital",
    icon: Cube,
    summary:
      "Orden de salida que limita pérdidas. Colócalo bajo el último soporte (BUY) o sobre la última resistencia (SELL).",
    category: "Orden",
  },
  {
    id: "buy-limit",
    title: "Buy Limit & Take Profit",
    icon: Target,
    summary:
      "Buy Limit ejecuta solo a un precio igual o menor; Take Profit cierra ganancias en un nivel objetivo.",
    category: "Orden",
  },
  {
    id: "gex",
    title: "GEX — Gamma Exposure",
    icon: Target,
    summary:
      "Exposición agregada de gamma de los market makers; los strikes con alto GEX actúan como imanes/repulsores del precio.",
    category: "Señal",
  },
  {
    id: "zscore",
    title: "Z-Score Reversion",
    icon: Lightning,
    summary:
      "Mide cuántas desviaciones estándar está el precio de su media. |z|>2 sugiere reversión a la media.",
    category: "Señal",
  },
];

export default function EducationList() {
  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-6xl mx-auto p-8">
        <div className="flex items-center gap-2 mb-2">
          <GraduationCap size={18} className="text-nx-gold" />
          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted">
            Education
          </span>
        </div>
        <h1 className="font-display font-black text-4xl text-nx-text tracking-tight">
          Aprende como un <span className="text-nx-gold">profesional</span>.
        </h1>
        <p className="nx-mono text-xs text-nx-muted mt-2 max-w-2xl">
          Cada indicador, cada señal y cada tipo de orden — explicados en lenguaje claro,
          con la lógica institucional detrás de cada decisión.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-8">
          {TOPICS.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.id}
                to={`/educacion/${t.id}`}
                data-testid={`edu-topic-${t.id}`}
                className="group border border-nx-border bg-nx-panel p-5 hover:border-nx-gold/40 hover:bg-nx-hover transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="nx-mono text-[10px] uppercase tracking-wider text-nx-muted">
                    {t.category}
                  </span>
                  <Icon size={16} className="text-nx-gold" />
                </div>
                <h3 className="font-display font-bold text-nx-text text-base leading-tight">
                  {t.title}
                </h3>
                <p className="nx-mono text-[11px] text-nx-muted leading-relaxed mt-2">
                  {t.summary}
                </p>
                <div className="flex items-center gap-1 mt-4 nx-mono text-[10px] text-nx-gold uppercase tracking-wider">
                  Read <ArrowRight size={11} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
