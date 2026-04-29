import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowDown, ArrowUp, Warning } from "@phosphor-icons/react";

const CONTENT = {
  rsi: {
    title: "RSI — Relative Strength Index",
    category: "Indicador",
    what:
      "El RSI mide la velocidad y magnitud de los cambios recientes de precio. Oscila entre 0 y 100. Es uno de los osciladores de momentum más usados desde su creación por J. Welles Wilder en 1978.",
    formula:
      "RSI = 100 − (100 / (1 + RS)) donde RS = (Gain promedio últimos N) / (Loss promedio últimos N). Período típico: 14.",
    interpret: [
      "RSI > 70 → Sobrecompra. El activo puede estar caliente, atento a un retroceso.",
      "RSI < 30 → Sobreventa. Posible rebote técnico cerca.",
      "RSI cruzando 50 → Cambio de momentum (alcista o bajista).",
      "Divergencia (precio sube, RSI baja) → Pérdida de momentum, reversión probable.",
    ],
    buy: "Cuando RSI cae por debajo de 30 y luego cruza al alza el nivel 30, marca posible inicio de rebote.",
    sell: "Cuando RSI supera 70 y luego cruza a la baja ese nivel, marca posible techo.",
    falsePositives:
      "En tendencias muy fuertes el RSI puede mantenerse en zonas extremas durante mucho tiempo. No operes el RSI de forma aislada — combínalo con VWAP, soporte/resistencia o divergencias.",
  },
  macd: {
    title: "MACD — Moving Average Convergence Divergence",
    category: "Indicador",
    what:
      "El MACD muestra la relación entre dos medias móviles exponenciales del precio. Útil para detectar cambios de tendencia, momentum y fuerza.",
    formula:
      "MACD = EMA(12) − EMA(26). Signal = EMA(9) del MACD. Histograma = MACD − Signal.",
    interpret: [
      "Cruce alcista: MACD cruza por encima de la signal → presión compradora.",
      "Cruce bajista: MACD cruza por debajo de la signal → presión vendedora.",
      "Histograma creciente → momentum en fortalecimiento.",
      "Divergencia con el precio → reversión potencial.",
    ],
    buy: "Cruce alcista del MACD por encima de la signal, idealmente acompañado de histograma positivo creciente.",
    sell: "Cruce bajista del MACD por debajo de la signal, con histograma volviéndose negativo.",
    falsePositives:
      "El MACD es lento — genera señales tardías en mercados en rango. Combínalo con un filtro de tendencia (EMA 200 o ADX).",
  },
  vwap: {
    title: "VWAP — Volume Weighted Average Price",
    category: "Indicador",
    what:
      "El VWAP es el precio promedio al que se ha negociado un activo durante el día, ponderado por el volumen ejecutado en cada nivel. Es la referencia institucional por excelencia: los algoritmos de ejecución de los grandes brokers buscan operar 'sobre' o 'bajo' el VWAP.",
    formula: "VWAP = Σ(Precio Típico × Volumen) / Σ(Volumen). Precio típico = (H+L+C)/3.",
    interpret: [
      "Precio sobre VWAP → Bias intradía alcista, los compradores controlan.",
      "Precio bajo VWAP → Bias intradía bajista.",
      "Rebote en VWAP con volumen alto → fuerte señal de continuación.",
      "Rechazo doble en VWAP (2 toques sin romperlo) → reversión probable.",
    ],
    buy: "Precio cruza al alza el VWAP con volumen del último minuto > 2× la media de los últimos 10 minutos.",
    sell: "Precio rechazado dos veces en VWAP en ventana de 5 minutos + Order Book Imbalance negativo (más oferta que demanda).",
    falsePositives:
      "VWAP funciona mejor en horario regular (RTH). En sesiones extendidas o con volumen bajo, los toques pueden ser ruido.",
  },
  bollinger: {
    title: "Bollinger Bands",
    category: "Indicador",
    what:
      "Las Bollinger Bands son tres líneas: una media móvil simple central (SMA20) y dos bandas a ±2 desviaciones estándar. Encierran ~95% de la acción del precio en condiciones normales.",
    formula: "Middle = SMA(20). Upper = SMA20 + 2σ. Lower = SMA20 − 2σ.",
    interpret: [
      "Bandas estrechas (squeeze) → baja volatilidad, breakout inminente.",
      "Toque de banda superior → posible techo o continuación fuerte.",
      "Toque de banda inferior → posible suelo o continuación bajista.",
      "Walking the band → tendencia muy fuerte.",
    ],
    buy: "Precio toca la banda inferior y rebota con vela de reversión + RSI < 30.",
    sell: "Precio toca la banda superior y se forma una vela de reversión + RSI > 70.",
    falsePositives:
      "En tendencias fuertes el precio puede 'caminar' por la banda durante mucho tiempo sin revertir.",
  },
  "stop-loss": {
    title: "Stop Loss — Cómo proteger tu capital",
    category: "Orden",
    what:
      "Una orden Stop Loss cierra automáticamente tu posición a un precio menos favorable que el actual, limitando pérdidas. Es la regla #1 de gestión de riesgo profesional.",
    formula:
      "Tamaño de pérdida = |Entrada − Stop Loss| × Tamaño posición. La distancia debe respetar el riesgo máximo por operación (1-2% de la cuenta).",
    interpret: [
      "BUY: el SL va POR DEBAJO del último soporte significativo.",
      "SELL: el SL va POR ENCIMA de la última resistencia.",
      "ATR Stop: usa 1.5× ATR como distancia adaptativa a la volatilidad.",
      "Trailing Stop: ajusta el SL al alza para asegurar ganancias.",
    ],
    buy: "Dibuja un rectángulo en el gráfico que contenga el último mínimo del swing — la parte INFERIOR del rectángulo es tu SL para una posición LONG.",
    sell: "Dibuja un rectángulo que contenga el último máximo del swing — la parte SUPERIOR es tu SL para una posición SHORT.",
    falsePositives:
      "Stops demasiado ajustados → te sacan con ruido normal. Stops demasiado lejos → riesgo desproporcionado. Usa siempre relación R:R mínimo de 1:1.5.",
  },
  "buy-limit": {
    title: "Buy Limit & Take Profit",
    category: "Orden",
    what:
      "Buy Limit es una orden que solo se ejecuta a un precio igual o menor al especificado — útil para comprar 'en pullback'. Take Profit es la orden que cierra la operación al alcanzar tu objetivo de ganancias.",
    formula:
      "R:R = (TP − Entrada) / (Entrada − SL). Apunta a R:R ≥ 1.5:1 para que la estrategia sea estadísticamente rentable incluso con un win rate del 50%.",
    interpret: [
      "Buy Limit: ideal para entradas en zonas de soporte/demanda.",
      "Take Profit en resistencia técnica o nivel de Fibonacci 1.618.",
      "TP escalonado (33% / 33% / 33%) reduce el riesgo de timing.",
      "Trailing TP combinado con SL móvil maximiza ganancias en tendencias.",
    ],
    buy: "Identifica un soporte clave + dibuja un rectángulo verde sobre la zona de demanda. La parte SUPERIOR del rectángulo es tu Buy Limit; la INFERIOR es tu Stop Loss.",
    sell: "Sell Limit en resistencia: dibuja el rectángulo en la zona de oferta. La INFERIOR es Sell Limit; la SUPERIOR es Stop Loss.",
    falsePositives:
      "Una orden limitada puede no ejecutarse si el precio no llega al nivel — perderías el movimiento. Para operaciones de breakout, usa Stop Buy en su lugar.",
  },
  gex: {
    title: "GEX — Gamma Exposure",
    category: "Señal",
    what:
      "Gamma Exposure mide cuánta cobertura de delta deben hacer los market makers de opciones a medida que el precio del subyacente se mueve. Strikes con alto GEX positivo actúan como 'imanes' (estabilizan el precio); con GEX negativo actúan como 'aceleradores' (amplifican movimientos).",
    formula:
      "GEX = Σ (Gamma × Open Interest × 100 × Spot²) por strike. Se acumula desde la cadena de opciones (OPRA / Polygon).",
    interpret: [
      "Strike con GEX positivo alto → precio tiende a 'pegarse' a ese strike (efecto imán).",
      "Strike con GEX negativo alto → ruptura del strike acelera el movimiento (efecto bola de nieve).",
      "Total GEX positivo del mercado → entorno de baja volatilidad.",
      "Total GEX negativo → entorno de alta volatilidad y movimientos amplificados.",
    ],
    buy: "Precio se acerca (<0.2%) a strike con alto GEX positivo — alta probabilidad de rebote.",
    sell: "Precio rompe a la baja un strike con alto GEX negativo — alta probabilidad de continuación bajista acelerada.",
    falsePositives:
      "El GEX cambia diariamente con la expiración de opciones. En días de OPEX o roll de futuros, los niveles pueden volverse irrelevantes.",
  },
  zscore: {
    title: "Z-Score — Reversión a la media",
    category: "Señal",
    what:
      "El Z-Score mide cuántas desviaciones estándar está el precio actual de su media histórica. Es el corazón de las estrategias estadísticas de mean reversion usadas por hedge funds quant.",
    formula: "z = (Precio − μ) / σ. Ventana típica: 50-252 sesiones.",
    interpret: [
      "z < -2 → Precio anormalmente bajo, probabilidad estadística de reversión al alza.",
      "z > +2 → Precio anormalmente alto, probabilidad de reversión a la baja.",
      "|z| < 1 → Precio dentro de su comportamiento normal.",
      "Tendencias fuertes pueden mantener |z| extremo durante semanas.",
    ],
    buy: "z-score < -2.0 + confirmación de momentum positivo (RSI cruza al alza 30).",
    sell: "z-score > +2.0 + confirmación de momentum negativo (RSI cruza a la baja 70).",
    falsePositives:
      "En activos con tendencia secular muy fuerte (ej. NVDA en 2023-2024), la reversión a la media puede tardar mucho. Combina con un filtro de tendencia largo (EMA 200).",
  },
};

