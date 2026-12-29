import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import "./index.css";
import { StoreProvider, useStore } from "./store";
import { Footer, Header } from "./ui";
import { Cart, Home, Info, INFO_PAGES, Listing, NotFound, ProductPage, TrackOrder } from "./pages";

function App() {
  const { status } = useStore(), { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  const needsData = pathname !== "/track-order" && !INFO_PAGES.includes(pathname.slice(1));
  return <><a href="#main" className="sr-only focus:not-sr-only">Skip to content</a><Header />
    <main id="main" className="mx-auto min-h-[60vh] max-w-6xl px-4 py-8">
      {needsData && status === "loading" ? <p role="status" className="animate-pulse">Loading products…</p>
      : needsData && status === "error" ? <p role="alert">Products could not load. Refresh the page to try again.</p>
      : <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Listing key="shop" />} />
        <Route path="/category/:slug" element={<Listing key={pathname} />} />
        <Route path="/wishlist" element={<Listing key="wish" wishlist />} />
        <Route path="/products/:handle" element={<ProductPage />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/track-order" element={<TrackOrder />} />
        {INFO_PAGES.map(p => <Route key={p} path={`/${p}`} element={<Info page={p} />} />)}
        <Route path="*" element={<NotFound />} />
      </Routes>}
    </main><Footer /></>;
}
createRoot(document.getElementById("root")!).render(<StrictMode><BrowserRouter><StoreProvider><App /></StoreProvider></BrowserRouter></StrictMode>);
