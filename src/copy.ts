import * as Clipboard from 'expo-clipboard';

export const copy = async (quote: string) => {
  const copied = await Clipboard.setStringAsync(quote);

  if (!copied) {
    throw new Error('Clipboard access is unavailable.');
  }
};
