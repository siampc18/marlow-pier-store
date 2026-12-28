import { CATEGORIES } from "./config";
export type Variant = { id: string; title: string; price: number; was?: number; available: boolean };
export type Product = { id: string; handle: string; title: string; description: string; specs: string[]; images: string[];
  variants: Variant[]; categories: string[]; tags: string[]; created: string; currency: string; hue: number };
export type Country = "US" | "GB";
const domain = import.meta.env.VITE_SHOPIFY_DOMAIN as string | undefined;
const token = import.meta.env.VITE_SHOPIFY_PUBLIC_TOKEN as string | undefined; // PUBLIC token only
export const live = Boolean(domain && token);

async function gql(query: string, variables: object) {
  const r = await fetch(`https://${domain}/api/2026-10/graphql.json`, { method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token! },
    body: JSON.stringify({ query, variables }) });
  if (!r.ok) throw new Error(`Shopify returned ${r.status}`);
  const j = await r.json();
  if (j.errors) throw new Error(j.errors[0].message);
  return j.data;
}

const QUERY = `query($after:String,$country:CountryCode) @inContext(country:$country){
 products(first:50,after:$after){ pageInfo{hasNextPage endCursor} nodes{
  id handle title description tags createdAt
  specs: metafield(namespace:"custom",key:"specifications"){value}
  images(first:8){nodes{url}} collections(first:10){nodes{handle}}
  variants(first:100){nodes{id title availableForSale price{amount currencyCode} compareAtPrice{amount}}}}}}`;

const samples = (c: Country): Product[] => CATEGORIES.flatMap((cat, i) => cat.items.map((title, j) => {
  const price = 12 + i * 3 + j * 7;
  return { id: `${i}-${j}`, handle: title.toLowerCase().replace(/ /g, "-"), title,
    description: "Sample listing. Replace with your supplier-verified description in Shopify.",
    specs: ["Material: to be confirmed", "Dimensions: to be confirmed"], images: [], categories: [cat.slug],
    tags: [j ? "trending" : "best-seller"], created: `2026-${String(i + 1).padStart(2, "0")}-0${j + 1}`,
    currency: c === "US" ? "USD" : "GBP", hue: cat.hue,
    variants: ["Sand", "Charcoal"].map((t, k) => ({ id: `s-${i}-${j}-${k}`, title: t, price, available: !(j && k) })) };
}));

export async function loadProducts(country: Country): Promise<Product[]> {
  if (!live) return samples(country);
  const out: Product[] = [];
  let after: string | null = null;
  do {
    const { products }: any = await gql(QUERY, { after, country });
    for (const p of products.nodes) out.push({ ...p, created: p.createdAt, hue: 180,
      specs: p.specs?.value.split("\n").filter(Boolean) ?? [],
      images: p.images.nodes.map((n: any) => n.url), categories: p.collections.nodes.map((n: any) => n.handle),
      currency: p.variants.nodes[0]?.price.currencyCode ?? "USD",
      variants: p.variants.nodes.map((v: any) => ({ id: v.id, title: v.title, available: v.availableForSale,
        price: +v.price.amount, was: v.compareAtPrice ? +v.compareAtPrice.amount : undefined })) });
    after = products.pageInfo.hasNextPage ? products.pageInfo.endCursor : null;
  } while (after);
  return out;
}

/** Creates a Shopify cart and returns Shopify's hosted checkout URL. */
export async function checkoutUrl(lines: { id: string; qty: number }[], country: Country): Promise<string> {
  const { cartCreate } = await gql(`mutation($input:CartInput!){cartCreate(input:$input){cart{checkoutUrl} userErrors{message}}}`,
    { input: { lines: lines.map(l => ({ merchandiseId: l.id, quantity: l.qty })), buyerIdentity: { countryCode: country } } });
  if (cartCreate.userErrors.length || !cartCreate.cart) throw new Error(cartCreate.userErrors[0]?.message ?? "No cart returned");
  return cartCreate.cart.checkoutUrl;
}
