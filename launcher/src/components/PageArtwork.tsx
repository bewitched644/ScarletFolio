import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { PointerEvent } from "react";
import type { LauncherStatus } from "../api";
import type { PageId } from "../store/launcher";
import { Icon } from "./Icon";

type VisualPage = "menu" | "prepare" | "saves" | "settings" | "mods" | "about";

interface ArtworkCopy {
  alt: string;
  eyebrow: string;
  title: string[];
  subtitle: string;
  credit: string;
}

const ARTWORK: Record<VisualPage, ArtworkCopy> = {
  menu: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "Cereza & Cheshire",
    title: ["把今天，", "翻到新的一页"],
    subtitle: "和迷路的小恶魔一起，去 Avalon Forest 散个步。",
    credit: "Original vector artwork · ScarletFolio",
  },
  prepare: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "Ink & shaders",
    title: ["先把书页备好，", "再慢慢走进森林"],
    subtitle: "本机记录过的 Shader 与 Pipeline，会在这里安静地编译、装订成册。",
    credit: "Original vector artwork · ScarletFolio",
  },
  saves: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "Bookmarks",
    title: ["把走过的路，", "夹成漂亮的书签"],
    subtitle: "每次落脚都值得记住，也值得留一份安心的备份。",
    credit: "Original vector artwork · ScarletFolio",
  },
  settings: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "Reading mood",
    title: ["按你喜欢的方式，", "继续这个故事"],
    subtitle: "轻一点、清楚一点，让画面和节奏都刚好。",
    credit: "Original vector artwork · ScarletFolio",
  },
  mods: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "Forest curios",
    title: ["林间还会长出，", "新的小惊喜"],
    subtitle: "主题、贴图与小物件，都可以在这里慢慢整理。",
    credit: "Original vector artwork · ScarletFolio",
  },
  about: {
    alt: "ScarletFolio 原创绘本风书页装饰",
    eyebrow: "About ScarletFolio",
    title: ["这一页，", "写给故事背后的人"],
    subtitle: "一册绘本风的启动器，记录它从哪里来、做了什么，也记住一起装订它的人。",
    credit: "Original vector artwork · ScarletFolio",
  },
};

interface PageArtworkProps {
  page: PageId;
  reduceMotion: boolean;
  launching: boolean;
  status: LauncherStatus | null;
  onLaunch: () => void;
}

