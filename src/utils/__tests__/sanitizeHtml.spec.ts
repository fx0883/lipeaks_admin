import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeHtml } from "../sanitizeHtml.ts";

test("sanitizeHtml strips dangerous tags, event handlers, and javascript URLs", () => {
  const dirty =
    '<script>alert(1)</script><svg><script>alert(2)</script></svg>' +
    '<iframe srcdoc="<script>alert(3)</script>"></iframe>' +
    '<p onclick="alert(4)">safe</p>' +
    '<a href="javascript:alert(5)" formaction="https://evil.test">bad</a>';
  const clean = sanitizeHtml(dirty);
  assert.equal(/<script|<svg|<iframe/i.test(clean), false);
  assert.equal(/onclick|srcdoc|formaction|javascript:/i.test(clean), false);
  assert.equal(clean.includes("safe"), true);
});

test("sanitizeHtml tokenizer defeats all Phase 5 red-team bypasses", () => {
  const cases = [
    '<scr<script></script>ipt>alert(1)</scr<script></script>ipt>',
    '<img/src=x/onerror=alert(1)>',
    '<script>alert(1)',
    '<a href=vbscript:alert(1)>click</a>',
    '<a href="data:image/svg+xml,<svg onload=alert(1)>">click</a>',
    '<a href="&#106;avascript:alert(1)">click</a>',
    '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">'
  ];
  for (const payload of cases) {
    const clean = sanitizeHtml(payload);
    assert.equal(/<script|<meta|<svg/i.test(clean), false, `Tag leaked for: ${payload} -> ${clean}`);
    assert.equal(/onerror|onload|vbscript:|javascript:|data:image\/svg/i.test(clean), false, `Handler/proto leaked for: ${payload} -> ${clean}`);
  }
});

test("sanitizeHtml preserves valid target=_BLANK rel hardening", () => {
  const clean = sanitizeHtml('<a href="https://example.com?a=1&b=2" target="_BLANK">go</a>');
  assert.equal(clean.includes('rel="noopener noreferrer"'), true);
  assert.equal(clean.includes("?a=1&amp;b=2"), true);
});

test("sanitizeHtml handles out-of-range numeric entities and void drop tags without crashing or swallowing body", () => {
  assert.doesNotThrow(() => sanitizeHtml('<a href="&#999999999;">x</a><a href="&#xdeadbeef;">y</a>'));
  const afterMeta = sanitizeHtml('<meta name="author" content="x"><p>Important article</p>');
  assert.equal(afterMeta.includes("Important article"), true);
  const afterInput = sanitizeHtml('<input type="text"><p>After input</p>');
  assert.equal(afterInput.includes("After input"), true);
});

test("sanitizeHtml preserves unquoted relative URLs while blocking slash-separated XSS", () => {
  const rel = sanitizeHtml('<a href=/docs/guide>Guide</a>');
  assert.equal(rel.includes('href="/docs/guide"'), true);
  assert.equal(rel.includes("Guide"), true);

  const slashBypass = sanitizeHtml('<img/src=x/onerror=alert(1)>');
  assert.equal(/onerror/i.test(slashBypass), false);

  const jsBypass = sanitizeHtml('<a href=javascript:alert(1)/onclick=alert(2)>x</a>');
  assert.equal(/javascript:|onclick/i.test(jsBypass), false);
});

