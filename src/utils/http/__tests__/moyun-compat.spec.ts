import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AxiosHeaders } from "axios";
import {
  ERROR_CODE_MAP,
  USER_FRIENDLY_MESSAGES,
  isRetryableError,
  shouldClearAuth
} from "../errorCodes.ts";
import {
  normalizeBaseUrl,
  normalizeMoyunHttpError,
  stripFormDataContentType
} from "../moyunCompat.ts";

describe("MOYUN admin HTTP compatibility", () => {
  it("maps 4029/4040/4090/4100 without colliding with 4004 AUTH_TOKEN_EXPIRED", () => {
    assert.equal(ERROR_CODE_MAP[4029], "RATE_LIMITED");
    assert.equal(ERROR_CODE_MAP[4040], "CONTENT_NOT_FOUND");
    assert.equal(ERROR_CODE_MAP[4090], "CONFLICT");
    assert.equal(ERROR_CODE_MAP[4100], "CONTENT_UNPUBLISHED");
    assert.equal(ERROR_CODE_MAP[4004], "AUTH_TOKEN_EXPIRED");

    assert.ok(USER_FRIENDLY_MESSAGES.RATE_LIMITED);
    assert.ok(USER_FRIENDLY_MESSAGES.CONFLICT);
    assert.ok(USER_FRIENDLY_MESSAGES.CONTENT_UNPUBLISHED);

    for (const code of [4029, 4040, 4090, 4100]) {
      const errorCode = ERROR_CODE_MAP[code];
      assert.equal(shouldClearAuth(errorCode), false, `${errorCode} must not clear auth`);
      assert.equal(isRetryableError(errorCode), false, `${errorCode} must not auto-retry`);
    }
    assert.equal(shouldClearAuth("AUTH_TOKEN_EXPIRED"), true);
  });

  it("normalizes baseURL and strips Content-Type for FormData", () => {
    assert.equal(normalizeBaseUrl("https://api.lipeaks.cloud/api/v1///"), "https://api.lipeaks.cloud/api/v1");
    assert.equal(normalizeBaseUrl("http://localhost:8000/api/v1"), "http://localhost:8000/api/v1");

    const form = new FormData();
    form.append("kind", "hans-a4");
    const cfg: { data?: unknown; headers?: Record<string, any> } = {
      data: form,
      headers: { "Content-Type": "application/json", "content-type": "application/json", Accept: "*/*" }
    };
    stripFormDataContentType(cfg);
    assert.equal("Content-Type" in cfg.headers!, false);
    assert.equal("content-type" in cfg.headers!, false);
    assert.equal(cfg.headers!.Accept, "*/*");

    const axiosHeaders = new AxiosHeaders({
      "Content-type": "application/json",
      Accept: "*/*"
    });
    const axiosCfg: { data?: unknown; headers?: Record<string, any> } = {
      data: form,
      headers: axiosHeaders
    };
    stripFormDataContentType(axiosCfg);
    assert.equal(axiosHeaders.has("Content-Type"), false);
    assert.equal(axiosHeaders.get("Accept"), "*/*");

    const jsonCfg: { data?: unknown; headers?: Record<string, any> } = {
      data: { title: "ok" },
      headers: { "Content-Type": "application/json" }
    };
    stripFormDataContentType(jsonCfg);
    assert.equal(jsonCfg.headers!["Content-Type"], "application/json");
  });

  it("normalizes HTTP 404/409/410/429 without mapping 404 to 4004", () => {
    const r404Collision = normalizeMoyunHttpError(404, { code: 4004, message: "missing" });
    assert.equal(r404Collision?.code, 4040);
    assert.equal(r404Collision?.error_code, "CONTENT_NOT_FOUND");

    const r404Custom = normalizeMoyunHttpError(404, { code: 4040, error_code: "RECORD_NOT_FOUND", message: "nope", data: { id: "1" } });
    assert.equal(r404Custom?.code, 4040);
    assert.equal(r404Custom?.error_code, "RECORD_NOT_FOUND");
    assert.deepEqual(r404Custom?.data, { id: "1" });

    const r409 = normalizeMoyunHttpError(409, { message: "Only drafts can be deleted" });
    assert.equal(r409?.code, 4090);
    assert.equal(r409?.error_code, "CONFLICT");

    const r410 = normalizeMoyunHttpError(410, { data: { alternatives: [{ title: "Poems", href: "/poetry/" }] } });
    assert.equal(r410?.code, 4100);
    assert.equal(r410?.error_code, "CONTENT_UNPUBLISHED");
    assert.deepEqual(r410?.data, { alternatives: [{ title: "Poems", href: "/poetry/" }] });

    const r429 = normalizeMoyunHttpError(429, {});
    assert.equal(r429?.code, 4029);
    assert.equal(r429?.error_code, "RATE_LIMITED");

    assert.equal(normalizeMoyunHttpError(500, {}), null);
  });
});
