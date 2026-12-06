"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, ArrowUpRight, Check, Loader2, Mic, Lock, Cpu, ShieldCheck, AppWindow, Globe, Keyboard,
  MessageCircle, Music, Settings2, Bell, ScanEye, Wand2, Bot, KeyRound, Plug, Package, Cable, Monitor, Play,
} from "lucide-react";
import "./k8.css";

/* ------------------------------------------------------------------
   Videos: drop the files in /public/video and set the paths here.
   Empty = the photo is used instead, so the page never breaks.
------------------------------------------------------------------- */
const HERO_VIDEO = "/video/hero.mp4"; // loops behind the hero, no sound (plays forward then back)
const DEVICE_VIDEO = "/video/device.mp4"; // loops in the device section
const JOIN_VIDEO = "/video/join.mp4"; // dark loop behind pre-booking
const FILM_VIDEO = "/video/demo.mp4"; // the real demo, "See it in action", with sound
const STORY_VIDEO = "/video/how-it-works.mp4"; // scrubbed by scroll in "How it works", no sound
// Where each of the 4 steps sits in STORY_VIDEO, in seconds: press, think, work, happy.
const STORY_CUTS = [0, 3.6, 7.0, 9.0];
const DEMO_VIDEO = "/video/watch-it-work.mp4"; // scrubbed by scroll in "Watch it work", no sound
// Where each of the 5 commands (SC below) starts in DEMO_VIDEO, in seconds.
const DEMO_CUTS = [0, 2.2, 3.9, 6.1, 7.9];

type Face = "idle" | "listen" | "think" | "work" | "happy";
const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ---------------- shared bits ---------------- */

function useScrollEngine() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-sv]"));
    let raf = 0;
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    const run = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) continue;
        const mode = el.dataset.sv;
        let p: number;
        if (mode === "pin") p = clamp(-r.top / Math.max(1, r.height - vh));
        else if (mode === "enter") p = clamp((vh - r.top) / (vh * 0.85));
        else if (mode === "read") p = clamp((vh * 0.8 - r.top) / Math.max(1, r.height * 0.75));
        else p = clamp((vh - r.top) / (vh + r.height));
        if (reduce) p = mode === "pin" ? p : 1;
        el.style.setProperty("--p", p.toFixed(4));
        const track = el.querySelector<HTMLElement>("[data-track]");
        if (track) {
          const shift = Math.max(0, track.scrollWidth - window.innerWidth);
          track.style.transform = `translate3d(${-p * shift}px,0,0)`;
        }
      }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(run); };
    run();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
}

function useReveal(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
    document.querySelectorAll(".rv, .lines").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ready]);
}

/** Every video on the page:
    - data-cx = where the cube is across the video (0..1); the crop keeps that point
      in the middle of the box on any screen shape (phone, tablet, desktop);
    - data-src = load only when the video comes near the screen (data-src-small on
      screens under 900 px);
    - looping videos pause when they leave the screen. */
function useVideos() {
  useEffect(() => {
    const vids = Array.from(document.querySelectorAll<HTMLVideoElement>(".k8 video"));
    const focus = (vv: HTMLVideoElement) => {
      const cx = parseFloat(vv.dataset.cx ?? "");
      if (Number.isNaN(cx)) return;
      const w = vv.clientWidth;
      const h = vv.clientHeight;
      if (!w || !h) return;
      const ratio = vv.videoWidth && vv.videoHeight ? vv.videoWidth / vv.videoHeight : 16 / 9;
      // A video on black (data-fit="contain-wide") on a screen wider than the video:
      // show the whole frame, no zoom, and slide it so the cube is in the middle.
      if (vv.dataset.fit === "contain-wide" && w / h > ratio) {
        const vw = h * ratio;
        vv.style.objectFit = "contain";
        vv.style.objectPosition = "50% 50%";
        vv.style.transform = `translateX(${(-(cx - 0.5) * vw).toFixed(1)}px)`;
        return;
      }
      vv.style.objectFit = "";
      const shown = Math.max(w, h * ratio); // width of the video once it covers the box
      // Width the video needs so the cube can sit in the middle with no empty edge.
      const need = w / (2 * Math.max(0.05, Math.min(cx, 1 - cx)));
      if (shown >= need || vv.dataset.pan === "crop") {
        // Enough video to the sides: slide the crop (phones, tablets).
        const pos = shown > w + 1 ? Math.min(1, Math.max(0, (cx * shown - w / 2) / (shown - w))) : 0.5;
        vv.style.objectPosition = `${(pos * 100).toFixed(1)}% 50%`;
        vv.style.transform = "";
      } else {
        // Wide screens: zoom in just enough, then shift the cube to the middle.
        const k = need / shown;
        vv.style.objectPosition = "50% 50%";
        vv.style.transform = `translateX(${(-(cx - 0.5) * shown * k).toFixed(1)}px) scale(${k.toFixed(3)})`;
      }
    };
    const all = () => vids.forEach(focus);
    const small = window.innerWidth < 900;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const vv = e.target as HTMLVideoElement;
      if (e.isIntersecting) {
        if (!vv.getAttribute("src")) {
          const src = (small && vv.dataset.srcSmall) || vv.dataset.src;
          if (src) vv.src = src;
        }
        if (vv.loop && vv.autoplay && vv.paused) vv.play().catch(() => {});
      } else if (vv.loop && !vv.paused) vv.pause();
    }), { rootMargin: "80% 0px" });
    const onMeta = (e: Event) => focus(e.target as HTMLVideoElement);
    vids.forEach((vv) => { io.observe(vv); vv.addEventListener("loadedmetadata", onMeta); });
    all();
    window.addEventListener("resize", all);
    return () => {
      io.disconnect();
      vids.forEach((vv) => vv.removeEventListener("loadedmetadata", onMeta));
      window.removeEventListener("resize", all);
    };
  }, []);
}

