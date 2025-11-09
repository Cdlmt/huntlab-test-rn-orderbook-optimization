import React, { useState } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View,
  Text,
} from 'react-native';
import { OrderBook } from './src/screens/OrderBook';
import { PlaceOrder } from './src/screens/PlaceOrder';

const MOCK_TOKEN = 'mock-auth-token-12345'; // Don't hardcode in production

function App(): JSX.Element {
  const [pair] = useState('XBT/EUR');

  const handlePlaceOrder = (side: 'buy' | 'sell', price: number) => {
    console.log(`Place order: ${side} at ${price}`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0d1117" />
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Kraken Pro - Order Book</Text>
          <Text style={styles.headerSubtitle}>{pair}</Text>
        </View>

        <OrderBook pair={pair} onPlaceOrder={handlePlaceOrder} />

        <PlaceOrder token={MOCK_TOKEN} currentPrice={40000} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  container: {
    flex: 1,
    backgroundColor: '#0d1117',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#161b22',
    borderBottomWidth: 1,
    borderBottomColor: '#30363d',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#c9d1d9',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#8b949e',
    marginTop: 4,
  },
});

export default App;

