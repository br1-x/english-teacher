import Foundation
import AVFoundation
import Speech
import Capacitor

// Live English speech recognition for iOS using Apple's Speech framework, with the same JS API
// as the Android SelfSpeech plugin:
//   SelfSpeech.start({ language: 'en' })  -> resolves once the microphone is listening
//   SelfSpeech.stop()                     -> resolves with { text } (the complete transcript)
//   events 'partial' and 'final'          -> { text }
//   event 'error'                         -> { message }
// Rejections carry the codes UNSUPPORTED_LANGUAGE, PERMISSION_DENIED, BUSY and START_FAILED.
// All state is touched on the main thread; recognizer callbacks hop back to it.
@objc(SelfSpeechPlugin)
public class SelfSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SelfSpeechPlugin"
    public let jsName = "SelfSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]

    // Stop waits this long for the recognizer's last result before giving up on it.
    private static let stopGraceSeconds: Double = 3

    private let engine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var sessionID = 0
    private var running = false
    private var lastText = ""
    private var pendingStop: CAPPluginCall?

    @objc func start(_ call: CAPPluginCall) {
        let language = call.getString("language") ?? "en"
        guard language.hasPrefix("en") else {
            call.reject("Only English is supported", "UNSUPPORTED_LANGUAGE")
            return
        }
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else {
                DispatchQueue.main.async { call.reject("Speech recognition permission denied", "PERMISSION_DENIED") }
                return
            }
            AVAudioSession.sharedInstance().requestRecordPermission { granted in
                guard granted else {
                    DispatchQueue.main.async { call.reject("Microphone permission denied", "PERMISSION_DENIED") }
                    return
                }
                DispatchQueue.main.async { self.startOnMain(call) }
            }
        }
    }

    private func startOnMain(_ call: CAPPluginCall) {
        guard !running, pendingStop == nil else {
            call.reject("Speech recognition is already running.", "BUSY")
            return
        }
        guard let speech = SFSpeechRecognizer(locale: Locale(identifier: "en-US")), speech.isAvailable else {
            call.reject("Speech recognition is unavailable on this device", "START_FAILED")
            return
        }

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        // Keep audio on the device when the on-device English model is available.
        if speech.supportsOnDeviceRecognition {
            req.requiresOnDeviceRecognition = true
        }

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: [.duckOthers])
            try session.setActive(true)
        } catch {
            call.reject("Audio session error: \(error.localizedDescription)", "START_FAILED")
            return
        }

        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            req.append(buffer)
        }
        engine.prepare()
        do {
            try engine.start()
        } catch {
            input.removeTap(onBus: 0)
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            call.reject("Audio engine error: \(error.localizedDescription)", "START_FAILED")
            return
        }

        sessionID += 1
        let session = sessionID
        recognizer = speech
        request = req
        lastText = ""
        running = true
        task = speech.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async {
                self?.handle(session: session, result: result, error: error)
            }
        }
        call.resolve()
    }

    // Main thread only. Ignores callbacks from a session that has already been replaced.
    private func handle(session: Int, result: SFSpeechRecognitionResult?, error: Error?) {
        guard session == sessionID else { return }

        if let result = result {
            let text = result.bestTranscription.formattedString
            lastText = text
            if result.isFinal {
                notifyListeners("final", data: ["text": text])
                finishStop()
                return
            }
            notifyListeners("partial", data: ["text": text])
        }

        if error != nil {
            // After stop(), the recognizer reports an error once it has nothing more to say;
            // that is the normal end of the session, not a failure.
            if pendingStop != nil {
                finishStop()
            } else if running {
                teardown()
                notifyListeners("error", data: ["message": error?.localizedDescription ?? "Speech recognition failed"])
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.running else {
                call.resolve(["text": self.lastText])
                return
            }
            if let previous = self.pendingStop {
                previous.reject("Speech recognition is already stopping.", "BUSY")
            }
            self.pendingStop = call
            self.stopAudio()
            // Ask the recognizer for its final result, then wait briefly for it.
            self.request?.endAudio()
            let session = self.sessionID
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.stopGraceSeconds) {
                if session == self.sessionID, self.pendingStop != nil {
                    self.finishStop()
                }
            }
        }
    }

    private func stopAudio() {
        if running {
            engine.inputNode.removeTap(onBus: 0)
            engine.stop()
            running = false
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    // Stops everything without resolving a pending stop() call.
    private func teardown() {
        stopAudio()
        task?.cancel()
        task = nil
        request = nil
        recognizer = nil
    }

    // Resolves a pending stop() with the transcript collected so far.
    private func finishStop() {
        let text = lastText
        teardown()
        if let call = pendingStop {
            pendingStop = nil
            call.resolve(["text": text])
        }
    }
}
