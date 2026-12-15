#!/usr/bin/env bash
set -euo pipefail

KEYSTORE_FILE="android/anime-pixel-ultimate.jks"
PROPS_FILE="android/keystore.properties"
KEY_ALIAS="${ANDROID_KEY_ALIAS:-animepixel}"

if ! command -v keytool >/dev/null 2>&1; then
  echo "Erro: keytool (Java JDK 17+) nao encontrado no PATH."
  exit 1
fi

if [ -f "$KEYSTORE_FILE" ]; then
  echo "A keystore '$KEYSTORE_FILE' ja existe. Remova-a manualmente caso queira gerar outra."
  exit 1
fi

if [ -n "${ANDROID_KEYSTORE_PASSWORD:-}" ]; then
  STORE_PASS="$ANDROID_KEYSTORE_PASSWORD"
else
  STORE_PASS="$(openssl rand -hex 18)"
fi

if [ -n "${ANDROID_KEY_PASSWORD:-}" ]; then
  KEY_PASS="$ANDROID_KEY_PASSWORD"
else
  KEY_PASS="$STORE_PASS"
fi

keytool -genkeypair -v \
  -keystore "$KEYSTORE_FILE" \
  -alias "$KEY_ALIAS" \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -storepass "$STORE_PASS" \
  -keypass "$KEY_PASS" \
  -dname "CN=Anime Pixel Ultimate, OU=Studio Pixel, O=Studio Pixel, L=Sao Paulo, ST=SP, C=BR"

cat > "$PROPS_FILE" <<EOF
storeFile=anime-pixel-ultimate.jks
storePassword=$STORE_PASS
keyAlias=$KEY_ALIAS
keyPassword=$KEY_PASS
EOF
chmod 600 "$KEYSTORE_FILE" "$PROPS_FILE"

echo ""
echo "Keystore criada com sucesso em: $KEYSTORE_FILE"
echo "Configuracao salva em: $PROPS_FILE (ignorada pelo Git)"
echo ""
echo "Para assinar automaticamente no GitHub Actions, adicione estes 4 Secrets:"
echo "  ANDROID_KEY_ALIAS=$KEY_ALIAS"
echo "  ANDROID_KEYSTORE_PASSWORD=$STORE_PASS"
echo "  ANDROID_KEY_PASSWORD=$KEY_PASS"
if command -v base64 >/dev/null 2>&1; then
  B64_VALUE="$(base64 -w 0 "$KEYSTORE_FILE" 2>/dev/null || base64 "$KEYSTORE_FILE" | tr -d '\n')"
  echo "  ANDROID_KEYSTORE_BASE64=$B64_VALUE"
fi
echo ""
echo "Para compilar o APK assinado localmente: npm run android:release"
echo "Para gerar o AAB da Play Store localmente: npm run android:bundle"