export default function EducationDetail() {
  const { id } = useParams();
  const c = CONTENT[id];

  if (!c)
    return (
      <div className="flex-1 flex items-center justify-center bg-nx-bg">
        <div className="text-nx-muted nx-mono">Topic not found</div>
      </div>
    );

  return (
    <div className="flex-1 overflow-y-auto nx-scroll bg-nx-bg">
      <div className="max-w-3xl mx-auto p-8">
        <Link
          to="/educacion"
          data-testid="edu-back"
          className="inline-flex items-center gap-1 nx-mono text-[10px] text-nx-muted hover:text-nx-text uppercase tracking-wider mb-6"
        >
          <ArrowLeft size={11} /> Back to topics
        </Link>

        <div className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-gold mb-2">
          {c.category}
        </div>
        <h1 className="font-display font-black text-3xl text-nx-text tracking-tight" data-testid="edu-title">
          {c.title}
        </h1>

        <section className="mt-8">
          <h2 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted mb-2">
            ¿Qué es?
          </h2>
          <p className="text-sm text-nx-text leading-relaxed">{c.what}</p>
        </section>

        <section className="mt-6 border border-nx-border bg-nx-panel p-4">
          <h2 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted mb-2">
            Fórmula
          </h2>
          <p className="nx-mono text-xs text-nx-text leading-relaxed">{c.formula}</p>
        </section>

        <section className="mt-6">
          <h2 className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-muted mb-3">
            Cómo interpretarlo
          </h2>
          <ul className="space-y-2">
            {c.interpret.map((line, i) => (
              <li key={line} className="flex gap-2 text-sm text-nx-text leading-relaxed">
                <span className="nx-mono text-[10px] text-nx-gold mt-1 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-8">
          <div className="border border-nx-up/30 bg-nx-up/5 p-4">
            <div className="flex items-center gap-2 mb-2">
              <ArrowUp size={14} className="text-nx-up" weight="bold" />
              <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-up">
                Cuándo COMPRAR
              </span>
            </div>
            <p className="text-sm text-nx-text leading-relaxed">{c.buy}</p>
          </div>
          <div className="border border-nx-down/30 bg-nx-down/5 p-4">
            <div className="flex items-center gap-2 mb-2">
              <ArrowDown size={14} className="text-nx-down" weight="bold" />
              <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-down">
                Cuándo VENDER
              </span>
            </div>
            <p className="text-sm text-nx-text leading-relaxed">{c.sell}</p>
          </div>
        </div>

        <div className="mt-4 border border-nx-gold/30 bg-nx-gold/5 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Warning size={14} className="text-nx-gold" weight="bold" />
            <span className="font-display text-[10px] uppercase tracking-[0.2em] text-nx-gold">
              Falsos positivos
            </span>
          </div>
          <p className="text-sm text-nx-text leading-relaxed">{c.falsePositives}</p>
        </div>
      </div>
    </div>
  );
}
