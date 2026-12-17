const test = require("node:test");
const assert = require("node:assert/strict");
const { GoogleAuth } = require("google-auth-library");
const handler = require("../api/wishes");

async function send(body, method = "POST") {
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(payload) { return [this.code, payload.saved]; },
  };
  return handler({ method, headers: { "content-type": "application/json" }, body }, res);
}

test("rejects unsupported requests and missing configuration", async () => {
  delete process.env.WISHES_SHEET_ID;
  assert.deepEqual(await send({}, "DELETE"), [405, false]);
  for (const name of [" ", null, 12, "a".repeat(101)]) {
    assert.deepEqual(await send({ name, message: "Hi" }), [400, false]);
  }
  assert.deepEqual(await send({ name: "A", message: "Hi" }), [503, false]);
});

test("requires one confirmed raw row", async (t) => {
  process.env.WISHES_SHEET_ID = "sample";
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = "{}";
  const request = t.mock.method(GoogleAuth.prototype, "request", async () =>
    ({ data: { updates: { updatedRows: 1 } } }));
  const body = { name: " Ana ", message: "=1+1", approved: true };
  assert.deepEqual(await send(body), [201, true]);
  const [options] = request.mock.calls[0].arguments;
  assert.equal(options.params.valueInputOption, "RAW");
  assert.match(options.url, /sample\/values\/Wishes!A:D:append$/);
  assert.deepEqual(options.data.values[0].slice(1), ["Ana", "=1+1", false]);
  request.mock.mockImplementation(async () => ({ data: {} }));
  assert.deepEqual(await send(body), [502, false]);
});

test("form preserves failed submissions and ignores duplicate clicks", async () => {
  const source = require("node:fs").readFileSync("script.js", "utf8");
  const button = {}, wishSuccess = {}, wishName = { value: "Ana" };
  const wishMessage = { value: "Cheers" };
  let submit, calls = 0, resets = 0;
  const context = {
    wishName, wishMessage, wishSuccess, AbortSignal,
    wishForm: {
      querySelector: () => button,
      addEventListener: (_, fn) => { submit = () => fn({ preventDefault() {} }); },
      reset: () => resets++,
    },
    fetch: async () => ({ ok: ++calls > 1, json: async () => ({ saved: true }) }),
  };
  require("node:vm").runInNewContext(source.slice(source.indexOf("if (wishForm)"),
    source.indexOf("// Background Wedding Song")), context);
  await Promise.all([submit(), submit()]);
  assert.deepEqual([calls, resets], [1, 0]);
  await submit();
  assert.deepEqual([calls, resets], [2, 1]);
  assert.match(wishSuccess.textContent, /once approved/);
});

test("only checked wishes are public, newest first, with no private fields", async (t) => {
  process.env.WISHES_SHEET_ID = "sample";
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = "{}";
  const rows = [
    ["Received (UTC)", "Guest name", "Wish", "Approved"],
    ["date", "A", "First", true, "private"],
    ["date", "B", "Pending", false],
    ["date", "C", "Old"],
    ["date", "D", "Text", "TRUE"],
    ["date", "E", "Latest", true],
  ];
  t.mock.method(GoogleAuth.prototype, "request", async ({ params }) => {
    assert.equal(params.valueRenderOption, "UNFORMATTED_VALUE");
    return { data: { values: rows } };
  });
  async function read() {
    return handler({ method: "GET" }, {
      setHeader() {},
      status(code) { this.code = code; return this; },
      json(data) { return [this.code, data]; },
    });
  }
  assert.deepEqual(await read(), [200, { wishes: [
    { name: "E", message: "Latest" }, { name: "A", message: "First" },
  ] }]);
  rows[1][3] = rows[5][3] = false;
  assert.deepEqual(await read(), [200, { wishes: [] }]);
  rows[0][3] = "Other";
  assert.deepEqual(await read(), [502, { wishes: [] }]);
});
