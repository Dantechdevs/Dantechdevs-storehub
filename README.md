# StoreHub Professional Storefront

Responsive React + TypeScript storefront UI for Dantechdevs StoreHub.

## Included
- Premium responsive storefront with hero, category collections and product cards
- Product search, category filters and sorting
- Wishlist toggle and functional local cart drawer with quantity controls
- KSh prices and mobile navigation

## Install
Run inside your existing Vite React project:

```bash
npm install lucide-react
```

Copy `src/Storefront.tsx` and `src/storefront.css` into your frontend `src` folder. Import and render the component from your storefront route:

```tsx
import Storefront from "./Storefront";
export default function StorePage() { return <Storefront />; }
```

For React Router, use `<Route path="/store/:slug" element={<Storefront />} />`. For TanStack Router, render `<Storefront />` from the route file matching `/store/$slug`.

Run `npm run dev` as usual.

## Backend integration
The products are sample data in this demo. Replace the `products` array in `Storefront.tsx` with data from your Laravel public-store API. Connect checkout to your Laravel order and payment endpoints. The checkout button is intentionally a placeholder and does not create a real order or collect payment.

Product images use remote Unsplash image URLs. Replace them with each merchant's uploaded product images when connecting the API.
