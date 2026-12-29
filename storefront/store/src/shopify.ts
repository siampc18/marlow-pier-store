export type Variant = { id: string; title: string; price: number; was?: number; available: boolean; quantityAvailable: number };
export type Product = { id: string; handle: string; title: string; description: string; specs: string[]; images: string[];
  variants: Variant[]; categories: string[]; tags: string[]; created: string; currency: string; hue: number };
export type Country = "MY" | "US" | "GB";
export type ShippingAddress = { address1: string; address2?: string; city: string; provinceCode: string; zip: string };
export type DeliveryOption = { handle: string; title: string; code: string | null; description: string | null; deliveryMethodType: string; estimatedCost: { amount: string; currencyCode: string } };
export type DeliveryGroup = { id: string; groupType: string; deliveryOptions: DeliveryOption[]; selectedDeliveryOption: DeliveryOption | null };
export type CartQuote = { cartId: string; checkoutUrl: string; country: Country; groups: DeliveryGroup[]; subtotal: { amount: string; currencyCode: string }; total: { amount: string; currencyCode: string }; lines: { merchandiseId: string; quantity: number; amount: { amount: string; currencyCode: string }; total: { amount: string; currencyCode: string } }[]; warnings: string[] };
const domain = (import.meta.env.VITE_SHOPIFY_DOMAIN as string | undefined)?.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
const token = import.meta.env.VITE_SHOPIFY_PUBLIC_TOKEN as string | undefined; // PUBLIC token only
export const live = Boolean(domain && token);
export const shopAccountUrl = domain ? `https://${domain}/account` : null;

async function gql(query: string, variables: object) {
  const r = await fetch(`https://${domain}/api/2026-10/graphql.json`, { method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token! },
    body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors.map((e: { message: string }) => e.message).join(" "));
  if (!r.ok) throw new Error(j.message ?? `Shopify returned ${r.status}`);
  return j.data;
}

const PRODUCT_FIELDS = `id handle title description tags createdAt
 specs: metafield(namespace:"custom",key:"specifications"){value}
 images(first:8){nodes{url}} collections(first:10){nodes{handle}}
 variants(first:100){nodes{id title availableForSale quantityAvailable price{amount currencyCode} compareAtPrice{amount}}}`;

// Keep catalogue amounts in the shop's base currency (USD). Fetch destination
// availability separately in the selected market context.
const QUERY = `query($after:String){
 products(first:50,after:$after){ pageInfo{hasNextPage endCursor} nodes{${PRODUCT_FIELDS}}}}`;
const AVAILABILITY_QUERY = `query($after:String,$country:CountryCode) @inContext(country:$country){products(first:50,after:$after){pageInfo{hasNextPage endCursor} nodes{id variants(first:100){nodes{id availableForSale quantityAvailable}}}}}`;

const COLLECTION_QUERY = `query($handle:String!){
 collection(handle:$handle){products(first:50){nodes{${PRODUCT_FIELDS}}}}}`;
const COLLECTION_AVAILABILITY_QUERY = `query($handle:String!,$country:CountryCode) @inContext(country:$country){collection(handle:$handle){products(first:50){nodes{id variants(first:100){nodes{id availableForSale quantityAvailable}}}}}}`;

function mapProduct(p: any): Product {
  return { ...p, created: p.createdAt, hue: 180,
    specs: p.specs?.value.split("\n").filter(Boolean) ?? [],
    images: p.images.nodes.map((n: any) => n.url), categories: p.collections.nodes.map((n: any) => n.handle),
    currency: p.variants.nodes[0]?.price.currencyCode ?? "USD",
    variants: p.variants.nodes.map((v: any) => ({ id: v.id, title: v.title, available: v.availableForSale, quantityAvailable: v.quantityAvailable,
      price: +v.price.amount, was: v.compareAtPrice ? +v.compareAtPrice.amount : undefined })) };
}

