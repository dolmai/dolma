import { Fragment, useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { tw } from "../../tailwind";
import { Leaf } from "lucide-react";

/* النصوص الأصلية — محفوظة حرفياً */
const ARIA_LABEL = "ملاحظة حول تحضير الطلبات";
const KICKER = "من مطبخنا إلى مائدتكم";
const TITLE = "نحضّر كل طلب طازجاً.. على موعدكم";
const BODY =
  "يرجى تقديم الطلب قبل يوم واحد على الأقل. جميع أكلاتنا تُحضّر داخل مطبخنا طازجة، ولا نقدّم أي أطعمة مجمّدة.";
const SIDE = "طازج دائماً";

const TITLE_WORDS = TITLE.split(" ");
const GILDED_WORD = "طازجاً";
const BODY_EMPHASIS = "قبل يوم واحد على الأقل";
const BODY_FRESH = "طازجة";
const bodyEmIndex = BODY.indexOf(BODY_EMPHASIS);
const BODY_PRE = BODY.slice(0, bodyEmIndex);
const BODY_REST = BODY.slice(bodyEmIndex + BODY_EMPHASIS.length);
const bodyFreshIndex = BODY_REST.indexOf(BODY_FRESH);
const BODY_MID = BODY_REST.slice(0, bodyFreshIndex);
const BODY_POST = BODY_REST.slice(bodyFreshIndex + BODY_FRESH.length);

const MOTES = [
  { x: "14%", duration: "14s", delay: "0s", size: "2px", opacity: 0.38 },
  { x: "29%", duration: "16s", delay: "2.4s", size: "2.5px", opacity: 0.3 },
  { x: "46%", duration: "13s", delay: "4.8s", size: "2px", opacity: 0.34 },
  { x: "64%", duration: "17s", delay: "1.6s", size: "2px", opacity: 0.28 },
  { x: "79%", duration: "15s", delay: "3.6s", size: "2.5px", opacity: 0.34 },
  { x: "91%", duration: "18s", delay: "6s", size: "2px", opacity: 0.24 },
] as const;

function OliveBranch({ mirrored = false }: { mirrored?: boolean }) {
  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={mirrored ? "fnx-branch-svg fnx-branch-svg--mirror" : "fnx-branch-svg"}
    >
      <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
        <path d="M26 196 C64 160 104 118 138 84 C158 64 176 46 196 26" />
        <path d="M52 170 C39 153 35 139 39 124 C54 136 58 151 52 170Z" fill="currentColor" fillOpacity=".32" />
        <path d="M78 146 C91 128 105 122 121 124 C111 140 96 148 78 146Z" fill="currentColor" fillOpacity=".32" />
        <path d="M104 118 C91 100 88 85 94 69 C109 85 113 101 104 118Z" fill="currentColor" fillOpacity=".32" />
        <path d="M126 96 C143 79 158 75 173 80 C159 96 144 102 126 96Z" fill="currentColor" fillOpacity=".32" />
        <path d="M152 70 C141 53 140 39 147 25 C160 41 162 56 152 70Z" fill="currentColor" fillOpacity=".32" />
        <path d="M174 48 C188 32 201 27 214 31 C202 46 189 52 174 48Z" fill="currentColor" fillOpacity=".32" />
        <path d="M104 118 C122 114 140 118 152 130" strokeWidth="1.1" />
        <path d="M138 84 C150 90 158 100 161 112" strokeWidth="1.1" />
        <circle cx="66" cy="158" r="5" fill="currentColor" fillOpacity=".35" />
        <circle cx="90" cy="136" r="4.5" fill="currentColor" fillOpacity=".35" />
        <circle cx="196" cy="26" r="1.6" fill="currentColor" />
      </g>
    </svg>
  );
}

