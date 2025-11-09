import { useState, useEffect, useRef, useMemo } from 'react';
import { OrderBook, ConnectionState, Level } from '../types/orderbook';

const THROTTLE_MS = 120;
const UPDATE_INTERVAL_MS = 30;

// Generate mock order book data for testing
export function useMockOrderBook(pair: string) {
  const [state, setState] = useState<ConnectionState>('connecting');
  const [book, setBook] = useState<OrderBook>({ bids: [], asks: [] });
  const updateTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bufferRef = useRef<{ bids: Level[]; asks: Level[] }[]>([]);
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    isUnmountedRef.current = false;
    
    // Simulate connection
    setTimeout(() => {
      if (!isUnmountedRef.current) {
        setState('open');
        
        // Initialize with snapshot
        const initialBids: Level[] = Array.from({ length: 20 }, (_, i) => [
          40000 - i * 10,
          Math.random() * 5,
        ]);
        const initialAsks: Level[] = Array.from({ length: 20 }, (_, i) => [
          40010 + i * 10,
          Math.random() * 5,
        ]);
        
        setBook({ bids: initialBids, asks: initialAsks });
      }
    }, 100);

    // Generate updates
    updateTimerRef.current = setInterval(() => {
      if (isUnmountedRef.current) return;
      
      const numUpdates = Math.floor(Math.random() * 10) + 1;
      const updates: Level[] = [];
      
      for (let i = 0; i < numUpdates; i++) {
        const price = 40000 + Math.floor(Math.random() * 200) - 100;
        const size = Math.random() * 5;
        updates.push([price, size]);
      }
      
      const isBidUpdate = Math.random() > 0.5;
      bufferRef.current.push({
        bids: isBidUpdate ? updates : [],
        asks: isBidUpdate ? [] : updates,
      });
    }, UPDATE_INTERVAL_MS);

    // Flush buffer
    const flush = () => {
      if (bufferRef.current.length === 0 || isUnmountedRef.current) return;
      
      const batch = bufferRef.current.splice(0, bufferRef.current.length);
      
      setBook(prev => {
        const bidsMap = new Map<number, number>();
        const asksMap = new Map<number, number>();
        
        prev.bids.forEach(([price, size]) => bidsMap.set(price, size));
        prev.asks.forEach(([price, size]) => asksMap.set(price, size));
        
        batch.forEach(update => {
          update.bids.forEach(([price, size]) => {
            if (size === 0) bidsMap.delete(price);
            else bidsMap.set(price, size);
          });
          update.asks.forEach(([price, size]) => {
            if (size === 0) asksMap.delete(price);
            else asksMap.set(price, size);
          });
        });
        
        const bids: Level[] = Array.from(bidsMap.entries())
          .sort((a, b) => b[0] - a[0])
          .slice(0, 20);
        
        const asks: Level[] = Array.from(asksMap.entries())
          .sort((a, b) => a[0] - b[0])
          .slice(0, 20);
        
        return { bids, asks };
      });
    };

    flushTimerRef.current = setInterval(flush, THROTTLE_MS);

    return () => {
      isUnmountedRef.current = true;
      if (updateTimerRef.current) clearInterval(updateTimerRef.current);
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
    };
  }, [pair]);

  return useMemo(() => ({ state, book }), [state, book]);
}

