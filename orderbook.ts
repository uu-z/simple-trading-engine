// orderBook.ts
import { Side, OrderType, type Order, type Trade, type Level, type Depth } from './types';

/**
 * Represents a price level containing multiple orders at the same price
 * Orders are queued in FIFO (first-in-first-out) order
 */
class PriceLevel {
    readonly price: number;
    private queue: Order[] = [];

    constructor(price: number) {
        this.price = price;
    }

    /** Get total volume at this price level */
    get volume(): number {
        return this.queue.reduce((sum, order) => sum + order.qty, 0);
    }

    /** Get number of orders at this price level */
    get orderCount(): number {
        return this.queue.length;
    }

    /** Add order to the end of the queue */
    push(order: Order): void {
        this.queue.push(order);
    }

    /** Remove and return the first order in queue */
    shift(): Order | undefined {
        return this.queue.shift();
    }

    /** Get the first order in queue without removing */
    peek(): Order | undefined {
        return this.queue[0];
    }

    /** Remove specific order by ID */
    remove(id: string): boolean {
        const index = this.queue.findIndex(order => order.id === id);
        if (index >= 0) {
            this.queue.splice(index, 1);
            return true;
        }
        return false;
    }

    /** Check if price level is empty */
    isEmpty(): boolean {
        return this.queue.length === 0;
    }
}

/**
 * High-performance order book implementation
 * Supports limit, market, IOC, and FOK order types
 */
export class OrderBook {
    private buy = new Map<number, PriceLevel>();   // price -> level
    private sell = new Map<number, PriceLevel>();
    private idMap = new Map<string, { order: Order; level: PriceLevel }>();

    /** Submit order and return generated trades */
    submit(order: Order): Trade[] {
        this.validateOrder(order);

        const trades: Trade[] = [];

        switch (order.type) {
            case OrderType.MKT:
                this.matchMarket(order, trades);
                break;
            case OrderType.IOC:
                this.matchIOC(order, trades);
                break;
            case OrderType.FOK:
                this.matchFOK(order, trades);
                break;
            case OrderType.LMT:
            default:
                if (!this.matchLimit(order, trades) && order.qty > 0) {
                    this.insert(order);
                }
                break;
        }

        return trades;
    }

    /** Cancel order by ID */
    cancel(id: string): boolean {
        const record = this.idMap.get(id);
        if (!record) return false;

        const removed = record.level.remove(id);
        if (removed) {
            this.idMap.delete(id);
            this.cleanEmpty(record.level.price, record.order.side);
        }

        return removed;
    }

    /** Get current order book depth */
    depth(): Depth {
        const asks = this.sortLevels(this.sell, false);
        const bids = this.sortLevels(this.buy, true);
        return { asks, bids };
    }

    /** Get best bid price */
    getBestBid(): number | null {
        return this.buy.size > 0 ? Math.max(...this.buy.keys()) : null;
    }

    /** Get best ask price */
    getBestAsk(): number | null {
        return this.sell.size > 0 ? Math.min(...this.sell.keys()) : null;
    }

    /** Get spread (best ask - best bid) */
    getSpread(): number | null {
        const bestBid = this.getBestBid();
        const bestAsk = this.getBestAsk();
        return bestBid !== null && bestAsk !== null ? bestAsk - bestBid : null;
    }

    /* ---- Private helper methods ---- */

    /** Validate order before processing */
    private validateOrder(order: Order): void {
        if (!order.id || order.id.trim() === '') {
            throw new Error('Order ID is required');
        }
        if (!order.userId || order.userId.trim() === '') {
            throw new Error('User ID is required');
        }
        if (order.qty <= 0) {
            throw new Error('Order quantity must be positive');
        }
        if (order.type === OrderType.MKT || order.type === OrderType.IOC) {
            if (order.price !== 0) {
                throw new Error(`${order.type} orders must have price 0`);
            }
        } else {
            if (order.price <= 0) {
                throw new Error('Order price must be positive for limit orders');
            }
        }
    }

    /** Insert order into order book */
    private insert(order: Order): void {
        const book = order.side === Side.Buy ? this.buy : this.sell;
        let level = book.get(order.price);

        if (!level) {
            level = new PriceLevel(order.price);
            book.set(order.price, level);
        }

        level.push(order);
        this.idMap.set(order.id, { order, level });
    }

