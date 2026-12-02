package iq.dolma.sitalbayt

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private val storeUrl = "https://dolmai.github.io/"
    private val storeHost = "dolmai.github.io"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(251, 240, 223)
        window.navigationBarColor = Color.rgb(251, 240, 223)
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        val root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(251, 240, 223)) }
        val splash = TextView(this).apply {
            text = "دولمة ست البيت"
            textSize = 27f
            setTextColor(Color.rgb(74, 40, 23))
            gravity = Gravity.CENTER
        }
        root.addView(splash, FrameLayout.LayoutParams(-1, -1))

        webView = WebView(this)
        webView.setBackgroundColor(Color.rgb(251, 240, 223))
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.loadsImagesAutomatically = true
        webView.settings.javaScriptCanOpenWindowsAutomatically = true
        webView.settings.setSupportMultipleWindows(false)
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme ?: return false
                if (scheme == "https" && uri.host == storeHost) return false
                if (scheme == "http" || scheme == "https" || scheme == "tg" ||
                    scheme == "mailto" || scheme == "tel") {
                    return openExternal(uri)
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                splash.visibility = View.GONE
                progress.visibility = View.GONE
                webView.visibility = View.VISIBLE
            }
        }
        webView.webChromeClient = WebChromeClient()
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            progressTintList = android.content.res.ColorStateList.valueOf(Color.rgb(105, 96, 10))
        }
        root.addView(webView, FrameLayout.LayoutParams(-1, -1))
        root.addView(progress, FrameLayout.LayoutParams(-1, 5, Gravity.TOP))
        setContentView(root)

        webView.visibility = View.INVISIBLE
        if (savedInstanceState == null) webView.loadUrl(storeUrl)
        else webView.restoreState(savedInstanceState)
    }

    private fun openExternal(uri: Uri): Boolean {
        return try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
            true
        } catch (_: Exception) {
            false
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack()
        else super.onBackPressed()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
