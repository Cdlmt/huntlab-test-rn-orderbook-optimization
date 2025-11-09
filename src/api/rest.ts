import { PlaceOrderRequest, PlaceOrderResponse } from '../types/orderbook';

export async function placeOrder(
  token: string,
  body: PlaceOrderRequest
): Promise<PlaceOrderResponse> {
  // Simulate network delay
  await new Promise(r => setTimeout(r, 300 + Math.random() * 300));
  
  // Simulate 20% failure rate
  if (Math.random() < 0.2) {
    const err = new Error('Order rejected') as any;
    err.code = 400;
    throw err;
  }
  
  return {
    id: String(Date.now()),
    status: 'accepted' as const,
  };
}

