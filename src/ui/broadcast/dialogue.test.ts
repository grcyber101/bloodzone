import { describe, expect, it, vi } from "vitest";
import { createDialogueController } from "./dialogue";
import { studioIntro } from "./studioIntro";

function playing(controller: ReturnType<typeof createDialogueController>) {
  const frame = controller.getState();
  if (frame.status !== "playing") throw new Error("Expected active dialogue");
  return frame;
}

describe("broadcast dialogue", () => {
  it("starts with the first presenter and a subtle incremental reveal", () => {
    const controller = createDialogueController();
    expect(controller.getState()).toEqual({ status: "idle" });
    controller.start(studioIntro);
    const first = playing(controller);
    expect(first).toMatchObject({ index: 0, total: 4, line: studioIntro[0], visible: "" });
    controller.tick(first);
    expect(playing(controller).visible).toBe("W");
    controller.start(studioIntro);
    expect(playing(controller).visible).toBe("W");
  });

  it("finishes revealing on the first tap and advances on the next fresh input", () => {
    const controller = createDialogueController();
    controller.start(studioIntro);
    const first = playing(controller);
    controller.advance(first);
    expect(playing(controller)).toMatchObject({ index: 0, visible: studioIntro[0].text });
    controller.advance(first);
    expect(playing(controller).index).toBe(0);
    const revealed = playing(controller);
    controller.advance(revealed);
    expect(playing(controller)).toMatchObject({ index: 1, line: studioIntro[1], visible: "" });
    controller.advance(revealed);
    controller.tick(first);
    expect(playing(controller)).toMatchObject({ index: 1, visible: "" });
  });

  it("keeps a reveal tap on the same line if it arrives after the timer finishes", () => {
    const controller = createDialogueController();
    controller.start(studioIntro);
    const seen = playing(controller);
    controller.reveal(seen);
    controller.advance(seen);
    expect(playing(controller)).toMatchObject({ index: 0, visible: studioIntro[0].text });
  });

  it("runs the entire script with instant text and calls completion exactly once", () => {
    const controller = createDialogueController();
    const complete = vi.fn();
    controller.start(studioIntro, { instant: true, onComplete: complete });
    for (const line of studioIntro.slice(0, -1)) {
      const frame = playing(controller);
      expect(frame).toMatchObject({ line, visible: line.text });
      controller.advance(frame, true);
    }
    const last = playing(controller);
    expect(last).toMatchObject({ line: studioIntro[3], visible: studioIntro[3].text });
    controller.advance(last, true);
    controller.advance(last, true);
    controller.skip(last);
    expect(controller.getState()).toEqual({ status: "finished", outcome: "completed" });
    expect(complete).toHaveBeenCalledExactlyOnceWith("completed");
  });

  it("skips during reveal, replays cleanly and ignores inputs from the previous run", () => {
    const controller = createDialogueController();
    const completed = vi.fn();
    controller.start(studioIntro, { onComplete: completed });
    const firstRun = playing(controller);
    controller.skip(firstRun);
    controller.skip(firstRun);
    controller.tick(firstRun);
    expect(controller.getState()).toEqual({ status: "finished", outcome: "skipped" });
    expect(completed).toHaveBeenCalledExactlyOnceWith("skipped");
    const replay = vi.fn();
    controller.start(studioIntro, { onComplete: replay });
    controller.skip(firstRun);
    controller.advance(firstRun);
    const replayFrame = playing(controller);
    expect(replayFrame).toMatchObject({ index: 0, visible: "" });
    expect(replayFrame.run).not.toBe(firstRun.run);
    controller.skip(replayFrame);
    expect(replay).toHaveBeenCalledExactlyOnceWith("skipped");
    expect(completed).toHaveBeenCalledTimes(1);
  });
});
