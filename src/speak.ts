import * as Speech from 'expo-speech';

export const stopSpeaking = () => Speech.stop();

export const sayQuote = async (quote: string, onError: () => void) => {
  await stopSpeaking();
  Speech.speak(quote, { language: 'en-US', onError });
};
