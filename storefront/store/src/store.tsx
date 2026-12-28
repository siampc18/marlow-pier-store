import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadProducts, type Country, type Product } from "./shopify";

function useSaved<T>(key: string, initial: T) {
  const [v, set] = useState<T>(() => { try { return JSON.parse(localStorage.getItem(key)!) ?? initial; } catch { return initial; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage blocked */ } }, [key, v]);
  return [v, set] as const;
}
function useStoreValue() {
  const [country, setCountry] = useSaved<Country>("country-v2", "MY");
  const [cart, setCart] = useSaved<{ id: string; qty: number }[]>("cart", []);
  const [wish, setWish] = useSaved<string[]>("wish", []);
  const [recent, setRecent] = useSaved<string[]>("recent", []);
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let current = true; setStatus("loading");
    loadProducts(country).then(p => { if (current) { setProducts(p); setStatus("ready"); } }, () => current && setStatus("error"));
    return () => { current = false; };
  }, [country]);
  const setQty = (id: string, qty: number) => setCart(c => qty < 1 ? c.filter(l => l.id !== id)
    : c.some(l => l.id === id) ? c.map(l => l.id === id ? { id, qty } : l) : [...c, { id, qty }]);
  return { country, setCountry, cart, setQty, wish, setWish, recent, setRecent, products, status };
}
const Ctx = createContext<ReturnType<typeof useStoreValue>>(null!);
export const useStore = () => useContext(Ctx);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useStoreValue()}>{children}</Ctx.Provider>;
export const money = (n: number, currency: string) => new Intl.NumberFormat(currency === "GBP" ? "en-GB" : currency === "MYR" ? "en-MY" : "en-US", { style: "currency", currency }).format(n);
