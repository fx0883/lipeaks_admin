/**
 * 安全 HTML 净化器（防 v-html XSS）
 * - 浏览器环境：使用原生 DOMParser 按标签/属性/URL 协议白名单清洗。
 * - 非浏览器环境（Node 单测 / SSR）：使用零依赖单趟字符扫描 tokenizer，
 *   所有文本节点强制转义 `<`/`>`/`&`，杜绝标签拼接复活、无闭合标签、斜杠分隔属性与协议绕过。
 */
const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
  "strong", "b", "em", "i", "u", "s", "del", "ins",
  "ul", "ol", "li", "blockquote", "pre", "code", "a", "img",
  "span", "div", "table", "thead", "tbody", "tr", "th", "td", "sub", "sup"
]);

const VOID_TAGS = new Set(["br", "hr", "img", "meta", "link", "base", "input", "embed"]);

const DROP_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math", "template",
  "applet", "form", "input", "button", "textarea", "select", "noscript",
  "meta", "link", "base"
]);

const ALLOWED_ATTRS = new Set([
  "title", "alt", "class", "colspan", "rowspan", "target", "rel", "href", "src"
]);

const BLOCKED_URL_RE = /^(?:javascript|vbscript|data\s*:\s*(?!image\/(?:png|jpeg|jpg|webp|gif);base64,)|file):/i;

function unescapeEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isSafeUrl(raw: string): boolean {
  const decoded = unescapeEntities(raw);
  const cleaned = decoded.trim().replace(/[\u0000-\u001f\u007f\s]+/g, "");
  if (!cleaned) return false;
  if (BLOCKED_URL_RE.test(cleaned)) return false;
  if (cleaned.startsWith("//")) return false;
  return (
    cleaned.startsWith("/") ||
    cleaned.startsWith("#") ||
    /^https?:\/\//i.test(cleaned) ||
    /^mailto:/i.test(cleaned) ||
    /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(cleaned)
  );
}

function sanitizeAttrsString(tag: string, rawAttrs: string): string {
  const attrRe = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const out: string[] = [];
  let isBlank = false;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(rawAttrs)) !== null) {
    const name = (match[1] || "").toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
    const val = unescapeEntities(rawVal);
    if (!ALLOWED_ATTRS.has(name) || name.startsWith("on")) continue;
    if (name === "href" || name === "src") {
      if (isSafeUrl(rawVal)) {
        out.push(`${name}="${escapeAttr(val)}"`);
      }
      continue;
    }
    if (name === "target") {
      if (val.toLowerCase() === "_blank") {
        isBlank = true;
        out.push('target="_blank"');
      }
      continue;
    }
    if (name === "colspan" || name === "rowspan") {
      if (/^\d{1,2}$/.test(val)) out.push(`${name}="${val}"`);
      continue;
    }
    out.push(`${name}="${escapeAttr(val)}"`);
  }
  if (tag === "a" && isBlank && !out.some(a => a.startsWith("rel="))) {
    out.push('rel="noopener noreferrer"');
  }
  return out.length > 0 ? ` ${out.join(" ")}` : "";
}

function sanitizeWithTokenizer(input: string): string {
  const len = input.length;
  const out: string[] = [];
  const dropStack: string[] = [];
  let i = 0;

  while (i < len) {
    const lt = input.indexOf("<", i);
    if (lt === -1) {
      if (dropStack.length === 0) out.push(escapeText(input.slice(i)));
      break;
    }
    if (lt > i && dropStack.length === 0) {
      out.push(escapeText(input.slice(i, lt)));
    }
    if (input.startsWith("<!--", lt)) {
      const end = input.indexOf("-->", lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }

    let gt = -1;
    let quote: string | null = null;
    let nestedLt = -1;
    for (let j = lt + 1; j < len; j += 1) {
      const ch = input[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === "<") {
        nestedLt = j;
        break;
      } else if (ch === ">") {
        gt = j;
        break;
      }
    }

    if (nestedLt !== -1) {
      if (dropStack.length === 0) out.push(escapeText(input.slice(lt, nestedLt)));
      i = nestedLt;
      continue;
    }
    if (gt === -1) {
      if (dropStack.length === 0) out.push(escapeText(input.slice(lt)));
      break;
    }

    const token = input.slice(lt + 1, gt);
    // Support slash-separated attribute obfuscation such as <img/src=x/onerror=alert(1)>
    const m = /^(\/)?\s*([a-zA-Z][a-zA-Z0-9-]*)([\s/][\s\S]*)?$/.exec(token);
    if (!m) {
      if (dropStack.length === 0) out.push(escapeText(input.slice(lt, gt + 1)));
      i = gt + 1;
      continue;
    }

    const isClose = Boolean(m[1]);
    const tag = m[2].toLowerCase();
    const rest = (m[3] || "").replace(/^\/+/, " ");
    const isSelfClose = /\/\s*$/.test(rest);
    const strippedRest = isSelfClose ? rest.replace(/\/\s*$/, "") : rest;
    // Only turn slash separators into spaces outside quotes and outside `://` URLs
    const rawAttrs = strippedRest.replace(
      /("[^"]*"|'[^']*'|https?:\/\/)|\/(?=[a-zA-Z0-9:-]+=)/gi,
      (fullMatch, quotedOrProto) => (quotedOrProto ? fullMatch : " ")
    );

    if (DROP_TAGS.has(tag)) {
      if (isClose) {
        const idx = dropStack.lastIndexOf(tag);
        if (idx !== -1) dropStack.splice(idx);
      } else if (!isSelfClose && !VOID_TAGS.has(tag)) {
        dropStack.push(tag);
      }
      i = gt + 1;
      continue;
    }
    if (dropStack.length > 0 || !ALLOWED_TAGS.has(tag)) {
      i = gt + 1;
      continue;
    }

    if (isClose) {
      if (!VOID_TAGS.has(tag)) out.push(`</${tag}>`);
    } else {
      const attrs = sanitizeAttrsString(tag, rawAttrs);
      if (tag === "img" && !attrs.includes('src="')) {
        i = gt + 1;
        continue;
      }
      out.push(VOID_TAGS.has(tag) ? `<${tag}${attrs} />` : `<${tag}${attrs}>`);
    }
    i = gt + 1;
  }

  return out.join("");
}

export function sanitizeHtml(input?: string | null): string {
  if (!input) return "";
  if (typeof DOMParser !== "undefined") {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, "text/html");

    const cleanNode = (node: Node): void => {
      const children = Array.from(node.childNodes);
      for (const child of children) {
        if (child.nodeType === 8) {
          child.remove();
          continue;
        }
        if (child.nodeType !== 1) continue;
        const el = child as Element;
        const tag = el.tagName.toLowerCase();
        if (DROP_TAGS.has(tag)) {
          el.remove();
          continue;
        }
        if (!ALLOWED_TAGS.has(tag)) {
          cleanNode(el);
          el.replaceWith(...Array.from(el.childNodes));
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (!ALLOWED_ATTRS.has(name) || name.startsWith("on")) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === "href" || name === "src") {
            if (!isSafeUrl(attr.value)) {
              el.removeAttribute(attr.name);
            }
          }
        }
        if (tag === "a" && el.getAttribute("target")?.toLowerCase() === "_blank") {
          el.setAttribute("rel", "noopener noreferrer");
        }
        if (tag === "img" && !el.hasAttribute("src")) {
          el.remove();
          continue;
        }
        cleanNode(el);
      }
    };

    cleanNode(doc.body);
    return doc.body.innerHTML;
  }

  return sanitizeWithTokenizer(String(input));
}
