import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import QUOTES from './en.json';
import { copy } from './copy';
import { sayQuote, stopSpeaking } from './speak';
import { shareQuote } from './shareQuote';

type Action = 'speak' | 'copy' | 'share' | 'next';

function QuoteScreen() {
  const [quoteIndex, setQuoteIndex] = useState(() =>
    Math.floor(Math.random() * QUOTES.length),
  );
  const [pending, setPending] = useState<Action | null>(null);
  const [feedback, setFeedback] = useState('');
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const actionInProgress = useRef(false);
  const quote = QUOTES[quoteIndex];
  const quoteText = quote.phrase + '\n— ' + quote.author;

  useEffect(() => {
    return () => {
      void stopSpeaking().catch(() => {});
    };
  }, []);

  const runAction = async (action: Action, task: () => Promise<void>) => {
    if (actionInProgress.current) return;

    actionInProgress.current = true;
    setPending(action);
    setFeedback('');

    try {
      await task();
    } catch {
      setFeedback('Unable to complete this action. Please try again.');
    } finally {
      actionInProgress.current = false;
      setPending(null);
    }
  };

  const nextQuote = async () => {
    await stopSpeaking();
    if (QUOTES.length > 1) {
      setQuoteIndex((current) =>
        (current + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) %
        QUOTES.length,
      );
    }
  };

  const iconButton = (
    action: Action,
    icon: ComponentProps<typeof Ionicons>['name'],
    label: string,
    task: () => Promise<void>,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: pending !== null, busy: pending === action }}
      disabled={pending !== null}
      onPress={() => void runAction(action, task)}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && styles.pressed,
        pending !== null && styles.disabled,
      ]}
    >
      {pending === action ? (
        <ActivityIndicator color="#3b82f6" size="small" />
      ) : (
        <Ionicons name={icon} size={21} color="#3b82f6" />
      )}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View ref={cardRef} collapsable={false} style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            Quote of the Day
          </Text>

          <View style={styles.quoteRow}>
            <Text accessible={false} style={styles.openQuote}>“</Text>
            <Text selectable style={styles.phrase}>{quote.phrase}</Text>
            <Text accessible={false} style={styles.closeQuote}>”</Text>
          </View>
          <Text selectable style={styles.author}>— {quote.author}</Text>

          <View style={styles.separator} />
          <View style={styles.actions}>
            <View style={styles.iconActions}>
              {iconButton('speak', 'volume-high-outline', 'Read quote aloud', () =>
                sayQuote(quoteText, () =>
                  setFeedback('Unable to read this quote aloud.'),
                ),
              )}
              {iconButton('copy', 'copy-outline', 'Copy quote', async () => {
                await copy(quoteText);
                setFeedback('Text copied to clipboard!');
              })}
              {iconButton('share', 'share-social-outline', 'Share quote image', () =>
                shareQuote(cardRef, quoteText),
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: pending !== null }}
              disabled={pending !== null}
              onPress={() => void runAction('next', nextQuote)}
              style={({ pressed }) => [
                styles.nextButton,
                pressed && styles.pressed,
                pending !== null && styles.disabled,
              ]}
            >
              <Text style={styles.nextButtonText}>New Quote</Text>
            </Pressable>
          </View>
        </View>

        <Text accessibilityLiveRegion="polite" style={styles.feedback}>
          {feedback}
        </Text>
        <Text style={styles.copyright}>
          © 2024 Vitoria Moreira.{'\n'}All rights reserved!
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QuoteScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#3b82f6' },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    maxWidth: 500,
    padding: 24,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.15)',
  },
  title: {
    color: '#1f2937',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 28,
  },
  quoteRow: { flexDirection: 'row', gap: 6 },
  openQuote: { color: '#1f2937', fontSize: 32, fontWeight: '700' },
  closeQuote: {
    color: '#1f2937',
    fontSize: 32,
    fontWeight: '700',
    alignSelf: 'flex-end',
  },
  phrase: { flex: 1, color: '#1f2937', fontSize: 18, lineHeight: 28 },
  author: {
    color: '#4b5563',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'right',
    marginTop: 16,
  },
  separator: { height: 1, backgroundColor: '#d1d5db', marginVertical: 24 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  iconActions: { flexDirection: 'row', gap: 8 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButton: {
    minHeight: 44,
    borderRadius: 16,
    backgroundColor: '#2563eb',
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  feedback: {
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 16,
    maxWidth: 500,
  },
  copyright: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 12,
  },
});
