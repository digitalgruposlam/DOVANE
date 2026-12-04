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

function themeImportPath(file) {
  const parts = file.split(/[/\\]/);
  const srcIdx = parts.lastIndexOf("src");
  const after = parts.slice(srcIdx + 1, -1).length;
  return after === 0 ? "./theme/ios" : `${"../".repeat(after)}theme/ios`;
}

function ensureLiveStylesImport(src, file) {
  if (src.includes("liveStyles")) {
    return src.replace(
      /import\s*\{([^}]+)\}\s*from\s*["']((?:\.\.\/)+theme\/ios|\.\/theme\/ios)["']/,
      (m, names, from) => {
        if (names.includes("liveStyles")) return m;
        const cleaned = names.trim().replace(/,\s*$/, "");
        return `import { ${cleaned}, liveStyles } from "${from}"`;
      },
    );
  }

  if (/from\s*["'](?:\.\.\/)+theme\/ios["']/.test(src) || /from\s*["']\.\/theme\/ios["']/.test(src)) {
    return src.replace(
      /import\s*\{([^}]+)\}\s*from\s*["']((?:\.\.\/)+theme\/ios|\.\/theme\/ios)["']/,
      (m, names, from) => {
        if (names.includes("liveStyles")) return m;
        const cleaned = names.trim().replace(/,\s*$/, "");
        return `import { ${cleaned}, liveStyles } from "${from}"`;
      },
    );
  }

  const prefix = themeImportPath(file).replace(/\\/g, "/");
  return `import { liveStyles } from "${prefix}";\n${src}`;
}

function wrapClosings(text) {
  const marker = "liveStyles(() => StyleSheet.create(";
  let i = 0;
  let out = "";
  while (true) {
    const idx = text.indexOf(marker, i);
    if (idx < 0) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, idx + marker.length);
    let pos = idx + marker.length;
    let depth = 1;
    while (pos < text.length && depth > 0) {
      const ch = text[pos++];
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (ch === '"' || ch === "'" || ch === "`") {
        const quote = ch;
        while (pos < text.length) {
          const c = text[pos++];
          if (c === "\\") {
            pos++;
            continue;
          }
          if (c === quote) break;
        }
      }
    }
    out += text.slice(idx + marker.length, pos);
    let k = pos;
    while (k < text.length && /\s/.test(text[k])) k++;
    if (text[k] !== ")") out += ")";
    i = pos;
  }
  return out;
}

const root = path.join(__dirname, "..", "src");
const files = walk(root);
let changed = 0;

for (const file of files) {
  const rel = file.replace(/\\/g, "/");
  if (rel.endsWith("theme/ios.ts") || rel.endsWith("theme/ThemeContext.tsx")) continue;

  let src = fs.readFileSync(file, "utf8");
  if (!src.includes("StyleSheet.create")) continue;
  if (src.includes("liveStyles(() => StyleSheet.create")) continue;

  let next = ensureLiveStylesImport(src, file);
  next = next.replace(
    /(\b(?:const|let|var)\s+\w+\s*=\s*)StyleSheet\.create\(/g,
    "$1liveStyles(() => StyleSheet.create(",
  );
  next = wrapClosings(next);
  next = next.replace(/liveStyles\s*,\s*liveStyles/g, "liveStyles");

  if (next !== src) {
    fs.writeFileSync(file, next);
    changed += 1;
    console.log("updated", path.relative(process.cwd(), file));
  }
}

console.log("changed", changed);
