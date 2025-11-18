import { test, expect, describe, beforeEach } from "bun:test";
import { OrderBook } from "../orderbook";
import { Side, OrderType } from "../types";

describe("OrderBook Tests", () => {
    let book: OrderBook;

    beforeEach(() => {
        book = new OrderBook();
    });

    const createOrder = (side: Side, price: number, qty: number, type: OrderType = OrderType.LMT) => ({
        id: `order-${Date.now()}-${Math.random()}`,
        userId: "user1",
        side,
        price,
        qty,
        type,
        ts: Date.now()
    });

    test("should add limit order to book", () => {
        const order = createOrder(Side.Buy, 100, 1.0);
        const trades = book.submit(order);

        expect(trades.length).toBe(0);

        const depth = book.depth();
        expect(depth.bids).toHaveLength(1);
        expect(depth.bids[0].price).toBe(100);
        expect(depth.bids[0].volume).toBe(1.0);
    });

    test("should match crossing limit orders", () => {
        const sellOrder = createOrder(Side.Sell, 100, 1.0);
        const buyOrder = createOrder(Side.Buy, 100, 0.8);

        book.submit(sellOrder);
        const trades = book.submit(buyOrder);

        expect(trades.length).toBe(1);
        expect(trades[0].price).toBe(100);
        expect(trades[0].qty).toBe(0.8);
        expect(trades[0].makerId).toBe(sellOrder.id);
        expect(trades[0].takerId).toBe(buyOrder.id);

        const depth = book.depth();
        expect(depth.asks).toHaveLength(1);
        expect(depth.asks[0].volume).toBeCloseTo(0.2, 10); // Remaining sell order
    });

    test("should maintain price-time priority", () => {
        const ts = Date.now();
        const order1 = { ...createOrder(Side.Buy, 100, 1.0), ts };
        const order2 = { ...createOrder(Side.Buy, 100, 1.0), ts: ts + 1 };

        book.submit(order1);
        book.submit(order2);

        const sellOrder = createOrder(Side.Sell, 100, 1.2);
        const trades = book.submit(sellOrder);

        expect(trades.length).toBe(2);
        // First order should be fully matched
        expect(trades[0].makerId).toBe(order1.id);
        expect(trades[0].qty).toBe(1.0);
        // Second order should be partially matched
        expect(trades[1].makerId).toBe(order2.id);
        expect(trades[1].qty).toBeCloseTo(0.2, 10);
    });

    test("should handle market orders correctly", () => {
        book.submit(createOrder(Side.Sell, 100, 1.0));
        book.submit(createOrder(Side.Sell, 101, 0.5));

        const marketBuy = createOrder(Side.Buy, 0, 1.2, OrderType.MKT);
        const trades = book.submit(marketBuy);

        expect(trades.length).toBe(2);
        expect(trades[0].price).toBe(100);
        expect(trades[0].qty).toBe(1.0);
        expect(trades[1].price).toBe(101);
        expect(trades[1].qty).toBeCloseTo(0.2, 10);
    });

    test("should handle IOC orders", () => {
        book.submit(createOrder(Side.Sell, 100, 0.5));

        const iocBuy = createOrder(Side.Buy, 0, 1.0, OrderType.IOC);
        const trades = book.submit(iocBuy);

        expect(trades.length).toBe(1);
        expect(trades[0].qty).toBe(0.5);

        // No remaining order should be in the book
        const depth = book.depth();
        expect(depth.bids.length).toBe(0);
    });

    test("should handle FOK orders - full fill", () => {
        book.submit(createOrder(Side.Sell, 100, 0.8));
        book.submit(createOrder(Side.Sell, 100, 0.3));

        const fokBuy = createOrder(Side.Buy, 100, 1.0, OrderType.FOK);
        const trades = book.submit(fokBuy);

        expect(trades.length).toBe(2);
        expect(trades.reduce((sum, t) => sum + t.qty, 0)).toBe(1.0);
    });

    test("should handle FOK orders - no fill when partial", () => {
        book.submit(createOrder(Side.Sell, 100, 0.5));

        const fokBuy = createOrder(Side.Buy, 100, 1.0, OrderType.FOK);
        const trades = book.submit(fokBuy);

        expect(trades.length).toBe(0);

        // Original sell order should still be there
        const depth = book.depth();
        expect(depth.asks.length).toBe(1);
        expect(depth.asks[0].volume).toBe(0.5);
    });

    test("should cancel orders correctly", () => {
        const order = createOrder(Side.Buy, 100, 1.0);
        book.submit(order);

        const cancelled = book.cancel(order.id);
        expect(cancelled).toBe(true);

        const depth = book.depth();
        expect(depth.bids.length).toBe(0);
    });

    test("should return false for cancelling non-existent order", () => {
        const cancelled = book.cancel("non-existent");
        expect(cancelled).toBe(false);
    });

    test("should provide best bid/ask prices", () => {
        book.submit(createOrder(Side.Buy, 99, 1.0));
        book.submit(createOrder(Side.Buy, 98, 1.0));
        book.submit(createOrder(Side.Sell, 101, 1.0));
        book.submit(createOrder(Side.Sell, 102, 1.0));

        expect(book.getBestBid()).toBe(99);
        expect(book.getBestAsk()).toBe(101);
        expect(book.getSpread()).toBe(2);
    });

    test("should return null for empty book", () => {
        expect(book.getBestBid()).toBeNull();
        expect(book.getBestAsk()).toBeNull();
        expect(book.getSpread()).toBeNull();
    });

    test("should handle large orders efficiently", () => {
        // Add many orders at different price levels
        for (let i = 0; i < 100; i++) {
            book.submit(createOrder(Side.Buy, 100 - i, 1.0));
        }

        expect(book.getBestBid()).toBe(100);

        // Match with a large sell order
        const largeSell = createOrder(Side.Sell, 0, 50, OrderType.MKT);
        const trades = book.submit(largeSell);

        expect(trades.length).toBe(50);
        expect(book.getBestBid()).toBe(50);
    });

    test("should validate orders", () => {
        expect(() => {
            book.submit({ ...createOrder(Side.Buy, 100, 1.0), id: "" });
        }).toThrow("Order ID is required");

        expect(() => {
            book.submit({ ...createOrder(Side.Buy, 100, 1.0), userId: "" });
        }).toThrow("User ID is required");

        expect(() => {
            book.submit({ ...createOrder(Side.Buy, 100, 0), qty: 0 });
        }).toThrow("Order quantity must be positive");

        expect(() => {
            book.submit({ ...createOrder(Side.Buy, -100, 1.0), price: -100 });
        }).toThrow("Order price must be positive for limit orders");

        expect(() => {
            book.submit({ ...createOrder(Side.Buy, 100, 1.0), type: OrderType.MKT });
        }).toThrow("MKT orders must have price 0");
    });
});