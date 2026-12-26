import type { SVGProps } from "react";

export type IconName =
  | "play"
  | "stop"
  | "pause"
  | "step"
  | "undo"
  | "redo"
  | "trash"
  | "save"
  | "volume"
  | "mute"
  | "settings"
  | "map"
  | "book"
  | "hammer"
  | "trophy"
  | "sparkles"
  | "hint"
  | "check"
  | "close"
  | "chevronDown"
  | "chevronRight"
  | "chevronLeft"
  | "grip"
  | "reset"
  | "plus"
  | "share"
  | "bolt"
  | "target"
  | "home"
  | "terminal"
  | "code"
  | "split"
  | "sun"
  | "moon"
  | "maximize"
  | "minimize"
  | "search"
  | "download"
  | "upload"
  | "compass"
  | "layers"
  | "keyboard"
  | "copy"
  | "folder";

const PATHS: Record<IconName, React.ReactNode> = {
  play: <path d="M7 4.5v15l13-7.5L7 4.5z" fill="currentColor" stroke="none" />,
  stop: <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  step: (
    <>
      <path d="M5 5v14" />
      <path d="M8 5.5v13l10-6.5L8 5.5z" fill="currentColor" stroke="none" />
    </>
  ),
  undo: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  redo: <path d="m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h3" />,
  trash: <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v6m4-6v6" />,
  save: <path d="M5 3h11l4 4v14H5V3zm3 0v6h8V3M8 14h8v7H8z" />,
  volume: <path d="M4 9v6h4l5 4V5L8 9H4zm12-1a5 5 0 0 1 0 8m2.5-11a9 9 0 0 1 0 14" />,
  mute: <path d="M4 9v6h4l5 4V5L8 9H4zm12 0 5 6m0-6-5 6" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1m0-14.2-2.1 2.1m-10 10-2.1 2.1" />
    </>
  ),
  map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6zm6-3v15m6-12v15" />,
  book: <path d="M4 4h7a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4V4zm16 0h-3a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h3V4z" />,
  hammer: <path d="m14 4 6 6-3 3-6-6 3-3zM11 7 4 14l3 3 7-7M3 21l4-4" />,
  trophy: <path d="M7 4h10v5a5 5 0 0 1-10 0V4zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4m-4 5v3m-4 0h8" />,
  sparkles: <path d="m12 2 1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2zM5 16l.9 2.1L8 19l-2.1.9L5 22l-.9-2.1L2 19l2.1-.9L5 16zm14-1 .7 1.8L21.5 17l-1.8.7L19 19.5l-.7-1.8L16.5 17l1.8-.7L19 15z" />,
  hint: <path d="M9 18h6m-5 3h4M8 14a4 4 0 1 1 8 0c0 1.5-1 2.2-1.5 3v1h-5v-1C9 16.2 8 15.5 8 14z" />,
  check: <path d="m4 12 5 5L20 6" />,
  close: <path d="M5 5 19 19M19 5 5 19" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  reset: <path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  share: <path d="M12 3v12m-4-8 4-4 4 4M4 14v6h16v-6" />,
  bolt: <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z" />,
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  home: <path d="m3 11 9-8 9 8v10h-6v-7H9v7H3V11z" />,
  terminal: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 3 3-3 3m5 0h5" />
    </>
  ),
  code: <path d="m8 8-4 4 4 4m8-8 4 4-4 4m-2-10-4 12" />,
  split: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M12 4v16" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
    </>
  ),
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  maximize: <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />,
  minimize: <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  download: <path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3" />,
  upload: <path d="M12 15V3m-4 4 4-4 4 4M4 17v3h16v-3" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <polygon points="16 8 14 14 8 16 10 10 16 8" fill="currentColor" stroke="none" />
    </>
  ),
  layers: <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3zm-9 9 9 4.5 9-4.5m-18 4.5 9 4.5 9-4.5" />,
  keyboard: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 15h8" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  folder: <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />,
};

export function Icon({ name, size = 20, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {PATHS[name]}
    </svg>
  );
}
