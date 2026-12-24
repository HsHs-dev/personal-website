import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./site/night.css";
import App from "./App.tsx";
import { HomeRoom, preloadAllRoutes, preloadRoute } from "./site/pages";
import { NotLoaded } from "./site/NotLoaded";
import { simpleHere } from "./simple/mode";

// The page on screen is prerendered HTML; its code comes first, so React replaces it with the same page.
const root = document.getElementById("root")!;
const start = () => createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// Its code did not arrive: the prerendered page stays, to be read, with a notice that it is not all there.
// Its forms have nothing behind them, and must not put what is written in them in the address.
const keep = () => {
  if (!root.hasChildNodes()) return start();
  root.dataset.kept = "";
  document.addEventListener("submit", (event) => event.preventDefault());
  createRoot(document.body.appendChild(document.createElement("div"))).render(<NotLoaded notice />);
};
void preloadRoute(location.pathname).then(start, keep);
// Elsewhere than the hall, its code (and then its 3D scene) comes once the browser is idle, so going back
// is quick; never on a data saver.
if (location.pathname !== "/" && window === window.top && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
  const warm = () => { void HomeRoom.preload().catch(() => undefined); };
  window.addEventListener("load", () => ("requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 8000 }) : setTimeout(warm, 3000)), { once: true });
}
// The simple site has no drawing desk, so it borrows this one's; anywhere else, back to the simple site.
window.addEventListener("popstate", () => { if (simpleHere()) location.reload(); });
// In development, Vite compiles each page the first time it is asked for, which can take seconds: every
// page is asked for straight away, so moving between them stays instant (production has them prebuilt).
if (import.meta.env.DEV) void preloadAllRoutes().catch(() => undefined);
