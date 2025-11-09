export type Level = readonly [number, number]; // [price, size]

export interface BookPatch {
  bids?: Level[];
  asks?: Level[];
}

export interface OrderBook {
  bids: Level[];
  asks: Level[];
}

export type ConnectionState = 'connecting' | 'open' | 'reconnecting' | 'closed' | 'error';

export interface OrderBookRow {
  side: 'bid' | 'ask';
  price: number;
  size: number;
  total: number;
}

export interface PlaceOrderRequest {
  side: 'buy' | 'sell';
  price: number;
  size: number;
}

export interface PlaceOrderResponse {
  id: string;
  status: 'accepted' | 'rejected';
}

