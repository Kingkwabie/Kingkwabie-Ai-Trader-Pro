interface SentimentGaugeProps {
  value: number;
  label: string;
  updatedAt?: string;
}

function getSentimentColor(value: number): string {
  if (value <= 20) return "#e74c3c";
  if (value <= 40) return "#e67e22";
  if (value <= 60) return "#f1c40f";
  if (value <= 80) return "#2ecc71";
  return "#27ae60";
}

function getSentimentZone(value: number): string {
  if (value <= 20) return "Extreme Fear";
  if (value <= 40) return "Fear";
  if (value <= 60) return "Neutral";
  if (value <= 80) return "Greed";
  return "Extreme Greed";
}

export function SentimentGauge({ value, label, updatedAt }: SentimentGaugeProps) {
  const clampedValue = Math.max(0, Math.min(100, value));
  const color = getSentimentColor(clampedValue);

  // Semicircle arc: starts at 180deg (left) ends at 0deg (right)
  // needle angle: 0 = left (extreme fear), 180 = right (extreme greed)
  const needleAngle = (clampedValue / 100) * 180 - 180; // -180 to 0 degrees

  const cx = 110;
  const cy = 110;
  const r = 80;

  // Arc segments — 5 colored sections
  const segments = [
    { start: 180, end: 144, color: "#e74c3c", label: "Extreme Fear" },
    { start: 144, end: 108, color: "#e67e22", label: "Fear" },
    { start: 108, end: 72, color: "#f1c40f", label: "Neutral" },
    { start: 72, end: 36, color: "#2ecc71", label: "Greed" },
    { start: 36, end: 0, color: "#27ae60", label: "Extreme Greed" },
  ];

  function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy - r * Math.sin(rad),
    };
  }

  function arcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
    const start = polarToCartesian(cx, cy, r, startAngle);
    const end = polarToCartesian(cx, cy, r, endAngle);
    const largeArc = startAngle - endAngle > 180 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  }

  // Needle tip position
  const needleTipAngle = clampedValue * 1.8 - 180; // map 0-100 → -180 to 0
  const needleLength = 65;
  const rad = (needleTipAngle * Math.PI) / 180;
  const tipX = cx + needleLength * Math.cos(rad);
  const tipY = cy - needleLength * Math.sin(rad);

  const formattedDate = updatedAt
    ? new Date(updatedAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : "";

  return (
    <div className="flex flex-col items-center" data-testid="sentiment-gauge">
      <div className="relative">
        <svg viewBox="0 0 220 130" width="240" height="140" className="overflow-visible">
          {/* Background track */}
          <path
            d={arcPath(cx, cy, r, 180, 0)}
            fill="none"
            stroke="#2a2a3a"
            strokeWidth="18"
            strokeLinecap="round"
          />

          {/* Colored segments */}
          {segments.map((seg) => (
            <path
              key={seg.label}
              d={arcPath(cx, cy, r, seg.start, seg.end)}
              fill="none"
              stroke={seg.color}
              strokeWidth="18"
              strokeLinecap="butt"
              opacity="0.85"
            />
          ))}

          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={tipX}
            y2={tipY}
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Needle center dot */}
          <circle cx={cx} cy={cy} r="6" fill="white" />
          <circle cx={cx} cy={cy} r="3" fill="#111" />

          {/* Tick labels */}
          {[
            { angle: 180, text: "0" },
            { angle: 144, text: "20" },
            { angle: 108, text: "40" },
            { angle: 72, text: "60" },
            { angle: 36, text: "80" },
            { angle: 0, text: "100" },
          ].map(({ angle, text }) => {
            const labelR = r + 16;
            const pos = polarToCartesian(cx, cy, labelR, angle);
            return (
              <text
                key={text}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="8"
                fill="#888"
              >
                {text}
              </text>
            );
          })}
        </svg>

        {/* Value in center */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center">
          <p className="text-4xl font-bold font-mono" style={{ color }}>
            {clampedValue}
          </p>
        </div>
      </div>

      {/* Zone labels */}
      <div className="flex justify-between w-[240px] mt-1 px-1">
        {["Extreme Fear", "Fear", "Neutral", "Greed", "Extreme Greed"].map((zone, i) => {
          const colors = ["#e74c3c", "#e67e22", "#f1c40f", "#2ecc71", "#27ae60"];
          return (
            <span key={zone} className="text-[9px] font-medium" style={{ color: colors[i] }}>
              {zone === "Extreme Fear" ? "E.Fear" : zone === "Extreme Greed" ? "E.Greed" : zone}
            </span>
          );
        })}
      </div>

      {/* Label */}
      <p className="mt-3 text-base font-bold" style={{ color }}>
        {label || getSentimentZone(clampedValue)}
      </p>

      {/* Recommendation */}
      <p className="text-xs text-muted-foreground mt-1 text-center max-w-[220px]">
        {clampedValue <= 25
          ? "Extreme fear may be a buying opportunity."
          : clampedValue <= 45
          ? "Consider DCA strategy."
          : clampedValue <= 55
          ? "Market is balanced. Watch for breakout."
          : clampedValue <= 75
          ? "Greed rising. Consider taking some profits."
          : "Extreme greed — caution advised."}
      </p>

      {formattedDate && (
        <p className="text-[10px] text-muted-foreground/60 mt-2">Updated: {formattedDate}</p>
      )}
    </div>
  );
}
