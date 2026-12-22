import React from "react";
import ReactDOM from "react-dom/client";
import { GameShell } from "./ui/GameShell";
import { BroadcastInterruption } from "./ui/BroadcastInterruption";
import "./ui/styles.css";
import "./ui/ca7.css";
import "./ui/utility.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BroadcastInterruption />
    <GameShell search={window.location.search} />
  </React.StrictMode>,
);
