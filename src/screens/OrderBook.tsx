import React, { useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ListRenderItemInfo,
  ActivityIndicator,
} from 'react-native';
import { useMockOrderBook } from '../ws/useMockOrderBook';
import { OrderBookRow } from '../types/orderbook';
import { formatPrice, formatSize, formatTotal } from '../utils/format';

const ITEM_HEIGHT = 40;

const OrderBookItem = React.memo<{ item: OrderBookRow; renderCount: React.MutableRefObject<number> }>(
  ({ item, renderCount }) => {
    useEffect(() => {
      renderCount.current++;
    });

    return (
      <View style={[styles.row, item.side === 'bid' ? styles.bidRow : styles.askRow]}>
        <Text style={[styles.cell, styles.priceText, item.side === 'bid' ? styles.bidText : styles.askText]}>
          {formatPrice(item.price)}
        </Text>
        <Text style={styles.cell}>{formatSize(item.size)}</Text>
        <Text style={styles.cell}>{formatTotal(item.total)}</Text>
      </View>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.item.price === nextProps.item.price &&
      prevProps.item.size === nextProps.item.size &&
      prevProps.item.total === nextProps.item.total
    );
  }
);

OrderBookItem.displayName = 'OrderBookItem';

export const OrderBook: React.FC<{ pair: string; onPlaceOrder: (side: 'buy' | 'sell', price: number) => void }> = ({
  pair,
  onPlaceOrder,
}) => {
  const { state, book } = useMockOrderBook(pair);
  const renderCountRef = useRef(0);
  const lastResetRef = useRef(Date.now());

  // Reset render count every 5 seconds for metrics
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - lastResetRef.current) / 1000;
      
      if (__DEV__) {
        console.log(`[OrderBook Metrics] Renders in ${elapsed.toFixed(1)}s: ${renderCountRef.current}`);
      }
      
      renderCountRef.current = 0;
      lastResetRef.current = now;
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const rows = useMemo(() => {
    const result: OrderBookRow[] = [];
    let bidTotal = 0;
    let askTotal = 0;

    // Process asks (reverse to show highest first)
    for (let i = book.asks.length - 1; i >= 0; i--) {
      const [price, size] = book.asks[i];
      askTotal += size;
      result.push({
        side: 'ask',
        price,
        size,
        total: askTotal,
      });
    }

    // Process bids
    book.bids.forEach(([price, size]) => {
      bidTotal += size;
      result.push({
        side: 'bid',
        price,
        size,
        total: bidTotal,
      });
    });

    return result;
  }, [book.bids, book.asks]);

  const keyExtractor = useCallback((item: OrderBookRow, index: number) => {
    return `${item.side}-${item.price}-${index}`;
  }, []);

  const renderItem = useCallback(
    (info: ListRenderItemInfo<OrderBookRow>) => {
      return <OrderBookItem item={info.item} renderCount={renderCountRef} />;
    },
    []
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: ITEM_HEIGHT,
      offset: ITEM_HEIGHT * index,
      index,
    }),
    []
  );

  const renderHeader = useCallback(() => {
    return (
      <View style={styles.header}>
        <Text style={[styles.headerCell, styles.priceHeader]}>Price (EUR)</Text>
        <Text style={styles.headerCell}>Size (XBT)</Text>
        <Text style={styles.headerCell}>Total (XBT)</Text>
      </View>
    );
  }, []);

  if (state === 'connecting') {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a73e8" />
        <Text style={styles.statusText}>Connecting...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {state === 'reconnecting' && (
        <View style={styles.reconnectingBanner}>
          <ActivityIndicator size="small" color="#fff" />
          <Text style={styles.reconnectingText}>Reconnecting...</Text>
        </View>
      )}
      
      {__DEV__ && (
        <View style={styles.devBanner}>
          <Text style={styles.devText}>
            State: {state} | Rows: {rows.length}
          </Text>
        </View>
      )}

      <FlatList
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        initialNumToRender={40}
        maxToRenderPerBatch={20}
        windowSize={7}
        removeClippedSubviews={true}
        getItemLayout={getItemLayout}
        onEndReachedThreshold={0.2}
        style={styles.list}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0d1117',
  },
  statusText: {
    marginTop: 16,
    fontSize: 16,
    color: '#c9d1d9',
  },
  reconnectingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f85149',
    padding: 8,
    gap: 8,
  },
  reconnectingText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  devBanner: {
    backgroundColor: '#1f6feb',
    padding: 8,
    alignItems: 'center',
  },
  devText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  list: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    backgroundColor: '#161b22',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#30363d',
  },
  headerCell: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#8b949e',
    textTransform: 'uppercase',
    textAlign: 'right',
  },
  priceHeader: {
    textAlign: 'left',
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 16,
    height: ITEM_HEIGHT,
    borderBottomWidth: 1,
    borderBottomColor: '#21262d',
  },
  bidRow: {
    backgroundColor: 'rgba(33, 186, 69, 0.05)',
  },
  askRow: {
    backgroundColor: 'rgba(248, 81, 73, 0.05)',
  },
  cell: {
    flex: 1,
    fontSize: 14,
    color: '#c9d1d9',
    textAlign: 'right',
    fontFamily: 'monospace',
  },
  priceText: {
    fontWeight: '600',
    textAlign: 'left',
  },
  bidText: {
    color: '#3fb950',
  },
  askText: {
    color: '#f85149',
  },
});

