import { afterEach, beforeEach, expect, it, vi } from "vitest";

const screen = Object.assign(new EventTarget(), { matches: false });
const page = Object.assign(new EventTarget(), { hidden: false });

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  screen.matches = page.hidden = false;
  vi.stubGlobal("window", { matchMedia: () => screen, setTimeout, clearTimeout });
  vi.stubGlobal("document", page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function rotate(landscape: boolean) {
  screen.matches = landscape;
  screen.dispatchEvent(new Event("change"));
}

it("preserves elapsed scene time across rotation and overlapping tab suspension", async () => {
  const { sceneTimeout } = await import("./sceneVisibility");
  const finish = vi.fn();
  sceneTimeout(finish, 500);
  vi.advanceTimersByTime(300);
  rotate(true);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  rotate(false);
  vi.advanceTimersByTime(3000);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(199);
  expect(finish).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  rotate(true);
  rotate(false);
  vi.advanceTimersByTime(500);
  expect(finish).toHaveBeenCalledOnce();
});

it("does not start behind the gate or resume a discarded scene", async () => {
  const { sceneTimeout } = await import("./sceneVisibility");
  rotate(true);
  const finish = vi.fn();
  const cancel = sceneTimeout(finish, 30);
  vi.advanceTimersByTime(1000);
  cancel();
  rotate(false);
  vi.advanceTimersByTime(1000);
  expect(finish).not.toHaveBeenCalled();
});

it("keeps the same signal until all loading requests and landscape have cleared", async () => {
  const { requestStandby } = await import("./BroadcastInterruption");
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    toggleAttribute: vi.fn(),
    setAttribute: vi.fn(),
    querySelector: vi.fn(),
  };
  Object.assign(page, { querySelector: () => dialog });
  const first = requestStandby();
  dialog.querySelector.mockReturnValue({});
  const second = requestStandby();
  expect(dialog.setAttribute).toHaveBeenLastCalledWith("aria-labelledby", "signal-error");
  first();
  expect(dialog.open).toBe(true);
  rotate(true);
  second();
  expect(dialog.setAttribute).toHaveBeenLastCalledWith("aria-labelledby", "signal-message");
  expect(dialog.open).toBe(true);
  rotate(false);
  requestStandby()();
  expect(dialog.open).toBe(false);
});
