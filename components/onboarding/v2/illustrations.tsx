import type { SVGProps } from "react";

/**
 * OpenDoor onboarding illustrations — geometric, editorial, and theme-aware.
 * Colors come from the design tokens (fill-/stroke-* utilities) so they adapt
 * to light "Bone & Ink" and dark "Night Desk" automatically.
 */

type IllustrationName =
  | "door"
  | "globe"
  | "cap"
  | "compass"
  | "target"
  | "mountain"
  | "docs"
  | "bell"
  | "review"
  | "sunrise";

function Frame({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

function Door(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <circle
        cx="252"
        cy="52"
        r="26"
        className="fill-potentially-eligible/25"
      />
      <circle
        cx="252"
        cy="52"
        r="14"
        className="fill-potentially-eligible/60"
      />
      <ellipse
        cx="160"
        cy="196"
        rx="118"
        ry="12"
        className="fill-foreground/[0.06]"
      />
      {/* steps */}
      <rect
        x="96"
        y="176"
        width="128"
        height="12"
        rx="6"
        className="fill-muted"
      />
      <rect
        x="108"
        y="164"
        width="104"
        height="12"
        rx="6"
        className="fill-muted/70"
      />
      {/* arch frame */}
      <path
        d="M112 176V96a48 48 0 0 1 96 0v80"
        className="fill-card stroke-border"
        strokeWidth="3"
      />
      {/* warm interior */}
      <path d="M128 176V98a32 32 0 0 1 64 0v78Z" className="fill-primary/15" />
      {/* open door */}
      <path d="M128 176V100l34-14v90Z" className="fill-primary" />
      <circle cx="154" cy="138" r="3.4" className="fill-primary-foreground" />
      {/* light rays */}
      <path
        d="M162 86l40-30M168 96l52-12M168 110l50 8"
        className="stroke-primary/40"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* plant */}
      <rect
        x="70"
        y="158"
        width="22"
        height="20"
        rx="5"
        className="fill-secondary/80"
      />
      <path
        d="M81 158c0-16 10-26 22-28-2 14-10 24-22 28Z"
        className="fill-eligible"
      />
      <path
        d="M81 158c-2-12-10-20-20-22 2 12 9 20 20 22Z"
        className="fill-eligible/70"
      />
    </Frame>
  );
}

function Globe(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="100"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      <circle
        cx="160"
        cy="108"
        r="66"
        className="fill-secondary/10 stroke-secondary/40"
        strokeWidth="3"
      />
      <ellipse
        cx="160"
        cy="108"
        rx="28"
        ry="66"
        className="stroke-secondary/30"
        strokeWidth="2.5"
      />
      <path
        d="M94 108h132M104 80h112M104 136h112"
        className="stroke-secondary/30"
        strokeWidth="2.5"
      />
      {/* pins */}
      <g>
        <path
          d="M128 86c0-9 7-16 16-16s16 7 16 16c0 12-16 26-16 26s-16-14-16-26Z"
          className="fill-primary"
        />
        <circle cx="144" cy="86" r="5.5" className="fill-primary-foreground" />
      </g>
      <g>
        <path
          d="M186 132c0-7 5.5-12.5 12.5-12.5S211 125 211 132c0 9.5-12.5 20-12.5 20S186 141.5 186 132Z"
          className="fill-eligible"
        />
        <circle
          cx="198.5"
          cy="132"
          r="4"
          className="fill-eligible-foreground"
        />
      </g>
      {/* plane path */}
      <path
        d="M150 150c20 14 44 12 58-4"
        className="stroke-primary/50"
        strokeWidth="2.5"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <path
        d="M206 140l8 2-6 6"
        className="stroke-primary/70"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Frame>
  );
}

function Cap(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="192"
        rx="110"
        ry="11"
        className="fill-foreground/[0.06]"
      />
      {/* books */}
      <rect
        x="78"
        y="158"
        width="120"
        height="16"
        rx="4"
        className="fill-secondary/80"
      />
      <rect
        x="88"
        y="142"
        width="104"
        height="16"
        rx="4"
        className="fill-primary/80"
      />
      <rect
        x="98"
        y="126"
        width="84"
        height="16"
        rx="4"
        className="fill-eligible/80"
      />
      {/* cap */}
      <path d="M160 58 232 88 160 118 88 88Z" className="fill-foreground" />
      <path
        d="M120 100v22c0 8 18 16 40 16s40-8 40-16v-22l-40 16Z"
        className="fill-foreground/85"
      />
      <path
        d="M232 88v34"
        className="stroke-potentially-eligible"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="232" cy="128" r="6" className="fill-potentially-eligible" />
      {/* sparkles */}
      <path
        d="M70 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"
        className="fill-potentially-eligible"
      />
      <path
        d="M252 150l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"
        className="fill-primary"
      />
    </Frame>
  );
}

