package es.saasolution.mediaplayer

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

/**
 * Thin full-screen shell around the SaaSolution Media Network browser player. ALL scheduling, offline, lease, signature and
 * proof-of-play logic lives in the web player (public/media-network-player); this app only provides what a browser tab cannot:
 * a kiosk window that stays awake, starts on boot, plays video without a tap, and only ever shows the player page.
 *
 * NOTE: this project has not been compiled or run by the repository's tooling (no Android SDK available there). Build it in
 * Android Studio / `gradlew assembleRelease` and test on your hardware before deploying. See ../README.md.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private val playerUrl: Uri = Uri.parse(BuildConfig.PLAYER_URL)

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this).also { setContentView(it) }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        web.settings.apply {
            javaScriptEnabled = true            // the player is a JavaScript app
            domStorageEnabled = true            // pairing credentials, manifest and proof-of-play queue live in localStorage
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        web.setBackgroundColor(0xFF000000.toInt())
        web.webViewClient = object : WebViewClient() {
            // Never navigate away from the player's own origin (no links, no redirects to other sites).
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.host != playerUrl.host

            // If the WebView's renderer is killed (low memory on cheap TVs), rebuild the screen instead of staying blank.
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        }
        hideSystemUi()
        load(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        load(intent)
    }

    /** `mnplayer://pair?token=…&key=…` → the player page with the credentials in the URL fragment (never sent to any server). */
    private fun load(intent: Intent?) {
        val data = intent?.data
        if (data != null && data.scheme == "mnplayer" && data.host == "pair") {
            val token = data.getQueryParameter("token")
            val key = data.getQueryParameter("key")
            if (!token.isNullOrBlank() && !key.isNullOrBlank()) {
                val url = playerUrl.buildUpon().encodedFragment("token=" + Uri.encode(token) + "&key=" + Uri.encode(key)).build()
                web.loadUrl(url.toString())
                return
            }
        }
        if (web.url == null) web.loadUrl(playerUrl.toString())
    }

    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    // A signage screen has no "back": ignore it so a stray remote press cannot leave the player.
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean =
        if (keyCode == KeyEvent.KEYCODE_BACK) true else super.onKeyDown(keyCode, event)

    override fun onResume() { super.onResume(); web.onResume() }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onDestroy() { web.destroy(); super.onDestroy() }
}
