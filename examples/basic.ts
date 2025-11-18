/**
 * Basic Trading Engine Usage Example
 *
 * Simple example showing core functionality:
 * - Creating orders
 * - Submitting orders
 * - Getting market data
 */

import { MatchingEngine } from '../engine';
import { Side, OrderType } from '../types';

// Create trading engine
const engine = new MatchingEngine();

// Listen to trade events
engine.on('trade', (symbol, trades) => {
    console.log(`\n💰 Trade executed on ${symbol}:`);
    trades.forEach(trade => {
        console.log(`  ${trade.qty} BTC @ $${trade.price}`);
    });
});

console.log('🚀 Basic Trading Engine Example\n');

// Add some initial liquidity (sell orders)
console.log('📝 Adding sell orders:');
engine.submit('BTC/USDT', engine.createOrder('alice', Side.Sell, 50000, 1.0));
engine.submit('BTC/USDT', engine.createOrder('bob', Side.Sell, 50100, 0.5));
engine.submit('BTC/USDT', engine.createOrder('charlie', Side.Sell, 50200, 1.5));

// Show order book depth
const depth1 = engine.getDepth('BTC/USDT');
console.log('\n📊 Order Book:');
console.log('Asks:', depth1.asks.map(a => `$${a.price} (${a.volume})`));
console.log('Bids:', depth1.bids.map(b => `$${b.price} (${b.volume})`));

// Place a buy order that matches
console.log('\n📝 Placing buy order:');
engine.submit('BTC/USDT', engine.createOrder('david', Side.Buy, 50000, 0.8));

// Show updated order book
const depth2 = engine.getDepth('BTC/USDT');
console.log('\n📊 Updated Order Book:');
console.log('Asks:', depth2.asks.map(a => `$${a.price} (${a.volume})`));
console.log('Bids:', depth2.bids.map(b => `$${b.price} (${b.volume})`));

// Show market statistics
const stats = engine.getStats('BTC/USDT');
if (stats) {
    console.log('\n📈 Market Statistics:');
    console.log(`Best Bid: $${stats.bestBid}`);
    console.log(`Best Ask: $${stats.bestAsk}`);
    console.log(`Spread: $${stats.spread}`);
    console.log(`Total Bid Volume: ${stats.totalBidVolume}`);
    console.log(`Total Ask Volume: ${stats.totalAskVolume}`);
}