function Compass(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="100"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      <circle
        cx="160"
        cy="106"
        r="70"
        className="fill-card stroke-border"
        strokeWidth="3"
      />
      <circle
        cx="160"
        cy="106"
        r="52"
        className="stroke-border"
        strokeWidth="2"
        strokeDasharray="3 7"
      />
      {/* needle */}
      <path d="M160 64l18 42-18 14-18-14Z" className="fill-primary" />
      <path d="M160 148l-18-42 18-14 18 14Z" className="fill-secondary/70" />
      <circle cx="160" cy="106" r="7" className="fill-foreground" />
      {/* opportunity cards */}
      <rect
        x="40"
        y="40"
        width="58"
        height="40"
        rx="10"
        className="fill-card stroke-border"
        strokeWidth="2.5"
      />
      <rect
        x="50"
        y="52"
        width="30"
        height="6"
        rx="3"
        className="fill-primary/70"
      />
      <rect
        x="50"
        y="64"
        width="38"
        height="5"
        rx="2.5"
        className="fill-muted-foreground/30"
      />
      <rect
        x="226"
        y="140"
        width="58"
        height="40"
        rx="10"
        className="fill-card stroke-border"
        strokeWidth="2.5"
      />
      <rect
        x="236"
        y="152"
        width="30"
        height="6"
        rx="3"
        className="fill-eligible/80"
      />
      <rect
        x="236"
        y="164"
        width="38"
        height="5"
        rx="2.5"
        className="fill-muted-foreground/30"
      />
    </Frame>
  );
}

function Target(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="96"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      <circle cx="150" cy="112" r="68" className="fill-primary/10" />
      <circle
        cx="150"
        cy="112"
        r="48"
        className="fill-card stroke-primary/40"
        strokeWidth="3"
      />
      <circle
        cx="150"
        cy="112"
        r="28"
        className="fill-primary/15 stroke-primary/50"
        strokeWidth="3"
      />
      <circle cx="150" cy="112" r="10" className="fill-primary" />
      {/* arrow */}
      <path
        d="M150 112 232 44"
        className="stroke-secondary"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M232 44l-4 22-16-14Z" className="fill-secondary" />
      <path
        d="M150 112l-14 4 4-14"
        className="stroke-secondary"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* stars */}
      <path
        d="M70 56l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5Z"
        className="fill-potentially-eligible"
      />
      <path
        d="M252 120l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2Z"
        className="fill-eligible"
      />
    </Frame>
  );
}

function Mountain(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="110"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      <path
        d="M40 184 118 78l44 58 26-34 52 82Z"
        className="fill-secondary/25"
      />
      <path d="M118 78l20 26-20 12-18-14Z" className="fill-card" />
      <path d="M188 102l14 18-14 10-12-12Z" className="fill-card/80" />
      {/* path */}
      <path
        d="M120 184c10-22 30-26 34-44 3-14-8-20-2-34"
        className="stroke-primary"
        strokeWidth="3.5"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      {/* flag */}
      <path
        d="M152 106V74"
        className="stroke-foreground"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M152 76h26l-7 9 7 9h-26Z" className="fill-primary" />
      {/* sun */}
      <circle
        cx="246"
        cy="58"
        r="18"
        className="fill-potentially-eligible/50"
      />
    </Frame>
  );
}

function Docs(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="100"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      {/* back doc */}
      <rect
        x="104"
        y="44"
        width="112"
        height="140"
        rx="14"
        className="fill-muted"
        transform="rotate(-6 160 114)"
      />
      {/* front doc */}
      <rect
        x="112"
        y="40"
        width="112"
        height="144"
        rx="14"
        className="fill-card stroke-border"
        strokeWidth="3"
      />
      <rect
        x="130"
        y="62"
        width="52"
        height="9"
        rx="4.5"
        className="fill-foreground/80"
      />
      <rect
        x="130"
        y="82"
        width="76"
        height="6"
        rx="3"
        className="fill-muted-foreground/30"
      />
      <rect
        x="130"
        y="96"
        width="64"
        height="6"
        rx="3"
        className="fill-muted-foreground/30"
      />
      <rect
        x="130"
        y="110"
        width="72"
        height="6"
        rx="3"
        className="fill-muted-foreground/30"
      />
      {/* check badge */}
      <circle cx="196" cy="150" r="20" className="fill-eligible" />
      <path
        d="M187 150l6 6 12-13"
        className="stroke-eligible-foreground"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* upload arrow */}
      <circle cx="96" cy="150" r="18" className="fill-primary" />
      <path
        d="M96 158v-16M90 148l6-6 6 6"
        className="stroke-primary-foreground"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Frame>
  );
}

