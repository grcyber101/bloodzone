import React from "react";
import ReactDOM from "react-dom/client";
import { GameShell } from "./ui/GameShell";
import "./ui/styles.css";
import "./ui/ca7.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <GameShell search={window.location.search} />
  </React.StrictMode>,
);
