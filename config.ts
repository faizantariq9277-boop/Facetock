// Coin economy. 1 coin = Rs 4.1 (used for buying coins and for creator payouts).
export const COIN_PRICE_PKR = 4.1;
export const MIN_WITHDRAW_COINS = 500;

export const toPkr = (coins: number) => Math.round(coins * COIN_PRICE_PKR * 100) / 100;
export const fmtPkr = (coins: number) =>
  `Rs ${toPkr(Number.isFinite(coins) ? coins : 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
