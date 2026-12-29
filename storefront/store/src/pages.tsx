import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BRAND, CATEGORIES, EMAIL, WHATSAPP } from "./config";
import { money, useStore } from "./store";
import { checkoutUrl, live, type Product } from "./shopify";
import { Grid, Photo, ShippingEstimate } from "./ui";

const useTitle = (t: string) => useEffect(() => { document.title = `${t} | ${BRAND}`; }, [t]);
const price = (p: Product) => Math.min(...p.variants.map(v => v.price));
const CATEGORY_IMAGES: Record<string, string> = {
  "electronics-gadgets": "/category-electronics-gadgets.jpg",
  "home-living": "/category-home-living.jpg",
  "fashion-accessories": "/category-fashion-accessories.jpg",
  "beauty-personal-care": "/category-beauty-personal-care.webp",
  "sports-outdoor": "/category-sports-outdoor.jpg",
  "kitchen-dining": "/category-kitchen-dining.jpg",
  "travel-lifestyle": "/category-travel-lifestyle.jpg",
  "pet-accessories": "/category-pet-accessories.jpg",
};

export function Home() {
  const { products } = useStore(); useTitle("Home");
  const newest = [...products].sort((a, b) => b.created.localeCompare(a.created));
  const row = (title: string, items: Product[]) => <section className="mt-16"><h2>{title}</h2><Grid items={items.slice(0, 4)} count={4} /></section>;
  return <>
    <section className="home-hero rounded-3xl px-6 py-16 text-white md:px-14 md:py-24" style={{ backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.30), rgba(0, 0, 0, 0.30)), url("/hero-top-view-cyber-monday-package.jpg")', backgroundSize: "cover" }}>
      <h1 className="max-w-2xl !text-5xl md:!text-7xl">Elevate your everyday living.</h1>
      <p className="my-6 max-w-lg text-lg text-white/85">Gadgets, home, kitchen, travel and more, shipped to the US and UK.</p>
      <Link to="/shop" className="btn !bg-sun !text-ink">Shop all products</Link>
    </section>
    <section className="mt-16"><h2>Shop by category</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {CATEGORIES.map(c => {
        const image = CATEGORY_IMAGES[c.slug];
        return <Link key={c.slug} to={`/category/${c.slug}`} className="group relative isolate flex h-32 items-end overflow-hidden rounded-xl p-4 font-display text-base font-semibold text-white transition hover:-translate-y-1 sm:text-lg">
          <img src={image} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover object-center" />
          <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/30 via-black/25 to-black/20" />
          <span className="relative max-w-[12ch] leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">{c.name}</span>
        </Link>;
      })}</div></section>
    {row("Trending now", products.filter(p => p.tags.includes("trending")))}
    {row("Best sellers", products.filter(p => p.tags.includes("best-seller")))}
    <aside className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-8 text-white" style={{ backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0.28)), url("/travel-callout-luggage.jpg")', backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }}><p className="font-display text-2xl font-semibold">Planning a trip? See travel accessories.</p><Link className="btn" to="/category/travel-lifestyle">Shop travel</Link></aside>
    {row("New arrivals", newest)}
    <section className="mt-16"><h2>Customer testimonials (sample content)</h2><div className="grid gap-4 md:grid-cols-3">
      {["Sample: a comment about ordering would appear here.", "Sample: a comment about delivery would appear here.", "Sample: a comment about a product would appear here."].map(t => <blockquote key={t} className="rounded-xl bg-white p-5">{t}</blockquote>)}</div></section>
    <section className="mt-16"><h2>Get news by email</h2><p>Sign-up is not connected yet. See the README to add Shopify Forms or an email service.</p></section>
  </>;
}

export function Listing({ wishlist = false }) {
  const { slug } = useParams(), [params] = useSearchParams(), { products, wish } = useStore();
  const [sort, setSort] = useState("new"), [max, setMax] = useState(""), [stock, setStock] = useState(false);
  const q = (params.get("q") ?? "").toLowerCase(), cat = CATEGORIES.find(c => c.slug === slug);
  const title = wishlist ? "Wishlist" : cat?.name ?? (q ? `Results for “${q}”` : "All products");
  useTitle(title);
  if (slug && !cat) return <NotFound />;
  const items = products.filter(p => (!slug || p.categories.includes(slug)) && (!wishlist || wish.includes(p.handle))
    && `${p.title} ${p.description} ${p.tags}`.toLowerCase().includes(q) && (!max || price(p) <= +max) && (!stock || p.variants.some(v => v.available)))
    .sort((a, b) => sort === "low" ? price(a) - price(b) : sort === "high" ? price(b) - price(a) : b.created.localeCompare(a.created));
  return <><h1>{title}</h1><div className="my-6 flex flex-wrap items-center gap-3">
    <select aria-label="Sort" className="field" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
    <input aria-label="Maximum price" type="number" min="0" placeholder="Max price" className="field w-32" value={max} onChange={e => setMax(e.target.value)} />
    <label className="flex gap-2"><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} />In stock only</label></div>
    {items.length ? <Grid items={items} /> : <Grid items={[]} />}</>;
}

