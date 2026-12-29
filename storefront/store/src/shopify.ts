export type Variant = { id: string; title: string; price: number; was?: number; available: boolean; quantityAvailable: number };
export type Product = { id: string; handle: string; title: string; description: string; specs: string[]; images: string[];
  variants: Variant[]; categories: string[]; tags: string[]; created: string; currency: string; hue: number };
export type Country = "MY" | "US" | "GB";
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

const QUERY = `query($after:String,$country:CountryCode) @inContext(country:$country){
 products(first:50,after:$after){ pageInfo{hasNextPage endCursor} nodes{${PRODUCT_FIELDS}}}}`;

const COLLECTION_QUERY = `query($handle:String!,$country:CountryCode) @inContext(country:$country){
 collection(handle:$handle){products(first:50){nodes{${PRODUCT_FIELDS}}}}}`;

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
  const out: Product[] = [];
  let after: string | null = null;
  do {
    const { products }: any = await gql(QUERY, { after, country });
    for (const p of products.nodes) out.push(mapProduct(p));
    after = products.pageInfo.hasNextPage ? products.pageInfo.endCursor : null;
  } while (after);
  return out;
}

export async function loadCollection(handle: string, country: Country): Promise<Product[]> {
  if (!live) return [];
  const { collection }: any = await gql(COLLECTION_QUERY, { handle, country });
  return collection?.products.nodes.map(mapProduct) ?? [];
}

/** Creates a Shopify cart and returns Shopify's hosted checkout URL. */
export async function checkoutUrl(lines: { id: string; qty: number }[], country: Country): Promise<string> {
  const { cartCreate } = await gql(`mutation($input:CartInput!){cartCreate(input:$input){cart{checkoutUrl} userErrors{message}}}`,
    { input: { lines: lines.map(l => ({ merchandiseId: l.id, quantity: l.qty })), buyerIdentity: { countryCode: country } } });
  if (cartCreate.userErrors.length) throw new Error(cartCreate.userErrors.map((e: { message: string }) => e.message).join(" "));
  if (!cartCreate.cart?.checkoutUrl) throw new Error("Shopify did not return a checkout URL.");
  return cartCreate.cart.checkoutUrl;
}
