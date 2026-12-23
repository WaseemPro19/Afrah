// نقطة تشغيل الواجهة: يرسم App ويستورد ملفات الـ CSS (ترتيب الاستيراد مهم).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import "./styles/dark.css";
import "./styles/Theme.css";
import "./styles/Loading.css";
import "./styles/Nav.css";
import "./styles/Font.css";
import "./styles/Settings.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
