"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CLAIM_KEY } from "@/lib/claim-name";
import type { BookScene } from "./scene";

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40);

/** Background sweeps: colour, where it starts and finishes along the story. */
const SWEEPS = [
  { className: "bg-sun", from: 1.3, to: 1.75 },
  { className: "bg-sheet", from: 2.3, to: 2.75 },
  { className: "bg-paper", from: 3.3, to: 3.75 },
  { className: "bg-sun", from: 4.15, to: 4.65 },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function Still({ n }: { n: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed
  return <img src={`/home/step-${n}.webp`} alt="" loading="lazy" className="mt-8 w-full max-w-[640px] lg:mt-0 lg:w-[50%]" />;
}

/**
 * The home page's story, told by one 3D appointment book. The words are ordinary
 * page content; the book behind them follows the scroll. Without WebGL, or with
 * reduced motion, the words and a still picture are the whole page.
 */
export function BookStage({ hero, chapters }: { hero: ReactNode; chapters: ReactNode[] }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const book = useRef<BookScene | null>(null);
  const [mode, setMode] = useState<"waiting" | "live" | "still">("waiting");
  const [name, setName] = useState("");
  const router = useRouter();

  useEffect(() => {
    const stage = root.current;
    const surface = canvas.current;
    if (!stage || !surface) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMode("still");
      return;
    }

    let gone = false;
    let stop = () => {};

    /** 3D didn't start, or stopped: leave nothing of it behind and show the still page. */
    const giveUp = () => {
      if (gone) return;
      stop();
      stop = () => {};
      setMode("still");
    };

    async function start() {
      const [{ createBookScene }] = await Promise.all([import("./scene"), document.fonts.ready]);
      if (gone || !stage || !surface) return;
      const css = getComputedStyle(document.documentElement);
      const fonts = { display: css.getPropertyValue("--font-display") || "Impact", body: css.getPropertyValue("--font-body") || "sans-serif" };
      // Drawn into canvases, so both faces have to be loaded first.
      // Only the first name in each list: the next is a local fallback that can fail to load.
      const first = (list: string) => list.split(",")[0];
      await Promise.allSettled([document.fonts.load(`900 40px ${first(fonts.display)}`), document.fonts.load(`700 40px ${first(fonts.body)}`)]);
      if (gone) return;
      const scene = await createBookScene(surface, fonts, window.innerWidth / window.innerHeight < 0.95, () => gone);
      if (!scene) return;
      if (gone) {
        scene.dispose();
        return;
      }
      book.current = scene;

      const parts = Array.from(stage.querySelectorAll<HTMLElement>("[data-chapter]"));
      const words = Array.from(stage.querySelectorAll<HTMLElement>("[data-words]"));
      const sweeps = Array.from(stage.querySelectorAll<HTMLElement>("[data-sweep]"));
      // Measured once per layout; scrolling is then only arithmetic and never forces a reflow.
      let vh = 1;
      let stops: number[] = [];
      let leaves: { el: HTMLElement; at: number; was: number }[] = [];
      const measure = () => {
        // The canvas is one small-viewport tall, like the chapters; innerHeight changes as phone toolbars hide.
        vh = surface.clientHeight || 1;
        const boxes = parts.map((el) => {
          const box = el.getBoundingClientRect();
          return { top: box.top + window.scrollY, height: box.height };
        });
        // Each part is "reached" halfway through the stretch it stays pinned for...
        stops = boxes.map((b) => b.top + (b.height - vh) / 2);
        // ...and its words start to leave when that stretch ends.
        leaves = words.map((el, i) => ({ el, at: boxes[i].top + boxes[i].height - vh, was: -1 }));
      };
      const covered = sweeps.map(() => -1);
      const onScroll = () => {
        const y = window.scrollY;
        let at = stops.length - 1;
        for (let i = 0; i < stops.length - 1; i++) {
          if (stops[i + 1] > y) {
            at = i + clamp((y - stops[i]) / (stops[i + 1] - stops[i]));
            break;
          }
        }
        scene.seek(at);
        // Words fade as they leave, so they never cross the book.
        leaves.forEach((leaf) => {
          const show = 1 - clamp(((y - leaf.at) / vh - 0.02) / 0.2);
          if (show === leaf.was) return;
          leaf.was = show;
          leaf.el.style.opacity = String(show);
        });
        sweeps.forEach((el, i) => {
          const k = clamp((at - SWEEPS[i].from) / (SWEEPS[i].to - SWEEPS[i].from));
          if (k === covered[i]) return;
          covered[i] = k;
          el.style.visibility = k > 0 ? "visible" : "hidden";
          el.style.clipPath = k < 1 ? `circle(${k * k * 190}% at ${i % 2 ? 30 : 75}% 110%)` : "none";
        });
      };
      const onResize = () => {
        scene.resize();
        measure();
        onScroll();
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        scene.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      };
      let grabbed: number | null = null;
      const onDown = (e: PointerEvent) => {
        if (!(e.target as Element).closest("a, button, input, form")) grabbed = e.clientX;
      };
      const onDrag = (e: PointerEvent) => {
        if (grabbed === null) return;
        scene.spin(e.clientX - grabbed);
        grabbed = e.clientX;
      };
      const onUp = () => {
        grabbed = null;
      };
      let inView = true;
      const run = () => scene.setRunning(inView && !document.hidden);
      const watcher = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        run();
      });

      watcher.observe(stage);
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onMove, { passive: true });
      stage.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onDrag, { passive: true });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      document.addEventListener("visibilitychange", run);
      surface.addEventListener("webglcontextlost", giveUp);
      stop = () => {
        watcher.disconnect();
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        stage.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onDrag);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        document.removeEventListener("visibilitychange", run);
        surface.removeEventListener("webglcontextlost", giveUp);
        words.forEach((el) => el.removeAttribute("style"));
        sweeps.forEach((el) => el.removeAttribute("style"));
        book.current = null;
        try {
          scene.dispose();
        } catch {
          // A broken context can refuse even this; there is nothing left to free.
        }
      };
      onResize();
      run();
      setMode("live");
    }

    start().catch(giveUp);
    return () => {
      gone = true;
      stop();
    };
  }, []);

  const slug = slugOf(name);
  useEffect(() => {
    book.current?.setName(name.trim(), `ink-book.com/${slug || "you"}`);
  }, [name, slug, mode]);

  function claim(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (name.trim()) sessionStorage.setItem(CLAIM_KEY, name.trim());
    } catch {
      // Private windows can refuse storage; they just type the name again.
    }
    router.push("/signup");
  }

  return (
    <div ref={root} data-stage={mode} className="stage relative -mt-[66px]">
      <div aria-hidden className="stage-view top-0 h-[100lvh] overflow-hidden">
        {SWEEPS.map((s, i) => (
          <div key={i} data-sweep className={`invisible absolute inset-0 ${s.className}`} />
        ))}
        {/* A still of the scene, shown until it runs. */}
        <picture>
          <source media="(max-aspect-ratio: 95/100)" srcSet="/home/book-tall.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized, needs art direction */}
          <img src="/home/book.webp" alt="" className="stage-poster" fetchPriority="high" />
        </picture>
        <canvas ref={canvas} className="absolute inset-x-0 top-0 h-[100svh] w-full" />
      </div>

      <div className="stage-words relative">
        <section data-chapter className="stage-hero relative h-[100svh] min-h-[600px] landscape:min-h-0">
          <div data-words className="absolute inset-0">
            {hero}
          </div>
        </section>
        {chapters.map((chapter, i) => (
          <section key={i} data-chapter id={i === 0 ? "how-it-works" : undefined} className="stage-chapter">
            <div className="stage-pin mx-auto max-w-[1680px] px-4 sm:px-8">
              <div data-words className="landscape:w-[42%]">{chapter}</div>
              {mode === "still" && <Still n={i + 1} />}
            </div>
          </section>
        ))}
        <section data-chapter className="stage-chapter">
          <div className="stage-pin mx-auto max-w-[1680px] px-4 sm:px-8">
            <div className="landscape:w-[45%]">
              <h2 className="font-display stage-heading leading-[0.86]">Put your name on it.</h2>
              <p className="mt-3 max-w-[36ch] text-lg font-medium leading-snug lg:mt-5 lg:text-xl">
                One link for your bio, with your work, your prices and your open days. Free to start.
              </p>
              <form onSubmit={claim} className="mt-4 flex max-w-[480px] lg:mt-7">
                <label htmlFor="claim-name" className="sr-only">
                  Your artist name
                </label>
                <input
                  id="claim-name"
                  value={name}
                  maxLength={28}
                  autoComplete="off"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your artist name"
                  className="min-h-[60px] !text-lg"
                />
                <button type="submit" className="btn min-h-[60px] shrink-0 bg-ink px-6 text-lg text-white hover:bg-sheet hover:text-ink">
                  Claim it
                </button>
              </form>
              <p className="mt-2 text-[15px] font-semibold">ink-book.com/{slug || "you"}</p>
              <Link href="/tattoo-booking-software" className="btn btn-quiet -mx-3 lg:mt-2">
                What artists get
              </Link>
            </div>
            {mode === "still" && <Still n={5} />}
          </div>
        </section>
      </div>
    </div>
  );
}