function Bell(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="90"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      {/* waves */}
      <path
        d="M92 96c-8 10-8 26 0 36"
        className="stroke-primary/40"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M228 96c8 10 8 26 0 36"
        className="stroke-primary/40"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M78 80c-14 18-14 44 0 62"
        className="stroke-primary/25"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M242 80c14 18 14 44 0 62"
        className="stroke-primary/25"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* bell */}
      <path
        d="M160 52c-26 0-40 20-40 46v22l-12 18h104l-12-18V98c0-26-14-46-40-46Z"
        className="fill-primary"
      />
      <path d="M146 150a14 14 0 0 0 28 0" className="fill-secondary" />
      <circle cx="160" cy="46" r="8" className="fill-secondary" />
      {/* dot */}
      <circle cx="196" cy="70" r="11" className="fill-not-eligible" />
      <circle cx="196" cy="70" r="4" className="fill-not-eligible-foreground" />
    </Frame>
  );
}

function Review(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="196"
        rx="100"
        ry="10"
        className="fill-foreground/[0.06]"
      />
      <rect
        x="92"
        y="34"
        width="136"
        height="152"
        rx="18"
        className="fill-card stroke-border"
        strokeWidth="3"
      />
      <rect
        x="128"
        y="24"
        width="64"
        height="22"
        rx="11"
        className="fill-primary"
      />
      <rect
        x="112"
        y="74"
        width="14"
        height="14"
        rx="4"
        className="fill-eligible"
      />
      <path
        d="M115 81l3 3 6-7"
        className="stroke-eligible-foreground"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="136"
        y="76"
        width="72"
        height="8"
        rx="4"
        className="fill-foreground/70"
      />
      <rect
        x="136"
        y="88"
        width="52"
        height="6"
        rx="3"
        className="fill-muted-foreground/30"
      />
      <rect
        x="112"
        y="108"
        width="14"
        height="14"
        rx="4"
        className="fill-eligible"
      />
      <path
        d="M115 115l3 3 6-7"
        className="stroke-eligible-foreground"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="136"
        y="110"
        width="64"
        height="8"
        rx="4"
        className="fill-foreground/70"
      />
      <rect
        x="136"
        y="122"
        width="44"
        height="6"
        rx="3"
        className="fill-muted-foreground/30"
      />
      <rect
        x="112"
        y="142"
        width="14"
        height="14"
        rx="4"
        className="fill-potentially-eligible/70"
      />
      <rect
        x="136"
        y="144"
        width="58"
        height="8"
        rx="4"
        className="fill-foreground/55"
      />
      {/* sparkles */}
      <path
        d="M246 58l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5Z"
        className="fill-potentially-eligible"
      />
    </Frame>
  );
}

function Sunrise(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <ellipse
        cx="160"
        cy="192"
        rx="120"
        ry="12"
        className="fill-foreground/[0.06]"
      />
      {/* sun */}
      <circle
        cx="160"
        cy="128"
        r="40"
        className="fill-potentially-eligible/45"
      />
      <path
        d="M120 128a40 40 0 0 1 80 0"
        className="fill-potentially-eligible/70"
      />
      {/* rays */}
      <g className="stroke-primary/50" strokeWidth="3.5" strokeLinecap="round">
        <path d="M160 56v-14" />
        <path d="M112 72l-10-10" />
        <path d="M208 72l10-10" />
        <path d="M92 116H78" />
        <path d="M228 116h14" />
      </g>
      {/* open door foreground */}
      <path
        d="M118 184v-64a42 42 0 0 1 84 0v64Z"
        className="fill-card stroke-border"
        strokeWidth="3"
      />
      <path d="M134 184v-62a26 26 0 0 1 52 0v62Z" className="fill-primary/20" />
      <path d="M134 184v-64l28-12v76Z" className="fill-primary" />
      <circle cx="155" cy="150" r="3" className="fill-primary-foreground" />
      {/* ground line */}
      <rect
        x="70"
        y="182"
        width="180"
        height="8"
        rx="4"
        className="fill-muted"
      />
    </Frame>
  );
}

const MAP: Record<
  IllustrationName,
  (props: SVGProps<SVGSVGElement>) => React.ReactElement
> = {
  door: Door,
  globe: Globe,
  cap: Cap,
  compass: Compass,
  target: Target,
  mountain: Mountain,
  docs: Docs,
  bell: Bell,
  review: Review,
  sunrise: Sunrise,
};

export function OnboardingIllustration({
  name,
  className,
  ...props
}: { name: IllustrationName } & SVGProps<SVGSVGElement>) {
  const Cmp = MAP[name] ?? Door;
  return <Cmp className={className} {...props} />;
}

export const SCREEN_ILLUSTRATION: Record<string, IllustrationName> = {
  welcome: "door",
  identity: "review",
  location: "globe",
  education: "cap",
  interests: "compass",
  goals: "target",
  challenges: "mountain",
  profiles: "docs",
  referral: "bell",
  preferences: "bell",
  review: "review",
  handoff: "sunrise",
};
