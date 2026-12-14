/**
 * Sample content for the public website. Plans, prices and testimonials are
 * illustrative until the real ones come from the business and the Laravel API.
 */
import {
  BarChart3,
  Bot,
  Boxes,
  CreditCard,
  Globe2,
  LineChart,
  Megaphone,
  PackageSearch,
  PenLine,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const coreFeatures: Feature[] = [
  {
    icon: Store,
    title: "Your own branded store",
    description: "Pick your colours, upload your logo and banners, and publish a store that looks like your business.",
  },
  {
    icon: CreditCard,
    title: "Local payments built in",
    description: "Accept mobile money such as M-Pesa alongside cards, with every payment matched to its order.",
  },
  {
    icon: Boxes,
    title: "Stock you can trust",
    description: "Track every stock movement, supplier and purchase order, and get warned before you run out.",
  },
  {
    icon: ShoppingBag,
    title: "Orders from cart to doorstep",
    description: "Follow each order through payment, packing and delivery, with invoices and receipts ready to print.",
  },
  {
    icon: Users,
    title: "Customers and staff",
    description: "Know your best customers, and give each employee access to only what their job needs.",
  },
  {
    icon: BarChart3,
    title: "Reports that explain",
    description: "Sales, profit and product performance in clear charts, by day, month or any range you choose.",
  },
];

export const moreFeatures: Feature[] = [
  {
    icon: Smartphone,
    title: "Works on any phone",
    description: "Run the shop from the counter, the stockroom or the matatu. Every screen fits a small display.",
  },
  {
    icon: Megaphone,
    title: "Discounts and coupons",
    description: "Run a weekend offer or reward a loyal customer in a few taps.",
  },
  {
    icon: Truck,
    title: "Delivery details",
    description: "Capture delivery addresses and let customers follow their order online.",
  },
  {
    icon: Globe2,
    title: "Ready for more countries",
    description: "Multiple currencies and payment gateways, so the store grows with you beyond Kenya.",
  },
  {
    icon: ShieldCheck,
    title: "Each business kept separate",
    description: "Your products, customers and sales are visible only to you and the staff you invite.",
  },
  {
    icon: PackageSearch,
    title: "Barcodes and bulk import",
    description: "Scan barcodes at the counter and bring in a whole catalogue from a spreadsheet.",
  },
];

export const aiCapabilities: Feature[] = [
  {
    icon: Bot,
    title: "AI Assistant",
    description: "Ask questions about your shop in plain language: what sold, what is late, what needs attention.",
  },
  {
    icon: PenLine,
    title: "AI Product Writer",
    description: "Turn a product name and a few notes into a description customers want to read.",
  },
  {
    icon: Megaphone,
    title: "AI Marketing",
    description: "Draft campaign messages and social posts for the products you want to push this week.",
  },
  {
    icon: LineChart,
    title: "AI Sales Analyst",
    description: "See what drives your sales, which days are strongest and where profit is slipping.",
  },
  {
    icon: PackageSearch,
    title: "AI Inventory Advisor",
    description: "Get reorder suggestions before the shelf is empty, based on how fast each item sells.",
  },
];

export interface Plan {
  id: string;
  name: string;
  /** Monthly price in KES. Illustrative. */
  price: number;
  summary: string;
  features: string[];
  highlighted: boolean;
}

export const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    price: 1000,
    summary: "For a new shop taking its first orders online.",
    features: ["1 online store", "Up to 100 products", "Mobile money and card payments", "Orders and customers", "Basic sales reports"],
    highlighted: false,
  },
  {
    id: "business",
    name: "Business",
    price: 2000,
    summary: "For a growing business that needs stock control and AI.",
    features: ["Everything in Starter", "Up to 2,000 products", "Inventory, suppliers and purchase orders", "Discounts and coupons", "AI Assistant and Product Writer", "3 employee accounts"],
    highlighted: true,
  },
  {
    id: "professional",
    name: "Professional",
    price: 3500,
    summary: "For established retailers with a team and big catalogues.",
    features: ["Everything in Business", "Unlimited products", "All AI tools", "Advanced reports", "Unlimited employee accounts", "Priority support"],
    highlighted: false,
  },
];

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
}

export const testimonials: Testimonial[] = [
  {
    quote: "We moved from a notebook and WhatsApp orders to a real store in a weekend. I finally know what is in stock.",
    name: "Wanjiru M.",
    role: "Cosmetics shop owner, Nairobi",
  },
  {
    quote: "The low-stock alerts alone paid for the subscription. We stopped losing sales on our fastest items.",
    name: "Brian O.",
    role: "Electronics retailer, Kisumu",
  },
  {
    quote: "I ask the assistant how the week went and get a straight answer, with the numbers behind it.",
    name: "Amina H.",
    role: "Fashion boutique owner, Mombasa",
  },
];

export const faqs: { question: string; answer: string }[] = [
  {
    question: "Do I need technical skills to open a store?",
    answer: "No. A step-by-step setup asks for your business details, branding, first products and payment method, then publishes your store.",
  },
  {
    question: "Which payment methods can my customers use?",
    answer: "StoreHub is built for mobile money first, with card payments alongside. The gateways available depend on your country.",
  },
  {
    question: "Can I change my plan later?",
    answer: "Yes. You can upgrade or downgrade from your subscription page, and your invoices show every change.",
  },
  {
    question: "Is my business data separate from other businesses?",
    answer: "Yes. Every business has its own products, customers, orders and staff. Nothing is shared between businesses.",
  },
  {
    question: "What do the AI tools do?",
    answer: "They write product descriptions, draft marketing messages, explain your sales and suggest what to reorder, using your own shop data.",
  },
  {
    question: "Does it work outside Kenya?",
    answer: "Kenya comes first. Support for more African countries, currencies and payment gateways is being added.",
  },
];

export const contactDetails = {
  email: "dantechdevs@gmail.com",
  phones: ["+254712328150", "+254728328150"],
  location: "Kenya",
};

export function formatKes(amount: number): string {
  return `KES ${amount.toLocaleString("en-KE")}`;
}
