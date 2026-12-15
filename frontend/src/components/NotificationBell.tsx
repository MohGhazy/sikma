import React, { useEffect, useRef, useState } from 'react';
import { useSimAkm } from '../store/SimAkmContext';

export const NotificationBell: React.FC = () => {
  const {
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    setActiveScreen,
  } = useSimAkm();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Notifikasi"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-card text-on-surface border border-outline hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition-colors duration-150 shrink-0"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          notifications
        </span>
        {unreadCount > 0 && (
          <span
            role="status"
            aria-label={`${unreadCount} notifikasi baru`}
            className="absolute top-2 right-2 w-2 h-2 rounded-full bg-error"
          />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-gutter-xs w-80 sm:w-96 rounded-xl bg-surface-card border border-outline shadow-sm z-40 overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between gap-gutter-sm bg-surface">
            <span className="font-headline text-label-lg text-on-surface">
              Notifikasi ({unreadCount} baru)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="font-label text-label-sm text-accent hover:underline"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>
          <ul className="divide-y divide-outline max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <li className="p-gutter-lg text-center font-body text-body-sm text-text-muted">
                Belum ada notifikasi.
              </li>
            ) : (
              notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      setActiveScreen(n.targetScreen);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs hover:bg-surface transition-colors ${
                      n.read ? 'bg-surface-card' : 'bg-primary-container/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-on-surface">{n.title}</span>
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <p className="font-body text-body-sm text-text-secondary">{n.message}</p>
                    <span className="font-mono text-label-sm text-text-muted tabular-nums">
                      {n.time}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
