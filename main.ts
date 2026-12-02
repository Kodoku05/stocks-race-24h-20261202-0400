import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

// Slow relative strength with a trend filter and gradual, confirmed entries.
// All prices, returns, averages, and sizing use integer arithmetic.
const LOOKBACK = 90;
const TREND = 180;
const REBALANCE = 30;
const ENTRY_BPS = 20n;
const EXIT_BPS = -20n;
const WEIGHT_BPS = 4000n;
const TRANCHES = 5;
const history = new Map<string, bigint[]>();
const stages = new Map<string, number>();
let targets: string[] = [];

await runBars({
  onBatch(state, batch) {
    const fresh = new Set(batch.bars.map(b => b.symbol));
    for (const { symbol } of state.hello.symbols) {
      const price = state.close(symbol);
      if (price === null) continue;
      const h = history.get(symbol) ?? [];
      h.push(price);
      if (h.length > Math.max(TREND, LOOKBACK + 1)) h.shift();
      history.set(symbol, h);
    }
    // Count completed tranches, rather than orders that might have been rejected.
    for (const fill of batch.fills) {
      if (fill.status !== 'filled') continue;
      if (fill.side === 'buy') stages.set(fill.symbol, (stages.get(fill.symbol) ?? 0) + 1);
      else if (!state.positions.has(fill.symbol)) stages.delete(fill.symbol);
    }
    if (state.warmingUp || batch.seq < Math.max(TREND, LOOKBACK)) return [];
    const signals = new Map<string, { momentum: bigint; close: bigint; sum: bigint }>();
    for (const { symbol } of state.hello.symbols) {
      const h = history.get(symbol);
      if (!h || h.length < Math.max(TREND, LOOKBACK + 1) || !fresh.has(symbol)) continue;
      const close = h[h.length - 1];
      const previous = h[h.length - 1 - LOOKBACK];
      if (close <= 0n || previous <= 0n) continue;
      const sum = h.slice(-TREND).reduce((a, b) => a + b, 0n);
      signals.set(symbol, { momentum: (close - previous) * 10000n / previous, close, sum });
    }
    const orders: OrderInput[] = [];
    const selling = new Set<string>();
    if (batch.seq % REBALANCE === 0) {
      targets = [...signals]
        .filter(([, s]) => s.momentum > ENTRY_BPS && s.close * BigInt(TREND) > s.sum)
        .sort((a, b) => a[1].momentum > b[1].momentum ? -1 : a[1].momentum < b[1].momentum ? 1 : a[0] < b[0] ? -1 : 1)
        .slice(0, 2).map(([symbol]) => symbol);
      for (const [symbol, p] of state.positions) {
        const s = signals.get(symbol);
        if (!s) continue;
        // Hysteresis keeps ordinary rank changes from forcing costly round trips.
        if ((!targets.includes(symbol) && s.momentum < EXIT_BPS)
          || s.close * BigInt(TREND) * 10000n < s.sum * (10000n + EXIT_BPS)) {
          orders.push({ side: 'sell', symbol, qty: p.qty, max_slippage_bps: 10000 });
          selling.add(symbol);
        }
      }
    }
    if (batch.seq % 5 === 0) {
      let cash = state.cash;
      let occupied = state.positions.size;
      for (const symbol of targets) {
        const s = signals.get(symbol);
        if (!s || selling.has(symbol) || (stages.get(symbol) ?? 0) >= TRANCHES) continue;
        if (!state.positions.has(symbol) && occupied >= Math.min(2, state.hello.caps.max_open_positions)) continue;
        if (s.momentum <= ENTRY_BPS || s.close * BigInt(TREND) <= s.sum) continue;
        const held = state.value(symbol, state.positions.get(symbol)?.qty ?? 0n);
        const room = state.equity * WEIGHT_BPS / 10000n - held;
        const tranche = state.equity * WEIGHT_BPS / (10000n * BigInt(TRANCHES));
        if (room <= 0n || cash <= 0n) continue;
        const amount = [tranche, room, state.weightRoom(symbol), cash].reduce((a, b) => a < b ? a : b);
        if (amount < BigInt(state.hello.fees.min_notional_quote_units)) continue;
        orders.push({ side: 'buy', symbol, notional_quote_units: amount, max_slippage_bps: 100 });
        cash -= amount;
        if (!state.positions.has(symbol)) occupied++;
      }
    }
    return orders.slice(0, state.hello.caps.max_orders_per_bar);
  },
});
