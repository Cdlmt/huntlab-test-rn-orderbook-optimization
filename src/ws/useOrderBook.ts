import { useEffect, useRef, useState, useMemo } from 'react';
import { BookPatch, OrderBook, ConnectionState, Level } from '../types/orderbook';

const WS_URL = 'wss://ws-feed.exchange.coinbase.com'; // Mock URL for demo
const THROTTLE_MS = 120;
const HEARTBEAT_INTERVAL_MS = 15000;
const MAX_BACKOFF_MS = 5000;
const INITIAL_BACKOFF_MS = 200;

export function useOrderBook(pair: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const bufferRef = useRef<BookPatch[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const backoffRef = useRef<number>(INITIAL_BACKOFF_MS);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUnmountedRef = useRef<boolean>(false);

  const [state, setState] = useState<ConnectionState>('connecting');
  const [book, setBook] = useState<OrderBook>({ bids: [], asks: [] });

  const flush = () => {
    if (!bufferRef.current.length || isUnmountedRef.current) return;
    
    const batch = bufferRef.current.splice(0, bufferRef.current.length);
    setBook(prev => applyPatches(prev, batch));
  };

  useEffect(() => {
    isUnmountedRef.current = false;
    
    const startHeartbeat = () => {
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
      }
      
      heartbeatTimerRef.current = setInterval(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          try {
            wsRef.current.send(JSON.stringify({ type: 'ping' }));
          } catch (error) {
            console.warn('Failed to send heartbeat:', error);
          }
        }
      }, HEARTBEAT_INTERVAL_MS);
    };

    const stopHeartbeat = () => {
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };

    const connect = () => {
      if (isUnmountedRef.current) return;

      setState(prev => prev === 'connecting' ? 'connecting' : 'reconnecting');
      
      try {
        // For testing, we'll simulate WebSocket with mock data
        wsRef.current = new WebSocket(WS_URL);
        
        wsRef.current.onopen = () => {
          if (isUnmountedRef.current) return;
          
          setState('open');
          backoffRef.current = INITIAL_BACKOFF_MS;
          startHeartbeat();
          
          // Subscribe to order book
          try {
            wsRef.current?.send(JSON.stringify({
              type: 'subscribe',
              product_ids: [pair],
              channels: ['level2'],
            }));
          } catch (error) {
            console.warn('Failed to subscribe:', error);
          }
        };

        wsRef.current.onmessage = (event) => {
          if (isUnmountedRef.current) return;
          
          try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'snapshot' || data.type === 'l2update') {
              const patch: BookPatch = {
                bids: data.bids,
                asks: data.asks,
              };
              bufferRef.current.push(patch);
            }
          } catch (error) {
            console.warn('Failed to parse message:', error);
          }
        };

        wsRef.current.onerror = (error) => {
          if (isUnmountedRef.current) return;
          setState('error');
          console.error('WebSocket error:', error);
        };

        wsRef.current.onclose = () => {
          if (isUnmountedRef.current) return;
          
          stopHeartbeat();
          setState('reconnecting');
          
          // Exponential backoff with max cap
          const currentBackoff = backoffRef.current;
          backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF_MS);
          
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, currentBackoff);
        };
      } catch (error) {
        console.error('Failed to create WebSocket:', error);
        setState('error');
      }
    };

    // Start connection
    connect();
    
    // Start flush timer for batching
    flushTimerRef.current = setInterval(flush, THROTTLE_MS);

    // Cleanup on unmount
    return () => {
      isUnmountedRef.current = true;
      
      stopHeartbeat();
      
      if (flushTimerRef.current) {
        clearInterval(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      
      bufferRef.current = [];
    };
  }, [pair]);

  return useMemo(() => ({ state, book }), [state, book]);
}

function applyPatches(prev: OrderBook, patches: BookPatch[]): OrderBook {
  const bidsMap = new Map<number, number>();
  const asksMap = new Map<number, number>();
  
  // Start with previous levels
  prev.bids.forEach(([price, size]) => bidsMap.set(price, size));
  prev.asks.forEach(([price, size]) => asksMap.set(price, size));
  
  // Apply all patches in order
  patches.forEach(patch => {
    if (patch.bids) {
      patch.bids.forEach(([price, size]) => {
        if (size === 0) {
          bidsMap.delete(price);
        } else {
          bidsMap.set(price, size);
        }
      });
    }
    
    if (patch.asks) {
      patch.asks.forEach(([price, size]) => {
        if (size === 0) {
          asksMap.delete(price);
        } else {
          asksMap.set(price, size);
        }
      });
    }
  });
  
  // Convert maps back to sorted arrays
  const bids: Level[] = Array.from(bidsMap.entries())
    .sort((a, b) => b[0] - a[0]) // Descending order for bids
    .slice(0, 20); // Keep top 20 levels
  
  const asks: Level[] = Array.from(asksMap.entries())
    .sort((a, b) => a[0] - b[0]) // Ascending order for asks
    .slice(0, 20); // Keep top 20 levels
  
  return { bids, asks };
}

