/**
 * Comprehensive Trading Engine Demo
 *
 * This demo showcases all features of the trading engine:
 * - Multiple order types (Limit, Market, IOC, FOK)
 * - Order matching and execution
 * - Real-time market data
 * - Order book management
 * - Event handling
 */

import { MatchingEngine } from './engine';
import { Side, OrderType } from './types';

// Initialize the trading engine
const engine = new MatchingEngine();

// Set up event listeners
engine.on('trade', (symbol, trades) => {
    console.log(`\n💰 ${symbol} Trade Executed:`);
    trades.forEach(trade => {
        console.log(`  📊 Buyer: ${trade.takerId.slice(0, 8)} | Seller: ${trade.makerId.slice(0, 8)} | Price: $${trade.price} | Quantity: ${trade.qty}`);
    });
});

engine.on('cancel', (symbol, orderId) => {
    console.log(`\n❌ ${symbol} Order Cancelled: ${orderId.slice(0, 8)}`);
});

engine.on('error', ({ symbol, order, error }) => {
    console.log(`\n🚨 ${symbol} Error:`, error.message);
});

function displayDepth(symbol: string, title: string) {
    const depth = engine.getDepth(symbol);
    console.log(`\n${title}`);
    console.log('┌─────────────────────────────────────────────────────┐');
    console.log('│                    Order Book Depth                  │');
    console.log('├─────────────────────────────────────────────────────┤');

    // Display asks (sell orders)
    console.log('│ Asks (Price ↑)                                      │');
    depth.asks.slice().reverse().slice(0, 5).forEach(level => {
        console.log(`│  $${level.price.toString().padEnd(8)} │ ${level.volume.toString().padEnd(10)} │`);
    });

    console.log('├─────────────────────────────────────────────────────┤');
    const bestBid = engine.getBestBid(symbol);
    const bestAsk = engine.getBestAsk(symbol);
    const spread = engine.getSpread(symbol);
    if (bestBid && bestAsk && spread) {
        console.log(`│  Best Bid: $${bestBid} | Best Ask: $${bestAsk} | Spread: $${spread}       │`);
    } else {
        console.log('│  Insufficient Market Depth                          │');
    }
    console.log('├─────────────────────────────────────────────────────┤');

    // Display bids (buy orders)
    console.log('│ Bids (Price ↓)                                      │');
    depth.bids.slice(0, 5).forEach(level => {
        console.log(`│  $${level.price.toString().padEnd(8)} │ ${level.volume.toString().padEnd(10)} │`);
    });

    console.log('└─────────────────────────────────────────────────────┘');
}

function displayStats(symbol: string) {
    const stats = engine.getStats(symbol);
    if (stats) {
        console.log(`\n📈 ${symbol} Market Statistics:`);
        console.log(`  Bid Order Count: ${stats.bidCount} | Ask Order Count: ${stats.askCount}`);
        console.log(`  Total Bid Volume: ${stats.totalBidVolume} | Total Ask Volume: ${stats.totalAskVolume}`);
        if (stats.bestBid && stats.bestAsk && stats.spread) {
            console.log(`  Best Bid Price: $${stats.bestBid} | Best Ask Price: $${stats.bestAsk} | Spread: $${stats.spread}`);
        }
    }
}

async function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

console.log('🚀 Starting Trading Engine Demo...\n');

// Demo 1: Basic Limit Orders
console.log('=== Demo 1: Basic Limit Order Trading ===');

const sellOrder1 = engine.createOrder('alice', Side.Sell, 50000, 1.0, OrderType.LMT);
const sellOrder2 = engine.createOrder('bob', Side.Sell, 50100, 0.5, OrderType.LMT);
const sellOrder3 = engine.createOrder('charlie', Side.Sell, 50200, 1.5, OrderType.LMT);

console.log('\n📝 Placing Sell Orders:');
engine.submit('BTC/USDT', sellOrder1);
engine.submit('BTC/USDT', sellOrder2);
engine.submit('BTC/USDT', sellOrder3);

displayDepth('BTC/USDT', '📊 Initial Order Book State:');

const buyOrder1 = engine.createOrder('david', Side.Buy, 50000, 0.8, OrderType.LMT);
console.log('\n📝 Placing Buy Order for Matching:');
engine.submit('BTC/USDT', buyOrder1);

displayDepth('BTC/USDT', '📊 Order Book After Matching:');
displayStats('BTC/USDT');

await sleep(1000);

// Demo 2: Market Orders
console.log('\n\n=== Demo 2: Market Order Trading ===');

// Add more liquidity
engine.submit('BTC/USDT', engine.createOrder('alice', Side.Sell, 50300, 2.0, OrderType.LMT));
engine.submit('BTC/USDT', engine.createOrder('bob', Side.Sell, 50400, 1.0, OrderType.LMT));

displayDepth('BTC/USDT', '📊 Order Book After Adding Liquidity:');

const marketBuy = engine.createOrder('eve', Side.Buy, 0, 3.5, OrderType.MKT);
console.log('\n📝 Placing Market Buy Order (3.5 BTC):');
engine.submit('BTC/USDT', marketBuy);

