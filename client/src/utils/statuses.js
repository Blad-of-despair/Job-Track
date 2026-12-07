export const STATUS_VALUES = ['Applied', 'Interviewed', 'Offer', 'Rejected'];

export const STATUS_META = {
  Applied: {
    label: 'Applied',
    shortLabel: 'Applied',
    tone: 'applied',
    description: 'Application sent',
  },
  Interviewed: {
    label: 'Interviewed',
    shortLabel: 'Interviewing',
    tone: 'interviewed',
    description: 'Conversation in progress',
  },
  Offer: {
    label: 'Offer',
    shortLabel: 'Offer',
    tone: 'offer',
    description: 'Offer received',
  },
  Rejected: {
    label: 'Rejected',
    shortLabel: 'Rejected',
    tone: 'rejected',
    description: 'Closed',
  },
};

export function getStatusMeta(status) {
  return STATUS_META[status] || STATUS_META.Applied;
}
