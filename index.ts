/**
 * Simple demo script using the new trading engine API
 * Maintains backward compatibility while showcasing new features
 */

import { MatchingEngine } from './engine';
import { Side, OrderType, type Order } from './types';

const engine = new MatchingEngine();

engine.on('trade', (symbol, trades) => console.log('💰 Trade executed', symbol, trades));

// Using the new API (recommended)
console.log('🚀 New API demo:');
engine.submit('BTC/USDT', engine.createOrder('user1', Side.Sell, 50000, 1));
engine.submit('BTC/USDT', engine.createOrder('user2', Side.Buy, 50000, 0.7));

// Using legacy API for backward compatibility
console.log('\n📚 Backward compatibility API demo:');
engine.submit('BTC/USDT', engine.order(Side.Buy, 51000, 0.5));

console.log('\n📊 Current depth:', engine.getDepth('BTC/USDT'));

// Show some new features
console.log('\n🆕 New features demo:');
console.log('Best bid:', engine.getBestBid('BTC/USDT'));
console.log('Best ask:', engine.getBestAsk('BTC/USDT'));
console.log('Spread:', engine.getSpread('BTC/USDT'));

const stats = engine.getStats('BTC/USDT');
if (stats) {
    console.log('Market statistics:', {
        bidCount: stats.bidCount,
        askCount: stats.askCount,
        totalBidVolume: stats.totalBidVolume,
        totalAskVolume: stats.totalAskVolume
    });
}