test("sanitizeHtml DOMParser branch enforces tag, comment, attr, URL, img-src, and rel rules", () => {
  type MockAttr = { name: string; value: string };
  class MockNode {
    nodeType: number;
    parentNode: MockNode | null = null;
    childNodes: MockNode[] = [];
    constructor(nodeType: number) {
      this.nodeType = nodeType;
    }
    appendChild(child: MockNode) {
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.childNodes.indexOf(this);
      if (idx !== -1) this.parentNode.childNodes.splice(idx, 1);
      this.parentNode = null;
    }
    replaceWith(...nodes: MockNode[]) {
      if (!this.parentNode) return;
      const siblings = this.parentNode.childNodes;
      const idx = siblings.indexOf(this);
      if (idx === -1) return;
      for (const n of nodes) n.parentNode = this.parentNode;
      siblings.splice(idx, 1, ...nodes);
      this.parentNode = null;
    }
  }

  class MockText extends MockNode {
    text: string;
    constructor(text: string) {
      super(3);
      this.text = text;
    }
  }

  class MockComment extends MockNode {
    constructor() {
      super(8);
    }
  }

  class MockElement extends MockNode {
    tagName: string;
    attributes: MockAttr[] = [];
    constructor(tagName: string, attrs: Record<string, string> = {}) {
      super(1);
      this.tagName = tagName.toUpperCase();
      this.attributes = Object.entries(attrs).map(([name, value]) => ({ name, value }));
    }
    getAttribute(name: string) {
      return this.attributes.find(a => a.name.toLowerCase() === name.toLowerCase())?.value ?? null;
    }
    hasAttribute(name: string) {
      return this.getAttribute(name) !== null;
    }
    setAttribute(name: string, value: string) {
      const existing = this.attributes.find(a => a.name.toLowerCase() === name.toLowerCase());
      if (existing) existing.value = value;
      else this.attributes.push({ name, value });
    }
    removeAttribute(name: string) {
      this.attributes = this.attributes.filter(a => a.name.toLowerCase() !== name.toLowerCase());
    }
    toHtml(): string {
      const tag = this.tagName.toLowerCase();
      const attrStr = this.attributes.map(a => ` ${a.name}="${a.value}"`).join("");
      const inner = this.childNodes
        .map(c => (c instanceof MockElement ? c.toHtml() : c instanceof MockText ? c.text : ""))
        .join("");
      return tag === "img" ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>${inner}</${tag}>`;
    }
    get innerHTML() {
      return this.childNodes
        .map(c => (c instanceof MockElement ? c.toHtml() : c instanceof MockText ? c.text : ""))
        .join("");
    }
  }

  const origDOMParser = (globalThis as any).DOMParser;
  (globalThis as any).DOMParser = class {
    parseFromString() {
      const body = new MockElement("body");
      body.appendChild(new MockComment());
      const script = new MockElement("script");
      script.appendChild(new MockText("alert(1)"));
      body.appendChild(script);
      const custom = new MockElement("custom-wrap");
      const safeP = new MockElement("p", { onclick: "evil()", class: "note" });
      safeP.appendChild(new MockText("kept text"));
      custom.appendChild(safeP);
      body.appendChild(custom);
      const badLink = new MockElement("a", { href: "javascript:alert(2)", target: "_blank" });
      badLink.appendChild(new MockText("link"));
      body.appendChild(badLink);
      body.appendChild(new MockElement("img", { alt: "no-src" }));
      const goodImg = new MockElement("img", { src: "https://example.com/ok.png", alt: "ok", onerror: "x" });
      body.appendChild(goodImg);
      return { body };
    }
  };

  try {
    const out = sanitizeHtml("<ignored-because-mocked>");
    assert.equal(out.includes("script"), false);
    assert.equal(out.includes("alert(1)"), false);
    assert.equal(out.includes("custom-wrap"), false);
    assert.equal(out.includes("onclick"), false);
    assert.equal(out.includes("kept text"), true);
    assert.equal(out.includes("javascript:"), false);
    assert.equal(out.includes('rel="noopener noreferrer"'), true);
    assert.equal(out.includes("no-src"), false);
    assert.equal(out.includes('src="https://example.com/ok.png"'), true);
    assert.equal(out.includes("onerror"), false);
  } finally {
    if (origDOMParser === undefined) {
      delete (globalThis as any).DOMParser;
    } else {
      (globalThis as any).DOMParser = origDOMParser;
    }
  }
});
