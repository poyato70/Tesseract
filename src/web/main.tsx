import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import { LoginComplete } from "./LoginComplete.js";
import "./styles.css";
import "./styles-mission09.css";
import "./styles-neumorphic.css";
import "../../app/theme.css";
import "./styles-rebuild.css";
import "./styles-v2.css";
import "./design/tokens.css";
import "./design/components.css";
import "./design/visual-first.css";
import "./design/theme-obsidian.css";
import "./design/shell-workbench.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {window.location.pathname === "/auth/complete" ? (
      <LoginComplete />
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