export async function loadProducts(country: Country): Promise<Product[]> {
  if (!live) return [];
  const [catalogue, availability] = await Promise.all([
    allProducts(QUERY, {}), allProducts(AVAILABILITY_QUERY, { country }),
  ]);
  return mergeAvailability(catalogue, availability);
}

export async function loadCollection(handle: string, country: Country): Promise<Product[]> {
  if (!live) return [];
  const [base, market]: any[] = await Promise.all([
    gql(COLLECTION_QUERY, { handle }), gql(COLLECTION_AVAILABILITY_QUERY, { handle, country }),
  ]);
  return mergeAvailability(base.collection?.products.nodes ?? [], market.collection?.products.nodes ?? []);
}

async function allProducts(query: string, variables: Record<string, unknown>): Promise<any[]> {
  const out: any[] = []; let after: string | null = null;
  do {
    const { products }: any = await gql(query, { ...variables, after });
    out.push(...products.nodes); after = products.pageInfo.hasNextPage ? products.pageInfo.endCursor : null;
  } while (after);
  return out;
}

function mergeAvailability(catalogue: any[], market: any[]): Product[] {
  const byProduct = new Map(market.map(p => [p.id, new Map(p.variants.nodes.map((v: any) => [v.id, v]))]));
  return catalogue.map(raw => {
    const product = mapProduct(raw), variants = byProduct.get(raw.id);
    if (!variants) return product;
    return { ...product, variants: product.variants.map(v => {
      const stock: any = variants.get(v.id);
      return stock ? { ...v, available: stock.availableForSale, quantityAvailable: stock.quantityAvailable ?? v.quantityAvailable } : v;
    }) };
  });
}

function checkPayload(payload: any, label: string) {
  if (payload?.userErrors?.length) throw new Error(`${label}: ${payload.userErrors.map((e: { message: string }) => e.message).join(" ")}`);
  if (!payload?.cart) throw new Error(`${label}: Shopify did not return a cart.`);
  return payload.cart;
}

/** Creates the Shopify checkout cart using the currently selected destination. */
export async function createCheckoutCart(lines: { id: string; qty: number }[], country: Country): Promise<string> {
  if (!live) throw new Error("Shopify is not connected, so checkout cannot start.");
  const result: any = await gql(`mutation($input:CartInput!){cartCreate(input:$input){cart{id checkoutUrl buyerIdentity{countryCode} lines(first:250){nodes{quantity merchandise{... on ProductVariant{id}}}}}userErrors{message}warnings{message}}}`,
    { input: { lines: lines.map(line => ({ merchandiseId: line.id, quantity: line.qty })), buyerIdentity: { countryCode: country } } });
  const cart = checkPayload(result.cartCreate, "Checkout cart creation failed");
  if (cart.buyerIdentity?.countryCode !== country) throw new Error("Shopify did not retain the selected delivery country on the cart.");
  const returned = cart.lines.nodes.map((line: any) => ({ id: line.merchandise.id, quantity: line.quantity }));
  if (returned.length !== lines.length || lines.some(line => !returned.some((item: any) => item.id === line.id && item.quantity === line.qty))) {
    const warning = result.cartCreate.warnings.map((item: { message: string }) => item.message).find((message: string) => /sold out|unavailable|inventory/i.test(message));
    throw new Error(warning ? `Shopify could not add the selected item: ${warning}` : "Shopify returned cart lines that do not match the selected variants and quantities.");
  }
  if (!cart.checkoutUrl) throw new Error("Shopify did not return a checkout link.");
  return cart.checkoutUrl;
}