/* ---------------- intro: the cube wakes up, then the site starts ---------------- */

const INTRO_VIDEO = "/video/intro.mp4";
const INTRO_MS = 3000; // length of the intro video (it plays to its end)

function Intro({ onDone }: { onDone: () => void }) {
  const [out, setOut] = useState(false);
  const done = useRef(false);
  const leave = useRef(() => {});
  const skip = useRef<boolean | null>(null);
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    let t1 = 0;
    let t2 = 0;
    leave.current = () => {
      if (done.current) return;
      done.current = true;
      setOut(true);
      t2 = window.setTimeout(() => { root.style.overflow = ""; onDone(); }, 900);
    };
    // Seen it this visit, or the user asked for less motion: skip it.
    // Decided once (React runs effects twice in development).
    if (skip.current === null) {
      skip.current = sessionStorage.getItem("k8-intro") === "1" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sessionStorage.setItem("k8-intro", "1");
    }
    if (skip.current) {
      done.current = true;
      const f = requestAnimationFrame(() => setOut(true));
      t2 = window.setTimeout(onDone, 300);
      return () => { cancelAnimationFrame(f); clearTimeout(t2); };
    }
    root.style.overflow = "hidden";
    window.scrollTo(0, 0);
    // The intro ends when the video has played to its last frame.
    const vv = vid.current;
    const end = () => leave.current();
    if (vv?.ended) end();
    else vv?.addEventListener("ended", end, { once: true });
    t1 = window.setTimeout(end, INTRO_MS + 3000); // the video never started or stalled
    return () => { clearTimeout(t1); clearTimeout(t2); vv?.removeEventListener("ended", end); root.style.overflow = ""; };
  }, [onDone]);
  return (
    <div className={`intro ${out ? "out" : ""}`} onClick={() => leave.current()} aria-hidden="true">
      <video ref={vid} src={INTRO_VIDEO} poster="/video/intro-poster.jpg" muted playsInline autoPlay preload="auto" />
      <div className="intro-shade" />
      <div className="intro-brand">
        <Image src="/brand/icon.svg" alt="" width={40} height={40} unoptimized />
        <span>knoc8</span>
      </div>
      <div className="intro-bar"><i style={v({ "--d": `${INTRO_MS}ms` })} /></div>
      <button className="intro-skip" onClick={(e) => { e.stopPropagation(); leave.current(); }}>Skip</button>
    </div>
  );
}

