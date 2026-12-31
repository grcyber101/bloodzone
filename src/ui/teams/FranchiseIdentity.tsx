import type { Club } from "../../engine/teamProgress";
import { useScene } from "../SceneReady";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { EmblemImage } from "../emblems/EmblemImage";
import { identityColour, emblemOf, type TeamIdentity } from "../../engine/professionalTeam";

const insignia = {
  hammer: "M8 15 21 5 30 16 24 21 47 49 40 54 17 26 11 31 3 21ZM56 15 43 5 34 16 40 21 17 49 24 54 47 26 53 31 61 21ZM27 43l5 7 5-7-5-6Z",
  crown: "M4 15 18 26 32 7 46 26 60 15 52 47H12ZM14 51h36l-3 6H17Z M32 22l-7 10 7 10 7-10Z",
  falcon: "M2 12 25 19 32 12 42 15 62 9 50 26 39 29 55 33 44 43 36 40 32 56 27 45 21 48 9 35 22 29 11 27Z M34 20l3 4 5-4Z",
  bolt: "M4 20 27 5 23 25h11L7 53l8-24H4ZM32 22 56 6l-7 21h11L33 57l8-24H30Z",
};

export function TeamEmblem({ emblemId }: { emblemId: TeamIdentity["emblemId"] }) {
  if (emblemId === "custom") return null;
  return <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d={insignia[emblemId]} fill="currentColor" fillRule={emblemId === "hammer" ? "nonzero" : "evenodd"} />
  </svg>;
}

export function FranchisePlate({ identity, tagline, established }: { identity: TeamIdentity; tagline?: string; established?: boolean }) {
  const primary = identityColour(identity, "primary")!;
  const secondary = identityColour(identity, "secondary")!;
  return <div className="franchise-plate" data-established={established}
    style={{ "--primary": primary.hex, "--secondary": secondary.hex } as CSSProperties}>
    {identity.emblemId === "custom" ? <div><EmblemImage value={emblemOf(identity)} size={256} /></div>
      : <div className="franchise-badge"><TeamEmblem emblemId={identity.emblemId} /></div>}
    <div className="franchise-title">
      {tagline && <span>{tagline}</span>}
      <h2>{identity.name || "Your team"}</h2>
      <span className="franchise-colours">{primary.name} / {secondary.name}</span>
    </div>
  </div>;
}

export function FranchiseFrame({ title, onMenu, children, back, utility }: {
  utility?: boolean; back?: boolean; title: string; onMenu: () => void; children: ReactNode;
}) {
  const { standby } = useScene("franchise", [], onMenu);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [title, !!standby]);
  if (standby) return standby;
  return <main className={utility ? "franchise-screen utility bz-ui" : "franchise-screen bz-ui"} aria-label={title}
    style={{ "--franchise-art": `url("${import.meta.env.BASE_URL}assets/broadcast/draft-night.webp")` } as CSSProperties}>
    {utility ? <header className="bz-masthead">
      <button className="bz-control bz-nav" type="button" onClick={onMenu}>{back ? "Back" : "Menu"}</button>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
    </header> : <header className="draft-header">
      <span className="live-bug"><i aria-hidden="true" /> LIVE</span>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <button type="button" onClick={onMenu}>{back ? "Back" : "Menu"}</button>
    </header>}
    <div className={utility ? "utility-body" : "franchise-body"}>{children}</div>
  </main>;
}

export function useFranchiseName<T extends HTMLElement>(name: string, widthRatio = .16) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const title = ref.current!;
    const fit = () => {
      const text = title.firstElementChild as HTMLElement;
      let low = 10;
      let high = Math.floor(Math.min(title.clientWidth * widthRatio, title.clientHeight * .89));
      while (low < high) {
        const size = Math.ceil((low + high) / 2);
        text.style.fontSize = size + "px";
        if (text.scrollWidth > title.clientWidth || text.offsetHeight > title.clientHeight) high = size - 1;
        else low = size;
      }
      text.style.fontSize = low + "px";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(title);
    return () => observer.disconnect();
  }, [name, widthRatio]);
  return ref;
}

export function FranchiseName({ name }: { name: string }) {
  const ref = useFranchiseName<HTMLHeadingElement>(name);
  return <h2 ref={ref}><span dir="auto">{name}</span></h2>;
}

export function ProfessionalRecord({ club }: { club: Club }) {
  const tally = (n?: number) => club.record?.partial || !club.record ? n ? n + "+" : "—" : n;
  return <dl className="professional-record" aria-label="Professional record">
      <div><dt>Victories</dt><dd>{club.rewards.processed.length}</dd></div>
      <div><dt>Defeats</dt><dd>{tally(club.record?.defeats)}</dd></div>
      <div><dt>Draws</dt><dd>{tally(club.record?.draws)}</dd></div>
    </dl>;
}