const CART_COST_FIELDS = `cost{subtotalAmount{amount currencyCode} totalAmount{amount currencyCode}}`;
const DELIVERY_FIELDS = `id groupType deliveryOptions{handle title code description deliveryMethodType estimatedCost{amount currencyCode}} selectedDeliveryOption{handle title code description deliveryMethodType estimatedCost{amount currencyCode}}`;
const CART_RATE_QUERY = `query($cartId:ID!){cart(id:$cartId){id checkoutUrl buyerIdentity{countryCode} ${CART_COST_FIELDS} lines(first:250){nodes{quantity merchandise{... on ProductVariant{id}} cost{amountPerQuantity{amount currencyCode} totalAmount{amount currencyCode}}}} ... DeliveryGroups @defer(label:"carrier-rates")}} fragment DeliveryGroups on Cart{deliveryGroups(first:20,withCarrierRates:true){nodes{${DELIVERY_FIELDS}}}}`;
const SELECT_RATE_MUTATION = `mutation($cartId:ID!,$selectedDeliveryOptions:[CartSelectedDeliveryOptionInput!]!){cartSelectedDeliveryOptionsUpdate(cartId:$cartId,selectedDeliveryOptions:$selectedDeliveryOptions){cart{id checkoutUrl buyerIdentity{countryCode} ${CART_COST_FIELDS} lines(first:250){nodes{quantity merchandise{... on ProductVariant{id}} cost{amountPerQuantity{amount currencyCode} totalAmount{amount currencyCode}}}} deliveryGroups(first:20){nodes{${DELIVERY_FIELDS}}}} userErrors{message} warnings{message}}}`;

async function gqlDeferred(query: string, variables: object): Promise<any> {
  const response = await fetch(`https://${domain}/api/2026-10/graphql.json`, { method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "multipart/mixed; deferSpec=20220824, application/json", "X-Shopify-Storefront-Access-Token": token! },
    body: JSON.stringify({ query, variables }) });
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) throw new Error(`Shopify returned ${response.status} while calculating delivery rates.`);
  if (!contentType.includes("multipart/mixed")) {
    const result = await response.json();
    if (result.errors?.length) throw new Error(result.errors.map((e: { message: string }) => e.message).join(" "));
    return result.data;
  }
  const boundary = contentType.match(/boundary="?([^";]+)"?/i)?.[1];
  if (!boundary) throw new Error("Shopify returned an unreadable delivery-rate response.");
  const body = await response.text(), data: any = {};
  const merge = (target: any, path: (string | number)[], patch: any) => {
    let node = target;
    for (const key of path) { node[key] ??= typeof key === "number" ? [] : {}; node = node[key]; }
    if (Array.isArray(patch)) node.push(...patch); else Object.assign(node, patch);
  };
  for (const part of body.split(`--${boundary}`).slice(1)) {
    const trimmed = part.trim(); if (!trimmed || trimmed === "--" || trimmed.startsWith("--")) continue;
    const separator = trimmed.indexOf("\r\n\r\n") >= 0 ? trimmed.indexOf("\r\n\r\n") + 4 : trimmed.indexOf("\n\n") + 2;
    if (separator < 2) continue;
    const payload = JSON.parse(trimmed.slice(separator));
    if (payload.errors?.length) throw new Error(payload.errors.map((e: { message: string }) => e.message).join(" "));
    if (payload.data) merge(data, [], payload.data);
    for (const patch of payload.incremental ?? []) if (patch.data) merge(data, patch.path ?? [], patch.data);
  }
  return data;
}

function mapQuote(cart: any, country: Country, warnings: string[] = []): CartQuote {
  if (cart.buyerIdentity?.countryCode !== country) throw new Error("Shopify returned a cart for a different delivery country.");
  return { cartId: cart.id, checkoutUrl: cart.checkoutUrl, country,
    groups: cart.deliveryGroups?.nodes ?? [], subtotal: cart.cost.subtotalAmount, total: cart.cost.totalAmount,
    lines: cart.lines.nodes.map((line: any) => ({ merchandiseId: line.merchandise.id, quantity: line.quantity, amount: line.cost.amountPerQuantity, total: line.cost.totalAmount })),
    warnings };
}

