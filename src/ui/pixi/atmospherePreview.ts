import type { AtmosphereEffect, AtmospherePause } from "./atmosphereTiming";

const effects: [AtmosphereEffect, string][] = [
  ["camera", "Spectator flash"], ["neon", "Neon variation"], ["industrial", "Industrial fixtures"],
  ["broadcast", "Broadcast equipment"], ["floor", "Team floor light"], ["combat", "Combat atmosphere"],
];

export function atmospherePreview(host: HTMLElement, trigger: (effect: AtmosphereEffect) => string) {
  const panel = document.createElement("details");
  panel.setAttribute("aria-label", "Atmosphere preview");
  Object.assign(panel.style, {
    position: "absolute", zIndex: "6", top: "4px", left: "50%", transform: "translateX(-50%)",
    width: "max-content", maxWidth: "80%", padding: "5px 8px", color: "#eee", background: "#191521",
    border: "1px solid #866884", font: "12px system-ui",
  });
  const summary = document.createElement("summary");
  summary.textContent = "Atmosphere preview";
  const status = document.createElement("p");
  status.role = "status";
  const message = document.createElement("p");
  message.setAttribute("aria-live", "polite");
  const reduced = document.createElement("input");
  reduced.type = "checkbox";
  const label = document.createElement("label");
  label.append(reduced, " Simulate reduced motion");
  const buttons = document.createElement("div");
  Object.assign(buttons.style, { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "4px" });
  for (const [effect, name] of effects) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.addEventListener("click", () => {
      message.textContent = trigger(effect);
      if (!message.textContent) panel.open = false;
    });
    buttons.append(button);
  }
  panel.append(summary, status, label, buttons, message);
  host.append(panel);

  function update(reason: AtmospherePause | undefined, combat: boolean, flashes: number, effect?: AtmosphereEffect) {
    const state = reason ? `Paused · ${reason}` : combat ? "Active · Combat" : "Active · Planning";
    if (status.textContent !== state) status.textContent = state;
    if (panel.dataset.state !== state) panel.dataset.state = state;
    if (panel.dataset.flashes !== String(flashes)) panel.dataset.flashes = String(flashes);
    if (panel.dataset.effect !== (effect ?? "")) panel.dataset.effect = effect ?? "";
  }

  return { update, get reduced() { return reduced.checked; }, destroy: () => panel.remove() };
}
