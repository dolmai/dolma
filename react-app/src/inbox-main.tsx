import React from "react";
import ReactDOM from "react-dom/client";
import InboxApp from "./InboxApp";
import "./styles.css";
import { tw } from "./tailwind";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><InboxApp /></React.StrictMode>);
