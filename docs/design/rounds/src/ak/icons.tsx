type Props = { name: string; className?: string };

/** Lightweight Material-style icons for the phone chrome. */
export function AkIcon({ name, className }: Props) {
  const common = {
    className,
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  switch (name) {
    case 'back':
      return (
        <svg {...common}>
          <path d="M15 6 9 12l6 6" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M21 12a9 9 0 1 1-2.6-6.3" />
          <path d="M21 4v6h-6" />
        </svg>
      );
    case 'expand':
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'collapse':
      return (
        <svg {...common}>
          <path d="m6 15 6-6 6 6" />
        </svg>
      );
    case 'key':
      return (
        <svg {...common}>
          <circle cx="8" cy="14" r="3.2" />
          <path d="M10.5 12.5 20 3l1.5 1.5-2 2L21 8l-2 1-1.5-1.5-3 3" />
        </svg>
      );
    case 'api':
      return (
        <svg {...common}>
          <path d="M4 8h6M4 16h6M14 6v12M18 8v8" />
        </svg>
      );
    case 'link':
      return (
        <svg {...common}>
          <path d="M9 14a4 4 0 0 1 0-5.7l2-2a4 4 0 0 1 5.7 5.7l-1 1" />
          <path d="M15 10a4 4 0 0 1 0 5.7l-2 2a4 4 0 1 1-5.7-5.7l1-1" />
        </svg>
      );
    case 'unlink':
      return (
        <svg {...common}>
          <path d="m4 4 16 16" />
          <path d="M9 14a4 4 0 0 1 0-5.7l2-2a4 4 0 0 1 4.2-.7" />
          <path d="M15 10a4 4 0 0 1 0 5.7l-2 2a4 4 0 0 1-4.2.7" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="8" y="8" width="11" height="11" rx="2" />
          <path d="M5 15V6a2 2 0 0 1 2-2h9" />
        </svg>
      );
    case 'mic':
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M6 11a6 6 0 0 0 12 0M12 17v4" />
        </svg>
      );
    case 'bot':
      return (
        <svg {...common}>
          <rect x="4" y="8" width="16" height="11" rx="3" />
          <path d="M12 8V5M9 13h.01M15 13h.01" />
        </svg>
      );
    case 'add':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12 4.5 4.5L19 7" />
        </svg>
      );
    case 'chevron':
      return (
        <svg {...common}>
          <path d="m9 6 6 6-6 6" />
        </svg>
      );
    case 'list':
      return (
        <svg {...common}>
          <path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01" />
        </svg>
      );
    case 'more':
      return (
        <svg {...common}>
          <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return <svg {...common} />;
  }
}
