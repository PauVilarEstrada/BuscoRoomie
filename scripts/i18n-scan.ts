/**
 * Detecta (y opcionalmente envuelve) textos de interfaz escritos a mano en el
 * código, para que todo pase por las traducciones.
 *
 *   npx tsx scripts/i18n-scan.ts           → lista textos sin traducir (sale con 1 si hay)
 *   npx tsx scripts/i18n-scan.ts --write   → los envuelve en tx("…") y añade el import
 *   npx tsx scripts/i18n-scan.ts --keys    → imprime en JSON todas las claves tx("…") del código
 *
 * La clave es el propio texto en castellano (idioma de origen). Las variables
 * de las plantillas se convierten en {{v0}}, {{v1}}… para el traductor.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";

const ROOT = join(process.cwd(), "src");
/** Carpetas y ficheros que no son interfaz para el usuario final o se traducen aparte. */
const SKIP = [
  "locales", "pages/admin", "components/admin", "pages/legal/docs", "lib/site.ts", "lib/useSeo.ts", "lib/tx.ts", "lib/i18n.ts", ".test.",
  "lib/faqBot.ts", "lib/cities.ts", "lib/universities.ts", "vite-env.d.ts",
];
/** Atributos JSX cuyo valor nunca es texto visible. */
const NON_TEXT_ATTRS = new Set([
  "className", "key", "to", "href", "src", "type", "id", "name", "role", "variant", "size", "autoComplete", "inputMode",
  "accept", "rel", "target", "lang", "dir", "htmlFor", "method", "pattern", "min", "max", "step", "value", "defaultValue",
  "fill", "stroke", "viewBox", "d", "loading", "decoding", "referrerPolicy", "sandbox", "allow", "format", "slot", "icon",
  "mode", "kind", "tab", "as", "color", "position", "layout", "transition", "initial", "animate", "exit", "fit", "srcSet",
]);
/** Funciones cuyos argumentos son identificadores, rutas o claves, no textos. */
const NON_TEXT_CALLS = new Set([
  "t", "tx", "tr", "i18n.t", "rpc", "rpcSafe", "api.get", "api.post", "api.put", "api.patch", "api.del", "upload", "navigate",
  "localStorage.getItem", "localStorage.setItem", "localStorage.removeItem", "sessionStorage.getItem", "sessionStorage.setItem",
  "sessionStorage.removeItem", "console.info", "console.warn", "console.error", "console.log", "document.querySelector",
  "document.getElementById", "addEventListener", "removeEventListener", "dispatchEvent", "trackEvent", "import", "require",
  "includes", "startsWith", "endsWith", "split", "replace", "replaceAll", "matchAll", "match", "test", "fetch", "Event",
  "setParams", "get", "has", "set", "delete", "toLocaleDateString", "toLocaleString", "toLocaleTimeString", "Intl.DateTimeFormat",
  "Intl.NumberFormat", "padStart", "padEnd", "createElement", "setAttribute", "getAttribute", "querySelector", "postMessage",
  "useSearchParams", "searchParams.get", "params.get", "qrcode", "Notification", "matchMedia", "join", "named", "lazy", "normalize",
]);
const CLASS_WORDS = new Set([
  "flex", "grid", "hidden", "block", "inline", "relative", "absolute", "fixed", "sticky", "truncate", "rounded", "border",
  "shadow", "italic", "underline", "uppercase", "lowercase", "capitalize", "transition", "container", "contents", "invisible",
  "visible", "grow", "shrink", "group", "peer", "card", "sr-only", "antialiased", "isolate", "static", "table", "prose",
]);
// Letras con contenido: "Guardar" sí, "--" o "·" no.
// https://regex101.com/?flavor=javascript&regex=%5Cp%7BL%7D%5B%5Cs%5CS%5D*%5Cp%7BL%7D&flags=u&testString=Guardar
const HAS_WORDS = /\p{L}[\s\S]*\p{L}/u;
// Identificadores, rutas, claves o MIME: "room_seeker", "/app/match", "image/webp" no son texto; "Hola" sí.
// https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z0-9_%5C-%3A.%2F%23%40%3F%3D%26%2B*%5D%2B%24&testString=room_seeker
const IDENTIFIER = /^[a-z0-9_\-:./#@?=&+*]+$/;
// Token de clase CSS de Tailwind: "rounded-xl", "md:flex", "w-[19rem]" sí; "hola" no.
// https://regex101.com/?flavor=javascript&regex=%5B-%3A%5C%5B%2F%5D&testString=rounded-xl
const CLASS_TOKEN = /[-:[/]/;
// Mayúscula inicial o signos de apertura del castellano: "Guardar", "¿Seguro?" sí; "pending" no.
// https://regex101.com/?flavor=javascript&regex=%5E%5B%5Cp%7BLu%7D%C2%BF%C2%A1%5D&flags=u&testString=%C2%BFSeguro%3F
// Constantes en mayúsculas (métodos HTTP, campos iCalendar, alfabetos): "DELETE", "BEGIN:VALARM" sí; "Guardar" no.
// https://regex101.com/?flavor=javascript&regex=%5E%5BA-Z0-9_%3A-%5D%7B2%2C%7D%24&testString=DELETE
const ALPHABET = /^[A-Z0-9_:-]{2,}$/;
// Campos de iCalendar: "UID: @convivo", "DTSTART:2026" sí; "Hola: qué tal" no (minúsculas).
// https://regex101.com/?flavor=javascript&regex=%5E%5BA-Z%5D%5BA-Z-%5D%2B%3A&testString=UID%3A%20%40convivo
const ICS_FIELD = /^[A-Z][A-Z-]+:/;
const STARTS_LIKE_TEXT = /^[\p{Lu}¿¡]/u;
// Espacios al principio o al final del texto JSX (se conservan fuera de la traducción).
// https://regex101.com/?flavor=javascript&regex=%5E(%5Cs*)(%5B%5Cs%5CS%5D*%3F)(%5Cs*)%24&testString=%20%20Hola%20
const EDGES = /^(\s*)([\s\S]*?)(\s*)$/;

// Espacios entre palabras: "rounded-xl p-4" → ["rounded-xl", "p-4"]; sin espacios no parte.
// https://regex101.com/?flavor=javascript&regex=%5Cs%2B&testString=rounded-xl%20p-4
const SPACES = /\s+/;

function looksLikeClasses(s: string): boolean {
  return s.trim().split(SPACES).every((tk) => CLASS_TOKEN.test(tk) || CLASS_WORDS.has(tk));
}

export function isUiText(raw: string): boolean {
  const s = raw.trim();
  if (!HAS_WORDS.test(s)) return false;
  if (IDENTIFIER.test(s)) return false;
  if (s.startsWith("http") || s.startsWith("/") || s.startsWith("data:") || s.startsWith("#") || s.startsWith("<") || s.startsWith("&")) return false;
  if (ALPHABET.test(s) || ICS_FIELD.test(s)) return false;
  if (looksLikeClasses(s)) return false;
  return STARTS_LIKE_TEXT.test(s) || s.includes(" ");
}

function calleeName(node: ts.CallExpression | ts.NewExpression): string {
  const e = node.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) {
    const left = ts.isIdentifier(e.expression) ? `${e.expression.text}.` : "";
    return NON_TEXT_CALLS.has(`${left}${e.name.text}`) ? `${left}${e.name.text}` : e.name.text;
  }
  return "";
}

/** ¿Está el nodo en un contexto donde una cadena no es texto visible? */
function nonTextContext(node: ts.Node): boolean {
  let child: ts.Node = node;
  let p: ts.Node | undefined = node.parent;
  // eslint-disable-next-line ts-patterns/no-loop-statements -- recorrido hacia arriba del árbol sintáctico
  while (p) {
    if (ts.isJsxAttribute(p)) return NON_TEXT_ATTRS.has(p.name.getText());
    if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.arguments?.includes(child as ts.Expression)) {
      return NON_TEXT_CALLS.has(calleeName(p));
    }
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isTypeNode(p)) return true;
    if (ts.isPropertyAssignment(p) && p.name === child) return true;
    if (ts.isElementAccessExpression(p) && p.argumentExpression === child) return true;
    if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
    if (ts.isCaseClause(p) && p.expression === child) return true;
    if (ts.isPropertyAssignment(p) && ["className", "key", "id", "to", "href", "path", "storageKey"].includes(p.name.getText())) return true;
    if (ts.isTaggedTemplateExpression(p)) return true;
    if (ts.isBlock(p) || ts.isSourceFile(p)) return false;
    child = p;
    p = p.parent;
  }
  return false;
}