export default function FreshnessNotice() {
  const rootRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const finePointerRef = useRef(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | null = null;

    const reveal = () => el.classList.add("is-live");

    if (motionQuery.matches || typeof IntersectionObserver === "undefined") {
      reveal();
    } else {
      el.classList.add("fnx-pending");
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            reveal();
            observer?.disconnect();
            observer = null;
          }
        },
        { threshold: 0.18, rootMargin: "0px 0px -6% 0px" }
      );
      observer.observe(el);
    }

    const onMotionChange = () => {
      if (motionQuery.matches) {
        reveal();
        observer?.disconnect();
        observer = null;
      }
    };

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", onMotionChange);
    } else {
      motionQuery.addListener(onMotionChange);
    }

    finePointerRef.current = window.matchMedia(
      "(hover: hover) and (pointer: fine)"
    ).matches;

    return () => {
      observer?.disconnect();
      if (typeof motionQuery.removeEventListener === "function") {
        motionQuery.removeEventListener("change", onMotionChange);
      } else {
        motionQuery.removeListener(onMotionChange);
      }
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!finePointerRef.current) return;
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = rootRef.current;
      const point = pointerRef.current;
      if (!el || !point) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--fnx-mx", \`\${(point.x - rect.left).toFixed(1)}px\`);
      el.style.setProperty("--fnx-my", \`\${(point.y - rect.top).toFixed(1)}px\`);
    });
  };

  const handlePointerEnter = () => {
    if (finePointerRef.current) rootRef.current?.style.setProperty("--fnx-so", "1");
  };

  const handlePointerLeave = () => {
    rootRef.current?.style.setProperty("--fnx-so", "0");
  };

  return (
    <section
      ref={rootRef}
      dir="rtl"
      lang="ar"
      className={\`\${tw("freshness-notice")} fnx\`}
      aria-label={ARIA_LABEL}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <div className="fnx-aurora" aria-hidden="true" />
      <div className="fnx-branch fnx-branch--a" aria-hidden="true">
        <OliveBranch />
      </div>
      <div className="fnx-branch fnx-branch--b" aria-hidden="true">
        <OliveBranch mirrored />
      </div>
      <div className="fnx-grain" aria-hidden="true" />
      {MOTES.map((mote, index) => (
        <span
          key={index}
          className="fnx-mote"
          aria-hidden="true"
          style={
            {
              "--fnx-x": mote.x,
              "--fnx-duration": mote.duration,
              "--fnx-delay": mote.delay,
              "--fnx-size": mote.size,
              "--fnx-opacity": mote.opacity,
            } as CSSProperties
          }
        />
      ))}
      <div className="fnx-sheen" aria-hidden="true" />
      <div className="fnx-frame" aria-hidden="true" />
      <div className="fnx-spot" aria-hidden="true" />

      <div className={\`\${tw("freshness-notice-mark")} fnx-mark\`} aria-hidden="true">
        <span className="fnx-halo" />
        <span className="fnx-orbit">
          <i className="fnx-seed" />
        </span>
        <span className="fnx-leafwrap">
          <Leaf size={25} strokeWidth={1.75} aria-hidden="true" className="fnx-leaf" />
        </span>
      </div>

      <div className={\`\${tw("freshness-notice-copy")} fnx-copy\`}>
        <span className={\`\${tw("freshness-notice-kicker")} fnx-kicker\`}>
          <i className="fnx-k-line fnx-k-line--r" aria-hidden="true" />
          <i className="fnx-k-dot" aria-hidden="true" />
          <span className="fnx-k-text">{KICKER}</span>
          <i className="fnx-k-dot" aria-hidden="true" />
          <i className="fnx-k-line fnx-k-line--l" aria-hidden="true" />
        </span>

        <h2 className="fnx-title" aria-label={TITLE}>
          <span className="fnx-title-words" aria-hidden="true">
            {TITLE_WORDS.map((word, index) => (
              <Fragment key={index}>
                {index > 0 ? " " : null}
                <span className="fnx-word">
                  <span
                    className="fnx-word-inner"
                    style={{ "--fnx-index": index } as CSSProperties}
                  >
                    {word.startsWith(GILDED_WORD) ? (
                      <>
                        <span className="fnx-gild">{GILDED_WORD}</span>
                        {word.slice(GILDED_WORD.length)}
                      </>
                    ) : (
                      word
                    )}
                  </span>
                </span>
              </Fragment>
            ))}
          </span>
        </h2>

        <p className="fnx-body">
          {BODY_PRE}
          <strong className="fnx-emphasis">{BODY_EMPHASIS}</strong>
          {BODY_MID}
          <em className="fnx-fresh">{BODY_FRESH}</em>
          {BODY_POST}
        </p>

        <svg
          className="fnx-flourish"
          viewBox="0 0 120 12"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <g stroke="currentColor" strokeWidth="1" strokeLinecap="round">
            <line x1="2" y1="6" x2="44" y2="6" opacity=".45" />
            <line x1="76" y1="6" x2="118" y2="6" opacity=".45" />
            <circle cx="50" cy="6" r="1.4" fill="currentColor" stroke="none" opacity=".8" />
            <circle cx="70" cy="6" r="1.4" fill="currentColor" stroke="none" opacity=".8" />
            <path d="M60 1.5 L64.5 6 L60 10.5 L55.5 6 Z" fill="currentColor" stroke="none" opacity=".9" />
          </g>
        </svg>
      </div>

      <span className={\`\${tw("freshness-notice-side")} fnx-side\`} aria-hidden="true">
        <span className="fnx-side-text">{SIDE}</span>
      </span>
    </section>
  );
}
