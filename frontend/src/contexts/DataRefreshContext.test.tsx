import { renderHook, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { DataRefreshProvider, useDataRefresh } from './DataRefreshContext';

describe('DataRefreshContext', () => {
  describe('Provider', () => {
    it('should provide initial version values of 0', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      expect(result.current.transactionVersion).toBe(0);
      expect(result.current.analyticsVersion).toBe(0);
      expect(result.current.insightsVersion).toBe(0);
    });

    it('should throw error when used outside provider', () => {
      // Suppress console.error for this test
      const originalError = console.error;
      console.error = () => {};

      expect(() => {
        renderHook(() => useDataRefresh());
      }).toThrow('useDataRefresh must be used within a DataRefreshProvider');

      console.error = originalError;
    });
  });

  describe('refreshTransactions', () => {
    it('should increment transaction version', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      const initialVersion = result.current.transactionVersion;

      act(() => {
        result.current.refreshTransactions();
      });

      expect(result.current.transactionVersion).toBe(initialVersion + 1);
      expect(result.current.analyticsVersion).toBe(0);
      expect(result.current.insightsVersion).toBe(0);
    });

    it('should increment version multiple times', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      act(() => {
        result.current.refreshTransactions();
        result.current.refreshTransactions();
        result.current.refreshTransactions();
      });

      expect(result.current.transactionVersion).toBe(3);
    });
  });

  describe('refreshAnalytics', () => {
    it('should increment analytics version', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      const initialVersion = result.current.analyticsVersion;

      act(() => {
        result.current.refreshAnalytics();
      });

      expect(result.current.analyticsVersion).toBe(initialVersion + 1);
      expect(result.current.transactionVersion).toBe(0);
      expect(result.current.insightsVersion).toBe(0);
    });
  });

  describe('refreshInsights', () => {
    it('should increment insights version', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      const initialVersion = result.current.insightsVersion;

      act(() => {
        result.current.refreshInsights();
      });

      expect(result.current.insightsVersion).toBe(initialVersion + 1);
      expect(result.current.transactionVersion).toBe(0);
      expect(result.current.analyticsVersion).toBe(0);
    });
  });

  describe('refreshAll', () => {
    it('should increment all versions', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      act(() => {
        result.current.refreshAll();
      });

      expect(result.current.transactionVersion).toBe(1);
      expect(result.current.analyticsVersion).toBe(1);
      expect(result.current.insightsVersion).toBe(1);
    });

    it('should increment all versions from non-zero state', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      // Set up initial state
      act(() => {
        result.current.refreshTransactions();
        result.current.refreshAnalytics();
      });

      expect(result.current.transactionVersion).toBe(1);
      expect(result.current.analyticsVersion).toBe(1);
      expect(result.current.insightsVersion).toBe(0);

      // Call refreshAll
      act(() => {
        result.current.refreshAll();
      });

      expect(result.current.transactionVersion).toBe(2);
      expect(result.current.analyticsVersion).toBe(2);
      expect(result.current.insightsVersion).toBe(1);
    });
  });

  describe('Independent refresh operations', () => {
    it('should allow independent refresh of different data types', () => {
      const { result } = renderHook(() => useDataRefresh(), {
        wrapper: DataRefreshProvider,
      });

      act(() => {
        result.current.refreshTransactions();
      });
      expect(result.current.transactionVersion).toBe(1);
      expect(result.current.analyticsVersion).toBe(0);
      expect(result.current.insightsVersion).toBe(0);

      act(() => {
        result.current.refreshAnalytics();
      });
      expect(result.current.transactionVersion).toBe(1);
      expect(result.current.analyticsVersion).toBe(1);
      expect(result.current.insightsVersion).toBe(0);

      act(() => {
        result.current.refreshInsights();
      });
      expect(result.current.transactionVersion).toBe(1);
      expect(result.current.analyticsVersion).toBe(1);
      expect(result.current.insightsVersion).toBe(1);
    });
  });
});
