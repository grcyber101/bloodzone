import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

function readGit(...args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

export default defineConfig(({ command }) => {
  const pages = process.env.BLOODZONE_PAGES === "true";
  const revision = readGit("rev-parse", "HEAD");
  const branch = pages
    ? process.env.GITHUB_REF_NAME
    : readGit("rev-parse", "--abbrev-ref", "HEAD");
  if (pages && (command !== "build" || !revision || revision !== process.env.GITHUB_SHA || branch !== "main")) {
    throw new Error("GitHub Pages requires a build from the checked-out main revision.");
  }

  const buildInfo = {
    revision,
    commit: revision.slice(0, 12) || "unavailable",
    branch: branch === "HEAD" ? "detached HEAD" : branch || "unavailable",
    builtAt: new Date().toISOString(),
    local: !pages,
  };

  return {
    base: pages ? "/bloodzone/" : "/",
    define: {
      __BUILD_INFO__: JSON.stringify(buildInfo),
      __HAS_BLOODZONE_LOGO__: JSON.stringify(existsSync("public/assets/bloodzone-logo.png")),
    },
    plugins: [react()],
    server: { host: "0.0.0.0", port: 5173, strictPort: true },
    preview: { host: "0.0.0.0", port: 5173, strictPort: true },
  };
});
