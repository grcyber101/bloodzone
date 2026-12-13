import { useEffect, useState } from "react";

const art = import.meta.env.BASE_URL + "assets/ca7/menu/";
const guests = ["assassin", "star", "robot", "oracle"];

export function Spaceport() {
  const [guest, setGuest] = useState(0);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    let cancelled = false;
    const sync = () => {
      clearTimeout(timer);
      if (document.hidden || motion.matches) return;
      const next = (guest + 1) % guests.length;
      timer = window.setTimeout(async () => {
        const image = new Image();
        image.src = art + guests[next] + ".webp";
        try {
          await image.decode();
          if (!cancelled && !document.hidden && !motion.matches) setGuest(next);
        } catch {
          if (!cancelled) sync();
        }
      }, 10000 + Math.random() * 3500);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [guest]);

  return <>
    <img className="orbit-sky" src={art + "sky.webp"} alt="" />
    <div className="freighter">
      <svg viewBox="0 0 160 58" fill="#101023" stroke="#080612" strokeWidth="3">
        <path d="M0 31 65 23 74 34 0 35" fill="#ff6327" />
        <path d="M17 31 68 27 68 31" fill="#fff8bf" stroke="none" />
        <path d="M54 20 65 20 58 5 71 6 94 21 115 23 154 35 134 41 90 46 55 38Z" fill="#ffb317" />
        <path d="M65 23 76 32 134 37 105 43 64 37ZM99 24 108 15 120 16 141 31Z" fill="#7bdbff" />
        <path d="M92 36 74 54 100 48 121 36ZM48 24H68V37H48Z" fill="#eb3751" />
        <path d="M51 28H64M51 33H64M116 16 123 26" />
        <path d="M76 23 85 29M81 23 90 29M86 23 95 29M91 23 100 29M86 49 94 42M93 48 101 41M67 11 73 12" strokeWidth="1.8" />
        <path d="M110 18 115 18 119 23 107 21Z" fill="#fff" stroke="none" />
        <path d="M4 24H43M24 19H53M16 39H42" stroke="#ffeb8c" strokeWidth="1.5" />
      </svg>
    </div>
    <img className="orbit-city" src={art + "stadium.webp"} alt="" />
    <div className="orbit-sign"><i /><b>BUY LUCK</b><b>NO REFUNDS</b></div>
    <img key={guest} className={"guest " + guests[guest]} src={art + guests[guest] + ".webp"} alt="" fetchPriority="high" />
  </>;
}
