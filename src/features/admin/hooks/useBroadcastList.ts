import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { listBroadcasts } from '@/src/features/notifications/services/broadcast';
import type { BroadcastItem } from '@/src/features/notifications/types/broadcast';
import { errorMessage as thrownMessage } from '@/src/shared/services/api/errors';

/**
 * Broadcasts the admin can see, newest data on every focus so a message sent
 * from the compose screen shows up as soon as the admin returns to the list.
 */
export function useBroadcastList() {
  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await listBroadcasts(1, 50);
      setItems(response?.items ?? []);
      setErrorMessage('');
    } catch (error: unknown) {
      setErrorMessage(thrownMessage(error) ?? 'Could not load messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  return { items, loading, refreshing, errorMessage, refresh };
}
