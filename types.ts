/**
 * Order side (buy/sell)
 */
export enum Side {
    Buy = 'Buy',
    Sell = 'Sell'
}

/**
 * Order execution types
 * - LMT: Limit order - executes only at specified price or better
 * - MKT: Market order - executes immediately at current market price
 * - IOC: Immediate-or-Cancel - must execute immediately, any unfilled portion is cancelled
 * - FOK: Fill-or-Kill - must execute the full quantity immediately or be cancelled entirely
 */
export enum OrderType {
    LMT = 'LMT',
    MKT = 'MKT',
    IOC = 'IOC',
    FOK = 'FOK'
}

/**
 * Represents a trading order
 */
export interface Order {
    /** Unique order identifier */
    id: string;
    /** User identifier who placed the order */
    userId: string;
    /** Order side (buy or sell) */
    side: Side;
    /** Order price (0 for market orders) */
    price: number;
    /** Order quantity */
    qty: number;
    /** Order execution type */
    type: OrderType;
    /** Client timestamp for time priority */
    ts: number;
}

/**
 * Represents a completed trade
 */
export interface Trade {
    /** ID of the maker order (resting order) */
    makerId: string;
    /** ID of the taker order (incoming order) */
    takerId: string;
    /** Execution price */
    price: number;
    /** Execution quantity */
    qty: number;
    /** Execution timestamp */
    ts: number;
}

/**
 * Order book depth level
 */
export interface Level {
    /** Price level */
    price: number;
    /** Total volume at this price level */
    volume: number;
}

/**
 * Order book snapshot with bids and asks
 */
export interface Depth {
    /** Ask orders (sorted by price ascending) */
    asks: Level[];
    /** Bid orders (sorted by price descending) */
    bids: Level[];
}