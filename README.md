<p align="center">
  <img src="web/public/selfeng-mark.svg" width="72" alt="SelfENG logo" />
</p>

<h1 align="center">SelfENG</h1>
<p align="center">Your personal English and IELTS tutor, running on your computer.</p>

SelfENG turns your current level, learning goal, deadline and daily study time
into a study plan. It combines an AI tutor with vocabulary practice, a grammar
course, reading, listening and writing. The learning interface is currently in
Uzbek, with English exercises.

## Features

- **Personal study plan:** first-run profile, English or IELTS goals, a deadline
  in days, and a daily time budget.
- **Placement assessment:** 20 grammar questions, 5 reading questions, and 5 or
  10 listening questions. Higher-level questions help check whether your ability
  exceeds your self-estimated A1–C1 level.
- **Daily vocabulary:** at least 20 automatically assigned words, contextual
  pictures, pronunciation audio, typing practice, examples and your own sentences.
  Daily quotas follow the saved study plan. After completing a set, add another
  5 or 10 words, or a full plan-sized batch, repeatedly throughout the day.
  Extra assignments and completion persist across reloads; the next day starts
  with its planned quota. Retried requests do not append the same batch twice.
  The tutor selects words; exact matches in Wisdom supply dictionary translations,
  definitions, examples, pictures and British/American pronunciation. Missing entries
  or service outages keep the tutor's original content. Dictionary responses use
  the local content cache and throttled requests.
- **Grammar course:** 87 topics across A1–C1, with explanations, examples and
  quizzes. Completed topics move below those you still need to learn.
- **Reading:** AI-generated passages, imported articles and comprehension quizzes.
  Useful words and collocations are highlighted in green. Click one for its
  contextual Uzbek meaning and passage example, optional Wisdom dictionary details,
  and a button to save it to your vocabulary bank. Analysis runs in the background;
  saving a word requires your click.
- **Listening:** exam-style questions, audio playback and seeking, followed by
  transcript review with clickable timestamps after submission.
- **Writing:** Task 1/Task 2 practice, AI feedback and vocabulary suggestions.
- **AI tutor:** explanations, exercises and conversations informed by your progress.
- **Local progress:** a SQLite database stores your profile and learning history.
- **Learning statistics:** progress bars show practiced vocabulary, SRS mastery,
  today's word exercises and completed grammar topics. Writing trends compare
  Task 1 and Task 2 separately, including four assessment criteria; Listening
  trends compare results within the same CEFR level. Charts and result history
  show improvements and declines using separate first/latest windows of up to
  three scored attempts. Fewer than two results show no improvement estimate.

## Get started

**Windows and Linux:** use Docker Compose. It installs Python, Node.js and the
application packages inside the image, so you do not need to install them on
your computer separately.

1. Install Git and Docker using the [setup guide](docs/SETUP.md).
2. Clone your copy of this repository and enter its directory.
3. Copy `.env.example` to `.env`:

   Linux:

   ```sh
   cp .env.example .env
   ```

   Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Set an AI provider and your own API key in `.env`. The default provider is
   Groq; Mistral, OpenRouter, Dahl, Intern InkStone and local Ollama are also supported. See
   [provider configuration](docs/SETUP.md#choose-an-ai-provider).
5. Start the tutor:

   ```sh
   docker compose up -d --build backend
   ```

6. Open **[http://localhost:8000/](http://localhost:8000/)** and register
   an account, then complete your profile and placement assessment.

The first build and first model downloads take longer. One installation supports multiple learners. Register an account, then complete
your own profile and assessment. Each account has separate learning progress.
For an existing installation, see [linking your saved profile](docs/SETUP.md#accounts-and-existing-profiles).

**Full instructions:** [Windows, Linux, native development, package installation,
updates and troubleshooting](docs/SETUP.md).

## Open the app on your phone

On Linux with systemd, an installed ngrok agent and a configured ngrok account,
run this from the project directory:

```sh
./tunnel
```

The helper starts the existing backend image if needed, opens a password-protected
HTTPS tunnel and prints the phone URL and credentials. The first run asks for a
username and password. The tunnel keeps running when you close the terminal;
keep the computer awake and connected to the internet.

```sh
./tunnel stop       # Close phone access
./tunnel status     # Show the current URL
./tunnel restart    # Reconnect
./tunnel configure  # Change the username/password
```

Credentials and traffic policies stay in the local `.tunnel/` directory, excluded
from Git and Docker build contexts.

## AI and internet access

Choose Groq, Mistral, OpenRouter, Dahl, Intern InkStone or Ollama for the tutor and generated exercises. Provider
model access, API pricing and rate limits depend on your account. Available model
IDs can change; check your provider's model list when configuring `.env`.

Progress is stored on your computer. With a cloud AI provider, prompts, answers
and relevant learning context are sent to that provider. Pronunciation uses
Wisdom audio when available, with Microsoft's online TTS service through `edge-tts`
also available. Dictionary requests, image search and imported
reading/listening materials also need internet access. Whisper transcribes
listening audio locally; CLIP ranks vocabulary pictures locally after its model
has downloaded. Choosing Ollama makes LLM inference local, but does not make
all features work offline.

## Development and tests

```sh
# Backend regression tests inside the running container
docker compose exec -T backend pytest -q

# Frontend dependencies and TypeScript/production build
npm --prefix web ci
npm --prefix web run build

# Reading word/phrase matching tests (Node.js 22.18+)
node --experimental-strip-types --test web/tests/reading-vocabulary.test.ts
```

For a native Python/Node.js setup and Vite development, see
[the development instructions](docs/SETUP.md#native-development-without-docker).
API documentation is available at [http://localhost:8000/docs](http://localhost:8000/docs).

```text
backend/       FastAPI, learning services, database migrations and tests
web/           React + TypeScript + Vite + Tailwind frontend
third_party/   Attribution and third-party licenses
docs/          Installation and usage instructions
```

## Contributing

Use your own `.env` and AI credentials. Describe the problem your change solves,
preserve the test suite, and run the relevant checks above before opening a pull
request. Database schema changes need Alembic migrations. Include screenshots
for visible interface changes and reproduction steps for bug reports.

## License and attribution

SelfENG is licensed under the [MIT License](LICENSE). Third-party licenses and
CLIP retrieval attribution are preserved in [third_party/](third_party/).
Downloaded model weights and externally sourced images, articles and audio
retain their own licenses and terms; they are not bundled with the source code.

<!-- note: local dev -->
