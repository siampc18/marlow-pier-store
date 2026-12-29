interface Env {
  SHOPIFY_ADMIN_API_ACCESS_TOKEN?: string;
  SHOPIFY_SHOP_DOMAIN?: string;
}

type GraphQLResult<T> = { data?: T; errors?: Array<{ message: string }> };

async function adminRequest<T>(env: Env, query: string, variables: Record<string, unknown>) {
  if (!env.SHOPIFY_ADMIN_API_ACCESS_TOKEN || !env.SHOPIFY_SHOP_DOMAIN) {
    throw new Error("Newsletter signup is not configured yet.");
  }
  const domain = env.SHOPIFY_SHOP_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const response = await fetch(`https://${domain}/admin/api/2026-10/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": env.SHOPIFY_ADMIN_API_ACCESS_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });
  const responseText = await response.text();
  let result: GraphQLResult<T>;
  try { result = responseText ? JSON.parse(responseText) as GraphQLResult<T> : {}; }
  catch { throw new Error("Shopify returned an unreadable response. Check the newsletter API configuration."); }
  if (!response.ok || result.errors?.length) throw new Error(result.errors?.[0]?.message || "Shopify could not save your subscription.");
  return result.data;
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  let email = "";
  try { email = String((await request.json() as { email?: unknown }).email ?? "").trim(); }
  catch { return Response.json({ error: "Enter a valid email address." }, { status: 400 }); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const consent = { marketingState: "SUBSCRIBED", marketingOptInLevel: "SINGLE_OPT_IN", consentUpdatedAt: new Date().toISOString() };
  try {
    const escapedEmail = email.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    const lookup = await adminRequest<{ customers: { nodes: Array<{ id: string }> } }>(env,
      "query FindCustomer($query: String!) { customers(first: 1, query: $query) { nodes { id } } }",
      { query: `email:\"${escapedEmail}\"` });
    const customerId = lookup?.customers.nodes[0]?.id;
    if (customerId) {
      const update = await adminRequest<{ customerEmailMarketingConsentUpdate: { userErrors: Array<{ message: string }> } }>(env,
        "mutation Consent($customerId: ID!, $emailMarketingConsent: CustomerEmailMarketingConsentInput!) { customerEmailMarketingConsentUpdate(customerId: $customerId, emailMarketingConsent: $emailMarketingConsent) { userErrors { message } } }",
        { customerId, emailMarketingConsent: consent });
      const errors = update?.customerEmailMarketingConsentUpdate.userErrors ?? [];
      if (errors.length) throw new Error(errors[0].message);
    } else {
      const create = await adminRequest<{ customerCreate: { userErrors: Array<{ message: string }> } }>(env,
        "mutation Subscribe($input: CustomerInput!) { customerCreate(input: $input) { userErrors { message } } }",
        { input: { email, emailMarketingConsent: consent } });
      const errors = create?.customerCreate.userErrors ?? [];
      if (errors.length) throw new Error(errors[0].message);
    }
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Subscription could not be completed." }, { status: 502 });
  }
};
