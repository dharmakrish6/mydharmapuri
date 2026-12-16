import { useEffect, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useLayout } from '@/lib/layout';
import { radius, shadow, space, useTheme } from '@/theme';
import { useWideWeb } from './TopNav';
import { PressableScale } from './ui';

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.techieqa.nammadharmapuri';

const KEY = 'app-prompt-hidden-until-2';
const DAY = 86_400_000;
/** Shown at most once a day; after a tap on Download, not for a year. */
const DAYS_AFTER_SHOWN = 1;
const DAYS_AFTER_DOWNLOAD = 365;
const DELAY_MS = 3000;

function hideFor(days: number) {
  localStorage.setItem(KEY, String(Date.now() + days * DAY));
}

/** Android and computers only: there is no iPhone/iPad app. (iPads report themselves as Macs with a touch screen.) */
function canInstall() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return !ios;
}

/** Open the Play Store page, and stop the pop-up for people who went to get the app. */
export function openAppStore() {
  try {
    hideFor(DAYS_AFTER_DOWNLOAD);
  } catch {
    // Storage blocked: the pop-up never shows then anyway.
  }
  Linking.openURL(STORE_URL);
}

/** Website only: a permanent "Get the app" section for the page itself. */
export function AppDownload({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { isPhone } = useLayout();
  if (Platform.OS !== 'web') return null;
  return (
    <View style={[styles.section, { backgroundColor: c.heroFrom }, shadow(c), style]}>
      <View style={styles.sectionLogoWrap}>
        <Image source={require('../../assets/logo-mark.png')} style={styles.sectionLogo} />
      </View>
      <View style={styles.sectionText}>
        <Text style={styles.sectionTitle}>Get our Android app</Text>
        <Text style={styles.sectionBody}>Jobs, services, real estate and places in Dharmapuri, on your phone. Free.</Text>
      </View>
      <PressableScale onPress={openAppStore} containerStyle={isPhone && { width: '100%' }} style={styles.sectionButton} accessibilityLabel="Download the app from Google Play">
        <Ionicons name="logo-google-playstore" size={18} color="#122a20" />
        <Text style={styles.sectionButtonText}>Download app</Text>
      </PressableScale>
    </View>
  );
}

/** Website only: an occasional "Get the app" pop-up, centred on phones and a small card at the bottom on computers. */
export function AppPrompt() {
  const { c } = useTheme();
  const wide = useWideWeb();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // Don't cover the forms people are filling in.
  const onForm = path === '/submit' || path.endsWith('/new');

  useEffect(() => {
    if (Platform.OS !== 'web' || onForm || !canInstall()) return;
    const timer = setTimeout(() => {
      try {
        if (Date.now() < Number(localStorage.getItem(KEY) ?? 0)) return;
        hideFor(DAYS_AFTER_SHOWN);
        setOpen(true);
      } catch {
        // Storage blocked: we couldn't remember showing it, so don't show it at all.
      }
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [onForm]);

  if (!open || onForm) return null;

  const download = () => {
    setOpen(false);
    openAppStore();
  };

  const close = () => setOpen(false);

  if (!wide) {
    return (
      <Modal transparent visible animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={close} accessibilityLabel="Dismiss" />
          <View style={[styles.popup, { backgroundColor: c.card }, shadow(c, 2)]}>
            <PressableScale onPress={close} haptic={false} containerStyle={styles.popupClose} style={styles.close} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={c.muted} />
            </PressableScale>
            <Image source={require('../../assets/logo-mark.png')} style={styles.popupLogo} />
            <Text style={[styles.popupTitle, { color: c.ink }]}>Get our Android app</Text>
            <Text style={[styles.popupBody, { color: c.muted }]}>
              Jobs, services, real estate and places in Dharmapuri, on your phone. Namma Dharmapuri is free on Google Play.
            </Text>
            <PressableScale onPress={download} containerStyle={{ alignSelf: 'stretch' }} style={[styles.popupButton, { backgroundColor: c.leaf }]} accessibilityLabel="Download the app from Google Play">
              <Ionicons name="logo-google-playstore" size={20} color="#fff" />
              <Text style={styles.popupButtonText}>Download</Text>
            </PressableScale>
            <PressableScale onPress={close} haptic={false} style={styles.later}>
              <Text style={{ color: c.muted, fontSize: 15, fontWeight: '700' }}>Not now</Text>
            </PressableScale>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <View style={styles.wrap}>
      <Animated.View entering={FadeInDown} exiting={FadeOutDown} style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, shadow(c, 2)]}>
        <Image source={require('../../assets/logo-mark.png')} style={styles.logo} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.ink }]}>Get our Android app</Text>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>Namma Dharmapuri · free on Google Play</Text>
        </View>
        <PressableScale onPress={download} style={[styles.button, { backgroundColor: c.leaf }]} accessibilityLabel="Download the app from Google Play">
          <Text style={styles.buttonText}>Download</Text>
        </PressableScale>
        <PressableScale onPress={close} haptic={false} style={styles.close} accessibilityLabel="Close">
          <Ionicons name="close" size={20} color={c.muted} />
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: space.xl, alignItems: 'center', paddingHorizontal: space.md, pointerEvents: 'box-none' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, width: '100%', maxWidth: 440,
    padding: space.md, borderRadius: radius.lg, borderWidth: 1,
  },
  logo: { width: 40, height: 40 },
  title: { fontSize: 15, fontWeight: '800' },
  button: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl },
  sectionLogoWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sectionLogo: { width: 48, height: 48 },
  sectionText: { flex: 1, minWidth: 180, gap: 2 },
  sectionTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  sectionBody: { color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 18 },
  sectionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: '#fff', borderRadius: 999, height: 46, paddingHorizontal: 22 },
  sectionButtonText: { color: '#122a20', fontWeight: '800', fontSize: 15 },
  close: { padding: 6 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)', outlineStyle: 'solid', outlineWidth: 0 },
  popup: { width: '100%', maxWidth: 400, alignItems: 'center', borderRadius: radius.xl, padding: space.xl, paddingTop: space.xxl },
  popupClose: { position: 'absolute', top: space.md, right: space.md, zIndex: 1 },
  popupLogo: { width: 104, height: 104, marginBottom: space.lg },
  popupTitle: { fontSize: 24, fontWeight: '900', letterSpacing: -0.4, textAlign: 'center' },
  popupBody: { fontSize: 15.5, lineHeight: 23, textAlign: 'center', marginTop: space.sm, marginBottom: space.xl },
  popupButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 54, borderRadius: 999 },
  popupButtonText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  later: { paddingHorizontal: space.lg, paddingVertical: 10, marginTop: space.sm },
});
