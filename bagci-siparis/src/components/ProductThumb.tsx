const COLORS: Record<string, string> = {
  turta: "#6b4124",
  inci: "#1c1816",
  cilek: "#e36b74",
  meyve: "#8fbf4a",
  antep: "#8fb356",
  mevsim: "#e06a4a",
  findik: "#e6c49a",
  cizgi: "#f3b7c4",
  frambuaz: "#d23b55",
  "dilim-meyve": "#f0d2a4",
  "dilim-ciko": "#6b4124",
  kurabiye: "#f0d39a",
  ceviz: "#6b4428",
  acibadem: "#f4ead8",
  tuzlu: "#e6b85a",
  browni: "#4a2c22",
  su: "#e2c48a",
  sigara: "#e8b85a",
  kol: "#e0b15a",
  peynir: "#f0c56a",
  ispanak: "#3f8a42",
  pogaca: "#f2cc78",
  zeytin: "#2a2826",
  patates: "#f0d39a",
  kasar: "#f2cc78",
  sosis: "#d36b6b",
};

export function ProductThumb({
  imageKey,
  imageSrc,
  name,
}: {
  imageKey: string;
  imageSrc?: string | null;
  name: string;
}) {
  if (imageSrc) {
    return (
      <img
        className="thumb thumb-photo"
        src={imageSrc}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );
  }

  const fill = COLORS[imageKey] ?? "#d17c3d";
  const letter = name.trim().charAt(0).toLocaleUpperCase("tr") || "?";
  return (
    <svg className="thumb" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="#f6efe8" />
      <circle cx="32" cy="30" r="16" fill={fill} opacity="0.92" />
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill="#fffaf4"
        fontFamily="Source Sans 3, Segoe UI, sans-serif"
      >
        {letter}
      </text>
      <ellipse cx="32" cy="52" rx="14" ry="2.2" fill="#e5d4c4" />
    </svg>
  );
}
