import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import { applyTuning } from "./tuning"
import { applyMobileTuning } from "./tuningmobile"
import "./styles.css"

applyTuning()
applyMobileTuning()

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
