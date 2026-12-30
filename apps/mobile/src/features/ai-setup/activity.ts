import { toLocalDateKey } from '@/lib/local-date';
import type { AgentActivity } from '@/db/queries/agents';
import { slotLabels } from '@/features/day/slots';

/** The activity of one local day. */
interface ActivityDay {
  localDate: string;
  items: AgentActivity[];
}

/**
 * Groups activity by the local day it happened on. Days and the items in each
 * day keep the order of the input.
 */
export function groupActivityByDay(activity: AgentActivity[]): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const item of activity) {
    const localDate = toLocalDateKey(item.at);
    const day = days.find(entry => entry.localDate === localDate);
    if (day) day.items.push(item);
    else days.push({ localDate, items: [item] });
  }
  return days;
}

export function activityTitle(item: AgentActivity): string {
  return item.kind === 'entry' ? item.title : item.productName;
}

export function activityDescription(item: AgentActivity): string {
  switch (item.kind) {
    case 'entry':
      return `Parsed by Blokumi agent · ${item.entryProductCount} ${item.entryProductCount === 1 ? 'product' : 'products'} · ${slotLabels[item.slot]}`;
    case 'product-created':
      return `Added by Blokumi agent${item.needsVerification ? ' · to verify' : ''}`;
    case 'product-verified':
      return 'Verified by you';
  }
}
