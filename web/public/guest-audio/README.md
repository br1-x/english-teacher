# SelfENG connected-speech sample

Original instructional text, generated for this project on 2026-12-18 with
Microsoft Edge TTS (`edge-tts`, en-US-AriaNeural). No learner audio or third-party
course recordings are used. The generated MP3s ship with the web/Capacitor bundle;
playback needs no account, microphone, provider key or synthesis request.

- `did-you-natural-v1.mp3`: “Did you get the updated arrival time?”, default rate
  (`+0%`), 2.928 seconds, 17,568 bytes.
- `did-you-slow-v1.mp3`: “Did you?”, separate utterance at `-30%`, 2.160 seconds,
  12,960 bytes. This is not a slowed version of the full sentence.

To regenerate (requires access to the synthesis service):

```sh
edge-tts --voice en-US-AriaNeural --rate=+0% --text 'Did you get the updated arrival time?' --write-media did-you-natural-v1.mp3
edge-tts --voice en-US-AriaNeural --rate=-30% --text 'Did you?' --write-media did-you-slow-v1.mp3
```

Running SelfENG does not contact the synthesis service.
