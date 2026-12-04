const fs = require("fs");
const path = require("path");

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}

const roots = [
  path.join(__dirname, "..", "src", "views"),
  path.join(__dirname, "..", "src", "components"),
];

let changed = 0;

for (const root of roots) {
  for (const file of walk(root)) {
    const rel = file.replace(/\\/g, "/");
    if (rel.endsWith("ThemeContext.tsx")) continue;

    let src = fs.readFileSync(file, "utf8");
    if (!src.includes("liveStyles(() =>")) continue;
    if (src.includes("useTheme(")) continue;

    const importPath = rel.includes("/views/") ? "../theme/ThemeContext" : "../theme/ThemeContext";
    if (!src.includes("ThemeContext")) {
      src = `import { useTheme } from "${importPath}";\n` + src;
    }

    // Inject after function component opening brace of default export or named export function
    const patterns = [
      /(export\s+default\s+function\s+\w+\s*\([^)]*\)\s*\{)/,
      /(export\s+function\s+\w+\s*\([^)]*\)\s*\{)/,
      /(function\s+\w+\s*\([^)]*\)\s*\{)/,
    ];

    let injected = false;
    for (const re of patterns) {
      if (re.test(src)) {
        src = src.replace(re, (m) => `${m}\n  useTheme();`);
        injected = true;
        break;
      }
    }

    if (!injected) continue;
    // Avoid double inject if multiple functions matched poorly - only first
    // Clean duplicate imports
    src = src.replace(
      /import \{ useTheme \} from "\.\.\/theme\/ThemeContext";\nimport \{ useTheme \} from "\.\.\/theme\/ThemeContext";\n/g,
      'import { useTheme } from "../theme/ThemeContext";\n',
    );

    fs.writeFileSync(file, src);
    changed += 1;
    console.log("injected", path.relative(process.cwd(), file));
  }
}

console.log("changed", changed);
