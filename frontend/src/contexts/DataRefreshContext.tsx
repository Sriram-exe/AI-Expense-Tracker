import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface DataRefreshContextType {
  transactionVersion: number;
  analyticsVersion: number;
  insightsVersion: number;
  refreshTransactions: () => void;
  refreshAnalytics: () => void;
  refreshInsights: () => void;
  refreshAll: () => void;
}

const DataRefreshContext = createContext<DataRefreshContextType | undefined>(undefined);

interface DataRefreshProviderProps {
  children: ReactNode;
}

export function DataRefreshProvider({ children }: DataRefreshProviderProps) {
  const [transactionVersion, setTransactionVersion] = useState(0);
  const [analyticsVersion, setAnalyticsVersion] = useState(0);
  const [insightsVersion, setInsightsVersion] = useState(0);

  const refreshTransactions = useCallback(() => {
    setTransactionVersion((prev) => prev + 1);
  }, []);

  const refreshAnalytics = useCallback(() => {
    setAnalyticsVersion((prev) => prev + 1);
  }, []);

  const refreshInsights = useCallback(() => {
    setInsightsVersion((prev) => prev + 1);
  }, []);

  const refreshAll = useCallback(() => {
    setTransactionVersion((prev) => prev + 1);
    setAnalyticsVersion((prev) => prev + 1);
    setInsightsVersion((prev) => prev + 1);
  }, []);

  return (
    <DataRefreshContext.Provider
      value={{
        transactionVersion,
        analyticsVersion,
        insightsVersion,
        refreshTransactions,
        refreshAnalytics,
        refreshInsights,
        refreshAll,
      }}
    >
      {children}
    </DataRefreshContext.Provider>
  );
}

export function useDataRefresh() {
  const context = useContext(DataRefreshContext);
  if (context === undefined) {
    throw new Error('useDataRefresh must be used within a DataRefreshProvider');
  }
  return context;
}
