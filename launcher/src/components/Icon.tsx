interface IconProps {
  name:
    | "play"
    | "quill"
    | "bookmark"
    | "settings"
    | "leaf"
    | "close"
    | "back"
    | "folder"
    | "refresh"
    | "shield"
    | "about"
    | "book";
  size?: number;
}

export function Icon({ name, size = 22 }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "play":
      return (
        <svg {...common}>
          <path d="M8 5.5 L19 12 L8 18.5Z" />
        </svg>
      );
    case "quill":
      return (
        <svg {...common}>
          <path d="M20 4 C11 4 6 8 5 17 C11 17 17 13 20 4Z" />
          <path d="M5 19 L16 9" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...common}>
          <path d="M7 4 H17 V20 L12 16.5 L7 20Z" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 3.5 V6 M12 18 V20.5 M3.5 12 H6 M18 12 H20.5 M6 6 L7.8 7.8 M16.2 16.2 L18 18 M18 6 L16.2 7.8 M7.8 16.2 L6 18" />
        </svg>
      );
    case "leaf":
      return (
        <svg {...common}>
          <path d="M5 18 C7 9 12 5 20 4 C19 12 15 18 6 19Z" />
          <path d="M6 19 C9 15 12 12 17 8" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M6 7 H18 V20 H6Z M8 4 H16" />
          <path d="M12 8 V16 M8.5 12 H15.5" />
        </svg>
      );
    case "back":
      return (
        <svg {...common}>
          <path d="M14 6 L8 12 L14 18" />
          <path d="M9 12 H20" />
        </svg>
      );
    case "folder":
      return (
        <svg {...common}>
          <path d="M3.5 7 H9 L11 9 H20.5 V18.5 H3.5Z" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...common}>
          <path d="M19 8 C17.5 5 14.8 4 12.2 4.3 C8.3 4.8 5.5 8 5.5 12 C5.5 16 8.5 19 12.2 19.2 C15 19.4 17.4 17.8 18.8 15.5" />
          <path d="M19 4 V8 H15" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3.5 C14.4 5.2 16.6 5.8 19 6 V12 C19 16.1 16.7 19 12 21 C7.3 19 5 16.1 5 12 V6 C7.4 5.8 9.6 5.2 12 3.5Z" />
          <path d="M8.8 12.2 L11 14.4 L15.5 9.8" />
        </svg>
      );
    case "about":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="8.2" r="0.8" fill="currentColor" stroke="none" />
          <path d="M12 11 V16.5" />
        </svg>
      );
    case "book":
      return (
        <svg {...common}>
          <path d="M4 6.5 C7 5.8 9.7 6.6 12 8.4 C14.3 6.6 17 5.8 20 6.5 V18.2 C17 17.6 14.3 18.2 12 20 C9.7 18.2 7 17.6 4 18.2Z" />
          <path d="M12 8.4 V20" />
        </svg>
      );
  }
}
