const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

export const formatPrice = (amount: number) => `$${amount.toFixed(2)}`;
