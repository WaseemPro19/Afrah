//CSS وTSX الأصلية. ملف لتوليد الوضع الداكن ومتغيرات الألوان من ملفات 
import fs from "fs";
import path from "path";
import postcss from "postcss";
import { darkColor, hexKey, parseColor, toHsl } from "./dark-colors.mjs";

const dir = path.resolve("src/styles");
const SOURCES = [
  "AdminDashboard.css",
  "ClientBooking.css",
  "ReportsDashboard.css",
  "AdminLogin.css",
  "Extras.css",
];
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/g;
const roleOf = (prop) =>
  /^(background|background-color)$/.test(prop)
    ? "bg"
    : /^(border|outline)/.test(prop) || prop === "border-color"
      ? "bd"
      : /^(color|fill|stroke|caret-color|text-decoration-color)$/.test(prop)
        ? "tx"
        : null;
const out = [
  "/* مُولَّد آلياً بـ scripts/gen-dark.mjs — لا تعدّله يدوياً */",
  'html[data-theme="dark"] { color-scheme: dark; }',
  'html[data-theme="dark"] body { background: #0e1013; color: #e4e4e0; }',
];
const emit = (sel, decls, media) => {
  const body = decls.map(([p, v]) => `  ${p}: ${v};`).join("\n");
  const rule = `${sel} {\n${body}\n}`;
  out.push(media ? `@media ${media} {\n${rule}\n}` : rule);
};
for (const f of SOURCES) {
  const root = postcss.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  root.walkRules((rule) => {
    const p = rule.parent;
    if (p.type === "atrule" && /keyframes/.test(p.name)) return;
    const media = p.type === "atrule" && p.name === "media" ? p.params : null;
    // زر/شارة بخلفية ملوّنة ونص فاتح: تبقى كما هي
    let bg = null,
      fg = null;
    rule.walkDecls((d) => {
      if (["background", "background-color"].includes(d.prop))
        bg = d.value.match(COLOR_RE)?.[0];
      if (d.prop === "color") fg = d.value.trim();
    });
    const bgc = bg && parseColor(bg),
      fgc = fg && parseColor(fg);
    if (bgc && fgc) {
      const b = toHsl(bgc),
        t = toHsl(fgc);
      if (bgc.a === 1 && b.l < 0.65 && b.s > 0.25 && t.l > 0.85) return;
    }
    const decls = [];
    rule.walkDecls((d) => {
      if (/gradient/.test(d.value) && !roleOf(d.prop)) return;
      const role = roleOf(d.prop) ?? (d.prop === "box-shadow" ? null : null);
      if (!role || /url\(/.test(d.value)) return;
      let changed = false;
      const v = d.value.replace(COLOR_RE, (m) => {
        const nv = darkColor(m, role);
        if (nv && nv !== m) {
          changed = true;
          return nv;
        }
        return m;
      });
      if (changed) decls.push([d.prop, v]);
    });
    if (!decls.length) return;
    const sel = rule.selectors
      .map((s) => `html[data-theme="dark"] ${s}`)
      .join(",\n");
    emit(sel, decls, media);
  });
}
// متغيرات الألوان المضمّنة في ملفات TSX: var(--dk-<role>-<hex>, #fallback)
const vars = new Set();
const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(e.name))
      for (const m of fs
        .readFileSync(p, "utf8")
        .matchAll(/--dk-(bg|tx|bd)-([0-9a-f]{6})/g))
        vars.add(`${m[1]}-${m[2]}`);
  });
walk("src");
const lines = [...vars].sort().map((k) => {
  const [role, hex] = k.split("-");
  return `  --dk-${k}: ${darkColor("#" + hex, role)};`;
});
out.push(`html[data-theme="dark"] {\n${lines.join("\n")}\n}`);
fs.writeFileSync(path.join(dir, "dark.css"), out.join("\n") + "\n");
console.log("dark.css rules:", out.length, "vars:", vars.size);