    /** Match limit order against opposite book */
    private matchLimit(order: Order, trades: Trade[]): boolean {
        const opposite = order.side === Side.Buy ? this.sell : this.buy;

        while (order.qty > 0 && opposite.size > 0) {
            const bestPrice = this.getBestPrice(order.side, opposite);
            if (bestPrice === null) break;

            if (!this.isPriceAcceptable(order, bestPrice)) break;

            const level = opposite.get(bestPrice)!;
            this.matchAtLevel(order, level, trades);

            if (level.isEmpty()) {
                opposite.delete(bestPrice);
            }
        }

        return order.qty === 0;
    }

    /** Match market order against opposite book */
    private matchMarket(order: Order, trades: Trade[]): void {
        const opposite = order.side === Side.Buy ? this.sell : this.buy;

        while (order.qty > 0 && opposite.size > 0) {
            const bestPrice = this.getBestPrice(order.side, opposite);
            if (bestPrice === null) break;

            const level = opposite.get(bestPrice)!;
            this.matchAtLevel(order, level, trades);

            if (level.isEmpty()) {
                opposite.delete(bestPrice);
            }
        }
    }

    /** Match IOC (Immediate-or-Cancel) order */
    private matchIOC(order: Order, trades: Trade[]): void {
        if (order.type !== OrderType.IOC) return;

        this.matchMarket(order, trades);
        // Remaining quantity is automatically cancelled for IOC
    }

    /** Match FOK (Fill-or-Kill) order */
    private matchFOK(order: Order, trades: Trade[]): void {
        if (order.type !== OrderType.FOK) return;

        const opposite = order.side === Side.Buy ? this.sell : this.buy;
        const availableVolume = this.calculateAvailableVolume(order, opposite);

        if (availableVolume >= order.qty) {
            // Full fill possible - execute
            this.matchMarket(order, trades);
        }
        // If can't fill completely, order is cancelled (no action needed)
    }

    /** Calculate available volume for FOK orders */
    private calculateAvailableVolume(order: Order, opposite: Map<number, PriceLevel>): number {
        let available = 0;
        const prices = [...opposite.keys()].sort(order.side === Side.Buy ? (a, b) => a - b : (a, b) => b - a);

        for (const price of prices) {
            if (order.type !== OrderType.MKT && !this.isPriceAcceptable(order, price)) break;

            const level = opposite.get(price)!;
            available += level.volume;

            if (available >= order.qty) break;
        }

        return available;
    }

    /** Match orders at a specific price level */
    private matchAtLevel(taker: Order, level: PriceLevel, trades: Trade[]): void {
        while (taker.qty > 0 && !level.isEmpty()) {
            const maker = level.peek()!;
            const tradeQty = Math.min(taker.qty, maker.qty);

            trades.push({
                makerId: maker.id,
                takerId: taker.id,
                price: maker.price,
                qty: tradeQty,
                ts: Date.now(),
            });

            maker.qty -= tradeQty;
            taker.qty -= tradeQty;

            if (maker.qty <= 0) {
                level.shift();
                this.idMap.delete(maker.id);
            }
        }
    }

    /** Get best price for matching */
    private getBestPrice(side: Side, book: Map<number, PriceLevel>): number | null {
        if (book.size === 0) return null;

        const prices = [...book.keys()];
        return side === Side.Buy ? Math.min(...prices) : Math.max(...prices);
    }

    /** Check if price is acceptable for order */
    private isPriceAcceptable(order: Order, marketPrice: number): boolean {
        if (order.type === OrderType.MKT) return true;

        return order.side === Side.Buy ?
            order.price >= marketPrice :
            order.price <= marketPrice;
    }

    /** Sort price levels for depth display */
    private sortLevels(levels: Map<number, PriceLevel>, descending: boolean): Level[] {
        return [...levels.entries()]
            .sort((a, b) => descending ? b[0] - a[0] : a[0] - b[0])
            .map(([price, level]) => ({ price, volume: level.volume }));
    }

    /** Clean up empty price levels */
    private cleanEmpty(price: number, side: Side): void {
        const book = side === Side.Buy ? this.buy : this.sell;
        const level = book.get(price);

        if (level && level.isEmpty()) {
            book.delete(price);
        }
    }
}