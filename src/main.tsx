
import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import "./styles/index.css";
import React from "react";
import { ThemeProvider } from "./lib/ThemeContext";
import { LanguageProvider } from "./lib/LanguageContext";
import { FontSizeProvider } from "./lib/FontSizeContext";

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <LanguageProvider>
      <FontSizeProvider>
        <App />
      </FontSizeProvider>
    </LanguageProvider>
  </ThemeProvider>
);
