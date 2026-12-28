import { Heart, Menu, Search, ShoppingBag, X, Package } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BRAND, CATEGORIES, SHIPPING_ESTIMATES } from "./config";
import { money, useStore } from "./store";
import { live, type Country, type Product } from "./shopify";

export const Photo = ({ p, i = 0 }: { p: Product; i?: number }) => p.images[i]
  ? <img src={`${p.images[i]}${p.images[i].includes("?") ? "&" : "?"}width=800`} alt={p.title} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
  : <div role="img" aria-label={`Photo placeholder for ${p.title}`} className="grid aspect-square w-full place-items-center rounded-xl" style={{ background: `hsl(${p.hue} 35% ${88 - i * 7}%)` }}>
      <span className="grid justify-items-center gap-2 text-sm text-ink/60"><Package size={36} />Photo {i + 1}</span></div>;

export function Card({ p }: { p: Product }) {
  const { wish, setWish } = useStore();
  const v = p.variants.find(x => x.available) ?? p.variants[0], saved = wish.includes(p.handle);
  return <article className="group relative">
    <Link to={`/products/${p.handle}`}><div className="transition group-hover:opacity-85"><Photo p={p} /></div>
      <h3 className="mt-3 font-medium">{p.title}</h3>
      <p>{money(v.price, p.currency)} {v.was && v.was > v.price && <s className="text-ink/50">{money(v.was, p.currency)}</s>}</p>
      <p className="text-sm text-ink/60">{p.variants.some(x => x.available) ? `${v.quantityAvailable} available · ${v.title}` : "Sold out"}{!live && ", sample item"}</p></Link>
    <button aria-label={`Save ${p.title}`} aria-pressed={saved} className="absolute right-2 top-2 rounded-full bg-white p-2"
      onClick={() => setWish(w => saved ? w.filter(h => h !== p.handle) : [...w, p.handle])}><Heart size={18} className={saved ? "fill-sea text-sea" : ""} /></button>
  </article>;
}
export const Skeleton = () => <div aria-hidden="true">
  <div className="aspect-square w-full rounded-xl bg-ink/10" />
  <div className="mt-3 h-4 w-2/3 rounded bg-ink/10" />
  <div className="mt-2 h-4 w-1/3 rounded bg-ink/10" />
</div>;
export const Grid = ({ items, count = 8 }: { items: Product[]; count?: number }) => <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
  {items.length ? items.map(p => <Card key={p.id} p={p} />) : Array.from({ length: count }, (_, i) => <Skeleton key={i} />)}
</div>;

export function ShippingEstimate({ country }: { country: Country }) {
  const estimate = SHIPPING_ESTIMATES[country as keyof typeof SHIPPING_ESTIMATES];
  return estimate
    ? <><p className="my-3 flex justify-between gap-4"><span>{estimate.name} · {estimate.delivery}</span><span>{money(estimate.amount, estimate.currency)}</span></p><p className="my-3 text-sm text-ink/60">Taxes are calculated at Shopify checkout.</p></>
    : <p className="my-3">Shipping and any taxes are calculated at Shopify checkout.</p>;
}

export function Header() {
  const { cart, country, setCountry } = useStore();
  const [open, setOpen] = useState(false), go = useNavigate();
  const count = cart.reduce((n, l) => n + l.qty, 0);
  return <header className="sticky top-0 z-10 border-b border-ink/10 bg-white">
    {!live && <p className="bg-sun px-4 py-1 text-center text-sm">Layout preview. Products and checkout are added once Shopify is connected.</p>}
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-4">
      <button className="lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <Link to="/" className="mr-auto font-display text-xl font-bold">{BRAND}</Link>
      <form role="search" className="order-last flex w-full gap-2 md:order-none md:w-72" onSubmit={e => { e.preventDefault(); go(`/shop?q=${encodeURIComponent(String(new FormData(e.currentTarget).get("q")))}`); setOpen(false); }}>
        <input name="q" type="search" aria-label="Search products" placeholder="Search products" className="field min-w-0 flex-1" /><button aria-label="Search"><Search /></button></form>
      <select aria-label="Shipping country" className="field" value={country} onChange={e => setCountry(e.target.value as Country)}><option value="MY">Malaysia RM</option><option value="US">US $</option><option value="GB">UK £</option></select>
      <Link to="/wishlist" aria-label="Wishlist"><Heart /></Link>
      <Link to="/cart" aria-label={`Cart, ${count} items`} className="relative"><ShoppingBag />{count > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-sun px-1.5 text-xs font-semibold">{count}</span>}</Link>
    </div>
    <nav aria-label="Categories" className={`${open ? "grid" : "hidden"} mx-auto max-w-6xl gap-x-5 gap-y-2 px-4 pb-3 text-sm lg:flex lg:flex-wrap`}>
      {CATEGORIES.map(c => <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setOpen(false)} className="hover:text-sea">{c.name}</Link>)}
    </nav>
  </header>;
}
export const Footer = () => <footer className="mt-20 bg-ink text-white"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 p-8">
  <div><p className="font-display text-xl">{BRAND}</p><p className="text-white/70">Operated from Malaysia — connected to the world.</p></div>
  <nav aria-label="Information" className="flex flex-wrap gap-4">{["about", "contact", "shipping", "returns", "privacy", "terms"].map(s => <Link key={s} to={`/${s}`} className="capitalize underline-offset-4 hover:underline">{s}</Link>)}</nav>
</div></footer>;
