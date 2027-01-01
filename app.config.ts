import type { ConfigContext, ExpoConfig } from 'expo/config';

/** app.json에 환경마다 달라지는 Google 로그인 설정을 더한다. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME;
  return {
    ...(config as ExpoConfig),
    plugins: [
      ...(config.plugins ?? []),
      ...(iosUrlScheme
        ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, { iosUrlScheme: string }]]
        : []),
    ],
  };
};
