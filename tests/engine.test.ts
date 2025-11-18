import { test, expect, describe, beforeEach } from "bun:test";
import { MatchingEngine } from "../engine";
import { Side, OrderType } from "../types";

describe("Trading Engine Tests", () => {
    let engine: MatchingEngine;

    beforeEach(() => {
        engine = new MatchingEngine();
    });

    test("should create simple limit order", () => {
        const order = engine.createOrder("user1", Side.Buy, 100, 1.5);
        expect(order.id).toBeDefined();
        expect(order.userId).toBe("user1");
        expect(order.side).toBe(Side.Buy);
        expect(order.price).toBe(100);
        expect(order.qty).toBe(1.5);
        expect(order.type).toBe(OrderType.LMT);
    });

    test("should match simple buy and sell orders", () => {
        const sellOrder = engine.createOrder("user1", Side.Sell, 100, 1.0);
        const buyOrder = engine.createOrder("user2", Side.Buy, 100, 0.8);

        // Submit sell order first (creates the order book)
        engine.submit("BTC/USDT", sellOrder);

        // Submit buy order that should match
        const trades = engine.submit("BTC/USDT", buyOrder);

        expect(trades.length).toBe(1);
        expect(trades[0].price).toBe(100);
        expect(trades[0].qty).toBe(0.8);
        expect(trades[0].makerId).toBe(sellOrder.id);
        expect(trades[0].takerId).toBe(buyOrder.id);
    });

    test("should handle market orders", () => {
        const sellOrder1 = engine.createOrder("user1", Side.Sell, 100, 1.0);
        const sellOrder2 = engine.createOrder("user1", Side.Sell, 101, 0.5);

        engine.submit("BTC/USDT", sellOrder1);
        engine.submit("BTC/USDT", sellOrder2);

        const marketBuy = engine.createOrder("user2", Side.Buy, 0, 1.2, OrderType.MKT);
        const trades = engine.submit("BTC/USDT", marketBuy);

        expect(trades.length).toBe(2);
        expect(trades[0].price).toBe(100);
        expect(trades[0].qty).toBe(1.0);
        expect(trades[1].price).toBe(101);
        expect(trades[1].qty).toBeCloseTo(0.2, 10);
    });

    test("should handle IOC orders", () => {
        const sellOrder = engine.createOrder("user1", Side.Sell, 100, 0.5);
        engine.submit("BTC/USDT", sellOrder);

        const iocBuy = engine.createOrder("user2", Side.Buy, 0, 1.0, OrderType.IOC);
        const trades = engine.submit("BTC/USDT", iocBuy);

        expect(trades.length).toBe(1);
        expect(trades[0].qty).toBe(0.5);
        // Remaining 0.5 should be cancelled (no remaining order in book)
    });

    test("should handle FOK orders - full fill", () => {
        const sellOrder1 = engine.createOrder("user1", Side.Sell, 100, 0.8);
        const sellOrder2 = engine.createOrder("user1", Side.Sell, 100, 0.3);

        engine.submit("BTC/USDT", sellOrder1);
        engine.submit("BTC/USDT", sellOrder2);

        const fokBuy = engine.createOrder("user2", Side.Buy, 100, 1.0, OrderType.FOK);
        const trades = engine.submit("BTC/USDT", fokBuy);

        expect(trades.length).toBe(2);
        expect(trades.reduce((sum, t) => sum + t.qty, 0)).toBe(1.0);
    });

    test("should handle FOK orders - partial fill should be cancelled", () => {
        const sellOrder = engine.createOrder("user1", Side.Sell, 100, 0.5);
        engine.submit("BTC/USDT", sellOrder);

        const fokBuy = engine.createOrder("user2", Side.Buy, 100, 1.0, OrderType.FOK);
        const trades = engine.submit("BTC/USDT", fokBuy);

        expect(trades.length).toBe(0);
    });

    test("should handle order cancellation", () => {
        const order = engine.createOrder("user1", Side.Buy, 100, 1.0);
        engine.submit("BTC/USDT", order);

        const cancelled = engine.cancel("BTC/USDT", order.id);
        expect(cancelled).toBe(true);

        const depth = engine.getDepth("BTC/USDT");
        expect(depth.bids.length).toBe(0);
    });

    test("should return false when cancelling non-existent order", () => {
        const cancelled = engine.cancel("BTC/USDT", "non-existent");
        expect(cancelled).toBe(false);
    });

    test("should provide correct order book depth", () => {
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 99, 1.0));
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 98, 0.5));
        engine.submit("BTC/USDT", engine.createOrder("user2", Side.Sell, 101, 0.8));
        engine.submit("BTC/USDT", engine.createOrder("user2", Side.Sell, 102, 1.2));

        const depth = engine.getDepth("BTC/USDT");

        expect(depth.bids).toHaveLength(2);
        expect(depth.bids[0].price).toBe(99);
        expect(depth.bids[0].volume).toBe(1.0);
        expect(depth.bids[1].price).toBe(98);
        expect(depth.bids[1].volume).toBe(0.5);

        expect(depth.asks).toHaveLength(2);
        expect(depth.asks[0].price).toBe(101);
        expect(depth.asks[0].volume).toBe(0.8);
        expect(depth.asks[1].price).toBe(102);
        expect(depth.asks[1].volume).toBe(1.2);
    });

    test("should calculate spread correctly", () => {
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 99, 1.0));
        engine.submit("BTC/USDT", engine.createOrder("user2", Side.Sell, 101, 1.0));

        expect(engine.getBestBid("BTC/USDT")).toBe(99);
        expect(engine.getBestAsk("BTC/USDT")).toBe(101);
        expect(engine.getSpread("BTC/USDT")).toBe(2);
    });

    test("should handle empty order book", () => {
        expect(engine.getBestBid("BTC/USDT")).toBeNull();
        expect(engine.getBestAsk("BTC/USDT")).toBeNull();
        expect(engine.getSpread("BTC/USDT")).toBeNull();
    });

    test("should provide order book statistics", () => {
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 99, 1.0));
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 98, 0.5));
        engine.submit("BTC/USDT", engine.createOrder("user2", Side.Sell, 101, 0.8));

        const stats = engine.getStats("BTC/USDT");

        expect(stats).not.toBeNull();
        expect(stats!.symbol).toBe("BTC/USDT");
        expect(stats!.bidCount).toBe(2);
        expect(stats!.askCount).toBe(1);
        expect(stats!.totalBidVolume).toBe(1.5);
        expect(stats!.totalAskVolume).toBe(0.8);
    });

    test("should manage multiple symbols", () => {
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 50000, 1));
        engine.submit("ETH/USDT", engine.createOrder("user1", Side.Buy, 3000, 1));

        expect(engine.getSymbols()).toEqual(["BTC/USDT", "ETH/USDT"]);
        expect(engine.hasSymbol("BTC/USDT")).toBe(true);
        expect(engine.hasSymbol("SOL/USDT")).toBe(false);
    });

    test("should remove symbols", () => {
        engine.submit("BTC/USDT", engine.createOrder("user1", Side.Buy, 50000, 1));
        expect(engine.hasSymbol("BTC/USDT")).toBe(true);

        const removed = engine.removeSymbol("BTC/USDT");
        expect(removed).toBe(true);
        expect(engine.hasSymbol("BTC/USDT")).toBe(false);
    });

    test("should validate orders", () => {
        expect(() => {
            engine.submit("BTC/USDT", {
                id: "",
                userId: "user1",
                side: Side.Buy,
                price: 100,
                qty: 1,
                type: OrderType.LMT,
                ts: Date.now()
            });
        }).toThrow("Order ID is required");

        expect(() => {
            engine.submit("BTC/USDT", {
                id: "test",
                userId: "",
                side: Side.Buy,
                price: 100,
                qty: 1,
                type: OrderType.LMT,
                ts: Date.now()
            });
        }).toThrow("User ID is required");

        expect(() => {
            engine.submit("BTC/USDT", {
                id: "test",
                userId: "user1",
                side: Side.Buy,
                price: 100,
                qty: -1,
                type: OrderType.LMT,
                ts: Date.now()
            });
        }).toThrow("Order quantity must be positive");
    });

    test("should emit events", (done) => {
        let tradeEventFired = false;

        engine.on('trade', (symbol, trades) => {
            expect(symbol).toBe("BTC/USDT");
            expect(trades.length).toBe(1);
            tradeEventFired = true;
        });

        engine.on('cancel', (symbol, orderId) => {
            expect(symbol).toBe("BTC/USDT");
            expect(orderId).toBeDefined();
        });

        const sellOrder = engine.createOrder("user1", Side.Sell, 100, 1);
        engine.submit("BTC/USDT", sellOrder);

        const buyOrder = engine.createOrder("user2", Side.Buy, 100, 0.5);
        engine.submit("BTC/USDT", buyOrder);

        setTimeout(() => {
            expect(tradeEventFired).toBe(true);
            done();
        }, 10);
    });
});