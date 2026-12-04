import type { BadgeVariant } from '@/components/ui';
import type {
  ChallengeStatusCode,
  JourneyStatusCode,
  JourneyStepStatusCode,
} from '@/lib/domain/challenges';

export function getChallengeStatusVariant(
  status: ChallengeStatusCode
): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'primary';
    case 'COMPLETED':
      return 'secondary';
    case 'PAUSED':
      return 'tertiary';
    case 'ABANDONED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getJourneyStatusVariant(
  status: JourneyStatusCode
): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'primary';
    case 'COMPLETED':
      return 'secondary';
    case 'PAUSED':
      return 'tertiary';
    case 'ABANDONED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getStepStatusVariant(
  status: JourneyStepStatusCode
): BadgeVariant {
  switch (status) {
    case 'COMPLETED':
      return 'primary';
    case 'IN_PROGRESS':
      return 'secondary';
    case 'SKIPPED':
      return 'neutral';
    default:
      return 'neutral';
  }
}
