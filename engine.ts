/**
 * High-performance matching engine for multiple trading symbols
 * Handles order submission, cancellation, and trade execution
 */
import { OrderBook } from './orderbook';
import { OrderType, Side, type Order, type Trade, type Depth } from './types';
import EventEmitter from 'events';

export class MatchingEngine extends EventEmitter {
    private books = new Map<string, OrderBook>(); // symbol -> orderbook

    /**
     * Create new order with auto-generated ID and timestamp
     */
    createOrder(
        userId: string,
        side: Side,
        price: number,
        qty: number,
        type: OrderType = OrderType.LMT
    ): Order {
        return {
            id: this.uuid(),
            userId,
            side,
            price,
            qty,
            type,
            ts: Date.now()
        };
    }

    /**
     * Submit order for matching
     * @param symbol Trading symbol (e.g., 'BTC/USDT')
     * @param order Order to submit
     * @returns Array of executed trades
     */
    submit(symbol: string, order: Order): Trade[] {
        let book = this.books.get(symbol);
        if (!book) {
            book = new OrderBook();
            this.books.set(symbol, book);
        }

        try {
            const trades = book.submit(order);
            if (trades.length > 0) {
                this.emit('trade', symbol, trades);
            }
            return trades;
        } catch (error) {
            this.emit('error', { symbol, order, error });
            throw error;
        }
    }

    /**
     * Cancel existing order
     * @param symbol Trading symbol
     * @param orderId Order ID to cancel
     * @returns True if order was found and cancelled
     */
    cancel(symbol: string, orderId: string): boolean {
        const book = this.books.get(symbol);
        if (!book) return false;

        const cancelled = book.cancel(orderId);
        if (cancelled) {
            this.emit('cancel', symbol, orderId);
        }
        return cancelled;
    }

    /**
     * Get current order book depth for symbol
     * @param symbol Trading symbol
     * @returns Order book depth with bids and asks
     */
    getDepth(symbol: string): Depth {
        return this.books.get(symbol)?.depth() ?? { asks: [], bids: [] };
    }

    /**
     * Get best bid price for symbol
     * @param symbol Trading symbol
     * @returns Best bid price or null if no bids
     */
    getBestBid(symbol: string): number | null {
        return this.books.get(symbol)?.getBestBid() ?? null;
    }

    /**
     * Get best ask price for symbol
     * @param symbol Trading symbol
     * @returns Best ask price or null if no asks
     */
    getBestAsk(symbol: string): number | null {
        return this.books.get(symbol)?.getBestAsk() ?? null;
    }

    /**
     * Get current spread for symbol
     * @param symbol Trading symbol
     * @returns Spread value or null if book is empty
     */
    getSpread(symbol: string): number | null {
        return this.books.get(symbol)?.getSpread() ?? null;
    }

    /**
     * Get list of all trading symbols
     */
    getSymbols(): string[] {
        return [...this.books.keys()];
    }

    /**
     * Check if symbol exists
     * @param symbol Trading symbol
     */
    hasSymbol(symbol: string): boolean {
        return this.books.has(symbol);
    }

    /**
     * Remove symbol and its order book
     * @param symbol Trading symbol
     * @returns True if symbol was removed
     */
    removeSymbol(symbol: string): boolean {
        const removed = this.books.delete(symbol);
        if (removed) {
            this.emit('symbol_removed', symbol);
        }
        return removed;
    }

    /**
     * Get order book statistics for symbol
     * @param symbol Trading symbol
     * @returns Order book statistics
     */
    getStats(symbol: string) {
        const book = this.books.get(symbol);
        if (!book) return null;

        const depth = book.depth();
        return {
            symbol,
            bidCount: depth.bids.length,
            askCount: depth.asks.length,
            totalBidVolume: depth.bids.reduce((sum, level) => sum + level.volume, 0),
            totalAskVolume: depth.asks.reduce((sum, level) => sum + level.volume, 0),
            bestBid: book.getBestBid(),
            bestAsk: book.getBestAsk(),
            spread: book.getSpread()
        };
    }

    /**
     * Generate UUID for orders
     */
    private uuid(): string {
        return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }

    // Legacy methods for backward compatibility
    /** @deprecated Use createOrder instead */
    order(side: Side, price: number, qty: number, type: OrderType = OrderType.LMT): Order {
        return this.createOrder('default-user', side, price, qty, type);
    }

    /** @deprecated Use getDepth instead */
    depth(symbol: string): Depth {
        return this.getDepth(symbol);
    }
}