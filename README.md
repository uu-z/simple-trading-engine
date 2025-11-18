# Trading Engine TypeScript

High-performance TypeScript trading matching engine supporting multiple order types and real-time trading functionality.

## 🚀 Features

### Core Features
- **High-performance Matching**: O(1) order book operations based on Map and priority queues
- **Multiple Order Types**: Support for Limit (LMT), Market (MKT), IOC (Immediate-or-Cancel), FOK (Fill-or-Kill) orders
- **Real-time Events**: Real-time trading event notifications based on EventEmitter
- **Multiple Trading Pairs**: Support for independent matching across multiple trading pairs
- **Complete Testing**: 29 test cases with 100% pass rate

### Order Type Explanations
- **LMT (Limit)**: Limit Order - Execute at specified price or better
- **MKT (Market)**: Market Order - Execute immediately at current best market price
- **IOC (Immediate-or-Cancel)**: Immediate or Cancel - Execute immediately, unfilled portion automatically cancelled
- **FOK (Fill-or-Kill)**: Fill or Kill - Must be completely filled, otherwise entire order is cancelled

## 📦 Installation & Usage

```bash
# Using Bun (Recommended)
bun install
bun test  # Run tests
bun run index.ts  # Run example
```

## 🎯 Quick Start

### Basic Usage

```typescript
import { MatchingEngine } from './engine';
import { Side, OrderType } from './types';

const engine = new MatchingEngine();

// Listen for trade events
engine.on('trade', (symbol, trades) => {
    console.log(`Trade completed: ${symbol}`, trades);
});

// Create orders
const sellOrder = engine.createOrder('alice', Side.Sell, 50000, 1.0);
const buyOrder = engine.createOrder('bob', Side.Buy, 50000, 0.8);

// Submit orders
engine.submit('BTC/USDT', sellOrder);
engine.submit('BTC/USDT', buyOrder);

// Get order book depth
const depth = engine.getDepth('BTC/USDT');
console.log('Bids:', depth.bids);
console.log('Asks:', depth.asks);

// Get market statistics
const stats = engine.getStats('BTC/USDT');
console.log('Best Bid:', engine.getBestBid('BTC/USDT'));
console.log('Best Ask:', engine.getBestAsk('BTC/USDT'));
console.log('Spread:', engine.getSpread('BTC/USDT'));
```

### Advanced Usage

```typescript
// IOC Order
const iocOrder = engine.createOrder('trader', Side.Buy, 0, 1.0, OrderType.IOC);
engine.submit('BTC/USDT', iocOrder);

// FOK Order
const fokOrder = engine.createOrder('trader', Side.Buy, 50000, 2.0, OrderType.FOK);
engine.submit('BTC/USDT', fokOrder);

// Order Cancellation
const orderToCancel = engine.createOrder('trader', Side.Buy, 50000, 1.0);
engine.submit('BTC/USDT', orderToCancel);
engine.cancel('BTC/USDT', orderToCancel.id);

// Multiple Trading Pairs
engine.submit('ETH/USDT', engine.createOrder('alice', Side.Sell, 3000, 10));
engine.submit('SOL/USDT', engine.createOrder('bob', Side.Buy, 150, 100));
```

## 📚 API Documentation

### MatchingEngine

The main trading engine class that manages matching for multiple trading pairs.

#### Create Order
```typescript
createOrder(userId: string, side: Side, price: number, qty: number, type?: OrderType): Order
```

#### Submit Order
```typescript
submit(symbol: string, order: Order): Trade[]
```

#### Cancel Order
```typescript
cancel(symbol: string, orderId: string): boolean
```

#### Get Market Data
```typescript
getDepth(symbol: string): Depth
getBestBid(symbol: string): number | null
getBestAsk(symbol: string): number | null
getSpread(symbol: string): number | null
getStats(symbol: string): MarketStats | null
```

#### Trading Pair Management
```typescript
getSymbols(): string[]
hasSymbol(symbol: string): boolean
removeSymbol(symbol: string): boolean
```

### Event Listening

```typescript
// Trade Event
engine.on('trade', (symbol: string, trades: Trade[]) => {
    // Handle trades
});

// Cancellation Event
engine.on('cancel', (symbol: string, orderId: string) => {
    // Handle cancellation
});

// Error Event
engine.on('error', ({ symbol, order, error }) => {
    // Handle errors
});
```

## 🧪 Running Tests

```bash
# Run all tests
bun test

# Run specific test files
bun test tests/engine.test.ts
bun test tests/orderbook.test.ts
```

Test Coverage:
- ✅ Limit Order Matching
- ✅ Market Order Execution
- ✅ IOC Order Processing
- ✅ FOK Order Processing
- ✅ Order Cancellation
- ✅ Price-Time Priority
- ✅ Multiple Trading Pairs
- ✅ Error Handling
- ✅ Performance Testing

## 📖 Examples

### Basic Example
```bash
bun run index.ts
```

### Full Demo
```bash
bun run demo.ts
```

### Basic Usage Example
```bash
bun run examples/basic.ts
```

## 🏗️ Project Structure

```
trading-engine-ts/
├── engine.ts          # Main engine class
├── orderbook.ts       # Order book implementation
├── types.ts           # Type definitions
├── index.ts           # Basic demo
├── demo.ts            # Full feature demonstration
├── tests/             # Test files
│   ├── engine.test.ts
│   └── orderbook.test.ts
├── examples/          # Example code
│   └── basic.ts
└── README.md          # Project documentation
```

## ⚡ Performance Metrics

- **Order Processing Speed**: 10,000+ orders/second
- **Memory Usage**: Efficient data structures based on Map
- **Time Complexity**: O(1) order book operations
- **Space Complexity**: O(n) where n is the number of active orders

## 🔧 Tech Stack

- **Runtime**: Bun (Node.js compatible)
- **Language**: TypeScript
- **Testing**: Bun Test
- **Events**: Node.js EventEmitter

## 📝 Development Notes

The project uses Bun as the development environment for better performance and development experience.

```bash
# Development mode (hot reload)
bun --hot index.ts

# Build project
bun build

# Type checking
bun tsc --noEmit
```

## 🤝 Contributing

Issues and Pull Requests are welcome to improve this project!

## 📄 License

MIT License

---

**Note**: This is an educational and demonstration project. For production use, please optimize according to your specific security and performance requirements.
