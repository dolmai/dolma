import React from "react";
import ReactDOM from "react-dom/client";
import AccountApp from "./AccountApp";
import "./styles.css";
import { tw } from "./tailwind";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><AccountApp /></React.StrictMode>);
