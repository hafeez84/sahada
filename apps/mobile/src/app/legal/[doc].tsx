import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorState, Header, Screen } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { LEGAL_DOCS } from '@/legal/docs';
import { isLegalDoc, legalPage } from '@/legal/page';

export default function LegalDocument() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  // A bad link: say so, with a way back, instead of a blank screen.
  if (!isLegalDoc(doc)) return <ErrorState full />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen scroll={false} style={{ flex: 1 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={LEGAL_DOCS[doc].title} />
        <WebView
          source={{ html: legalPage(doc) }}
          originWhitelist={['about:*']}
          style={{ flex: 1, backgroundColor: colors.bg }}
          accessibilityLabel={LEGAL_DOCS[doc].title}
        />
      </Screen>
    </View>
  );
}
