import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { pruneCache } from "./lib/api.js";
import "./style.css";

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
pruneCache();
// o Safari do iPhone só aplica :active se houver um ouvinte de toque
document.addEventListener("touchstart", () => {}, { passive: true });
