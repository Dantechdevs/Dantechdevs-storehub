// Sample figures: the API has no subscriptions, revenue or AI usage yet.
export const growth = "Jan,370,180 Feb,500,250 Mar,490,190 Apr,560,220 May,650,215 Jun,560,210 Jul,655,300 Aug,660,470 Sep,670,515 Oct,815,540 Nov,700,590 Dec,880,740"
  .split(" ")
  .map((row) => {
    const [month = "", businesses, revenue] = row.split(",");
    return { month, businesses: Number(businesses), revenue: Number(revenue) };
  });
export const plans = [
  { name: "Starter", value: 42, color: "var(--sa-blue)" },
  { name: "Business", value: 38, color: "var(--sa-violet)" },
  { name: "Professional", value: 20, color: "var(--sa-green)" },
];
export const trend = [
  { week: "Week 1", now: 1.4, last: 1.1 },
  { week: "Week 2", now: 2.3, last: 1.7 },
  { week: "Week 3", now: 2.85, last: 2.2 },
  { week: "Week 4", now: 3.2, last: 2.6 },
];
