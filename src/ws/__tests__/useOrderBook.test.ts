import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useOrderBook } from '../useOrderBook';

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];
  
  url: string;
  readyState: number = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: ((error: any) => void) | null = null;
  sendQueue: string[] = [];

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
    
    setTimeout(() => {
      this.readyState = 1;
      if (this.onopen) this.onopen();
    }, 10);
  }

  send(data: string) {
    this.sendQueue.push(data);
  }

  close() {
    this.readyState = 3;
    if (this.onclose) this.onclose();
  }

  simulateMessage(data: any) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }

  static reset() {
    MockWebSocket.instances = [];
  }
}

global.WebSocket = MockWebSocket as any;

describe('useOrderBook', () => {
  beforeEach(() => {
    MockWebSocket.reset();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should apply throttling and batch multiple messages', async () => {
    const { result } = renderHook(() => useOrderBook('XBT/EUR'));

    // Wait for connection
    await act(async () => {
      jest.advanceTimersByTime(20);
    });

    expect(result.current.state).toBe('connecting');

    await act(async () => {
      jest.advanceTimersByTime(20);
    });

    expect(result.current.state).toBe('open');

    const ws = MockWebSocket.instances[0];

    // Send multiple messages rapidly
    await act(async () => {
      ws.simulateMessage({
        type: 'snapshot',
        bids: [[40000, 1.5]],
        asks: [[40010, 2.0]],
      });

      ws.simulateMessage({
        type: 'l2update',
        bids: [[40001, 1.2]],
        asks: [],
      });

      ws.simulateMessage({
        type: 'l2update',
        bids: [[40002, 0.8]],
        asks: [],
      });
    });

    // Before throttle interval, book should not be updated yet
    expect(result.current.book.bids.length).toBe(0);

    // Advance time past throttle interval (120ms)
    await act(async () => {
      jest.advanceTimersByTime(150);
    });

    // Now all messages should be batched and applied
    expect(result.current.book.bids.length).toBeGreaterThan(0);
  });

  it('should trigger reconnection after unexpected close', async () => {
    const { result } = renderHook(() => useOrderBook('XBT/EUR'));

    await act(async () => {
      jest.advanceTimersByTime(50);
    });

    expect(result.current.state).toBe('open');

    const ws = MockWebSocket.instances[0];
    const initialInstanceCount = MockWebSocket.instances.length;

    // Simulate connection close
    await act(async () => {
      ws.close();
    });

    expect(result.current.state).toBe('reconnecting');

    // Advance time past initial backoff (200ms)
    await act(async () => {
      jest.advanceTimersByTime(250);
    });

    // Should have created a new WebSocket instance
    expect(MockWebSocket.instances.length).toBeGreaterThan(initialInstanceCount);
  });

  it('should send heartbeat pings periodically', async () => {
    const { result } = renderHook(() => useOrderBook('XBT/EUR'));

    await act(async () => {
      jest.advanceTimersByTime(50);
    });

    const ws = MockWebSocket.instances[0];
    const initialSendCount = ws.sendQueue.length;

    // Advance time past heartbeat interval (15000ms)
    await act(async () => {
      jest.advanceTimersByTime(16000);
    });

    // Should have sent at least one ping
    expect(ws.sendQueue.length).toBeGreaterThan(initialSendCount);
    
    const pings = ws.sendQueue.filter(msg => {
      try {
        const parsed = JSON.parse(msg);
        return parsed.type === 'ping';
      } catch {
        return false;
      }
    });
    
    expect(pings.length).toBeGreaterThan(0);
  });
});

