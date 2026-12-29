import { Heart, Menu, Search, ShoppingBag, X, Package } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BRAND, CATEGORIES } from "./config";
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
      <p className="text-sm text-ink/60">{v.quantityAvailable > 0 ? `${v.quantityAvailable} Shopify units · ${v.title}` : "Sold out"}{!live && ", sample item"}</p></Link>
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
  const destination = country === "MY" ? "Malaysia" : country === "US" ? "the United States" : "the United Kingdom";
  return <p className="my-3 text-sm text-ink/65">Shipping methods and charges for {destination} are calculated by Shopify after you enter a delivery address in your cart. The final amount and checkout currency are confirmed by Shopify.</p>;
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
export const Footer = () => {
  const [newsletterStatus, setNewsletterStatus] = useState("");
  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNewsletterStatus("Submitting…");
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    try {
      const response = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json().catch(() => ({}))
        : {};
      if (!response.ok) throw new Error(result.error || "Subscription could not be completed.");
      if (result.ok !== true) throw new Error("Newsletter signup is not configured yet.");
      setNewsletterStatus(result.alreadySubscribed ? "This email is already subscribed." : "You're subscribed. Thank you!");
      if (!result.alreadySubscribed) event.currentTarget.reset();
    } catch (error) { setNewsletterStatus(error instanceof Error ? error.message : "Subscription could not be completed."); }
  }
  return <footer className="mt-20 border-t border-[#292823]/5 bg-[#EEEEEC] text-[#292823]">
  <div className="mx-auto max-w-6xl px-6 pb-8 pt-12 md:px-10 md:pt-16">
    <div className="grid gap-10 border-b border-[#292823]/8 pb-10 md:grid-cols-[1.2fr_2fr] md:gap-16 md:pb-12">
      <div className="max-w-sm">
        <Link to="/" className="font-display text-2xl font-semibold tracking-tight">MARLOW &amp; PIER</Link>
        <p className="mt-4 text-sm leading-6 text-[#292823]/70">Elevate your everyday living. Discover thoughtfully selected essentials for life on the move.</p>
      </div>
      <nav aria-label="Shop" className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3">
        <div><h2 className="mb-4 font-display text-base font-medium">Shop</h2><ul className="space-y-2.5 text-sm text-[#292823]/70">
          <li><Link className="hover:text-[#292823]" to="/shop">All Products</Link></li>
          <li><Link className="hover:text-[#292823]" to="/#new-arrivals">New Arrivals</Link></li>
          <li><Link className="hover:text-[#292823]" to="/#trending-now">Trending Now</Link></li>
          <li><Link className="hover:text-[#292823]" to="/category/electronics-gadgets">Electronics &amp; Gadgets</Link></li>
          <li><Link className="hover:text-[#292823]" to="/category/home-living">Home &amp; Living</Link></li>
        </ul></div>
        <div><h2 className="mb-4 font-display text-base font-medium">Customer care</h2><ul className="space-y-2.5 text-sm text-[#292823]/70">
          <li><Link className="hover:text-[#292823]" to="/contact">Contact Us</Link></li>
          <li><Link className="hover:text-[#292823]" to="/shipping">Shipping Policy</Link></li>
          <li><Link className="hover:text-[#292823]" to="/returns">Returns &amp; Refunds</Link></li>
          <li><Link className="hover:text-[#292823]" to="/track-order">Track Order</Link></li>
        </ul></div>
        <div><h2 className="mb-4 font-display text-base font-medium">Information</h2><ul className="space-y-2.5 text-sm text-[#292823]/70">
          <li><Link className="hover:text-[#292823]" to="/about">About Us</Link></li>
          <li><Link className="hover:text-[#292823]" to="/privacy">Privacy Policy</Link></li>
          <li><Link className="hover:text-[#292823]" to="/terms">Terms of Service</Link></li>
        </ul></div>
      </nav>
    </div>
    <div className="grid gap-4 border-b border-[#292823]/8 py-8 md:grid-cols-[1fr_auto] md:items-end md:gap-8">
      <div><h2 className="mb-2 font-display text-xl font-medium">Stay in the know.</h2><p className="text-sm text-[#292823]/70">Discover new finds, everyday essentials and updates from Marlow &amp; Pier.</p></div>
      <form onSubmit={subscribe} className="flex w-full max-w-md border-b border-[#292823]/20">
        <label className="sr-only" htmlFor="footer-newsletter-email">Email address</label>
        <input id="footer-newsletter-email" name="email" type="email" autoComplete="email" required placeholder="Email address" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-[#292823]/45" />
        <button type="submit" aria-label="Subscribe to newsletter" className="px-2 text-lg transition hover:translate-x-1">→</button>
      </form>
      <p className="text-xs text-[#292823]/60 md:col-start-2 md:-mt-3">No spam. Just things worth discovering.</p>
      <p role="status" aria-live="polite" className="text-sm md:col-start-2">{newsletterStatus}</p>
    </div>
    <div className="flex flex-col gap-3 pt-5 text-xs text-[#292823]/60 sm:flex-row sm:items-center sm:justify-between">
      <p>Copyright © 2026 Marlow &amp; Pier.</p>
      <div className="flex gap-5"><Link className="hover:text-[#292823]" to="/privacy">Privacy Policy</Link><Link className="hover:text-[#292823]" to="/terms">Terms of Service</Link></div>
    </div>
  </div>
</footer>;
};
