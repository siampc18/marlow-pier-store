# Storefront (React, TypeScript, Tailwind, Vite)

## Files
- `src/config.ts` brand, support email, categories
- `src/shopify.ts` products, sample data, checkout
- `src/store.tsx` cart, wishlist, recently viewed
- `src/ui.tsx` header, footer, product cards
- `src/pages.tsx` all pages and policy text
- `src/main.tsx` routes; `src/index.css` colours and fonts
- `public/_headers` Cloudflare response headers

## Run on your computer
Install Node.js LTS (20.19 or newer), unzip, open a terminal in the folder:

    npm install
    npm run dev       # open the address it prints
    npm run build     # production build, output folder: dist
    npm run preview   # check the production build

## Deploy free on Cloudflare Pages
1. Create a free GitHub account and repository. Upload this folder's contents, including package-lock.json (not node_modules or .env).
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git. Choose the repository.
3. Build command `npm run build`, output directory `dist`, root directory blank.
4. Deploy. You get a `*.pages.dev` address.
Page refreshes work because Pages serves the app for unknown paths when there is no 404.html. Do not add one.
Without Git: run `npm run build` and use Pages "Upload assets" with the `dist` folder.

## Connect Shopify
1. Create a Shopify store. Selling needs a paid Shopify plan.
2. Payments: Settings > Payments. Shopify Payments is not offered to Malaysian merchants, so add a third-party provider.
3. Add products (by hand, DSers or CJdropshipping). Check variants, prices, stock and photos.
4. Create collections with these handles: electronics-gadgets, home-living, fashion-accessories, beauty-personal-care, sports-outdoor, kitchen-dining, travel-lifestyle, pet-accessories.
5. Tag products `best-seller` or `trending` only when true.
6. Optional specifications: product metafield `custom.specifications` (multi-line text, one "Name: value" per line), with Storefront access enabled.
7. Install the Headless sales channel, create a storefront, copy the PUBLIC access token. Publish products and collections to that channel.
8. Set up Markets for the US and UK (currencies) and shipping rates.
9. Locally: copy `.env.example` to `.env.local` and fill in both values. On Cloudflare: Settings > Variables, add the same two, then redeploy.
10. Remove the online store password, then place a test order from the live site. Confirm variant, quantity, currency, shipping and that the order appears in Shopify.

Never use an Admin API token or the private Storefront token here: VITE_ values are visible to everyone.

## Changing categories
Edit `CATEGORIES` in `src/config.ts` and match the collection handle in Shopify.

## Before launch
- Replace brand name (config.ts and index.html), email, bracketed policy text, testimonials.
- Newsletter: not connected. Add your email provider's or Shopify Forms' sign-up.
- Contact page shows an email address; it has no form.
- SEO: page titles change per page, but this is a client-rendered app; product pages have no individual social previews or sitemap. Next.js static export is a later option.
- The cart is kept in the browser and is not cleared automatically after payment.
