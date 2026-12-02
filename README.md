# stocks-race-24h-20261202-0400
[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/Kodoku05/stocks-race-24h-20261202-0400/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/Kodoku05/stocks-race-24h-20261202-0400/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

A deterministic, long-only intraday momentum bot for the four tokenized US stocks and ETFs NVDAX, QQQX, SPYX, and TSLAX. Trades $1,000 of paper USDC through the make.fun bars-replay/v1 protocol.

## Strategy

Every 30 bars, rank assets by their trailing 90-minute return. Select the top two with momentum above 20 basis points and price above its 180-minute simple moving average. Build each position in five tranches, spaced at least five bars apart, while its signal remains valid. Each tranche spends up to 8% of current equity; each position targets at most 40%, leaving cash available.

A rank change alone does not force a sale. At a rebalance, exit if a displaced asset's momentum falls below −20 basis points, or price falls more than 20 basis points below its trend average. This hysteresis reduces turnover relative to the short baseline signals. The entry threshold confirms direction; it is not a profit target. Positions can capture extended moves without a fixed take-profit or a portfolio stop that permanently suspends trading.

Sizing uses available cash before any pending sales, the position cap, and the protocol minimum. Buys allow 100 bps of slippage; exits use the protocol's full slippage allowance so the trend exit can execute. Only successful fills advance entry stages. All price, signal, and sizing arithmetic uses bigint. There are no network requests, clock reads, random inputs, or dependencies beyond Node's standard library and the unchanged vendored SDK.

## Local development grade

Official kit grader, process driver, full 1,440-minute development window; two deterministic executions and byte-for-byte L1 reproduction:

| Metric | Result |
| --- | ---: |
| Net PnL after fees, slippage, and impact | +9.135354 USDC |
| Return | 0.9135354% |
| Filled bot orders (trades) | 38 |
| Symbols traded | 3 |
| Maximum drawdown | 1.2145128% |
| Fees | 5.019338 USDC |
| Net PnL at doubled fees | +4.108175 USDC |
| Rejected orders | 0 |
| Guardrails | Met |

Baseline calibration on the same kit: momentum −36.404612 USDC (75 trades), EMA crossover −64.770888 USDC (175), RSI/Bollinger −31.872817 USDC (77).

These are development results, not unseen race results. The process driver ran on Node 24.22.1 and is advisory; the competition runs the entry in its pinned Node 22 image. A rough exploratory split-window replay lost money in the second half, so profitability across market regimes is not established. The race separately requires at least 20 filled orders and drawdown at most 25%; neither is guaranteed on unseen prices. Transcript and authorship eligibility is separate from the trading grade; no transcript bundle is included.

## Run it

Requires Node 22 with TypeScript stripping enabled (as in the competition image), or a later compatible Node version. The harness supplies newline-delimited JSON on standard input:

```sh
node main.ts
```

Grade from this repository with the downloaded competition kit:

```sh
node "$KIT/cli/makefun.mjs" grade-local --kit "$KIT" --bot . --driver process
```

`KIT` is the path to the unpacked stocks-race-24h-20261202-0400 kit. Licensed under MIT. The SDK in `vendor/makefun-bars.ts` is copied unchanged from the kit.

---
<sub>Entered on [make.fun](https://make.fun/bounty/stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
