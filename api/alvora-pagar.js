// Cria o pagamento da Alvora no Mercado Pago (Checkout Pro).
// A chave fica só na Vercel, na variável MP_ACCESS_TOKEN. Nunca coloque a chave neste arquivo.
const { taxa, precos } = require("./_alvora-precos.json");
const SITE = "https://boneca-de-cilios.vercel.app/alvora/";

module.exports = async (req, res) => {
  const chave = process.env.MP_ACCESS_TOKEN;
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ ativo: !!chave });
  if (req.method !== "POST") return res.status(405).json({ erro: "metodo" });
  if (!chave) return res.status(503).json({ erro: "desligado" });

  let b = req.body;
  try { if (typeof b === "string") b = JSON.parse(b); } catch { b = null; }
  const itens = Object.entries((b && b.itens) || {});
  const ok = /^LIMP[A-Z0-9]{5}$/.test((b && b.id) || "") && itens.length > 0 && itens.length <= 90 &&
    itens.every(([k, q]) => Object.hasOwn(precos, k) && Number.isInteger(q) && q > 0 && q <= 99);
  if (!ok) return res.status(400).json({ erro: "pedido" });

  // O preço vem sempre daqui, nunca do navegador do cliente.
  const items = itens.map(([k, q]) => ({ id: k, title: precos[k].n, quantity: q, unit_price: precos[k].v, currency_id: "BRL" }));
  items.push({ id: "entrega", title: "Taxa de entrega", quantity: 1, unit_price: taxa, currency_id: "BRL" });
  const volta = (s) => `${SITE}?pg=${s}&id=${b.id}`;
  try {
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      body: JSON.stringify({
        items, external_reference: b.id, statement_descriptor: "ALVORA",
        back_urls: { success: volta("ok"), pending: volta("pend"), failure: volta("erro") }, auto_return: "approved",
      }),
    });
    const d = await r.json();
    if (!r.ok || !d.init_point) { console.error("mercado pago", r.status, d && d.message); return res.status(502).json({ erro: "mercadopago" }); }
    return res.status(200).json({ url: d.init_point });
  } catch (e) { console.error("mercado pago", e.message); return res.status(502).json({ erro: "mercadopago" }); }
};
