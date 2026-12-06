import React from "react";
import ReactDOM from "react-dom/client";
import InboxApp from "./InboxApp";
import "./inbox.css";
import "./refinement.css";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><InboxApp /></React.StrictMode>);