export function PageArtwork({ page, reduceMotion, launching, status, onLaunch }: PageArtworkProps) {
  const visualPage: VisualPage = page;
  const art = ARTWORK[visualPage];
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 90, damping: 20, mass: 0.55 });
  const smoothY = useSpring(pointerY, { stiffness: 90, damping: 20, mass: 0.55 });
  const imageX = useTransform(smoothX, [-1, 1], [-8, 8]);
  const imageY = useTransform(smoothY, [-1, 1], [-6, 6]);
  const imageRotate = useTransform(smoothX, [-1, 1], [-1.1, 1.1]);

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (reduceMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1);
    pointerY.set(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  };

  const resetPointer = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <section
      className={`art-scene art-scene--${visualPage}`}
      aria-label={art.alt}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
    >
      <div className="art-scene__wash art-scene__wash--one" aria-hidden="true" />
      <div className="art-scene__wash art-scene__wash--two" aria-hidden="true" />
      <svg className="art-scene__sprig" viewBox="0 0 190 110" aria-hidden="true">
        <path d="M8 93 C44 79 71 57 98 24 C113 45 137 56 179 47" />
        <path d="M43 79 C42 60 53 48 69 43 C72 59 62 72 43 79Z" />
        <path d="M86 37 C91 20 106 12 123 14 C118 30 106 39 86 37Z" />
        <path d="M124 51 C139 37 158 36 174 44 C161 58 143 62 124 51Z" />
      </svg>

      <span className="art-scene__chapter">
        <i />
        {visualPage === "menu" && "01 · Story"}
        {visualPage === "prepare" && "02 · Ink studio"}
        {visualPage === "saves" && "03 · Bookmarks"}
        {visualPage === "settings" && "04 · Preferences"}
        {visualPage === "mods" && "05 · Curios"}
        {visualPage === "about" && "06 · About"}
      </span>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={visualPage}
          className="art-scene__content"
          initial={reduceMotion ? false : { opacity: 0, clipPath: "circle(12% at 72% 48%)", scale: 1.02 }}
          animate={{ opacity: 1, clipPath: "circle(150% at 72% 48%)", scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, x: 18, scale: 0.98 }}
          transition={{ duration: reduceMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.figure
            className={`art-visual art-visual--${visualPage}`}
            style={reduceMotion ? undefined : { x: imageX, y: imageY, rotate: imageRotate }}
          >
            <svg viewBox="0 0 420 340" role="presentation" aria-hidden="true">
              <circle cx="315" cy="91" r="63" fill="#ffe9a8" opacity=".72" />
              <circle cx="89" cy="86" r="47" fill="#b9dfce" opacity=".52" />
              <path d="M57 270C104 216 159 180 216 174c58 6 112 42 154 96v32H57Z" fill="#fffaf0" opacity=".74" />
              <path d="M76 258c49-45 98-67 144-67 47 0 96 22 140 67v44H76Z" fill="#fffdf6" stroke="#447763" strokeWidth="2.4" />
              <path d="M220 191v111" stroke="#315e4d" strokeWidth="3" strokeLinecap="round" />
              <path d="M220 192c-42-8-80 5-116 38M220 192c42-8 80 5 116 38" fill="none" stroke="#d7bc7c" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M123 242c25-15 48-18 70-11M123 260c25-15 48-18 70-11M249 231c23-7 45-3 65 12M249 250c23-7 45-3 65 12" fill="none" stroke="#9bb9a9" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M245 184v76l19-13 18 12v-77" fill="#e5b95d" stroke="#9d7634" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M103 173c8-37 34-57 69-60-2 35-21 60-69 60ZM305 159c-11-34-39-48-73-45 5 33 29 53 73 45Z" fill="#8cc6a6" stroke="#477861" strokeWidth="2" strokeLinejoin="round" />
              <path d="M110 168c23-16 43-33 59-51M298 156c-23-13-44-27-63-40" fill="none" stroke="#477861" strokeWidth="1.4" strokeLinecap="round" />
              <g fill="#f3cb6e">
                <path d="m75 132 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" />
                <path d="m349 184 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
                <circle cx="175" cy="87" r="4" />
                <circle cx="266" cy="83" r="3" />
              </g>
            </svg>
          </motion.figure>
        </motion.div>
      </AnimatePresence>

      <div className="art-floats" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>

      {visualPage === "prepare" && (
        <div className="art-prep-leaves" aria-hidden="true">
          <span>VS</span>
          <span>FS</span>
          <span>CS</span>
          <span>✦</span>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${visualPage}-copy`}
          className="art-copy"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.32, delay: reduceMotion ? 0 : 0.1 }}
        >
          <span className="art-copy__eyebrow">{art.eyebrow}</span>
          <h1>
            {art.title[0]}
            <br />
            {art.title[1]}
          </h1>
          <p>{art.subtitle}</p>

          {visualPage === "menu" && (
            <motion.button
              type="button"
              className="launch-cta"
              onClick={onLaunch}
              disabled={launching}
              whileHover={reduceMotion ? undefined : { y: -2 }}
              whileTap={reduceMotion ? undefined : { scale: 0.985 }}
            >
              <span className="launch-cta__icon">
                <Icon name={launching ? "refresh" : "play"} size={17} />
              </span>
              <span className="launch-cta__copy">
                <b>{launching ? "正在翻开…" : status?.gameRunning ? "故事正在继续" : "继续故事"}</b>
                <small>{status?.gameRunning ? "ScarletNX is running" : "Open ScarletNX"}</small>
              </span>
              <motion.span
                className="launch-cta__arrow"
                animate={reduceMotion || !launching ? undefined : { x: [0, 3, 0] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                aria-hidden="true"
              >
                →
              </motion.span>
            </motion.button>
          )}
        </motion.div>
      </AnimatePresence>

      <span className="art-scene__credit">{art.credit}</span>
    </section>
  );
}