export function ProductPage() {
  const { handle } = useParams(), { products } = useStore();
  const p = products.find(x => x.handle === handle);
  return p ? <Detail key={p.id} p={p} /> : <NotFound />;
}
function Detail({ p }: { p: Product }) {
  const { products, cart, setQty, recent, setRecent, country } = useStore();
  const [vid, setVid] = useState((p.variants.find(v => v.available) ?? p.variants[0]).id);
  const [qty, setN] = useState(1), [img, setImg] = useState(0), [added, setAdded] = useState(false), [qtyError, setQtyError] = useState("");
  const v = p.variants.find(x => x.id === vid) ?? p.variants[0];
  const inCart = cart.find(l => l.id === v.id)?.qty ?? 0;
  const remaining = Math.max(0, v.quantityAvailable - inCart);
  useTitle(p.title);
  useEffect(() => { setRecent(r => [p.handle, ...r.filter(h => h !== p.handle)].slice(0, 5)); }, [p.handle]);
  const others = products.filter(x => x.id !== p.id);
  const related = others.filter(x => x.categories.some(c => p.categories.includes(c))).slice(0, 4);
  const seen = others.filter(x => recent.includes(x.handle)).slice(0, 4);
  const count = p.images.length || 3;
  return <><div className="grid gap-10 md:grid-cols-2">
    <div><Photo p={p} i={img} /><div className="mt-3 flex gap-2">{Array.from({ length: count }, (_, i) => <button key={i} aria-label={`Show photo ${i + 1}`} aria-pressed={img === i} onClick={() => setImg(i)} className="w-16 rounded-xl border-2 border-transparent aria-pressed:border-sea"><Photo p={p} i={i} /></button>)}</div></div>
    <div><h1>{p.title}</h1><p className="my-3 text-2xl">{money(v.price, p.currency)} {v.was && v.was > v.price && <s className="text-base text-ink/50">{money(v.was, p.currency)}</s>}</p>
      <p>{p.description}</p>
      <fieldset className="my-5 flex flex-wrap gap-2"><legend className="mb-2 font-semibold">Options</legend>{p.variants.map(x => <button key={x.id} disabled={!x.available || x.quantityAvailable < 1} aria-pressed={x.id === vid} onClick={() => { setVid(x.id); setN(1); setAdded(false); setQtyError(""); }} className="field disabled:line-through disabled:opacity-40 aria-pressed:!border-sea aria-pressed:!bg-sea aria-pressed:text-white">{x.title}</button>)}</fieldset>
      <div className="flex flex-wrap items-center gap-3"><input aria-label="Quantity" type="number" min="1" max={remaining} value={qty} disabled={remaining < 1} onChange={e => setN(Math.min(remaining, Math.max(1, Math.floor(+e.target.value) || 1)))} className="field w-20" />
        <span className="text-sm text-ink/60">{remaining} available</span>
        <button className="btn" disabled={!v.available || remaining < 1} onClick={() => {
          if (qty > remaining) { setQtyError(`Only ${remaining} more available.`); return; }
          setQty(v.id, inCart + qty); setAdded(true); setQtyError("");
        }}>{!v.available || v.quantityAvailable < 1 ? "Sold out" : remaining < 1 ? "Maximum in cart" : "Add to cart"}</button></div>
      {qtyError && <p role="alert" className="mt-2 text-red-700">{qtyError}</p>}
      <p role="status" className="mt-2">{added && <>Added to cart. <Link to="/cart" className="underline">View cart</Link></>}</p>
      {p.specs.length > 0 && <><h2 className="mt-6">Specifications</h2><ul>{p.specs.map(s => <li key={s}>{s}</li>)}</ul></>}
      <ShippingEstimate country={country} />
      <p className="mt-6">Shipping cost and options are shown at checkout. Read the <Link to="/shipping" className="underline">shipping policy</Link> and <Link to="/returns" className="underline">returns policy</Link>.</p></div></div>
    {related.length > 0 && <section className="mt-16"><h2>Related products</h2><Grid items={related} /></section>}
    {seen.length > 0 && <section className="mt-16"><h2>Recently viewed</h2><Grid items={seen} /></section>}</>;
}

