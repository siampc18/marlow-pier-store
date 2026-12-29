import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BRAND, CATEGORIES, EMAIL, WHATSAPP } from "./config";
import { money, useStore } from "./store";
import { createShippingQuote, live, loadCollection, selectShippingOptions, type CartQuote, type Product, type ShippingAddress } from "./shopify";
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
  const { country } = useStore(); useTitle("Home");
  const [homeCollections, setHomeCollections] = useState<Record<string, Product[]>>({});
  useEffect(() => {
    let current = true;
    const handles = ["new-arrivals", "trending-now", "best-sellers"];
    Promise.all(handles.map(async handle => {
      try { return [handle, await loadCollection(handle, country)] as const; }
      catch (error) { console.error(`Could not load homepage collection ${handle}.`, error); return [handle, []] as const; }
    })).then(entries => { if (current) setHomeCollections(Object.fromEntries(entries)); });
    return () => { current = false; };
  }, [country]);
  const row = (title: string, items: Product[]) => <section id={title.toLowerCase().replaceAll(" ", "-")} className="mt-16 scroll-mt-28"><h2>{title}</h2><Grid items={items.slice(0, 4)} count={4} /></section>;
  return <>
    <section className="home-hero rounded-3xl px-6 py-16 text-white md:px-14 md:py-24" style={{ backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.30), rgba(0, 0, 0, 0.30)), url("/hero-top-view-cyber-monday-package.jpg")', backgroundSize: "cover" }}>
      <h1 className="max-w-2xl !text-5xl md:!text-7xl">Elevate your everyday living.</h1>
      <p className="my-6 max-w-lg text-lg text-white/85">Gadgets, home, kitchen, travel and more, shipped to the US,UK and Malaysia</p>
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
    {row("New arrivals", homeCollections["new-arrivals"] ?? [])}
    {row("Trending now", homeCollections["trending-now"] ?? [])}
    {row("Best sellers", homeCollections["best-sellers"] ?? [])}
    <aside className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-8 text-white" style={{ backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0.28)), url("/travel-callout-luggage.jpg")', backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }}><p className="font-display text-2xl font-semibold">Planning a trip? See travel accessories.</p><Link className="btn" to="/category/travel-lifestyle">Shop travel</Link></aside>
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
        }}>{v.quantityAvailable < 1 ? "Sold out" : !v.available ? "Unavailable in this country" : remaining < 1 ? "Maximum in cart" : "Add to cart"}</button></div>
      {v.quantityAvailable > 0 && <p className="mt-2 text-sm text-ink/60">Shopify reports {v.quantityAvailable} units in inventory. Destination availability is confirmed when Shopify builds your cart.</p>}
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
  const [address, setAddress] = useState<ShippingAddress>({ address1: "", city: "", provinceCode: "", zip: "" });
  const [quote, setQuote] = useState<(CartQuote & { key: string }) | null>(null);
  const [rateBusy, setRateBusy] = useState(false), [rateError, setRateError] = useState("");
  const lines = cart.flatMap(l => { for (const p of products) { const v = p.variants.find(x => x.id === l.id); if (v) return [{ ...l, p, v }]; } return []; });
  const quoteKey = JSON.stringify([country, address, lines.map(l => [l.id, l.qty])]);
  const activeQuote = quote?.key === quoteKey ? quote : null;
  const ratesComplete = Boolean(activeQuote?.groups.length && activeQuote.groups.every(group => group.selectedDeliveryOption?.deliveryMethodType === "SHIPPING"));
  const missing = cart.filter(l => !lines.some(x => x.id === l.id));
  useEffect(() => { const reset = () => setBusy(false); addEventListener("pageshow", reset); return () => removeEventListener("pageshow", reset); }, []);
  async function pay() {
    setBusy(true); setError("");
    try { if (!activeQuote) throw new Error("Calculate shipping for your current destination first."); location.assign(activeQuote.checkoutUrl); }
    catch (e) { setError(`Checkout could not start: ${(e as Error).message}. Try again.`); setBusy(false); }
  }
  async function calculateShipping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setRateBusy(true); setRateError(""); setQuote(null);
    try { const result = await createShippingQuote(lines.map(({ id, qty }) => ({ id, qty })), country, address); setQuote({ ...result, key: quoteKey }); }
    catch (e) { setRateError((e as Error).message); }
    finally { setRateBusy(false); }
  }
  async function chooseRate(groupId: string, handle: string) {
    if (!activeQuote) return;
    setRateBusy(true); setRateError("");
    const selections = activeQuote.groups.flatMap(group => {
      const optionHandle = group.id === groupId ? handle : group.selectedDeliveryOption?.handle;
      return optionHandle ? [{ deliveryGroupId: group.id, deliveryOptionHandle: optionHandle }] : [];
    });
    try { const updated = await selectShippingOptions(activeQuote.cartId, selections); setQuote({ ...activeQuote, ...updated }); }
    catch (e) { setRateError((e as Error).message); }
    finally { setRateBusy(false); }
  }
  if (!lines.length) return <><h1>Your cart is empty</h1><Link to="/shop" className="btn mt-6">Shop all products</Link></>;
  return <div className="mx-auto max-w-2xl"><h1>Your cart</h1>
    {missing.length > 0 && <p role="alert">{missing.length} saved item(s) are no longer available. <button className="underline" onClick={() => missing.forEach(l => setQty(l.id, 0))}>Remove</button></p>}
    {lines.map(({ id, qty, p, v }) => { const shopifyLine = activeQuote?.lines.find(line => line.merchandiseId === id); return <div key={id} className="flex items-center gap-4 border-b border-ink/10 py-4"><div className="w-20"><Photo p={p} /></div>
      <div className="mr-auto"><Link to={`/products/${p.handle}`} className="font-medium">{p.title}</Link><p className="text-sm">{v.title}, {shopifyLine ? money(+shopifyLine.amount.amount, shopifyLine.amount.currencyCode) : money(v.price, p.currency)}</p>{!v.available || qty > v.quantityAvailable ? <p className="text-sm text-red-700">{!v.available ? "Shopify has not marked this variant available for the selected destination." : `Only ${v.quantityAvailable} available for this destination.`} Adjust the quantity or remove this item.</p> : null}
        <button className="text-sm underline" onClick={() => setQty(id, 0)}>Remove</button></div>
      <div className="flex flex-col items-end gap-1"><input aria-label={`Quantity of ${p.title}`} type="number" min="1" max={v.quantityAvailable} value={qty} disabled={v.quantityAvailable < 1} onChange={e => setQty(id, Math.min(v.quantityAvailable, Math.max(1, Math.floor(+e.target.value) || 1)))} className="field w-20" /><span className="text-xs text-ink/60">{v.quantityAvailable} Shopify units</span></div></div>; })}
    <form onSubmit={calculateShipping} className="mt-8 space-y-4 rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
      <div><h2>Shipping destination</h2><p className="mt-1 text-sm text-ink/65">Country: {country === "MY" ? "Malaysia" : country === "US" ? "United States" : "United Kingdom"}. Change it in the country selector above.</p></div>
      <label className="block text-sm">Address<input required autoComplete="address-line1" className="field mt-1 w-full" value={address.address1} onChange={e => setAddress(a => ({ ...a, address1: e.target.value }))} /></label>
      <label className="block text-sm">Apartment, suite, etc. (optional)<input autoComplete="address-line2" className="field mt-1 w-full" value={address.address2 ?? ""} onChange={e => setAddress(a => ({ ...a, address2: e.target.value }))} /></label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm">City<input required autoComplete="address-level2" className="field mt-1 w-full" value={address.city} onChange={e => setAddress(a => ({ ...a, city: e.target.value }))} /></label>
        <label className="block text-sm">State / province<input required autoComplete="address-level1" className="field mt-1 w-full" value={address.provinceCode} onChange={e => setAddress(a => ({ ...a, provinceCode: e.target.value }))} /></label>
        <label className="block text-sm">Postal code<input required autoComplete="postal-code" className="field mt-1 w-full" value={address.zip} onChange={e => setAddress(a => ({ ...a, zip: e.target.value }))} /></label>
      </div>
      <button className="btn" type="submit" disabled={!live || rateBusy || lines.some(l => !l.v.available || l.qty > l.v.quantityAvailable)}>{rateBusy ? "Checking Shopify rates…" : "Calculate shipping"}</button>
      <p role="alert" className="text-sm text-red-700">{rateError}</p>
    </form>
    {activeQuote ? <section aria-live="polite" className="mt-6 space-y-3 rounded-2xl border border-ink/10 p-5">
      <h2>Shipping options from Shopify</h2>
      {activeQuote.groups.map(group => { const options = group.deliveryOptions.filter(option => option.deliveryMethodType === "SHIPPING"); const selected = group.selectedDeliveryOption; return <div key={group.id} className="border-b border-ink/10 pb-3 last:border-0">
        {options.length ? <><label className="block text-sm font-medium">{activeQuote.groups.length > 1 ? "Parcel group" : "Shipping method"}<select className="field mt-2 w-full" value={selected?.handle ?? ""} disabled={rateBusy} onChange={e => void chooseRate(group.id, e.target.value)}>{options.map(option => <option key={option.handle} value={option.handle}>{option.title} — {money(+option.estimatedCost.amount, option.estimatedCost.currencyCode)}</option>)}</select></label>
          {selected?.description ? <p className="mt-2 text-sm text-ink/65">{selected.description}</p> : <p className="mt-2 text-sm text-ink/60">Shopify did not provide a delivery estimate for this option.</p>}</>
          : <p className="text-sm text-ink/65">Shopify did not return a shipping rate for this parcel group. No fee is shown for it.</p>}
      </div>; })}
      {ratesComplete ? <><p className="flex justify-between"><span>Subtotal · Shopify</span><span>{money(+activeQuote.subtotal.amount, activeQuote.subtotal.currencyCode)}</span></p>
        <p className="flex justify-between"><span>Shipping · Shopify</span><span>{money(activeQuote.groups.reduce((sum, group) => sum + +(group.selectedDeliveryOption?.estimatedCost.amount ?? 0), 0), activeQuote.groups[0].selectedDeliveryOption!.estimatedCost.currencyCode)}</span></p>
        <p className="flex justify-between border-t border-ink/10 pt-3 text-lg font-semibold"><span>Total · Shopify</span><span>{money(+activeQuote.total.amount, activeQuote.total.currencyCode)}</span></p></>
        : <p className="text-sm text-ink/65">Shipping and total are not shown because Shopify did not return a rate for every parcel group. Checkout will use Shopify's available options.</p>}
      {activeQuote.warnings.map((warning, index) => <p key={index} className="text-sm text-ink/60">Shopify: {warning}</p>)}
    </section> : <p className="mt-6 text-sm text-ink/65">Enter your delivery address to retrieve current rates from Shopify. Catalogue prices remain in the shop's USD currency; checkout and cart amounts follow Shopify's returned currency.</p>}
    {!activeQuote ? <p className="mt-6 flex justify-between text-xl font-semibold"><span>Subtotal</span><span>{money(lines.reduce((n, l) => n + l.v.price * l.qty, 0), lines[0].p.currency)}</span></p> : !ratesComplete ? <p className="mt-6 flex justify-between text-xl font-semibold"><span>Subtotal · Shopify</span><span>{money(+activeQuote.subtotal.amount, activeQuote.subtotal.currencyCode)}</span></p> : null}
    <button className="btn w-full" disabled={!live || busy || rateBusy || !activeQuote || lines.some(l => !l.v.available || l.qty > l.v.quantityAvailable)} onClick={pay}>{busy ? "Opening checkout…" : "Check out"}</button>
    {!live && <p className="mt-2">Connect Shopify to turn on checkout.</p>}<p role="alert" className="mt-2 text-red-700">{error}</p></div>;
}

