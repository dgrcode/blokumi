import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/lib/auth';
import { localDateAsDate, previousLocalDate } from '@/lib/local-date';
import { db } from '@/db';
import {
  getDayLog,
  getLoggedDayNutrition,
  getSevenDayNutrition,
} from '@/db/queries/read-models';
import { getEffectiveTargets, getTargetsInRange } from '@/db/queries/targets';
import {
  dailyTargets,
  fatMultiplierOf,
  getCalorieTargetStatus,
  type CalorieTargetStatus,
} from '@/features/targets/model';

/** The instant at which a day's targets are read: now for today, the last moment of a past day. */
function targetInstant(localDate: string) {
  const end = localDateAsDate(localDate);
  end.setHours(23, 59, 59, 999);
  const now = new Date();
  return end < now ? end : now;
}

/** The log, the targets and the fat multiplier of one local day. */
export function useDayData(localDate: string) {
  const session = useSession();
  const userId = session.data?.user.id;
  const query = useQuery({
    queryKey: ['nutrition', 'day', userId, localDate],
    enabled: Boolean(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return {
        dayLog: getDayLog(db, { userId, localDate }),
        saved: getEffectiveTargets(db, {
          userId,
          at: targetInstant(localDate),
        }),
      };
    },
    select: ({ dayLog, saved }) => {
      const targets = dailyTargets(saved);
      return { dayLog, targets, fatMultiplier: fatMultiplierOf(targets) };
    },
  });
  return { ...query, userId, sessionPending: session.isPending };
}

/** The seven complete days before `localDate`. */
export function useWeekBeforeData(localDate: string) {
  const session = useSession();
  const userId = session.data?.user.id;
  return useQuery({
    queryKey: ['nutrition', 'week-before', userId, localDate],
    enabled: Boolean(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return getSevenDayNutrition(db, {
        userId,
        endLocalDate: previousLocalDate(localDate),
      });
    },
  });
}

/**
 * The calorie target status of each logged day from `startLocalDate` to
 * `endLocalDate`. While `subscribed` is false, the query does not fetch and
 * does not refetch after an invalidation. When it turns true, a stale query
 * refetches.
 */
export function useCalendarTargetStatuses(
  startLocalDate: string,
  endLocalDate: string,
  subscribed: boolean
) {
  const session = useSession();
  const userId = session.data?.user.id;
  return useQuery({
    queryKey: [
      'nutrition',
      'calendar-targets',
      userId,
      startLocalDate,
      endLocalDate,
    ],
    enabled: Boolean(userId),
    subscribed,
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      const logged = getLoggedDayNutrition(db, {
        userId,
        startLocalDate,
        endLocalDate,
      });
      const targets = getTargetsInRange(db, {
        userId,
        start: targetInstant(startLocalDate),
        end: targetInstant(endLocalDate),
      });
      const statuses: Record<string, CalorieTargetStatus> = {};
      for (const [date, totals] of logged) {
        if (totals.caloriesKcal <= 0) continue;
        const at = targetInstant(date);
        const target = targets.find(row => row.effectiveFrom <= at);
        if (target) {
          statuses[date] = getCalorieTargetStatus(
            totals.caloriesKcal,
            target.calories
          );
        }
      }
      return statuses;
    },
  });
}
