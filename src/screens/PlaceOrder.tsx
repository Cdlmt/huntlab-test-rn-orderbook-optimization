import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { placeOrder } from '../api/rest';
import { PlaceOrderRequest } from '../types/orderbook';

interface PlaceOrderProps {
  token: string;
  currentPrice?: number;
}

export const PlaceOrder: React.FC<PlaceOrderProps> = ({ token, currentPrice = 40000 }) => {
  const [price, setPrice] = useState(currentPrice.toString());
  const [size, setSize] = useState('0.01');
  const [optimisticOrder, setOptimisticOrder] = useState<{
    side: 'buy' | 'sell';
    price: number;
    size: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePlaceOrder = useCallback(
    async (side: 'buy' | 'sell') => {
      const priceNum = parseFloat(price);
      const sizeNum = parseFloat(size);

      if (isNaN(priceNum) || isNaN(sizeNum) || priceNum <= 0 || sizeNum <= 0) {
        Alert.alert('Invalid Input', 'Please enter valid price and size values.');
        return;
      }

      const orderRequest: PlaceOrderRequest = {
        side,
        price: priceNum,
        size: sizeNum,
      };

      // Set optimistic state
      setOptimisticOrder({ side, price: priceNum, size: sizeNum });
      setIsSubmitting(true);

      try {
        const response = await placeOrder(token, orderRequest);

        if (response.status === 'accepted') {
          // Success - clear optimistic state
          setOptimisticOrder(null);
          Alert.alert(
            'Order Placed',
            `${side.toUpperCase()} order for ${sizeNum} XBT at ${priceNum} EUR accepted.`,
            [{ text: 'OK' }]
          );
        }
      } catch (error) {
        // Error - revert optimistic update
        setOptimisticOrder(null);
        Alert.alert(
          'Order Failed',
          `Failed to place ${side} order: ${error instanceof Error ? error.message : 'Unknown error'}`,
          [{ text: 'OK' }]
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [price, size, token]
  );

  const handleBuy = useCallback(() => {
    handlePlaceOrder('buy');
  }, [handlePlaceOrder]);

  const handleSell = useCallback(() => {
    handlePlaceOrder('sell');
  }, [handlePlaceOrder]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quick Order</Text>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Price (EUR)</Text>
        <TextInput
          style={styles.input}
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor="#6e7681"
          editable={!isSubmitting}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Size (XBT)</Text>
        <TextInput
          style={styles.input}
          value={size}
          onChangeText={setSize}
          keyboardType="decimal-pad"
          placeholder="0.0000"
          placeholderTextColor="#6e7681"
          editable={!isSubmitting}
        />
      </View>

      {optimisticOrder && (
        <View style={styles.optimisticBadge}>
          <ActivityIndicator size="small" color="#1f6feb" />
          <Text style={styles.optimisticText}>
            Pending {optimisticOrder.side.toUpperCase()} order...
          </Text>
        </View>
      )}

      <View style={styles.buttonGroup}>
        <TouchableOpacity
          style={[styles.button, styles.buyButton, isSubmitting && styles.buttonDisabled]}
          onPress={handleBuy}
          disabled={isSubmitting}
        >
          {isSubmitting && optimisticOrder?.side === 'buy' ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Buy</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.sellButton, isSubmitting && styles.buttonDisabled]}
          onPress={handleSell}
          disabled={isSubmitting}
        >
          {isSubmitting && optimisticOrder?.side === 'sell' ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sell</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0d1117',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#30363d',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#c9d1d9',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8b949e',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#161b22',
    borderWidth: 1,
    borderColor: '#30363d',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#c9d1d9',
    fontFamily: 'monospace',
  },
  optimisticBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(31, 111, 235, 0.1)',
    borderWidth: 1,
    borderColor: '#1f6feb',
    borderRadius: 6,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  optimisticText: {
    color: '#58a6ff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  buyButton: {
    backgroundColor: '#238636',
  },
  sellButton: {
    backgroundColor: '#da3633',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

