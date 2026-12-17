const { GoogleAuth } = require("google-auth-library");

let auth;

module.exports = async function wishes(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ saved: false });
  }
  if (req.method === "POST" && !/^application\/json(?:;|$)/i.test(req.headers["content-type"])) {
    return res.status(415).json({ saved: false });
  }
  const body = req.body;
  const name = typeof body?.name === "string" && body.name.trim();
  const message = typeof body?.message === "string" && body.message.trim();
  if (req.method === "POST" && (!name || !message || name.length > 100 || message.length > 2000)) {
    return res.status(400).json({ saved: false });
  }

  const { WISHES_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_JSON } = process.env;
  if (!WISHES_SHEET_ID || !GOOGLE_SERVICE_ACCOUNT_JSON) {
    return res.status(503).json({ saved: false });
  }
  try {
    auth ??= new GoogleAuth({
      credentials: JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    const id = encodeURIComponent(WISHES_SHEET_ID);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/Wishes!A:D`;
    if (req.method === "GET") {
      const { data } = await auth.request({
        url,
        method: "GET",
        params: { valueRenderOption: "UNFORMATTED_VALUE" },
        timeout: 10000,
      });
      const [headers, ...rows] = data.values || [];
      if (headers?.[1] !== "Guest name" || headers[2] !== "Wish" || headers[3] !== "Approved") {
        return res.status(502).json({ wishes: [] });
      }
      const wishes = rows
        .filter(([, guest, wish, approved]) =>
          approved === true && typeof guest === "string" && typeof wish === "string")
        .reverse()
        .map(([, name, message]) => ({ name, message }));
      return res.status(200).json({ wishes });
    }
    const { data } = await auth.request({
      url: url + ":append",
      method: "POST",
      params: { valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" },
      data: { values: [[new Date().toISOString(), name, message, false]] },
      retry: false,
      timeout: 10000,
    });
    if (data.updates?.updatedRows === 1) {
      return res.status(201).json({ saved: true });
    }
  } catch (error) {
    // Google request objects can contain credentials and guest messages.
    console.error("Wishes request failed", error.response?.status ?? "unavailable");
  }
  return res.status(502).json({ saved: false });
};
