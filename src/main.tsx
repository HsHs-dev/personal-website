import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./site/night.css";
import App from "./App.tsx";
import { HomeRoom, preloadAllRoutes, preloadRoute } from "./site/pages";

// The page on screen is prerendered HTML; its code comes first, so React replaces it with the same page.
const start = () => createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
void preloadRoute(location.pathname).then(start, start);
// Elsewhere than the hall, its code (and then its 3D scene) comes once the browser is idle, so going back
// is quick; never on a data saver.
if (location.pathname !== "/" && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
  const warm = () => { void HomeRoom.preload().catch(() => undefined); };
  window.addEventListener("load", () => ("requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 8000 }) : setTimeout(warm, 3000)), { once: true });
}
// In development, Vite compiles each page the first time it is asked for, which can take seconds: every
// page is asked for straight away, so moving between them stays instant (production has them prebuilt).
if (import.meta.env.DEV) void preloadAllRoutes().catch(() => undefined);
