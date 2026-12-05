import type { CourseColor } from "./types";

// The name of the site. Change it here, or set NEXT_PUBLIC_SITE_NAME on Vercel.
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Exo";
export const SITE_TAGLINE = "Practice what you learned in class.";

// Dates are shown in Algeria's time zone (the server on Vercel runs in UTC).
export const TIME_ZONE = "Africa/Algiers";

export const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

export const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TIME_ZONE });

/** Course colours: solid (buttons, bars), soft (backgrounds), ink (text on soft). */
export const COLORS: Record<CourseColor, { solid: string; soft: string; ink: string; name: string }> = {
  teal: { solid: "#0F766E", soft: "#E3F3EF", ink: "#0B4F4A", name: "Teal" },
  indigo: { solid: "#4338CA", soft: "#ECEBFB", ink: "#2E2690", name: "Indigo" },
  rose: { solid: "#BE123C", soft: "#FCE8EC", ink: "#8A0E2C", name: "Rose" },
  amber: { solid: "#B45309", soft: "#FCF0DC", ink: "#7C3A06", name: "Amber" },
  violet: { solid: "#7C3AED", soft: "#F1EAFE", ink: "#5521B5", name: "Violet" },
  sky: { solid: "#0369A1", soft: "#E2F1F9", ink: "#024A72", name: "Sky" },
  lime: { solid: "#4D7C0F", soft: "#EDF5DD", ink: "#355609", name: "Olive" },
  slate: { solid: "#334155", soft: "#ECEEF2", ink: "#1E293B", name: "Slate" },
};

/** CSS variables for a course colour, used as style={courseVars(color)}. */
export function courseVars(color: string): React.CSSProperties {
  const c = COLORS[color as CourseColor] ?? COLORS.teal;
  return { "--c": c.solid, "--c-soft": c.soft, "--c-ink": c.ink } as React.CSSProperties;
}

export const COURSE_ICONS = ["🌐", "💻", "🎨", "🐍", "🧠", "📊", "🔌", "📡", "🛡️", "🗄️", "📱", "🤖", "📐", "🧪", "📘", "✏️"];