export function Cart() {
  const { cart, setQty, products, country } = useStore(); useTitle("Your cart");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const lines = cart.flatMap(l => { for (const p of products) { const v = p.variants.find(x => x.id === l.id); if (v) return [{ ...l, p, v }]; } return []; });
  const missing = cart.filter(l => !lines.some(x => x.id === l.id));
  useEffect(() => { const reset = () => setBusy(false); addEventListener("pageshow", reset); return () => removeEventListener("pageshow", reset); }, []);
  async function pay() {
    setBusy(true); setError("");
    try { location.assign(await checkoutUrl(lines, country)); }
    catch (e) { setError(`Checkout could not start: ${(e as Error).message}. Try again.`); setBusy(false); }
  }
  if (!lines.length) return <><h1>Your cart is empty</h1><Link to="/shop" className="btn mt-6">Shop all products</Link></>;
  return <div className="mx-auto max-w-2xl"><h1>Your cart</h1>
    {missing.length > 0 && <p role="alert">{missing.length} saved item(s) are no longer available. <button className="underline" onClick={() => missing.forEach(l => setQty(l.id, 0))}>Remove</button></p>}
    {lines.map(({ id, qty, p, v }) => <div key={id} className="flex items-center gap-4 border-b border-ink/10 py-4"><div className="w-20"><Photo p={p} /></div>
      <div className="mr-auto"><Link to={`/products/${p.handle}`} className="font-medium">{p.title}</Link><p className="text-sm">{v.title}, {money(v.price, p.currency)}</p>{!v.available || qty > v.quantityAvailable ? <p className="text-sm text-red-700">Only {v.quantityAvailable} available. Adjust the quantity or remove this item.</p> : null}
        <button className="text-sm underline" onClick={() => setQty(id, 0)}>Remove</button></div>
      <div className="flex flex-col items-end gap-1"><input aria-label={`Quantity of ${p.title}`} type="number" min="1" max={v.quantityAvailable} value={qty} disabled={v.quantityAvailable < 1} onChange={e => setQty(id, Math.min(v.quantityAvailable, Math.max(1, Math.floor(+e.target.value) || 1)))} className="field w-20" /><span className="text-xs text-ink/60">{v.quantityAvailable} available</span></div></div>)}
    <p className="mt-6 flex justify-between text-xl font-semibold"><span>Subtotal</span><span>{money(lines.reduce((n, l) => n + l.v.price * l.qty, 0), lines[0].p.currency)}</span></p>
    <ShippingEstimate country={country} />
    <button className="btn w-full" disabled={!live || busy || lines.some(l => !l.v.available || l.qty > l.v.quantityAvailable)} onClick={pay}>{busy ? "Opening checkout…" : "Check out"}</button>
    {!live && <p className="mt-2">Connect Shopify to turn on checkout.</p>}<p role="alert" className="mt-2 text-red-700">{error}</p></div>;
}

const INFO: Record<string, [string, string[]]> = {
  about: ["What We Do", ["Marlow & Pier is a Malaysia-based online store serving customers in the US, UK, and beyond. We offer a curated range of lifestyle products, everyday essentials, and unique finds through our network of global suppliers.", "Marlow & Pier was founded with a simple vision: to make online shopping convenient, accessible, and enjoyable. We're committed to bringing customers a diverse selection of products, great value, and a smooth shopping experience."]],
  contact: ["Contact us", [`Email us at ${EMAIL}.`, `WhatsApp us at ${WHATSAPP}.`]],
  shipping: ["Shipping policy", ["Draft. Orders ship from suppliers, mainly in China. Items may arrive in separate parcels.", "[Add processing time, delivery estimates for US and UK, charges, and who pays import duties and taxes.]"]],
  returns: ["Returns and refunds", ["Draft. [Add return window, condition requirements, return address, who pays return postage and refund timing.]", "Your statutory consumer rights are not affected. UK online shoppers generally have 14 days to cancel after delivery."]],
  privacy: ["Privacy policy", ["Draft. This site saves your cart, wishlist, country and recently viewed items in your browser. Shopify processes checkout and payment data.", "[Add controller details, data collected, processors, retention and your UK GDPR and US state rights wording.]"]],
  terms: ["Terms and conditions", ["Draft. [Add seller identity, ordering, pricing, delivery, liability and governing law terms. Have them reviewed.]"]],
};
export function Info({ page }: { page: string }) {
  const [title, text] = INFO[page]; useTitle(title);
  return <div className="max-w-2xl space-y-4"><h1>{title}</h1>{page === "contact" ? <>
    <p>Email us at <a className="underline underline-offset-4" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>
    <p>WhatsApp us at <a className="underline underline-offset-4" href={`https://wa.me/${WHATSAPP.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{WHATSAPP}</a>.</p>
  </> : page === "about" ? <>
    <p>{text[0]}</p>
    <h2 className="inline-block rounded-lg bg-sun px-3 py-1 !font-extrabold">Our Story</h2>
    <p>{text[1]}</p>
  </> : text.map(t => <p key={t}>{t}</p>)}</div>;
}
export const NotFound = () => <><h1>Page not found</h1><Link to="/shop" className="btn mt-6">Browse products</Link></>;
export const INFO_PAGES = Object.keys(INFO);