export interface Finding { file: string; line: number; text: string; start: number; end: number; replacement: string; key: string }

const quote = (s: string) => JSON.stringify(s);

/** Conserva el espacio de los bordes del texto JSX: salto de línea tal cual, espacio simple como {" "}. */
function edge(ws: string): string {
  if (ws.includes("\n")) return ws;
  return ws ? "{\" \"}" : "";
}

function scanFile(file: string): Finding[] {
  const code = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Finding[] = [];
  const add = (node: ts.Node, text: string, replacement: string, key: string) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    out.push({ file, line: line + 1, text, start: node.getStart(sf), end: node.getEnd(), replacement, key });
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const raw = node.getText(sf);
      const [, lead = "", body = "", trail = ""] = EDGES.exec(raw) ?? [];
      const text = body.replace(/\s+/g, " "); // eslint-disable-line ts-patterns/require-regex-example -- colapsa espacios del JSX
      if (isUiText(text)) {
        add(node, text, `${edge(lead)}{tx(${quote(text)})}${edge(trail)}`, text);
      }
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (isUiText(node.text) && !nonTextContext(node)) {
        const inJsxAttr = ts.isJsxAttribute(node.parent);
        const call = `tx(${quote(node.text)})`;
        add(node, node.text, inJsxAttr ? `{${call}}` : call, node.text);
      }
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((sp, i) => `{{v${i}}}${sp.literal.text}`)];
      const key = parts.join("");
      const literalText = [node.head.text, ...node.templateSpans.map((sp) => sp.literal.text)].join(" ");
      if (isUiText(literalText) && !nonTextContext(node)) {
        const vars = node.templateSpans.map((sp, i) => `v${i}: ${sp.expression.getText(sf)}`).join(", ");
        add(node, key, `tx(${quote(key)}, { ${vars} })`, key);
        return; // no entrar en las expresiones internas
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    const rel = relative(ROOT, full);
    if (SKIP.some((s) => rel.includes(s))) return [];
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : []; // eslint-disable-line ts-patterns/require-regex-example -- ficheros .ts/.tsx
  });
}

