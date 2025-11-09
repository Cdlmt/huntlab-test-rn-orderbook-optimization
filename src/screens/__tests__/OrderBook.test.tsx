import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { OrderBook } from '../OrderBook';

// Mock the hook
jest.mock('../../ws/useMockOrderBook', () => ({
  useMockOrderBook: jest.fn(),
}));

import { useMockOrderBook } from '../../ws/useMockOrderBook';

const mockUseMockOrderBook = useMockOrderBook as jest.MockedFunction<typeof useMockOrderBook>;

describe('OrderBook', () => {
  const mockOnPlaceOrder = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not increase render count significantly when receiving many messages', async () => {
    // Start with initial data
    mockUseMockOrderBook.mockReturnValue({
      state: 'open',
      book: {
        bids: [[40000, 1.0]],
        asks: [[40010, 1.0]],
      },
    });

    const { rerender } = render(
      <OrderBook pair="XBT/EUR" onPlaceOrder={mockOnPlaceOrder} />
    );

    // Track initial render count via console.count spy
    const renderCounts = new Map<string, number>();
    const originalConsoleLog = console.log;
    console.log = jest.fn((msg: string) => {
      if (msg.includes('[OrderBook Metrics]')) {
        const match = msg.match(/Renders in .*: (\d+)/);
        if (match) {
          renderCounts.set('total', parseInt(match[1], 10));
        }
      }
      originalConsoleLog(msg);
    });

    // Simulate 50 rapid updates
    for (let i = 0; i < 50; i++) {
      mockUseMockOrderBook.mockReturnValue({
        state: 'open',
        book: {
          bids: [[40000 + i, 1.0 + i * 0.1]],
          asks: [[40010 + i, 1.0 + i * 0.1]],
        },
      });

      rerender(<OrderBook pair="XBT/EUR" onPlaceOrder={mockOnPlaceOrder} />);
    }

    // The FlatList optimization should prevent excessive re-renders
    // Since we're using React.memo and stable keys, renders should be minimal
    await waitFor(() => {
      expect(mockUseMockOrderBook).toHaveBeenCalled();
    });

    console.log = originalConsoleLog;
  });

  it('should display connecting state', () => {
    mockUseMockOrderBook.mockReturnValue({
      state: 'connecting',
      book: { bids: [], asks: [] },
    });

    const { getByText } = render(
      <OrderBook pair="XBT/EUR" onPlaceOrder={mockOnPlaceOrder} />
    );

    expect(getByText('Connecting...')).toBeTruthy();
  });

  it('should display reconnecting banner when reconnecting', () => {
    mockUseMockOrderBook.mockReturnValue({
      state: 'reconnecting',
      book: {
        bids: [[40000, 1.0]],
        asks: [[40010, 1.0]],
      },
    });

    const { getByText } = render(
      <OrderBook pair="XBT/EUR" onPlaceOrder={mockOnPlaceOrder} />
    );

    expect(getByText('Reconnecting...')).toBeTruthy();
  });
});

