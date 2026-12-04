// Plain formatting instead of Intl: identical output on server and client, so no hydration mismatch.
export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
