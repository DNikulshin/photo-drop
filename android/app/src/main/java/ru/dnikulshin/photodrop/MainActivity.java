package ru.dnikulshin.photodrop;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Оболочка над web-интерфейсом приёмника: один WebView, адрес хранится в настройках.
 * Задача оболочки — не рисовать UI, а дать телефону штатную камеру и «поделиться»
 * в приёмник, который уже умеет складывать файлы на диск.
 */
public class MainActivity extends Activity {

    private static final String PREFS = "photo-drop";
    private static final String KEY_URL = "url";
    private static final int REQ_FILE = 1001;

    private WebView web;
    private TextView status;
    private ValueCallback<Uri[]> fileCallback;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Плашка состояния: показывается, только когда страница не загрузилась.
        status = new TextView(this);
        status.setTextColor(Color.parseColor("#9A9A9E"));
        status.setTextSize(14f);
        status.setGravity(Gravity.CENTER);
        status.setPadding(48, 48, 48, 48);
        status.setVisibility(View.GONE);
        root.addView(status, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " PhotoDrop/1.0");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                status.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOffline();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                // Страница просит только камеру; микрофон здесь не нужен.
                request.grant(request.getResources());
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;

                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType(params.getAcceptTypes() != null && params.getAcceptTypes().length > 0
                        ? params.getAcceptTypes()[0] : "*/*");
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);

                Intent chooser = Intent.createChooser(pick, getString(R.string.file_chooser));
                if (params.isCaptureEnabled()) {
                    // Кнопка «Снять» в интерфейсе: сразу предлагаем камеру.
                    Intent shot = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{shot});
                }
                startActivityForResult(chooser, REQ_FILE);
                return true;
            }
        });

        // Долгое нажатие — сменить адрес приёмника.
        web.setOnLongClickListener(v -> {
            showUrlDialog();
            return true;
        });

        String url = prefs.getString(KEY_URL, "");
        if (url == null || url.isEmpty()) url = BuildConfig.DEFAULT_URL;
        if (url == null || url.isEmpty()) showUrlDialog();
        else load(url);
    }

    private void load(String url) {
        status.setVisibility(View.GONE);
        web.loadUrl(url);
    }

    private void showOffline() {
        status.setText(getString(R.string.offline));
        status.setVisibility(View.VISIBLE);
    }

    private void showUrlDialog() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint(R.string.dialog_hint);
        input.setText(prefs.getString(KEY_URL, BuildConfig.DEFAULT_URL));
        input.setSingleLine(true);

        new AlertDialog.Builder(this)
                .setTitle(R.string.dialog_title)
                .setMessage(R.string.dialog_help)
                .setView(input)
                .setPositiveButton(R.string.save, (d, w) -> {
                    String url = input.getText().toString().trim();
                    if (url.isEmpty()) {
                        Toast.makeText(this, R.string.no_url, Toast.LENGTH_SHORT).show();
                        return;
                    }
                    if (!url.startsWith("http")) url = "http://" + url;
                    prefs.edit().putString(KEY_URL, url).apply();
                    load(url);
                })
                .setNegativeButton(R.string.cancel, null)
                .show();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_FILE) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                result = new Uri[count];
                for (int i = 0; i < count; i++) result[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        if (fileCallback != null) {
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