type InfoSection = { heading: string; paragraphs: string[]; bullets?: string[] };
type InfoPage = { title: string; intro: string; sections: InfoSection[] };
const INFO: Record<string, InfoPage> = {
  about: { title: "About Marlow & Pier", intro: "Elevate Your Everyday Living.", sections: [
    { heading: "Thoughtful essentials for everyday life", paragraphs: ["Marlow & Pier is a modern online destination for practical, considered finds. We bring together useful pieces for home, technology, travel and daily life, chosen to make routines feel a little simpler and more personal."] },
    { heading: "A considered range", paragraphs: ["Explore Electronics & Gadgets, Home & Living, Fashion & Accessories, Beauty & Personal Care, Sports & Outdoor, Kitchen & Dining, Travel & Lifestyle, and Pet Accessories. Product details, availability and delivery options are shown on each listing and at checkout."] },
    { heading: "Shopping with us", paragraphs: ["Our custom storefront is powered by Shopify for product, cart and checkout services. We aim to make browsing clear and convenient, with order and delivery updates sent to the email address used at checkout."] },
  ] },
  contact: { title: "Contact Us", intro: "Our customer care team can help with an order, delivery, return or product question.", sections: [
    { heading: "Email", paragraphs: [`Write to ${EMAIL}. Include your order number when asking about an existing purchase.`] },
    { heading: "WhatsApp", paragraphs: [`Message ${WHATSAPP}. Please do not send payment card details or account passwords.`] },
  ] },
  shipping: { title: "Shipping Policy", intro: "We currently offer shipping to Malaysia, the United States and the United Kingdom. Shipping services and availability depend on the product and destination address.", sections: [
    { heading: "Shipping charges", paragraphs: ["Shipping charges vary by destination, delivery location, product and available shipping method. The shipping methods and final charge available for your order are displayed at Shopify checkout before you place the order."] },
    { heading: "Order processing and delivery", paragraphs: ["Processing begins after an order is submitted and payment is confirmed. Processing and delivery estimates vary by supplier, destination, shipping method and customs processing. Any estimate shown at checkout or in an order message is the estimate for that order; it is not a guarantee of arrival on a particular date. If we cannot ship within a time we gave you, we will contact you and provide the choices required by applicable law.", "Orders containing items from different suppliers may arrive in separate parcels. Delays can occur because of supplier processing, carrier operations, customs, weather or other circumstances outside our control. If a delay affects your order, contact us and we will help check its status."] },
    { heading: "Tracking", paragraphs: ["When a shipment has been dispatched and tracking is available, we send the tracking link to the email address on the order. Tracking may take time to show its first scan. For help, visit our Track Order page or contact us with your order number."] },
    { heading: "Addresses and delivery attempts", paragraphs: ["Please check the delivery address and contact details carefully before paying. Contact us promptly if you notice an error. Changes may not be possible after an order has been sent to a supplier or dispatched.", "If delivery fails or a parcel is returned as undeliverable, contact us. Any reshipment, storage or return costs depend on the carrier, the reason for failure and applicable consumer law; we will explain the available options before charging an additional amount."] },
    { heading: "Customs, duties and taxes", paragraphs: ["Import duties, VAT, sales taxes or other customs charges may apply depending on the destination and the order. Checkout displays the charges Shopify can calculate from the store's current configuration. Unless checkout expressly identifies an import charge as collected or prepaid, additional customs charges may be collected from you by the carrier or customs authority on delivery. We do not represent that duties or taxes are prepaid."] },
  ] },
  returns: { title: "Return & Refund Policy", intro: "If something is wrong with an order, or you want to ask about a return, contact us before sending anything back.", sections: [
    { heading: "Requesting a return", paragraphs: [`Email ${EMAIL} with your order number, the item and the reason for your request. For a damaged, defective or incorrect item, describe the issue and include clear photos if you can. We will review the request and provide return or next-step instructions. Please wait for those instructions before mailing an item.`] },
    { heading: "Eligibility and condition", paragraphs: ["Change-of-mind returns are considered where the product and the law allow them. Items should be returned with their included parts and packaging, and in a condition consistent with checking the product. Some products may be excluded from change-of-mind cancellation by law, for example certain personalised, perishable or sealed hygiene products once unsealed; any applicable exclusion will be assessed for the specific item and does not remove rights for faulty or misdescribed goods.", "If an item arrives damaged, defective, incorrect or incomplete, contact us as soon as reasonably possible. We will investigate with the relevant supplier or carrier and offer the remedy required by applicable law. Do not discard the product or packaging while the issue is being reviewed."] },
    { heading: "Cancellation and return postage", paragraphs: ["For UK distance orders, consumers generally have 14 days after receiving the goods to notify the seller that they are cancelling, subject to legal exceptions. A further 14 days is generally allowed to send the goods back. Where the law permits the customer to pay return postage, that responsibility must be disclosed before purchase; we will confirm the return address and instructions when a request is approved.", "For customers in Malaysia and the United States, and for all customers with faulty, incorrect or misdescribed goods, applicable statutory rights and remedies apply. This policy does not limit rights that cannot lawfully be excluded. Who pays return shipping depends on the reason for return and the applicable law; we will confirm this with the return instructions."] },
    { heading: "Orders that have shipped", paragraphs: ["If your order has not dispatched, contact us promptly and we will check whether cancellation is still possible. If it has dispatched, you may need to receive the parcel and follow the return instructions. This does not affect any cancellation or remedy right that applies by law."] },
    { heading: "Refunds", paragraphs: ["Once a return or cancellation is approved, refunds are made to the original payment method unless the law requires otherwise or you agree to another method. We may wait until the goods are received or you provide evidence of sending them back where the law allows. Shopify and the payment provider then process the refund; the time it takes to appear can depend on the provider and bank.", "For a UK statutory cancellation of goods, the refund is generally due within 14 days after we receive the returned goods or you provide evidence of sending them back, whichever happens first. The refund includes the cost of standard delivery; any extra cost for a more expensive delivery option does not have to be refunded. Applicable exceptions and consumer rights still apply."] },
    { heading: "Need help?", paragraphs: [`Contact ${EMAIL} with your order number. We will explain the next step and any return costs before you send the parcel.`] },
  ] },
  privacy: { title: "Privacy Policy", intro: "This notice explains how Marlow & Pier handles personal information when you browse the storefront, place an order or contact us.", sections: [
    { heading: "Information we handle", paragraphs: ["Depending on how you use the store, information may include your name, email address, phone number, delivery and billing address, order and product details, messages to customer support, and information needed to process a payment. Payment card details are handled by Shopify and its payment providers; the storefront does not receive your full card number.", "The React storefront stores your cart, wishlist, selected shipping country and recently viewed products in browser local storage so those preferences can persist on your device. Product browsing requests are sent to Shopify's Storefront API."] },
    { heading: "How information is used and shared", paragraphs: ["We use information to operate the storefront, take and fulfil orders, communicate about delivery and support, prevent misuse, and meet legal and accounting obligations. Shopify provides the ecommerce, checkout and order services. Information relevant to fulfilment may be shared with suppliers, carriers, payment providers and service providers involved in an order or support request, as needed for those purposes.", "Shopify and its providers may process information in other countries. The protections and transfer arrangements applicable to a particular service depend on Shopify's and that provider's current terms and configuration. We do not sell customer information through this storefront. Marketing messages are sent only where the required consent or other lawful basis exists; you can unsubscribe using the message link or contact us."] },
    { heading: "Cookies, local storage and measurement", paragraphs: ["The storefront uses browser local storage for the preferences listed above. Shopify may use cookies or similar technologies to provide checkout and related services. The current React source does not include a separate analytics or advertising integration. If additional analytics, advertising or Shopify apps are enabled, this notice and any required consent controls should be updated to identify them and explain available choices."] },
    { heading: "Retention and protection", paragraphs: ["Information is kept for the time needed to provide the requested service, handle orders and disputes, and meet applicable record-keeping obligations. Exact retention periods depend on the record and legal requirements. We use Shopify and service providers to process store information, but no website or transmission method can be guaranteed completely secure."] },
    { heading: "Your choices and requests", paragraphs: ["Depending on the law that applies, you may be able to ask for access to or correction of information, request deletion or restriction, object to certain processing, request a portable copy, or withdraw marketing consent. Malaysian PDPA rights, UK GDPR rights and US state privacy rights differ and may have legal exceptions. Contact us at the address below; we may need to verify your identity before responding. You may also have the right to complain to the relevant privacy regulator."] },
    { heading: "Contact and updates", paragraphs: [`For privacy requests, email ${EMAIL}. This notice may be updated when our services or data practices change.`] },
  ] },
  terms: { title: "Terms of Service", intro: "These terms cover use of the Marlow & Pier storefront and purchases made through its Shopify checkout. Mandatory consumer protections continue to apply.", sections: [
    { heading: "Using the storefront", paragraphs: ["Use the website lawfully, provide accurate information and keep any order or account credentials secure. Do not interfere with the site, attempt unauthorised access or misuse its content or services."] },
    { heading: "Products, availability and prices", paragraphs: ["We aim to show product information, images, options, availability and prices clearly. Product colours or appearance may vary by screen. Availability and prices can change before an order is accepted. The currency shown depends on the storefront and Shopify checkout configuration.", "Shipping charges and any taxes shown by Shopify are displayed at checkout before purchase. Import charges may remain payable separately unless checkout expressly states they are collected or prepaid."] },
    { heading: "Orders and payment", paragraphs: ["Submitting checkout details is an order request. Shopify checkout displays available payment methods and confirms order status. We may contact you if information is incomplete, a product becomes unavailable, or a material pricing or listing error needs to be resolved. If an order cannot be fulfilled and is cancelled, any payment taken for the affected goods will be refunded as required by law."] },
    { heading: "Shipping, returns and consumer rights", paragraphs: ["Shipping destinations, charges, estimates, tracking and customs information are described in our Shipping Policy. Returns, cancellations and refunds are described in our Return & Refund Policy. Those pages form part of these terms. Nothing here limits rights or remedies that cannot lawfully be excluded in Malaysia, the United States, the United Kingdom or another applicable jurisdiction."] },
    { heading: "Promotions and third-party services", paragraphs: ["Promotions are subject to the terms shown with the offer, including any stated dates, product eligibility or limits. Shopify, payment providers, suppliers, carriers and other external services may have their own terms and privacy practices. We are not responsible for the content of external websites, and linking to them does not mean we endorse them."] },
    { heading: "Content and intellectual property", paragraphs: ["Store text, branding, design and other content belong to Marlow & Pier or their respective rights holders. You may use the site for personal shopping and may not copy, republish or commercially exploit its content without permission, except where the law allows."] },
    { heading: "Liability and changes", paragraphs: ["To the extent permitted by law, we are not responsible for loss caused by circumstances outside our reasonable control. Nothing excludes liability that cannot legally be excluded, including applicable consumer remedies or liability for fraud or personal injury caused by negligence. We may update these terms by publishing a revised version; changes do not remove rights attached to an earlier order.", `For questions about these terms, email ${EMAIL}.`] },
  ] },
};
export function Info({ page }: { page: string }) {
  const data = INFO[page]; useTitle(data.title);
  if (page === "contact") return <article className="max-w-2xl space-y-6"><h1>{data.title}</h1><p className="text-lg text-ink/70">{data.intro}</p>{data.sections.map(section => <section key={section.heading}><h2 className="mt-8">{section.heading}</h2><p>{section.paragraphs[0]}</p></section>)}</article>;
  return <article className="max-w-3xl"><h1>{data.title}</h1><p className="my-5 text-lg leading-8 text-ink/70">{data.intro}</p><div className="space-y-8">{data.sections.map(section => <section key={section.heading} className="space-y-3"><h2>{section.heading}</h2>{section.paragraphs.map(text => <p key={text} className="leading-7 text-ink/80">{text}</p>)}{section.bullets && <ul className="list-disc space-y-2 pl-6 text-ink/80">{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}</section>)}</div>{page === "privacy" && <p className="mt-10 border-t border-ink/10 pt-5 text-sm text-ink/60">Last updated: 29 December 2026</p>}</article>;
}
export function TrackOrder() {
  useTitle("Track Your Order");
  return <article className="mx-auto max-w-3xl"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-sea">Order support</p><h1 className="mt-3">Track Your Order</h1><p className="my-5 max-w-2xl text-lg leading-8 text-ink/70">Tracking details become available once your order has been processed and dispatched. If tracking is available, Shopify or the carrier sends the tracking link in your shipping confirmation email.</p>
    <section className="rounded-2xl border border-ink/10 bg-white p-6 sm:p-8"><h2>Track through your shipping email</h2><p className="leading-7 text-ink/75">Open the tracking link in your shipping confirmation email to follow the latest carrier scans and delivery updates. Orders containing items from different suppliers may arrive in separate parcels, with separate dispatch emails and tracking links.</p></section>
    <section className="mt-8 rounded-2xl border border-ink/10 bg-white p-6 sm:p-8"><h2>Need Help Tracking Your Order?</h2><p className="leading-7 text-ink/75">Your tracking link is included in your shipping confirmation email. You can use it to follow your parcel directly through the shipping carrier without creating an account.</p><p className="mt-4 leading-7 text-ink/75">If you haven't received your shipping confirmation email, please check your spam or junk folder. If you still need assistance, contact our support team and provide your order number.</p><Link className="btn mt-6" to="/contact">Contact Us</Link></section>
    <Link className="mt-8 inline-block underline underline-offset-4" to="/shipping">Read the Shipping Policy</Link>
  </article>;
}
export const NotFound = () => <><h1>Page not found</h1><Link to="/shop" className="btn mt-6">Browse products</Link></>;
export const INFO_PAGES = Object.keys(INFO);
