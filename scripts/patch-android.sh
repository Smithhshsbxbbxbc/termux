#!/usr/bin/env bash
# Правки сгенерированного Capacitor-проекта: альбомная ориентация, версия, полноэкранный режим.
set -euo pipefail
APP=android/app
MAN=$APP/src/main/AndroidManifest.xml

# Альбомная ориентация
if ! grep -q screenOrientation "$MAN"; then
  sed -i '0,/<activity/s//<activity android:screenOrientation="sensorLandscape"/' "$MAN"
fi

# Версия сборки (RuStore требует растущий versionCode)
sed -i "s/versionCode [0-9]*/versionCode ${VERSION_CODE:-1}/; s/versionName \"[^\"]*\"/versionName \"${VERSION_NAME:-0.1.0}\"/" $APP/build.gradle

# Полноэкранный режим без системных панелей, экран не гаснет
cat > $APP/src/main/java/online/kristiman/townielife/MainActivity.java <<'JAVA'
package online.kristiman.townielife;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
}
JAVA
echo "Android-проект исправлен"
