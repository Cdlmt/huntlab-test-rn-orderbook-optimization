import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { PlaceOrder } from '../PlaceOrder';
import * as restApi from '../../api/rest';

jest.mock('../../api/rest');

const mockPlaceOrder = restApi.placeOrder as jest.MockedFunction<typeof restApi.placeOrder>;

describe('PlaceOrder', () => {
  const mockToken = 'test-token';

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert');
  });

  it('should show optimistic update and revert on error', async () => {
    mockPlaceOrder.mockRejectedValueOnce(new Error('Order rejected'));

    const { getByText, queryByText } = render(
      <PlaceOrder token={mockToken} currentPrice={40000} />
    );

    const buyButton = getByText('Buy');

    // Click buy button
    fireEvent.press(buyButton);

    // Should show optimistic pending state
    await waitFor(() => {
      expect(queryByText(/Pending BUY order/i)).toBeTruthy();
    });

    // Wait for API call to fail
    await waitFor(() => {
      expect(mockPlaceOrder).toHaveBeenCalledWith(mockToken, {
        side: 'buy',
        price: 40000,
        size: 0.01,
      });
    });

    // Should revert optimistic update
    await waitFor(() => {
      expect(queryByText(/Pending BUY order/i)).toBeNull();
    });

    // Should show error alert
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Order Failed',
        expect.stringContaining('Order rejected'),
        expect.any(Array)
      );
    });
  });

  it('should show success on accepted order', async () => {
    mockPlaceOrder.mockResolvedValueOnce({
      id: '12345',
      status: 'accepted',
    });

    const { getByText, queryByText } = render(
      <PlaceOrder token={mockToken} currentPrice={40000} />
    );

    const sellButton = getByText('Sell');

    // Click sell button
    fireEvent.press(sellButton);

    // Should show optimistic pending state
    await waitFor(() => {
      expect(queryByText(/Pending SELL order/i)).toBeTruthy();
    });

    // Wait for API call to succeed
    await waitFor(() => {
      expect(mockPlaceOrder).toHaveBeenCalledWith(mockToken, {
        side: 'sell',
        price: 40000,
        size: 0.01,
      });
    });

    // Should clear optimistic update
    await waitFor(() => {
      expect(queryByText(/Pending SELL order/i)).toBeNull();
    });

    // Should show success alert
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Order Placed',
        expect.stringContaining('SELL order'),
        expect.any(Array)
      );
    });
  });

  it('should validate input before placing order', () => {
    const { getByText, getByPlaceholderText } = render(
      <PlaceOrder token={mockToken} currentPrice={40000} />
    );

    const priceInput = getByPlaceholderText('0.00');
    const buyButton = getByText('Buy');

    // Set invalid price
    fireEvent.changeText(priceInput, '-100');
    fireEvent.press(buyButton);

    // Should show validation alert
    waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Invalid Input',
        expect.any(String)
      );
    });

    // Should not call API
    expect(mockPlaceOrder).not.toHaveBeenCalled();
  });
});

