// Íconos de trazo del menú lateral. Heredan el color del texto (currentColor).
// Los del menú principal son animados: un relleno suave que aparece debajo del trazo y una
// microanimación propia de cada uno al pasar el cursor, al enfocarlos con el teclado y al quedar
// seleccionados (ver icons.module.css).

import type { ReactNode } from "react";
import a from "./icons.module.css";

function Svg({
  size = 19,
  width = 1.8,
  className,
  children,
}: {
  size?: number;
  width?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className ? `${a.icon} ${className}` : undefined}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

type P = { size?: number };

export const HomeI = ({ size }: P) => (
  <Svg size={size} className={a.home}>
    <g className={a.hop}>
      <path className={a.duo} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
      <path className={a.door} d="M10 21v-5h4v5z" />
    </g>
  </Svg>
);
export const BuildingI = ({ size }: P) => (
  <Svg size={size} className={a.building}>
    <rect className={a.duo} x="4" y="3" width="16" height="18" rx="2" />
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path className={a.w1} d="M9 7h2" />
    <path className={a.w2} d="M13 7h2" />
    <path className={a.w3} d="M9 11h2" />
    <path className={a.w4} d="M13 11h2" />
    <path d="M10 21v-4h4v4" />
  </Svg>
);
export const LibraryI = ({ size }: P) => (
  <Svg size={size} className={a.library}>
    <path className={`${a.duo} ${a.b1}`} d="M4 4h4v16H4z" />
    <path className={a.b1} d="M4 4h4v16H4z" />
    <path className={a.b2} d="M10 4h4v16h-4z" />
    <path className={a.b3} d="m16 5 3.5-1 2.5 15.5-3.5 1z" />
  </Svg>
);
export const PlayI = ({ size }: P) => (
  <Svg size={size} className={a.play}>
    <circle className={a.duo} cx="12" cy="12" r="9" />
    <circle className={a.ring} cx="12" cy="12" r="9" pathLength={1} />
    <path className={a.tri} d="m10 8.5 5.5 3.5-5.5 3.5z" />
  </Svg>
);
export const BricksI = ({ size }: P) => (
  <Svg size={size} className={a.bricks}>
    <g className={a.base}>
      <path className={a.duo} d="M4 14h7v6H4zM13 14h7v6h-7z" />
      <path d="M4 14h7v6H4zM13 14h7v6h-7z" />
    </g>
    <g className={a.drop}>
      <path d="M8 8h8v6H8z" />
      <path d="M10 8V6.5M14 8V6.5" />
    </g>
  </Svg>
);
export const ChartI = ({ size }: P) => (
  <Svg size={size} className={a.chart}>
    <path className={a.bar1} d="M4 20V10" />
    <path className={a.bar2} d="M10 20V4" />
    <path className={a.bar3} d="M16 20v-7" />
    <path d="M22 20H2" />
  </Svg>
);
export const ReportI = ({ size }: P) => (
  <Svg size={size} className={a.report}>
    <path className={a.duo} d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <path d="M14 3v6h6" />
    <path className={a.arrow} d="M12 18v-6M9 15l3 3 3-3" />
  </Svg>
);
export const SearchI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9} className={a.search}>
    <g className={a.lens}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </g>
  </Svg>
);
export const PlusI = ({ size = 18 }: P) => (
  <Svg size={size} width={2.2} className={a.plus}>
    <path className={a.cross} d="M12 5v14M5 12h14" />
  </Svg>
);
export const ChevronDownI = ({ size = 18 }: P) => (
  <Svg size={size} width={2.2}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const ChevronRightI = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);
export const CollapseI = ({ size = 18 }: P) => (
  <Svg size={size}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M9 4v16M16 10l-2 2 2 2" />
  </Svg>
);
export const UsersI = ({ size = 15 }: P) => (
  <Svg size={size} width={2}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
  </Svg>
);
export const ClockI = ({ size = 18 }: P) => (
  <Svg size={size} width={1.9}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
export const DotsI = ({ size = 18 }: P) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);
export const KeyI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9M17 6l2 2" />
  </Svg>
);
export const GearI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </Svg>
);
export const DocI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <path d="M14 3v6h6M8 13h8M8 17h5" />
  </Svg>
);
export const KeyboardI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </Svg>
);
export const LogoutI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Svg>
);
export const ListPlusI = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <path d="M4 6h16M4 12h10M4 18h7" />
    <path d="M18 15v6M15 18h6" />
  </Svg>
);
export const CopyI = ({ size = 14 }: P) => (
  <Svg size={size} width={2.2}>
    <rect x="8" y="8" width="13" height="13" rx="2" />
    <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
  </Svg>
);
export const QrI = ({ size = 16 }: P) => (
  <Svg size={size} width={2}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3zM18 18h3v3h-3z" />
  </Svg>
);
export const ChatI = ({ size = 20 }: P) => (
  <Svg size={size}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z" />
  </Svg>
);
export const MenuI = ({ size = 21 }: P) => (
  <Svg size={size} width={1.9}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Svg>
);
export const CalendarI = ({ size = 17 }: P) => (
  <Svg size={size} width={1.9}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </Svg>
);
export const PinI = ({ size = 16 }: P) => (
  <Svg size={size} width={1.9}>
    <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
  </Svg>
);
export const XI = ({ size = 14 }: P) => (
  <Svg size={size} width={2.2}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const ShareI = ({ size = 22 }: P) => (
  <Svg size={size} width={2}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </Svg>
);
export const FlaskI = ({ size }: P) => (
  <Svg size={size} className={a.flask}>
    <g className={a.wobble}>
      <path className={a.liquid} d="M7.5 15h9l2.9 3.2A2 2 0 0 1 17.7 21H6.3a2 2 0 0 1-1.7-2.8z" />
      <path d="M9 3h6M10 3v6.5L4.6 18.2A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.8L14 9.5V3M7.5 15h9" />
      <circle className={a.bub1} cx="10.5" cy="18" r="0.9" />
      <circle className={a.bub2} cx="13.6" cy="17.6" r="0.7" />
    </g>
  </Svg>
);