/** Creates a country-aware Shopify cart, requests real delivery options, and selects each group's first shipping option. */
export async function createShippingQuote(lines: { id: string; qty: number }[], country: Country, address: ShippingAddress): Promise<CartQuote> {
  if (!live) throw new Error("Shopify is not connected, so shipping rates cannot be calculated.");
  const created: any = await gql(`mutation($input:CartInput!){cartCreate(input:$input){cart{id checkoutUrl buyerIdentity{countryCode} lines(first:250){nodes{quantity merchandise{... on ProductVariant{id}}}}} userErrors{message} warnings{message}}}`,
    { input: { lines: lines.map(l => ({ merchandiseId: l.id, quantity: l.qty })), buyerIdentity: { countryCode: country } } });
  const createdCart = checkPayload(created.cartCreate, "Cart creation failed");
  if (createdCart.buyerIdentity?.countryCode !== country) throw new Error("Shopify did not retain the selected delivery country on the cart.");
  const returned = createdCart.lines.nodes.map((line: any) => ({ id: line.merchandise.id, quantity: line.quantity }));
  if (returned.length !== lines.length || lines.some(line => !returned.some((item: any) => item.id === line.id && item.quantity === line.qty))) {
    const warning = created.cartCreate.warnings.map((item: { message: string }) => item.message).find((message: string) => /sold out|unavailable|inventory/i.test(message));
    throw new Error(warning ? `Shopify could not add the selected item: ${warning}` : "Shopify returned cart lines that do not match the selected variants and quantities.");
  }

  const addressResult: any = await gql(`mutation($cartId:ID!,$addresses:[CartSelectableAddressInput!]!){cartDeliveryAddressesAdd(cartId:$cartId,addresses:$addresses){cart{id} userErrors{message} warnings{message}}}`,
    { cartId: createdCart.id, addresses: [{ address: { deliveryAddress: { address1: address.address1, address2: address.address2 || null, city: address.city, provinceCode: address.provinceCode, zip: address.zip, countryCode: country } }, selected: true, oneTimeUse: true }] });
  checkPayload(addressResult.cartDeliveryAddressesAdd, "Adding the delivery address failed");

  const ratesData = await gqlDeferred(CART_RATE_QUERY, { cartId: createdCart.id });
  const rateCart = ratesData.cart;
  if (!rateCart) throw new Error("Shopify did not return delivery options for this cart.");
  const groups: DeliveryGroup[] = rateCart.deliveryGroups?.nodes ?? [];
  const selections = groups.flatMap(group => {
    const selected = group.selectedDeliveryOption?.deliveryMethodType === "SHIPPING" ? group.selectedDeliveryOption : group.deliveryOptions.find(option => option.deliveryMethodType === "SHIPPING");
    return selected ? [{ deliveryGroupId: group.id, deliveryOptionHandle: selected.handle }] : [];
  });
  const warnings = [...created.cartCreate.warnings, ...addressResult.cartDeliveryAddressesAdd.warnings];
  if (!selections.length) return mapQuote(rateCart, country, warnings.map((w: { message: string }) => w.message));
  const updated: any = await gql(SELECT_RATE_MUTATION, { cartId: createdCart.id, selectedDeliveryOptions: selections });
  const selectedCart = checkPayload(updated.cartSelectedDeliveryOptionsUpdate, "Selecting the Shopify delivery rate failed");
  return mapQuote(selectedCart, country, [...warnings, ...updated.cartSelectedDeliveryOptionsUpdate.warnings].map((w: { message: string }) => w.message));
}

/** Re-selects real Shopify delivery options and returns Shopify's updated cart totals. */
export async function selectShippingOptions(cartId: string, selections: { deliveryGroupId: string; deliveryOptionHandle: string }[]): Promise<Pick<CartQuote, "checkoutUrl" | "groups" | "subtotal" | "total">> {
  const result: any = await gql(SELECT_RATE_MUTATION, { cartId, selectedDeliveryOptions: selections });
  const cart = checkPayload(result.cartSelectedDeliveryOptionsUpdate, "Updating the Shopify delivery rate failed");
  return { checkoutUrl: cart.checkoutUrl, groups: cart.deliveryGroups.nodes, subtotal: cart.cost.subtotalAmount, total: cart.cost.totalAmount };
}
