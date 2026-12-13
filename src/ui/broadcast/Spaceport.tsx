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
    <img className="freighter" src={art + "freighter.webp"} alt="" />
    <img className="orbit-city" src={art + "stadium.webp"} alt="" />
    <div className="orbit-sign"><i /><b>BUY LUCK</b><b>NO REFUNDS</b></div>
    <img key={guest} className={"guest " + guests[guest]} src={art + guests[guest] + ".webp"} alt="" fetchPriority="high" />
  </>;
}
