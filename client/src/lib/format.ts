let currency = "USD";
export const setCurrency = (c: string) => { currency = c; };
export const money = (cents: number) => new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
export const toCents = (v: string | number) => Math.round(Number(v) * 100);
export const dateFmt = (d: string) => new Date(d).toLocaleString();