export function scanAll(): Finding[] {
  return walk(ROOT).flatMap(scanFile);
}

/** Todas las claves tx("…") presentes en el código (para comprobar las traducciones). */
export function usedKeys(): string[] {
  // Llamada tx con cadena literal: tx("Guardar") o tx("Hola {{v0}}", …) → "Guardar"; tx(variable) no.
  // https://regex101.com/?flavor=javascript&regex=%5Cbtx%5C(%22((%3F%3A%5B%5E%22%5C%5C%5D%7C%5C%5C.)*)%22&testString=tx(%22Guardar%22)
  const re = /\btx\("((?:[^"\\]|\\.)*)"/g;
  const keys = new Set<string>();
  const files = readdirSync(ROOT, { recursive: true }).map(String).filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(".test.")); // eslint-disable-line ts-patterns/require-regex-example -- ficheros .ts/.tsx
  files.forEach((f) => {
    const code = readFileSync(join(ROOT, f), "utf8");
    [...code.matchAll(re)].forEach((m) => keys.add(JSON.parse(`"${m[1] ?? ""}"`) as string));
  });
  return [...keys].sort();
}

function write(findings: Finding[]) {
  const byFile = new Map<string, Finding[]>();
  findings.forEach((f) => byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]));
  byFile.forEach((list, file) => {
    let code = readFileSync(file, "utf8");
    [...list].sort((a, b) => b.start - a.start).forEach((f) => {
      code = code.slice(0, f.start) + f.replacement + code.slice(f.end);
    });
    if (!/import \{[^}]*\btx\b[^}]*\} from "[^"]*lib\/tx"/.test(code)) { // eslint-disable-line ts-patterns/require-regex-example -- import de tx
      let rel = relative(dirname(file), join(ROOT, "lib", "tx")).replace(/\\/g, "/"); // eslint-disable-line ts-patterns/require-regex-example -- separador de Windows
      if (!rel.startsWith(".")) rel = `./${rel}`;
      const firstImport = code.search(/^import /m); // eslint-disable-line ts-patterns/require-regex-example -- primera línea import
      const line = `import { tx } from "${rel}";\n`;
      code = firstImport >= 0 ? code.slice(0, firstImport) + line + code.slice(firstImport) : line + code;
    }
    writeFileSync(file, code);
  });
}

const mode = process.argv[2];
if (process.argv[1]?.endsWith("i18n-scan.ts")) {
  if (mode === "--keys") {
    console.info(JSON.stringify(usedKeys(), null, 1));
  } else {
    const findings = scanAll();
    if (mode === "--write") {
      write(findings);
      console.info(`Envueltos ${findings.length} textos en ${new Set(findings.map((f) => f.file)).size} ficheros.`);
    } else {
      findings.forEach((f) => console.info(`${relative(process.cwd(), f.file)}:${f.line}  ${f.text}`));
      console.info(`\n${findings.length} textos sin traducir.`);
      process.exitCode = findings.length ? 1 : 0;
    }
  }
}
