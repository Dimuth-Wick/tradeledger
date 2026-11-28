import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
// Inter, bundled with the app (works offline): a font made for screens,
// with clear, same-width digits for prices and PnL.
import "@fontsource-variable/inter";
import { getTheme, getVibe } from "./connection/backend";
import { applyCachedTheme, rememberTheme } from "./logic/theme";
import { applyCachedVibe, switchVibe } from "./logic/vibe";

// Last run's theme and vibe at once (no flash), then the saved ones from Rust.
applyCachedTheme();
applyCachedVibe();
getTheme().then(rememberTheme, () => {});
getVibe().then(switchVibe, () => {});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
