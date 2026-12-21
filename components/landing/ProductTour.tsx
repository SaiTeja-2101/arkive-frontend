"use client";

import Image from "next/image";
import { useTheme } from "next-themes";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, Copy, Maximize2, RotateCcw, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import styles from "./coast.module.css";

const steps = [
  {
    name: "search", label: "Search", icon: Search,
    caption: <>Search for <strong>“prototype workshop”</strong> to find the words inside the announcement.</>,
    alt: "Search results highlight Prototype workshop in the Design Club announcement for Thursday at 4 PM in Studio 2.",
  },
  {
    name: "copy", label: "Copy text", icon: Copy,
    caption: <>Copy the time and place straight from the <strong>workshop screenshot</strong>.</>,
    alt: "Arkive shows Screenshot text copied above the original workshop announcement.",
  },
  {
    name: "ask", label: "Ask Atlas", icon: Compass,
    caption: <>Open the brief and ask <strong>“What should I bring to the workshop?”</strong></>,
    alt: "Atlas lists a charged laptop, a clickable prototype and one question for a test partner, citing Workshop brief.pdf.",
  },
  {
    name: "source", label: "Check source", icon: BookOpen,
    caption: <>Follow the citation to <strong>page 2</strong> to check the answer against the original brief.</>,
    alt: "The cited passage and page 2 of Workshop brief.pdf show the What to bring checklist.",
  },
] as const;

const transcript = "Design Club\nPrototype workshop\nThursday, 4 PM\nStudio 2";

function SampleCopy() {
  const [state, setState] = useState<"ready" | "copied" | "manual">("ready");
  async function copy() {
    try {
      await navigator.clipboard.writeText(transcript);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  if (state === "manual") return (
    <label className={styles.manual}>
      Select and copy the sample text
      <textarea readOnly value={transcript} rows={4} onFocus={event => event.target.select()} />
    </label>
  );
  return (
    <button className={styles.sample} type="button" onClick={copy} aria-live="polite">
      {state === "copied" ? <><Check size={16} />Copied</> : <><Copy size={16} />Copy sample text</>}
    </button>
  );
}

type ShotName = typeof steps[number]["name"] | "views" | "review";
const subscribe = () => () => {};

export function WorkspaceShot({ name, alt }: { name: ShotName; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { resolvedTheme } = useTheme();
  // Wait for next-themes so a light workspace never downloads a dark capture first.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const desktop = name === "search" ? "preview" : name;
  const [enlarged, setEnlarged] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  // Center the part of the original screenshot that the visitor picked.
  useLayoutEffect(() => {
    const viewer = dialog.current;
    if (!viewer || !zoom) return;
    viewer.scrollLeft = viewer.scrollWidth * zoom.x - viewer.clientWidth / 2;
    viewer.scrollTop = viewer.scrollHeight * zoom.y - viewer.clientHeight / 2;
  }, [zoom]);

  const shot = mounted && (
    <picture key={name}>
      <source media="(max-width: 680px)" srcSet={`/landing/${name}-${theme}-phone.webp`} />
      <Image src={`/landing/${desktop}-${theme}.webp`} alt={alt} width={2160} height={1350}
        unoptimized loading={name === "views" || name === "review" ? "lazy" : "eager"} />
    </picture>
  );
  return (
    <>
      <button className={styles.shot} data-shot={name} type="button" aria-haspopup="dialog"
        onClick={() => { setEnlarged(true); dialog.current?.showModal(); }}>
        {shot}
        <span className={styles.zoom}><Maximize2 size={16} /><span className="sr-only">Enlarge screenshot</span></span>
      </button>
      <dialog ref={dialog} className={styles.viewer} aria-label="Enlarged workspace screenshot" data-zoom={Boolean(zoom)}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close();
          else if (event.target instanceof HTMLImageElement) {
            const { left, top, width, height } = event.target.getBoundingClientRect();
            setZoom(zoom ? null : { x: (event.clientX - left) / width, y: (event.clientY - top) / height });
          }
        }}
        onClose={() => { setZoom(null); setEnlarged(false); }}>
        <div className={styles.tools}>
          <button type="button" className={styles.close} aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={() => setZoom(zoom ? null : { x: .5, y: .5 })}>
            {zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
          </button>
          <button type="button" className={styles.close} aria-label="Close screenshot" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        {enlarged && shot}
      </dialog>
    </>
  );
}

export function ProductTour() {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = steps[index];
  const last = index === steps.length - 1;

  function select(next: number) {
    setIndex(next);
    tabs.current[next]?.focus({ preventScroll: true });
  }

  return (
    <section id="demo" className={styles.tour} aria-label="Guided product tour with sample files">
      <div className={styles.track}>
        <div role="tablist" aria-label="Workshop demo" className={styles.tabs}>
          {steps.map(({ name, label, icon: Icon }, i) => (
            <button key={name} type="button" role="tab" id={`step-${name}`}
              aria-controls="tour-panel" aria-selected={index === i} tabIndex={index === i ? 0 : -1}
              ref={node => { tabs.current[i] = node; }}
              onClick={() => setIndex(i)}
              onKeyDown={event => {
                const keys: Record<string, number> = {
                  ArrowRight: (i + 1) % steps.length,
                  ArrowLeft: (i + steps.length - 1) % steps.length,
                  Home: 0, End: steps.length - 1,
                };
                if (Object.hasOwn(keys, event.key)) {
                  event.preventDefault();
                  select(keys[event.key]);
                }
              }}>
              <Icon size={17} />{label}
            </button>
          ))}
        </div>
        <div className={styles.pager}>
          <span className={styles.counter}>0{index + 1} <span>/</span> 0{steps.length}</span>
          <button type="button" aria-label="Previous" onClick={() => select(index - 1)} disabled={index === 0}>
            <ArrowLeft size={17} />
          </button>
          <button type="button" aria-label={last ? "Replay" : "Next"} onClick={() => select(last ? 0 : index + 1)}>
            {last ? <RotateCcw size={16} /> : <ArrowRight size={17} />}
          </button>
        </div>
      </div>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`step-${step.name}`}>
        <div className={styles.caption}>
          <p aria-live="polite">{step.caption}</p>
          {step.name === "copy" && <SampleCopy />}
        </div>
        <WorkspaceShot name={step.name} alt={step.alt} />
      </div>
    </section>
  );
}
