const PATHS: Record<string, JSX.Element> = {
  plus: <path d="M12 5v14M5 12h14" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M10.3 5.0L10.4 2.1L13.6 2.1L13.7 5.0L15.7 5.8L17.9 3.9L20.1 6.1L18.2 8.3L19.0 10.3L21.9 10.4L21.9 13.6L19.0 13.7L18.2 15.7L20.1 17.9L17.9 20.1L15.7 18.2L13.7 19.0L13.6 21.9L10.4 21.9L10.3 19.0L8.3 18.2L6.1 20.1L3.9 17.9L5.8 15.7L5.0 13.7L2.1 13.6L2.1 10.4L5.0 10.3L5.8 8.3L3.9 6.1L6.1 3.9L8.3 5.8Z" />
    </>
  ),
  check: <path d="M5 12l5 5 9-10" />,
  out: <path d="M7 17L17 7M9 7h8v8" />,
  cal: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  repeat: <path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5" />,
  inbox: <path d="M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5" />,
  edit: <path d="M4 20l1-4L16 5l3 3L8 19z" />,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
};

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
