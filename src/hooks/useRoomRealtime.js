import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';

export function useRoomRealtime({
  roomId,
  userId,
  onItemUpsert,
  onItemRemove,
  onReviewChange,
  onRoomUpdate,
}) {
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [liveNotice, setLiveNotice] = useState(null);

  const callbacksRef = useRef({
    onItemUpsert,
    onItemRemove,
    onReviewChange,
    onRoomUpdate,
  });

  useEffect(() => {
    callbacksRef.current = {
      onItemUpsert,
      onItemRemove,
      onReviewChange,
      onRoomUpdate,
    };
  }, [onItemUpsert, onItemRemove, onReviewChange, onRoomUpdate]);

  useEffect(() => {
    if (!liveNotice) return undefined;
    const timer = window.setTimeout(() => {
      setLiveNotice(null);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [liveNotice]);

  useEffect(() => {
    if (!supabase || !roomId || !userId) {
      setPartnerOnline(false);
      setOnlineCount(1);
      return undefined;
    }

    const channel = supabase.channel(`mariva-room-live:${roomId}`, {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    channel
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_items',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const item = payload.new;
          if (!item || item.is_deleted) return;

          callbacksRef.current.onItemUpsert?.(item, 'INSERT');

          if (item.added_by && item.added_by !== userId) {
            setLiveNotice({
              id: `ins_${item.id}_${Date.now()}`,
              text: `Nuevo en la sala: «${item.title}»`,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'room_items',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const item = payload.new;
          const prev = payload.old || {};
          if (!item) return;

          if (item.is_deleted) {
            callbacksRef.current.onItemRemove?.(item.id);
            return;
          }

          callbacksRef.current.onItemUpsert?.(item, 'UPDATE');

          if (item.status === 'completed' && prev.status !== 'completed') {
            setLiveNotice({
              id: `done_${item.id}_${Date.now()}`,
              text: `Completado en la sala: «${item.title}»`,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'room_items',
        },
        (payload) => {
          const deletedId = payload.old?.id;
          if (deletedId) {
            callbacksRef.current.onItemRemove?.(deletedId);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reviews',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          callbacksRef.current.onReviewChange?.(payload);
          const authorId = payload.new?.user_id;
          if (authorId && authorId !== userId && payload.eventType === 'INSERT') {
            setLiveNotice({
              id: `rev_${Date.now()}`,
              text: 'Nueva reseña añadida en la sala',
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          if (payload.new) {
            callbacksRef.current.onRoomUpdate?.(payload.new);
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const presentIds = Object.keys(state);
        const others = presentIds.filter((id) => id !== userId);
        setOnlineCount(Math.max(1, presentIds.length));
        setPartnerOnline(others.length > 0);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, userId]);

  return {
    partnerOnline,
    onlineCount,
    liveNotice,
    dismissLiveNotice: () => setLiveNotice(null),
  };
}