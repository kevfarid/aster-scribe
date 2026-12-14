/**
 * Lists the Corti guided-document templates available in English. /ambient
 * shows the same list as a picker; set CORTI_TEMPLATE_ID to pre-select one.
 *
 *   node --env-file=.env scripts/corti-templates.mjs
 */
const env = process.env.CORTI_ENVIRONMENT || "us";
const tenant = process.env.CORTI_TENANT;
const clientId = process.env.CORTI_CLIENT_ID;
const clientSecret = process.env.CORTI_CLIENT_SECRET;

if (!tenant || !clientId || !clientSecret) {
  console.error("Set CORTI_TENANT, CORTI_CLIENT_ID and CORTI_CLIENT_SECRET in .env first.");
  process.exit(1);
}

const tokenRes = await fetch(`https://auth.${env}.corti.app/realms/${tenant}/protocol/openid-connect/token`, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
    scope: "openid",
  }),
});
const token = await tokenRes.json();
if (!tokenRes.ok || !token.access_token) {
  console.error("Auth failed:", token.error_description ?? token.error ?? tokenRes.status);
  process.exit(1);
}

const res = await fetch(`https://api.${env}.corti.app/v2/documents/templates/?lang=en`, {
  headers: { Authorization: `Bearer ${token.access_token}`, "Tenant-Name": tenant },
});
const body = await res.text();
if (!res.ok) {
  console.error(`Template list failed (${res.status}):`, body);
  process.exit(1);
}

const templates = JSON.parse(body);
if (!templates.length) {
  console.log("No English templates. Create one in Corti Console (Templates → Build a template) and run this again.");
  process.exit(0);
}

console.log(`${templates.length} template(s):\n`);
for (const t of templates) {
  const specialties = (t.specialties ?? []).join(", ") || "—";
  console.log(`${t.id}\n  ${t.name}\n  specialties: ${specialties}  ·  source: ${t.source ?? "—"}\n`);
}
console.log("Set CORTI_TEMPLATE_ID in .env to pre-select one of these on /ambient.");
