'use client';

import * as React from 'react';
import { Bell, Calendar, Save } from 'lucide-react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  useToast,
} from '@/components/ui';
import {
  FRENCH_WEEKDAYS,
  type ReminderItem,
  type ReminderKindCode,
} from '@/lib/domain/reminders';
import { cn } from '@/lib/cn';

export function RemindersCard({
  initialReminders,
}: {
  initialReminders: ReminderItem[];
}) {
  const { addToast } = useToast();
  const [reminders, setReminders] =
    React.useState<ReminderItem[]>(initialReminders);
  const [saving, setSaving] = React.useState(false);

  function updateItem(
    kind: ReminderKindCode,
    patch: Partial<Omit<ReminderItem, 'kind'>>
  ) {
    setReminders((prev) =>
      prev.map((r) => (r.kind === kind ? { ...r, ...patch } : r))
    );
  }

  function toggleDay(kind: ReminderKindCode, day: number) {
    setReminders((prev) =>
      prev.map((r) => {
        if (r.kind !== kind) return r;
        const exists = r.daysOfWeek.includes(day);
        if (exists && r.daysOfWeek.length === 1) return r;
        const nextDays = exists
          ? r.daysOfWeek.filter((d) => d !== day)
          : [...r.daysOfWeek, day].sort((a, b) => a - b);
        return { ...r, daysOfWeek: nextDays };
      })
    );
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/reminders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reminders }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast({
          title: 'Enregistrement impossible',
          description: data.error ?? 'Vérifiez les horaires saisis.',
          variant: 'error',
        });
        return;
      }
      setReminders(data.reminders);
      addToast({ title: 'Rappels enregistrés', variant: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestBrowserNotification() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      addToast({
        title: 'Notifications navigateur indisponibles',
        description:
          'Utilisez le fichier calendrier (.ics) pour recevoir les rappels sur iPhone ou macOS.',
        variant: 'info',
      });
      return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }

    if (perm === 'granted') {
      new Notification('NutriFit — Rappel', {
        body: 'Les notifications navigateur sont autorisées sur cet appareil.',
      });
      addToast({ title: 'Notification de test envoyée', variant: 'success' });
    } else {
      addToast({
        title: 'Permission refusée',
        description:
          'Autorisez les notifications dans votre navigateur ou utilisez l’export .ics.',
        variant: 'info',
      });
    }
  }

  const activeCount = reminders.filter((r) => r.enabled).length;

  return (
    <Card padding="lg" data-testid="reminders-card" className="space-y-5">
      <CardHeader className="mb-0">
        <div>
          <CardTitle>Rappels</CardTitle>
          <CardDescription>
            Définissez vos horaires de suivi puis importez-les dans Calendrier
            (.ics) sur iPhone ou macOS.
          </CardDescription>
        </div>
        <Bell className="h-5 w-5 text-muted" aria-hidden="true" />
      </CardHeader>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="divide-y divide-line-subtle">
          {reminders.map((item) => (
            <div
              key={item.kind}
              data-testid={`reminder-row-${item.kind}`}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) =>
                      updateItem(item.kind, { enabled: e.target.checked })
                    }
                    data-testid={`reminder-toggle-${item.kind}`}
                    className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-semibold text-body">
                    {item.label}
                  </span>
                </label>

                <input
                  type="time"
                  aria-label={`Horaire pour ${item.label}`}
                  value={item.timeOfDay}
                  onChange={(e) =>
                    updateItem(item.kind, { timeOfDay: e.target.value })
                  }
                  data-testid={`reminder-time-${item.kind}`}
                  className="h-9 rounded-lg border border-line bg-surface-card px-2.5 text-sm font-medium text-body metric-numeral focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pl-6">
                {FRENCH_WEEKDAYS.map((wd) => {
                  const active = item.daysOfWeek.includes(wd.day);
                  return (
                    <button
                      key={wd.day}
                      type="button"
                      aria-label={`${wd.name} (${item.label})`}
                      aria-pressed={active}
                      onClick={() => toggleDay(item.kind, wd.day)}
                      className={cn(
                        'h-7 min-w-7 rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer',
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-low text-muted hover:text-body'
                      )}
                    >
                      {wd.short}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line-subtle">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/reminders/ics"
              download="nutrifit-rappels.ics"
              data-testid="download-reminders-ics-link"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface-card px-3.5 text-xs font-semibold text-body hover:bg-surface-low transition-colors',
                activeCount === 0 && 'opacity-60'
              )}
            >
              <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Calendrier (.ics)</span>
            </a>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleTestBrowserNotification}
            >
              Tester une notification
            </Button>
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={saving}
            data-testid="save-reminders-btn"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Enregistrement…' : 'Enregistrer les rappels'}</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}
