import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

// Backend sends English-format categories ("Food & Beverage").
// Frontend uses underscore format ("food_beverage") to match i18n keys.
const BACKEND_TO_FRONTEND: Record<string, string> = {
  'Food & Beverage': 'food_beverage',
  'Transport': 'transport',
  'Supplies': 'supplies',
  'Venue': 'venue',
  'Equipment': 'equipment',
  'Printing': 'printing',
  'Staff': 'staff',
  'Other': 'other',
};

function normalizeCategories(cats: string[]): string[] {
  return cats.map(c => BACKEND_TO_FRONTEND[c] ?? c);
}

export interface ClientConfig {
  allowed_categories: string[];
  camera_capture_enabled: boolean;
  own_money_toggle_enabled: boolean;
  status_labels_default: boolean;
  default_language: string;
  default_theme: string;
  max_recording_duration_seconds: number;
  sync_max_retries: number;
  auto_purge_days: number;
}

const DEFAULT_CONFIG: ClientConfig = {
  allowed_categories: [
    'food_beverage', 'transport', 'supplies', 'venue',
    'equipment', 'printing', 'staff', 'other',
  ],
  camera_capture_enabled: true,
  own_money_toggle_enabled: true,
  status_labels_default: false,
  default_language: 'ar',
  default_theme: 'system',
  max_recording_duration_seconds: 120,
  sync_max_retries: 10,
  auto_purge_days: 30,
};

const ClientConfigContext = createContext<ClientConfig>(DEFAULT_CONFIG);

export function ClientConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ClientConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch('/api/config/client')
      .then((res) => {
        if (!res.ok) throw new Error(`Config fetch failed: ${res.status}`);
        return res.json();
      })
      .then((data: ClientConfig) => setConfig({
        ...DEFAULT_CONFIG,
        ...data,
        allowed_categories: normalizeCategories(data.allowed_categories ?? DEFAULT_CONFIG.allowed_categories),
      }))
      .catch(() => {
        // Offline or backend unavailable — silently fall back to defaults
      });
  }, []);

  return (
    <ClientConfigContext.Provider value={config}>
      {children}
    </ClientConfigContext.Provider>
  );
}

export function useClientConfig(): ClientConfig {
  return useContext(ClientConfigContext);
}
