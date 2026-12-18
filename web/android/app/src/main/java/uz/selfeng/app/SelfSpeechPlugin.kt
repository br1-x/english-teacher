package uz.selfeng.app

import android.Manifest
import android.os.Handler
import android.os.Looper
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PermissionState
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import org.vosk.android.StorageService
import java.io.IOException

private const val MIC_ALIAS = "microphone"
private const val SAMPLE_RATE = 16000.0f
// Where scripts/fetch-speech-model.sh puts the Vosk model inside the APK (never committed).
private const val MODEL_ASSET_DIR = "speech-model"
// Unpacked model directory under the app's files dir (StorageService resolves it there).
private const val MODEL_TARGET_DIR = "vosk-model-en"
// Fallback if Vosk never delivers its final result after stop().
private const val STOP_TIMEOUT_MS = 4000L

/**
 * Offline English speech recognition backed by Vosk. Events:
 *  - "partial" { text }: the whole transcript so far, including the utterance in progress.
 *  - "final" { text }: the transcript of utterances that Vosk has finished (no in-progress part).
 *  - "error" { message } and "timeout" {}: the session has ended.
 * stop() resolves { text } with the complete transcript of the session.
 */
@CapacitorPlugin(
    name = "SelfSpeech",
    permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = MIC_ALIAS)]
)
class SelfSpeechPlugin : Plugin(), RecognitionListener {

    companion object {
        // Loading the model is slow, so it is kept for the lifetime of the process.
        @Volatile
        private var model: Model? = null
    }

    private val main = Handler(Looper.getMainLooper())
    private var speech: SpeechService? = null
    private var recognizer: Recognizer? = null
    private var loading = false
    private var committed = ""
    private var partial = ""
    private var pendingStop: PluginCall? = null
    private val stopTimeout = Runnable { finishStop(null) }

    @PluginMethod
    fun start(call: PluginCall) {
        if (call.getString("language", "en") != "en") {
            call.reject("Only English speech recognition is bundled.", "UNSUPPORTED_LANGUAGE")
            return
        }
        if (getPermissionState(MIC_ALIAS) != PermissionState.GRANTED) {
            requestPermissionForAlias(MIC_ALIAS, call, "microphonePermissionCallback")
            return
        }
        beginStart(call)
    }

    @PermissionCallback
    fun microphonePermissionCallback(call: PluginCall) {
        if (getPermissionState(MIC_ALIAS) == PermissionState.GRANTED) {
            beginStart(call)
        } else {
            call.reject(
                "Microphone permission was denied. Allow microphone access for SelfENG in Android settings.",
                "PERMISSION_DENIED"
            )
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        if (speech == null) {
            call.resolve(JSObject().put("text", committed))
            return
        }
        if (pendingStop != null) {
            call.reject("Speech recognition is already stopping.", "BUSY")
            return
        }
        pendingStop = call
        // Vosk answers stop() with onFinalResult once the last audio has been decoded.
        speech?.stop()
        main.postDelayed(stopTimeout, STOP_TIMEOUT_MS)
    }

    private fun beginStart(call: PluginCall) {
        if (speech != null) {
            call.resolve()
            return
        }
        if (loading) {
            call.reject("Speech recognition is already starting.", "BUSY")
            return
        }
        model?.let {
            startSession(call, it)
            return
        }
        val assetPath = findModelAssetPath()
        if (assetPath == null) {
            call.reject(
                "Speech model is not bundled in this build (assets/$MODEL_ASSET_DIR is missing).",
                "MODEL_MISSING"
            )
            return
        }
        loading = true
        StorageService.unpack(
            context,
            assetPath,
            MODEL_TARGET_DIR,
            StorageService.Callback<Model> { loaded ->
                main.post {
                    loading = false
                    model = loaded
                    startSession(call, loaded)
                }
            },
            StorageService.Callback<IOException> { error ->
                main.post {
                    loading = false
                    call.reject("Speech model could not be loaded: ${error.message}", "MODEL_ERROR", error)
                }
            }
        )
    }

    private fun startSession(call: PluginCall, loaded: Model) {
        try {
            val rec = Recognizer(loaded, SAMPLE_RATE)
            val service = SpeechService(rec, SAMPLE_RATE)
            recognizer = rec
            committed = ""
            partial = ""
            if (!service.startListening(this)) {
                service.shutdown()
                rec.close()
                recognizer = null
                call.reject("Microphone could not be opened for speech recognition.", "START_FAILED")
                return
            }
            speech = service
            call.resolve()
        } catch (error: Exception) {
            call.reject("Speech recognition could not start: ${error.message}", "START_FAILED", error)
        }
    }

    /** The model folder is either directly under assets/speech-model or one level below it. */
    private fun findModelAssetPath(): String? {
        val assets = context.assets
        fun hasAcousticModel(dir: String) = assets.list(dir)?.contains("am") == true
        if (hasAcousticModel(MODEL_ASSET_DIR)) return MODEL_ASSET_DIR
        val children = assets.list(MODEL_ASSET_DIR) ?: return null
        return children.map { "$MODEL_ASSET_DIR/$it" }.firstOrNull { hasAcousticModel(it) }
    }

    private fun parseField(json: String?, key: String): String {
        if (json.isNullOrBlank()) return ""
        return try {
            JSONObject(json).optString(key, "").trim()
        } catch (error: Exception) {
            ""
        }
    }

    private fun joinText(vararg parts: String): String =
        parts.filter { it.isNotBlank() }.joinToString(" ")

    private fun commitUtterance(text: String) {
        committed = joinText(committed, text)
        partial = ""
    }

    override fun onPartialResult(hypothesis: String?) {
        partial = parseField(hypothesis, "partial")
        notifyListeners("partial", JSObject().put("text", joinText(committed, partial)))
    }

    override fun onResult(hypothesis: String?) {
        commitUtterance(parseField(hypothesis, "text"))
        notifyListeners("final", JSObject().put("text", committed))
    }

    override fun onFinalResult(hypothesis: String?) {
        commitUtterance(parseField(hypothesis, "text"))
        notifyListeners("final", JSObject().put("text", committed))
        finishStop(null, threadDone = true)
    }

    override fun onError(exception: Exception?) {
        notifyListeners("error", JSObject().put("message", exception?.message ?: "Speech recognition failed."))
        finishStop(exception, threadDone = true)
    }

    override fun onTimeout() {
        notifyListeners("timeout", JSObject())
        finishStop(null, threadDone = true)
    }

    /**
     * Ends the current session and resolves a pending stop() call.
     * threadDone is false only when the stop fallback fired, because Vosk may still be using the
     * recognizer; it is then left for the garbage collector rather than closed under its feet.
     */
    private fun finishStop(error: Exception?, threadDone: Boolean = false) {
        main.removeCallbacks(stopTimeout)
        val text = joinText(committed, partial)
        endSession(closeRecognizer = threadDone)
        val call = pendingStop ?: return
        pendingStop = null
        if (error != null) {
            call.reject("Speech recognition failed: ${error.message}", "RECOGNITION_ERROR", error)
        } else {
            call.resolve(JSObject().put("text", text))
        }
    }

    private fun endSession(closeRecognizer: Boolean) {
        main.removeCallbacks(stopTimeout)
        speech?.shutdown()
        speech = null
        if (closeRecognizer) recognizer?.close()
        recognizer = null
        partial = ""
    }

    override fun handleOnDestroy() {
        endSession(closeRecognizer = false)
        pendingStop?.reject("Speech recognition was closed.", "CLOSED")
        pendingStop = null
        super.handleOnDestroy()
    }
}
