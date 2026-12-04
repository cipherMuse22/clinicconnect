import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { AuthProvider } from "./auth";
import "@fontsource-variable/nunito";
import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "./styles.css";
import "./soft.css";
import "./portal/portal.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
