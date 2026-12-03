import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <main className="app-shell">
        <h1>さんぽリフレッシュ記録</h1>
        <p>Sanpo Refresh Quests</p>
      </main>
    </StrictMode>
  );
}