displayDepth('BTC/USDT', '📊 Order Book After Market Order Execution:');
displayStats('BTC/USDT');

await sleep(1000);

// Demo 3: IOC Orders
console.log('\n\n=== Demo 3: IOC (Immediate-or-Cancel) Orders ===');

engine.submit('BTC/USDT', engine.createOrder('frank', Side.Sell, 50500, 0.3, OrderType.LMT));

displayDepth('BTC/USDT', '📊 Order Book Before IOC Order Execution:');

const iocOrder = engine.createOrder('grace', Side.Buy, 0, 0.8, OrderType.IOC);
console.log('\n📝 Placing IOC Buy Order (0.8 BTC):');
const iocTrades = engine.submit('BTC/USDT', iocOrder);

displayDepth('BTC/USDT', '📊 Order Book After IOC Order (Remaining Cancelled):');

await sleep(1000);

// Demo 4: FOK Orders
console.log('\n\n=== Demo 4: FOK (Fill-or-Kill) Orders ===');

// Add liquidity for FOK demo
engine.submit('BTC/USDT', engine.createOrder('henry', Side.Sell, 50600, 0.5, OrderType.LMT));
engine.submit('BTC/USDT', engine.createOrder('iris', Side.Sell, 50600, 0.5, OrderType.LMT));

displayDepth('BTC/USDT', '📊 Order Book Before FOK Order Execution:');

// Successful FOK
const successfulFOK = engine.createOrder('jack', Side.Buy, 50600, 1.0, OrderType.FOK);
console.log('\n📝 Placing FOK Buy Order (1.0 BTC - Can be Fully Filled):');
engine.submit('BTC/USDT', successfulFOK);

displayDepth('BTC/USDT', '📊 Order Book After Successful FOK Execution:');

// Failed FOK
const failedFOK = engine.createOrder('kate', Side.Buy, 50600, 2.0, OrderType.FOK);
console.log('\n📝 Placing FOK Buy Order (2.0 BTC - Cannot be Fully Filled):');
const fokTrades = engine.submit('BTC/USDT', failedFOK);
console.log(`FOK Order ${fokTrades.length === 0 ? 'Cancelled' : 'Partially Filled'}`);

await sleep(1000);

// Demo 5: Order Cancellation
console.log('\n\n=== Demo 5: Order Cancellation ===');

const orderToCancel = engine.createOrder('leo', Side.Buy, 50000, 1.0, OrderType.LMT);
engine.submit('BTC/USDT', orderToCancel);

displayDepth('BTC/USDT', '📊 Order Book Before Cancellation:');

console.log('\n📝 Cancelling Order:');
engine.cancel('BTC/USDT', orderToCancel.id);

displayDepth('BTC/USDT', '📊 Order Book After Cancellation:');

await sleep(1000);

// Demo 6: Multiple Symbols
console.log('\n\n=== Demo 6: Multiple Trading Pair Support ===');

// Add ETH/USDT trading
engine.submit('ETH/USDT', engine.createOrder('alice', Side.Sell, 3000, 10.0, OrderType.LMT));
engine.submit('ETH/USDT', engine.createOrder('bob', Side.Buy, 2950, 5.0, OrderType.LMT));
engine.submit('ETH/USDT', engine.createOrder('charlie', Side.Buy, 2900, 8.0, OrderType.LMT));

console.log('\n📝 ETH/USDT Trading Pair:');
displayDepth('ETH/USDT', '📊 ETH/USDT Order Book:');

console.log(`\n🌐 Currently Supported Trading Pairs: ${engine.getSymbols().join(', ')}`);

// Final Statistics
console.log('\n\n=== Final Market Statistics ===');

['BTC/USDT', 'ETH/USDT'].forEach(symbol => {
    if (engine.hasSymbol(symbol)) {
        displayStats(symbol);
    }
});

console.log('\n✅ Demo Completed!');
console.log('\n📝 Demo Summary:');
console.log('  ✓ Limit Order Matching');
console.log('  ✓ Market Order Execution');
console.log('  ✓ IOC Order Processing');
console.log('  ✓ FOK Order Processing');
console.log('  ✓ Order Cancellation');
console.log('  ✓ Multiple Trading Pair Support');
console.log('  ✓ Real-time Event Notifications');
console.log('  ✓ Market Data Statistics');

// Performance demo
console.log('\n\n=== Performance Test (1000 Orders) ===');
const startTime = Date.now();

for (let i = 0; i < 1000; i++) {
    const price = 50000 + Math.floor(Math.random() * 1000);
    const qty = Math.random() * 2;
    const side = Math.random() > 0.5 ? Side.Buy : Side.Sell;

    const order = engine.createOrder('perf-test', side, price, qty, OrderType.LMT);
    engine.submit('BTC/USDT', order);
}

const endTime = Date.now();
const duration = endTime - startTime;
const ordersPerSecond = Math.round(1000 / (duration / 1000));

console.log(`⚡ Processing 1000 orders took: ${duration}ms`);
console.log(`🚀 Order Processing Speed: ${ordersPerSecond} orders/second`);

// Show final state
displayStats('BTC/USDT');