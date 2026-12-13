import { type CSSProperties, useEffect, useState } from "react";

const art = import.meta.env.BASE_URL + "assets/ca7/menu/";
const guests = ["assassin", "star", "robot", "oracle"];
const fleet = [
  { name: "freighter", seconds: 5 },
  { name: "tug", seconds: 7 },
  { name: "racer", seconds: 3 },
];

function Traffic() {
  // Start in frame, then schedule one new pass at each exit.
  const [flight, setFlight] = useState({ index: 0, leftward: false, climb: 3, speed: 1, delay: -2.9 });
  const ship = fleet[flight.index];
  function flyNext() {
    const offset = 1 + Math.floor(Math.random() * (fleet.length - 1));
    setFlight({
      index: (flight.index + offset) % fleet.length,
      leftward: Math.random() < .5,
      climb: Math.random() * 10 - 5,
      speed: .85 + Math.random() * .3,
      delay: 1 + Math.random() * 3,
    });
  }

  return <img key={ship.name} className="spacecraft" alt="" src={art + ship.name + ".webp"}
    onAnimationEnd={flyNext}
    style={{
      animationDuration: ship.seconds * flight.speed + "s",
      animationDelay: flight.delay + "s",
      animationDirection: flight.leftward ? "reverse" : "normal",
      scale: flight.leftward ? "-1 1" : "1",
      rotate: -flight.climb + "deg",
      "--rise": flight.climb * 1.24 + "cqw",
      top: 21 + flight.climb * .2 + "%",
    } as CSSProperties} />;
}

export function Spaceport() {
  const [guest, setGuest] = useState(0);
  const [previous, setPrevious] = useState<number>();
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    let cancelled = false;
    const sync = () => {
      clearTimeout(timer);
      if (motion.matches) setPrevious(undefined);
      if (document.hidden || motion.matches) return;
      const next = (guest + 1) % guests.length;
      timer = window.setTimeout(async () => {
        const image = new Image();
        image.src = art + guests[next] + ".webp";
        try {
          await image.decode();
          if (!cancelled && !document.hidden && !motion.matches) {
            setPrevious(guest);
            setGuest(next);
          }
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
    <Traffic />
    <img className="orbit-city" src={art + "stadium.webp"} alt="" />
    <div className="showcase">
      {[previous, guest].map(index => index !== undefined && (
        <img key={index} className={"guest " + guests[index]} src={art + guests[index] + ".webp"}
          alt="" fetchPriority="high" onAnimationEnd={event => {
            if (event.animationName === "guest-out") setPrevious(undefined);
          }} />
      ))}
    </div>
  </>;
}