/** Headline whose words slide up out of a mask. `*word*` = serif italic accent. */
function Lines({ text, as: Tag = "h2", className = "", delay = 0 }: { text: string; as?: "h1" | "h2" | "h3"; className?: string; delay?: number }) {
  let i = 0;
  return (
    <Tag className={`lines ${className}`} aria-label={text.replace(/\*/g, "")}>
      {text.split("\n").map((line, li) => (
        <span className="ln" key={li} aria-hidden="true">
          {line.split(" ").map((w, wi) => {
            const accent = w.startsWith("*");
            const word = w.replace(/\*/g, "");
            const d = delay + i++ * 55;
            return (
              <span className="wm" key={wi}>
                <span className={`w ${accent ? "acc" : ""}`} style={{ transitionDelay: `${d}ms` }}>{word}</span>
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}

function Magnetic({ children, className = "", href }: { children: ReactNode; className?: string; href: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px,${(e.clientY - r.top - r.height / 2) * 0.32}px)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return (
    <a ref={ref} href={href} className={`mag ${className}`} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </a>
  );
}

/** The OLED face, drawn in CSS so it can change mood. */
function Oled({ face, caption, track = false, size = "lg" }: { face: Face; caption?: string; track?: boolean; size?: "lg" | "sm" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!track) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 600));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 600));
      el.style.setProperty("--ex", `${dx * 7}%`);
      el.style.setProperty("--ey", `${dy * 9}%`);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [track]);
  return (
    <div className={`bezel ${size}`} ref={ref}>
      <div className={`oled f-${face}`}>
        <div className="eyes"><i /><i /></div>
        {face === "work" && <b className="obar" />}
        {caption !== undefined && <p className="ocap">{caption}</p>}
      </div>
    </div>
  );
}

/* ---------------- nav + hero ---------------- */

function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 40);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return (
    <nav className={`nav ${solid ? "solid" : ""}`}>
      <a href="#top" className="brand" aria-label="Knoc8 home">
        <Image src="/brand/icon.svg" alt="" width={30} height={30} unoptimized />knoc8
      </a>
      <div className="links">
        <a href="#story">How it works</a>
        <a href="#abilities">Abilities</a>
        <a href="#privacy">Privacy</a>
        <a href="#faq">FAQ</a>
      </div>
      <a href="#join" className="btn sm light">Pre-book</a>
    </nav>
  );
}

const CMDS = [
  "youtube pe lofi chalao",
  "Open my project in VS Code",
  "whatsapp pe mummy ko bolo 10 min mein aa raha hoon",
  "Set volume to 40",
  "magic write a leave email to my manager",
  "notepad mein likho hello world",
];

function Typer() {
  const [i, setI] = useState(0);
  const [t, setT] = useState("");
  const [del, setDel] = useState(false);
  useEffect(() => {
    const full = CMDS[i];
    let ms = del ? 18 : 48;
    if (!del && t === full) ms = 1800;
    const id = setTimeout(() => {
      if (!del && t === full) { setDel(true); return; }
      if (del && t === "") { setDel(false); setI((i + 1) % CMDS.length); return; }
      setT(del ? full.slice(0, t.length - 1) : full.slice(0, t.length + 1));
    }, ms);
    return () => clearTimeout(id);
  }, [t, del, i]);
  return (
    <div className="typer" aria-label="Example voice commands">
      <span className="rec"><Mic size={14} /></span>
      <span className="tt">{t}<i className="caret" /></span>
    </div>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <header className="hero" id="top" ref={ref} data-sv="pin" onPointerMove={move}>
      <div className="hero-stick">
        <div className="hero-media">
          {HERO_VIDEO ? (
            <video src={HERO_VIDEO} poster="/video/hero-poster.jpg" autoPlay muted loop playsInline preload="auto" data-cx="0.57" data-fit="contain-wide" />
          ) : (
            <Image quality={90} src="/photos/hero-front.png" alt="Knoc8, a small white cube with glowing teal pixel eyes" fill preload sizes="(max-aspect-ratio: 16/9) 180vw, 100vw" />
          )}
        </div>
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-grain" aria-hidden="true" />

        <div className="hero-top">
          <p className="pill"><i /> Pre-booking open · Made in India</p>
        </div>

        <div className="hero-bottom">
          <div>
            <Lines as="h1" className="hero-h" text={"Hold. Speak.\n*It's done.*"} delay={250} />
          </div>
          <div className="hero-side rv" style={{ transitionDelay: "700ms" }}>
            <p>A tiny desk companion that runs your Windows PC by voice. Private, fully local, and a little bit alive.</p>
            <Typer />
            <div className="row">
              <Magnetic href="#join" className="btn glow">Pre-book Knoc8 <ArrowRight size={16} /></Magnetic>
              <a href="#story" className="btn ghost">See how</a>
            </div>
          </div>
        </div>
        <div className="scrollhint" aria-hidden="true"><span /></div>
      </div>
    </header>
  );
}

/* ---------------- manifesto (words light up while scrolling) ---------------- */

const MANIFESTO =
  "Most AI lives in a chat box. Knoc8 lives on your desk. Hold its button, say what you need in English, Hindi or Hinglish, and it opens, types, searches and clicks for you. Then it tells you how it went.";

function Manifesto() {
  const words = MANIFESTO.split(" ");
  return (
    <section className="manifesto" data-sv="read">
      <p className="eyebrow rv">Meet Knoc8</p>
      <p className="mtext" style={v({ "--n": words.length })}>
        {words.map((w, i) => (
          <span key={i} style={v({ "--i": i })}>{w} </span>
        ))}
      </p>
    </section>
  );
}

/** Pinned section + video moved by scroll. `cuts` = start second of each equal part
    of the scroll; onP gets the scroll progress 0..1 through the section. */
function useScrub(section: React.RefObject<HTMLElement | null>, video: React.RefObject<HTMLVideoElement | null>, cuts: number[], onP: (p: number) => void) {
  const cb = useRef(onP);
  useEffect(() => { cb.current = onP; });
  useEffect(() => {
    let raf = 0;
    let loop = 0;
    let target = 0;
    let cur = 0;
    // Ease the video toward the scroll position so scrubbing feels smooth, not jumpy.
    const ease = () => {
      loop = 0;
      const vv = video.current;
      if (!vv || !vv.duration) return;
      cur += (target - cur) * 0.14;
      if (Math.abs(target - cur) < 0.0005) cur = target;
      const end = vv.duration - 0.05;
      const q = Math.min(cuts.length - 1, Math.floor(cur * cuts.length));
      const from = cuts[q];
      const to = q + 1 < cuts.length ? cuts[q + 1] : end;
      const local = cur * cuts.length - q;
      vv.currentTime = Math.min(end, from + (to - from) * local);
      if (cur !== target) loop = requestAnimationFrame(ease);
    };
    const f = () => {
      raf = 0;
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.999, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      cb.current(p);
      target = p;
      if (!loop) loop = requestAnimationFrame(ease);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    f();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(loop); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, [section, video, cuts]);
}

/** Scroll the page so a pinned section shows part `i` of `n`. */
function scrollToPart(el: HTMLElement | null, i: number, n: number) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + ((i + 0.05) / n) * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
}

/* ---------------- pinned story ---------------- */

const STORY: { face: Face; cap: string; n: string; t: string; p: string }[] = [
  { face: "listen", cap: "listening…", n: "01", t: "Hold the button.", p: "Press and speak. The mic listens only while your finger is down. Let go and it stops." },
  { face: "think", cap: "thinking…", n: "02", t: "It thinks on your PC.", p: "A trained brain runs on your own computer. It reads the window in front of you, so it knows what “this” means." },
  { face: "work", cap: "opening chrome", n: "03", t: "It does the work.", p: "Opens apps, types in any box, searches, plays, messages. Every step is checked before the next." },
  { face: "happy", cap: "done!", n: "04", t: "It tells you.", p: "A short spoken answer, a happy face, and the island on your screen shows what happened." },
];

function Story() {
  const ref = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [k, setK] = useState(0);
  useScrub(ref, vid, STORY_CUTS, (p) => setK(Math.floor(p * STORY.length)));
  const s = STORY[k];
  const rail = (
    <div className="story-rail">
      {STORY.map((x, i) => (
        <span key={x.n} className={i <= k ? "on" : ""} />
      ))}
    </div>
  );
  return (
    <section className={`story ${STORY_VIDEO ? "has-video" : ""}`} id="story" ref={ref} data-sv="pin">
      {STORY_VIDEO && (
        <div className="story-video" aria-hidden="true">
          <video
            ref={vid} data-src={STORY_VIDEO} data-cx="0.27" data-pan="crop" poster="/video/how-it-works-poster.jpg" muted playsInline preload="auto"
            onLoadedMetadata={(e) => { const v = e.currentTarget; v.play().then(() => v.pause()).catch(() => {}); }}
          />
          <div className="story-shade" />
        </div>
      )}
      <div className="story-stick">
        {STORY_VIDEO ? (
          <div className="story-face vid">
            <p className="story-cap"><span className="dot" />{s.cap}</p>
            {rail}
          </div>
        ) : (
          <div className="story-face">
            <div className="halo" />
            <Oled face={s.face} caption={s.cap} track />
            {rail}
          </div>
        )}
        <div className="story-text">
          <p className="eyebrow">How it works</p>
          <div className="story-stack">
            {STORY.map((x, i) => (
              <div key={x.n} className={`story-item ${i === k ? "on" : i < k ? "past" : ""}`} aria-hidden={i !== k}>
                <span className="num">{x.n}</span>
                <h3>{x.t}</h3>
                <p>{x.p}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- command marquee ---------------- */

const SAYS = [
  "chrome kholo", "play lofi on spotify", "isko maximize karo", "type in chatgpt explain recursion",
  "screenshot lo", "remind me at 6 to call papa", "close this tab", "what's on my screen",
  "downloads folder kholo", "brightness 70 karo",
];

function SayMarquee() {
  const row = [...SAYS, ...SAYS];
  return (
    <div className="say" aria-hidden="true">
      <div className="say-row">{row.map((s, i) => <span key={i}>“{s}”<em>✦</em></span>)}</div>
      <div className="say-row rev">{[...row].reverse().map((s, i) => <span key={i}>“{s}”<em>✦</em></span>)}</div>
    </div>
  );
}

/* ---------------- live action player ---------------- */

type Scene = { tab: string; Ic: LucideIcon; say: string; steps: [string, string][]; ask?: string; done: string };
const SC: Scene[] = [
  { tab: "Music", Ic: Music, say: "youtube pe lofi chalao", steps: [["Chrome", "Opening YouTube in your profile"], ["YouTube", "Finding “lofi”"], ["YouTube", "Playing"]], done: "Lofi chal raha hai." },
  { tab: "Message", Ic: MessageCircle, say: "WhatsApp pe Mummy ko bolo main 10 min mein aa raha hoon", steps: [["WhatsApp", "Opening WhatsApp"], ["WhatsApp", "Finding the chat “Mummy”"], ["WhatsApp", "Typing and sending"]], done: "Mummy ko bhej diya." },
  { tab: "Magic writing", Ic: Wand2, say: "magic write a leave email for Friday", steps: [["Brain", "Writing it in your words"], ["Keyboard", "Typing where your cursor is"]], done: "Written. Have a look." },
  { tab: "Screen", Ic: ScanEye, say: "notepad mein likho meeting at 5", steps: [["Screen", "Finding Notepad's text box"], ["Keyboard", "Typing “meeting at 5”"]], done: "Likh diya." },
  { tab: "Safety", Ic: ShieldCheck, say: "Delete the old backup folder", steps: [["Files", "This deletes files. Asking you first"]], ask: "Say yes or no", done: "You said yes. It's in the Recycle Bin." },
];

function Player({ scroll, videoRef }: { scroll?: { a: number; ph: number; pick: (i: number) => void }; videoRef?: React.RefObject<HTMLVideoElement | null> }) {
  const [ta, setA] = useState(0);
  const [tph, setPh] = useState(0);
  const [auto, setAuto] = useState(true);
  const a = scroll ? scroll.a : ta;
  const ph = scroll ? scroll.ph : tph;
  const sc = SC[a];
  const total = sc.steps.length + 1;
  useEffect(() => {
    if (scroll) return;
    const ms = tph === total ? 2600 : tph === 0 ? 1600 : 1050;
    const id = setTimeout(() => {
      if (tph < total) setPh(tph + 1);
      else if (auto) { setA((ta + 1) % SC.length); setPh(0); }
      else setPh(0);
    }, ms);
    return () => clearTimeout(id);
  }, [tph, ta, auto, total, scroll]);
  const face: Face = ph === 0 ? "listen" : ph === total ? "happy" : "work";
  const tabs = useRef<HTMLDivElement>(null);
  // On a phone the tabs scroll sideways: keep the current one in view.
  useEffect(() => {
    const row = tabs.current;
    const on = row?.children[a] as HTMLElement | undefined;
    if (!row || !on || row.scrollWidth <= row.clientWidth) return;
    const shift = on.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollTo({ left: row.scrollLeft + shift - (row.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [a]);
  const pick = (i: number) => {
    if (scroll) scroll.pick(i);
    else { setAuto(false); setA(i); setPh(0); }
  };
  return (
    <div className={`player ${scroll ? "scrolly" : "rv"}`}>
      <div className="ptabs" role="tablist" ref={tabs}>
        {SC.map((s, i) => (
          <button key={s.tab} role="tab" aria-selected={i === a} className={i === a ? "on" : ""} onClick={() => pick(i)}>
            <s.Ic size={16} />{s.tab}
            <i style={v({ "--pp": i === a ? ph / total : i < a && scroll ? 1 : 0 })} />
          </button>
        ))}
      </div>
      <div className="pwin" aria-live="polite">
        <div className="pisland">
          <span className={`orb ${face}`} />
          <span className="pstate">{ph === 0 ? "Listening" : ph === total ? "Done" : sc.steps[ph - 1]?.[1] ?? "Working"}</span>
          <span className="wave">{[0, 1, 2, 3, 4, 5, 6].map((n) => <i key={n} style={v({ "--i": n })} className={ph === 0 ? "" : "off"} />)}</span>
        </div>
        <div className={`pbody ${scroll ? "withvid" : ""}`}>
          {scroll ? (
            <div className="pvid">
              <video ref={videoRef} data-src={DEMO_VIDEO} muted playsInline preload="auto"
                onLoadedMetadata={(e) => { const vv = e.currentTarget; vv.play().then(() => vv.pause()).catch(() => {}); }} />
            </div>
          ) : (
            <div className="pface"><Oled face={face} size="sm" /></div>
          )}
          <div className="pmain">
            <p className="psay" key={`s${a}`}>“{sc.say}”</p>
            <div className="psteps">
              {sc.steps.map(([app, text], i) => {
                if (ph < i + 1) return null;
                const done = ph > i + 1;
                return (
                  <div key={`${a}-${i}`} className={`pst ${done ? "done" : ""}`}>
                    <span className="ic">{done ? <Check size={12} strokeWidth={3} /> : <Loader2 size={12} className="spin" />}</span>
                    <code>{app}</code><span>{text}</span>
                    {sc.ask && !done && <em className="ask"><Mic size={12} /> {sc.ask}</em>}
                  </div>
                );
              })}
            </div>
            {ph === total && <p className="pdone" key={`d${a}`}><span className="spk" />{sc.done}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Watch it work". With DEMO_VIDEO: pinned, scrolling plays the video and steps
    through the 5 commands. Without: the commands play by themselves on a timer. */
function Demo() {
  const ref = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [pos, setPos] = useState({ a: 0, ph: 0 });
  useScrub(ref, vid, DEMO_CUTS, (p) => {
    if (!DEMO_VIDEO) return;
    const a = Math.min(SC.length - 1, Math.floor(p * SC.length));
    const total = SC[a].steps.length + 1;
    const local = p * SC.length - a;
    const ph = Math.min(total, Math.floor(local * (total + 1)));
    setPos((o) => (o.a === a && o.ph === ph ? o : { a, ph }));
  });
  const head = (
    <>
      <p className="eyebrow dark rv">Watch it work</p>
      <Lines text={"You talk.\n*It handles the clicks.*"} className="h2" />
      <p className="lead rv">{DEMO_VIDEO ? "Keep scrolling. Each command runs step by step, in the order Knoc8 runs it." : "Pick a command and watch each step, in the order Knoc8 runs it."}</p>
    </>
  );
  if (!DEMO_VIDEO)
    return (
      <section className="demo"><div className="wrap">{head}<Player /></div></section>
    );
  return (
    <section className="demo pinned" ref={ref} data-sv="pin">
      <div className="demo-stick">
        <div className="wrap">
          {head}
          <Player scroll={{ ...pos, pick: (i) => scrollToPart(ref.current, i, SC.length) }} videoRef={vid} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- island showcase ---------------- */

function Island() {
  return (
    <section className="island" data-sv="enter">
      <div className="wrap">
        <p className="eyebrow rv">On your screen</p>
        <Lines text={"Meet the *island.*"} className="h2" />
        <p className="lead rv">A small pill at the top of your screen. It listens with you, shows each step as it happens, and opens into cards for music, chats, Chrome and your day.</p>
      </div>
      <div className="island-frame">
        <div className="shot">
          <Image quality={90} src="/photos/desktop-ui.jpeg" alt="The Knoc8 island at the top of a Windows desktop, showing Listening and home cards" fill sizes="(max-width:1100px) 100vw, 1100px" />
        </div>
      </div>
      <div className="island-notes wrap">
        {[
          ["Live steps", "“Typing in WhatsApp”, “Opening Chrome”. Plain words, never code."],
          ["Quick buttons", "Screenshot, mute and lock in one tap."],
          ["Your apps", "WhatsApp, Spotify or YouTube, app or website. You choose once."],
        ].map(([t, p], i) => (
          <div key={t} className="rv" style={{ transitionDelay: `${i * 90}ms` }}>
            <h4>{t}</h4><p>{p}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- abilities bento ---------------- */

const ABIL: { Ic: LucideIcon; t: string; p: string; say: string; cls?: string }[] = [
  { Ic: AppWindow, t: "Apps and windows", p: "Open, close, switch, minimise. It knows every app on your PC by name.", say: "whatsapp ko maximize karo", cls: "wide" },
  { Ic: Globe, t: "Your real browser", p: "Chrome, Edge or Brave with your own logins and profile.", say: "close the youtube tab" },
  { Ic: Keyboard, t: "Types anywhere", p: "Any box, any app, any script. Hindi, emoji, ₹.", say: "type in notepad नमस्ते" },
  { Ic: Bot, t: "Talks to other AIs", p: "Sends your question to ChatGPT, Claude, Gemini or Perplexity.", say: "chatgpt ko pucho best laptop under 60k", cls: "tall" },
  { Ic: MessageCircle, t: "Messages people", p: "WhatsApp, Telegram, Instagram, Discord. Finds the exact contact.", say: "message Rahul I'm on my way" },
  { Ic: Wand2, t: "Magic writing", p: "Say “magic” and it writes the email, reply or post for you.", say: "magic reply politely, I can't come", cls: "wide" },
  { Ic: Music, t: "Music", p: "YouTube, YouTube Music or Spotify. Pause and skip from anywhere.", say: "play arijit on spotify" },
  { Ic: ScanEye, t: "Sees your screen", p: "Reads the window in front first. Uses vision only when it has to.", say: "what's on my screen" },
  { Ic: Settings2, t: "Windows settings", p: "Dark mode, Bluetooth, Wi-Fi, volume, brightness.", say: "dark mode on karo" },
  { Ic: Bell, t: "Reminders", p: "Timers and reminders that ring even when it's busy.", say: "remind me at 6 to call papa" },
];

function Abilities() {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    ref.current?.querySelectorAll<HTMLElement>(".card").forEach((c) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--x", `${e.clientX - r.left}px`);
      c.style.setProperty("--y", `${e.clientY - r.top}px`);
    });
  };
  return (
    <section className="abil" id="abilities">
      <div className="wrap">
        <p className="eyebrow rv">Abilities</p>
        <Lines text={"Your whole PC.\n*One sentence away.*"} className="h2" />
        <div className="bento" ref={ref} onPointerMove={move}>
          {ABIL.map(({ Ic, t, p, say, cls }, i) => (
            <article key={t} className={`card rv ${cls ?? ""}`} style={{ transitionDelay: `${(i % 4) * 70}ms` }}>
              <span className="ci"><Ic size={20} strokeWidth={1.8} /></span>
              <h3>{t}</h3>
              <p>{p}</p>
              <q>“{say}”</q>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- horizontal gallery ---------------- */

const GAL: [string, string, string][] = [
  ["/photos/hand-press.png", "One button.", "That's the whole interface."],
  ["/photos/macro-eyes.png", "Pixel eyes.", "Every mood shows on its face."],
  ["/photos/night-desk.png", "Late nights.", "Lives right next to your keyboard."],
  ["/photos/hero-angle.png", "Soft edges.", "Made to be touched."],
  ["/photos/hero-front.png", "Hold to talk.", "Quiet until you need it."],
];

function Gallery() {
  return (
    <section className="gal" data-sv="pin">
      <div className="gal-stick">
        <div className="gal-head">
          <p className="eyebrow">Gallery</p>
          <h2 className="h2 left">Small. Soft. <span className="acc">Smart.</span></h2>
        </div>
        <div className="gal-track" data-track>
          {GAL.map(([src, t, p], i) => (
            <figure key={src} className={i % 2 ? "lo" : ""}>
              <div className="gimg"><Image quality={90} src={src} alt={`${t} ${p}`} fill sizes="(max-width:760px) 80vw, 46vw" /></div>
              <figcaption><b>{t}</b> {p}</figcaption>
            </figure>
          ))}
        </div>
        <div className="gal-bar"><i /></div>
      </div>
    </section>
  );
}

/* ---------------- film (only when a video is set) ---------------- */

function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  if (!FILM_VIDEO) return null;
  return (
    <section className="film" data-sv="enter">
      <div className="wrap">
        <p className="eyebrow rv">See it in action</p>
        <Lines text={"A real Knoc8, *on a real PC.*"} className="h2" />
        <p className="lead rv">Filmed on our desk. Hold the button, ask, and watch it open YouTube, search Google and ask an AI.</p>
      </div>
      <div className="film-frame">
        <video ref={ref} data-src={FILM_VIDEO} data-src-small="/video/demo-720.mp4" poster="/video/demo-poster.jpg" playsInline controls={playing} preload="metadata" onEnded={() => setPlaying(false)} />
        {!playing && (
          <button className="playbtn" aria-label="Play the film" onClick={() => { ref.current?.play(); setPlaying(true); }}>
            <Play size={26} fill="currentColor" />
          </button>
        )}
      </div>
    </section>
  );
}

/* ---------------- privacy (light section) ---------------- */

const PRIV: [string, string, string][] = [
  ["01", "Mic only while you hold.", "No wake word, no always-on listening. Sound moves only while your finger is on the button."],
  ["02", "Everything stays on your PC.", "Speech, the brain and the voice all run on your own computer. No cloud, no account, no API key."],
  ["03", "It asks before anything risky.", "Deleting files, shutting down, payments and risky commands always ask first. You answer by voice. Silence means no."],
];

function Privacy() {
  return (
    <section className="priv" id="privacy">
      <div className="wrap">
        <p className="eyebrow dark rv">Privacy</p>
        <Lines text={"Careful on the inside.\n*Friendly on the outside.*"} className="h2" />
        <div className="priv-list">
          {PRIV.map(([n, t, p], i) => (
            <div key={n} className="prow rv" style={{ transitionDelay: `${i * 90}ms` }}>
              <span className="pn">{n}</span>
              <h3>{t}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
        <div className="chips rv">
          <span><Lock size={14} /> Never types a password</span>
          <span><Cpu size={14} /> Works offline</span>
          <span><KeyRound size={14} /> Signed updates you choose</span>
          <span><ShieldCheck size={14} /> Page text is never a command</span>
        </div>
      </div>
    </section>
  );
}

/* ---------------- faces ---------------- */

const FACES: [Face, string, string][] = [
  ["idle", "Waiting", "Blinks and looks around."],
  ["listen", "Listening", "Wide eyes. All ears."],
  ["think", "Thinking", "Eyes dart side to side."],
  ["work", "Working", "Focused, with a progress line."],
  ["happy", "Done", "A little happy bounce."],
];

function Faces() {
  return (
    <section className="faces">
      <div className="wrap">
        <p className="eyebrow rv">Personality</p>
        <Lines text={"A face for *every mood.*"} className="h2" />
        <p className="lead rv">You never have to guess what Knoc8 is doing. And tap it once while it’s resting: there’s a tiny reaction game inside.</p>
        <div className="facegrid">
          {FACES.map(([f, t, p], i) => (
            <figure key={f} className="rv" style={{ transitionDelay: `${i * 70}ms` }}>
              <Oled face={f} size="sm" />
              <figcaption><b>{t}</b><span>{p}</span></figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- device + box ---------------- */

const SPECS: [string, string][] = [
  ["Brain", "ESP32-C3 over USB-C"],
  ["Ear", "INMP441 digital microphone"],
  ["Face", "128 × 64 OLED"],
  ["Control", "One button: hold to talk, double tap to stop"],
  ["Shell", "3D-printed, soft matte white"],
  ["Works with", "Windows 10 and 11"],
];

function Device() {
  return (
    <section className="device" data-sv="enter-long">
      <div className="device-in wrap">
        <div className="device-img rv">
          {DEVICE_VIDEO ? (
            <video data-src={DEVICE_VIDEO} data-cx="0.53" poster="/video/device-poster.jpg" autoPlay muted loop playsInline preload="metadata" aria-label="Knoc8 glowing on a desk next to a keyboard" />
          ) : (
            <Image quality={90} src="/photos/hero-angle.png" alt="Knoc8 seen from an angle" fill sizes="(max-width:900px) 160vw, 1400px" />
          )}
        </div>
        <div>
          <p className="eyebrow rv">The device</p>
          <Lines text={"Plug it in.\n*That's the setup.*"} className="h2 left" />
          <p className="lead left rv">Knoc8 wakes up when the cube is plugged in and goes to sleep when it’s unplugged. Nothing runs in the background without it.</p>
          <dl className="specs">
            {SPECS.map(([k, val], i) => (
              <div key={k} className="rv" style={{ transitionDelay: `${i * 60}ms` }}><dt>{k}</dt><dd>{val}</dd></div>
            ))}
          </dl>
          <div className="box rv">
            <p className="eyebrow">In the box</p>
            <ul>
              <li><Package size={16} /> Knoc8 cube</li>
              <li><Cable size={16} /> USB-C cable</li>
              <li><Monitor size={16} /> Knoc8 for Windows</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- faq ---------------- */

const FAQ: [string, string][] = [
  ["Is it always listening?", "No. The microphone only sends sound while you hold the button. There is no wake word."],
  ["Does anything go to the cloud?", "No. Speech recognition, the brain and the voice all run on your PC. Knoc8 needs no account and no API key. Web searches you ask for go to the website, like they would from your browser."],
  ["Which languages does it understand?", "English, Hindi and Hinglish, even mixed in one sentence. It replies in the language you speak."],
  ["Can it break my computer?", "Before deleting files, shutting down, paying or running a risky command, it asks and waits for a spoken yes. No answer means no."],
  ["Do I need the cube?", "Yes. Knoc8 starts when the cube is plugged in and stops when it's unplugged. That way you always know when it's on."],
  ["What PC do I need?", "A Windows 10 or 11 PC. The brain runs locally, so a recent computer works best. We'll publish exact requirements before shipping."],
  ["Mac or Linux?", "Not yet. Knoc8 is built deeply into Windows today."],
  ["When does it ship?", "It's in active development. Pre-booking puts you first in line and we'll email you the moment it's ready."],
];

function Faq() {
  return (
    <section className="faq" id="faq">
      <div className="faq-in wrap">
        <div className="faq-head">
          <p className="eyebrow rv">FAQ</p>
          <Lines text={"Little *questions.*"} className="h2 left" />
          <p className="lead left rv">Something else? Ask us when you pre-book. A real person answers.</p>
        </div>
        <div className="faq-list">
          {FAQ.map(([q, a]) => (
            <details key={q} className="rv">
              <summary>{q}<span className="pm" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- waitlist ---------------- */

function Waitlist() {
  const [done, setDone] = useState(false);
  const [already, setAlready] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError("Please enter a valid email."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Something went wrong.");
      else { setAlready(/already/i.test(data.message ?? "")); setDone(true); }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  };

  if (done)
    return (
      <p className="thanks"><Check size={18} /> {already ? "You're already on the list." : "You're on the list."} Knoc8 will say hi soon.</p>
    );
  return (
    <form className="join-form" onSubmit={submit}>
      <input type="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" disabled={loading} required />
      <button type="submit" className="btn glow" disabled={loading}>
        {loading ? <><Loader2 size={16} className="spin" /> Joining</> : <>Pre-book <ArrowRight size={16} /></>}
      </button>
      {error && <p className="err">{error}</p>}
    </form>
  );
}

function Join() {
  return (
    <section className="join" id="join" data-sv="enter">
      {JOIN_VIDEO && (
        <div className="join-bg" aria-hidden="true">
          <video data-src={JOIN_VIDEO} poster="/video/join-poster.jpg" autoPlay muted loop playsInline preload="metadata" />
        </div>
      )}
      <div className="join-glow" aria-hidden="true" />
      <div className="join-face rv"><Oled face="idle" caption="hold to talk" track /></div>
      <p className="eyebrow rv">Pre-booking</p>
      <Lines text={"Be first to *say hi.*"} className="h2" />
      <p className="lead rv">Leave your email to reserve your Knoc8. No payment now. We’ll write when it’s ready.</p>
      <div className="rv"><Waitlist /></div>
      <p className="note rv"><Plug size={13} /> Windows 10 / 11 · In active development</p>
    </section>
  );
}

function StickyCTA() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let past = false;
    let inJoin = false;
    const upd = () => setOn(past && !inJoin);
    const onScroll = () => { past = window.scrollY > window.innerHeight * 1.6; upd(); };
    const j = document.getElementById("join");
    const io = new IntersectionObserver(([e]) => { inJoin = e.isIntersecting; upd(); }, { threshold: 0.1 });
    if (j) io.observe(j);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); io.disconnect(); };
  }, []);
  return (
    <a href="#join" className={`sticky ${on ? "on" : ""}`} tabIndex={on ? 0 : -1} aria-hidden={!on}>
      <span className="dot" /> Pre-book Knoc8 <ArrowUpRight size={15} />
    </a>
  );
}

/* ---------------- page ---------------- */

export default function Page() {
  const [ready, setReady] = useState(false);
  const start = useCallback(() => setReady(true), []);
  useScrollEngine();
  useReveal(ready);
  useVideos();
  return (
    <main className={`k8 ${ready ? "" : "booting"}`}>
      {!ready && <Intro onDone={start} />}
      <Nav />
      <StickyCTA />
      <Hero />
      <Manifesto />
      <Story />
      <SayMarquee />
      <Demo />
      <Island />
      <Abilities />
      <Gallery />
      <Film />
      <Privacy />
      <Faces />
      <Device />
      <Faq />
      <Join />
      <footer className="foot">
        <div className="foot-top wrap">
          <a href="#top" className="brand"><Image src="/brand/icon.svg" alt="" width={30} height={30} unoptimized />knoc8</a>
          <div className="foot-links">
            <a href="#story">How it works</a><a href="#abilities">Abilities</a><a href="#privacy">Privacy</a><a href="#faq">FAQ</a><a href="#join">Pre-book</a>
          </div>
        </div>
        <div className="wordmark" aria-hidden="true">knoc8</div>
        <p className="copy wrap"><span>© 2026 Knoc8</span><span>Made in India, with a lot of PLA.</span></p>
      </footer>
    </main>
  );
}
