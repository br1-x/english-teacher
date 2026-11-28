# SelfENG setup guide

Run every command from the repository root unless a step says otherwise.
The supported end-user setup is Docker Compose on Windows or Linux. A native
Python/Node.js setup is also described below for development.

## Requirements

| Setup | Install on your computer | Installed by the project |
| --- | --- | --- |
| Docker | Git, Docker Engine/Desktop and Docker Compose | Python 3.11, Node.js 22, Python packages and npm packages |
| Native | Git, Python 3.11, Node.js 22 with npm | Packages from the two Python requirements files and `web/package-lock.json` |

Allow several GB of disk space for images, dependencies and model caches.
A CPU is sufficient with the default settings. Local Ollama models need extra
RAM and disk space; requirements depend on the model you choose. Internet is
needed for installation, model downloads, cloud AI, TTS and external content.

## Windows: Docker setup

1. Install [Git for Windows](https://git-scm.com/downloads/win).
2. Follow [Docker's Windows installation guide](https://docs.docker.com/desktop/setup/install/windows-install/).
   Use Docker Desktop with Linux containers and the WSL 2 backend. Follow its
   requirements for virtualization and supported Windows versions.
3. If WSL is not installed, open PowerShell as Administrator and run:

   ```powershell
   wsl --install
   ```

   Restart Windows if requested. Complete any remaining steps in the
   [Docker WSL 2 guide](https://docs.docker.com/desktop/features/wsl/).
4. Start Docker Desktop and wait until its engine is running.
5. Open a regular PowerShell window and check:

   ```powershell
   git --version
   docker --version
   docker compose version
   ```

6. Clone the repository. Replace `YOUR_REPOSITORY_URL` with the HTTPS URL from
   GitHub's **Code** button. The final argument names your local folder:

   ```powershell
   git clone YOUR_REPOSITORY_URL SelfENG
   Set-Location SelfENG
   Copy-Item .env.example .env
   notepad .env
   ```

7. [Choose an AI provider](#choose-an-ai-provider), save `.env`, then run:

   ```powershell
   docker compose up -d --build backend
   docker compose ps
   ```

Open [http://localhost:8000/](http://localhost:8000/).
If you use WSL's Linux terminal instead of PowerShell, follow the Linux shell
commands below. Keep the checkout in WSL's Linux filesystem for that workflow.

## Linux: Docker setup

1. Install Git with your distribution's package manager. For Ubuntu/Debian:

   ```sh
   sudo apt update
   sudo apt install -y git
   ```

2. Install Docker Engine and the Compose plugin using the
   [official instructions for your distribution](https://docs.docker.com/engine/install/).
   On Ubuntu, follow the [Docker apt repository setup](https://docs.docker.com/engine/install/ubuntu/),
   then install its packages:

   ```sh
   sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   sudo systemctl enable --now docker
   ```

   The apt command above requires Docker's repository to have been configured.
   Docker Desktop for Linux is an alternative. The project uses `docker compose`,
   with a space, rather than the older standalone `docker-compose` command.
3. Verify your installation:

   ```sh
   git --version
   docker --version
   docker compose version
   sudo docker run --rm hello-world
   ```

   If your account cannot access Docker, use `sudo docker ...` for the Docker
   commands in this guide, or configure access using Docker's
   [Linux post-installation instructions](https://docs.docker.com/engine/install/linux-postinstall/).
4. Replace `YOUR_REPOSITORY_URL` with your repository's GitHub clone URL:

   ```sh
   git clone YOUR_REPOSITORY_URL SelfENG
   cd SelfENG
   cp .env.example .env
   ```

5. Edit `.env` in your preferred editor and
   [choose an AI provider](#choose-an-ai-provider).
6. Start the tutor:

   ```sh
   docker compose up -d --build backend
   docker compose ps
   ```

Open [http://localhost:8000/](http://localhost:8000/).

## Choose an AI provider

Configure one option in `.env`. Each installation uses its owner's credentials.
The example file contains no working API keys. Do not commit your `.env`.

### Groq

1. Create an API key in [Groq Console](https://console.groq.com/keys).
2. Pick a chat model available to your account from the
   [Groq model list](https://console.groq.com/docs/models).
3. Set:

   ```dotenv
   LLM_PROVIDER=groq
   GROQ_API_KEY=replace_with_your_key
   GROQ_MODEL=replace_with_an_available_model_id
   ```

The model ID in `.env.example` is an example; replace it if your account does
not support it. AI generation may pause or fail when your account reaches its
request or token limits. Retry after the provider's waiting period.

### Mistral

Create your own API key in [Mistral Studio](https://console.mistral.ai/) and check
[available models](https://docs.mistral.ai/models). Set:

```dotenv
LLM_PROVIDER=mistral
MISTRAL_API_KEY=replace_with_your_key
MISTRAL_MODEL=mistral-small-latest
```

Choose a different available chat model if necessary. `GROQ_MODEL` is unused
when Mistral is selected; `GROQ_API_KEY` is still used for speech-to-text.

### OpenRouter

Create an API key in [OpenRouter settings](https://openrouter.ai/settings/keys).
Set these values in `.env`:

```dotenv
LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=replace_with_your_key
OPENROUTER_MODEL=openrouter/free
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
```

`openrouter/free` routes requests to available free models. You can choose an
explicit model ID from the [OpenRouter model catalogue](https://openrouter.ai/models)
instead. Model capabilities, output quality, availability and limits vary.
OpenRouter still has its own account/model limits; free models are not unlimited.
Chat streaming, exercise generation, reading vocabulary and sentence feedback
all use the selected provider. Switching providers does not erase study progress.

See the [OpenRouter quickstart](https://openrouter.ai/docs/quickstart).

### Dahl Inference

Follow the [Dahl quickstart](https://inference.dahl.global/docs/quickstart/).
The account's welcome grant goes into a pool; allocate tokens to an API key in
the account page before calling inference. Configure:

```dotenv
LLM_PROVIDER=dahl
DAHL_API_KEY=replace_with_your_key
DAHL_MODEL=MiniMaxAI/MiniMax-M2.7
DAHL_BASE_URL=https://inference.dahl.global/v1
```

For DeepSeek, set `DAHL_MODEL=deepseek-ai/DeepSeek-V4-Flash-0731`.
Confirm the current IDs with `GET https://inference.dahl.global/v1/models`.
The app's system status checks the authenticated key balance and shows remaining
tokens. A zero balance requires allocation from the pool or a top-up.
Inference needs the API key only; do not put the account fingerprint in app config.

### Intern InkStone

Create an API key in your [Intern InkStone account](https://discovery.intern-ai.org.cn/token-plan/home)
and copy the exact model ID from its model list. Configure:

```dotenv
LLM_PROVIDER=intern
INTERN_API_KEY=replace_with_your_key
INTERN_MODEL=deepseek-v4.1-flash-1017
INTERN_BASE_URL=https://discovery-api.intern-ai.org.cn/v1
INTERN_THINKING_ENABLED=false
```

DeepSeek reasoning is disabled by default for faster replies. Set
`INTERN_THINKING_ENABLED=true` to enable it for DeepSeek models.
All keys share the account's request, token and credit limits. Recreate the
backend after changing `.env`: `docker compose up -d backend`.

### Ollama: local LLM

Set the following in `.env`:

```dotenv
LLM_PROVIDER=ollama
OLLAMA_MODEL=qwen2.5:7b-instruct
AUTO_PULL_MODEL=false
```

Start the optional Ollama service, download the model, then start the backend:

```sh
docker compose --profile ollama up -d ollama
docker compose exec ollama ollama pull qwen2.5:7b-instruct
docker compose --profile ollama up -d --build backend
```

If you change `OLLAMA_MODEL`, pull that model instead. Compose connects the
backend to `http://ollama:11434`; no host Ollama installation is needed for this
option. CPU inference can be slow, especially while generating assessments.

### Speech-to-text

Speaking and Listening transcribe audio with Groq's hosted Whisper
(`STT_PROVIDER=groq`, `GROQ_STT_MODEL=whisper-large-v3-turbo`,
`GROQ_STT_TIMEOUT=60`). It reuses `GROQ_API_KEY`, whichever `LLM_PROVIDER` you
choose. When the key is missing, Groq returns an error or a rate limit is hit,
the backend falls back to the local faster-whisper model set by `WHISPER_MODEL`.
Set `STT_PROVIDER=local` to keep recordings on your own server.

### Apply configuration changes

After editing `.env`, recreate the backend so Compose reloads its environment:

```sh
docker compose up -d --force-recreate backend
```

A plain `docker compose restart` does not reload Compose environment values.

## First launch and everyday use

1. Open the site and enter your name, English/IELTS goal, target level or score,
   deadline and available study minutes per day.
2. Select your estimated level and take the AI placement assessment. Most
   questions match your selection; some test higher levels.
3. Follow your personal plan in **Bugun** (Today). Vocabulary practice starts
   from **Vocabulary**; **Repetitor** opens the AI tutor.
4. Use **Profil** (Profile) to update your goals or take another assessment.

Daily vocabulary uses the learner's current CEFR profile level, including for
word replacements. Each level has a separate starter/fallback pool. Higher-level
lessons never fall back to the A1 object-word list. Cards show the intended
exercise level; this is teaching guidance, not an official CEFR word rating.
Changing profile level preserves today's assignments and completed work. Replace
an unfinished word or start a new day's lesson to use the updated level. Legacy
words without a recorded level remain in the word bank and review queue.

Database migrations run automatically on backend startup. You do not need to
create a database manually. Keep the terminal open only when following logs;
`docker compose up -d` runs the application in the background.

```sh
# Status and logs
docker compose ps
docker compose logs -f backend

# Stop the backend, keeping learner data
docker compose stop backend

# Start it again
docker compose up -d backend

# Stop and remove this stack's containers; keep data and model volumes
docker compose --profile ollama down
```

Do not add `--volumes` to the last command unless you intend to remove the
model caches too.

For a hardened single-host release, see [Production deployment](PRODUCTION.md).

## Data and backups

Learner data is in the root `data/` directory: `tutor.db`, generated audio,
transcripts, cached content, vocabulary images and CLIP model files. Whisper
and Ollama downloads also use Docker named volumes. The model volume names
retain the `ev_` prefix for compatibility with earlier installations.

To back up your learning history, stop the backend, copy the whole `data/`
directory to a safe location, then start it again. Copying while stopped also
preserves a consistent SQLite database. To restore, stop the backend and replace
`data/` with your backup before starting it.

## Accounts and existing profiles

One installation supports multiple accounts. Open `/register` to choose a
unique login (3–32 letters, digits or underscores), a display name and a password
of at least 10 characters. Display names can repeat. Every learner completes
their own onboarding and has separate vocabulary, conversations and results.
The top account bar provides logout, including during onboarding.

Upgrades preserve existing learner IDs and all progress. Old profiles without
credentials are locked until the computer owner assigns a login locally. Public
registration always creates a new learner and cannot claim old progress.
List existing profiles, then set credentials for the desired ID:

```sh
docker compose exec backend python -m account_setup --list
docker compose exec backend python -m account_setup --user-id 1 --username doniyor
```

The second command securely prompts for the password twice. It also works as a
local password reset; existing sessions for that learner are revoked. Use the
actual learner ID from the list. Passwords should never be passed as shell
arguments. There is no email verification or email password reset service.

Sessions expire after seven days by default (`AUTH_SESSION_DAYS`). Passwords use
salted PBKDF2-SHA256 with 600,000 iterations; only hashes of random session tokens
are stored in SQLite. The browser receives an HttpOnly, SameSite cookie. See the
[OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
API mutations require `X-SelfENG-Request: 1`, including manual API clients.
Frontend JSON, streaming and TTS requests set it automatically.

The default Compose configuration publishes only on `127.0.0.1`. When hosting
through HTTPS, set `AUTH_COOKIE_SECURE=true`. Cloud AI credentials and shared
content/model caches belong to the installation; provider usage is shared across
learners. The application rate-limits login/registration to 10 attempts per
minute per connecting IP in each backend process. For multi-worker hosting, add
shared rate limiting at your reverse proxy. Configure explicit trusted origins
in `CORS_ORIGINS` only when using a separate frontend origin; wildcard origins
are ignored, and the bundled frontend uses the same origin as the API.

## Update SelfENG

From your repository checkout:

```sh
git pull
docker compose up -d --build backend
```

If you maintain local changes, commit or stash them before pulling. Back up
`data/` before updates that change the database. Existing `.env`, data and
model caches stay separate from the application image.

## Native development without Docker

Use Python **3.11** and Node.js **22** for the same runtimes as the Dockerfile.
Install Python from [python.org](https://www.python.org/downloads/) or your
package manager, and Node.js with npm from [nodejs.org](https://nodejs.org/en/download).
You do not need to install PyTorch or a separate system FFmpeg for the default
CPU setup; faster-whisper uses CTranslate2 and PyAV.

### 1. Install packages

From the repository root, create a virtual environment and install both Python
requirements files. The image-ranking dependencies are in a separate file.

Linux:

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r backend/requirements.txt -r backend/requirements-images.txt
npm --prefix web ci
npm --prefix web run build
cp .env.example .env
```

On Ubuntu/Debian, install the matching Python venv package if the `venv` command
reports it is missing. Python 3.11 availability depends on your distribution.

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt -r backend/requirements-images.txt
npm --prefix web ci
npm --prefix web run build
Copy-Item .env.example .env
```

If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of `npm`. Calling the
virtual environment's Python directly avoids changing PowerShell's activation
policy. If a dependency has no compatible wheel, confirm you installed 64-bit
Python 3.11 and updated pip.

### 2. Configure native paths

Choose your AI provider in `.env`, then replace the Docker database path and
add these settings. These relative paths assume you start Python **from
`backend/`**, as shown in the next step. They work on both Windows and Linux.

```dotenv
DATA_DIR=../data
MEDIA_DIR=../data/media
TTS_CACHE_DIR=../data/tts_cache
CONTENT_CACHE_DIR=../data/content_cache
WEB_DIST_DIR=../web/dist
DATABASE_URL=sqlite+aiosqlite:///../data/tutor.db
OLLAMA_BASE_URL=http://127.0.0.1:11434
```

Do not run a native backend and a Docker backend against the same data at the
same time. If using local Ollama outside Docker, install [Ollama](https://ollama.com/download),
start it, and run `ollama pull qwen2.5:7b-instruct` before selecting that model.

### 3. Start the backend

Linux:

```sh
cd backend
../.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Windows PowerShell:

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Open [http://localhost:8000/](http://localhost:8000/) for the built app.
The backend loads the root `.env` through `../.env`.

For frontend development, open a second terminal in the repository root:

```sh
npm --prefix web run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite forwards `/api` requests
to the backend on port 8000. Rebuild the frontend to update the version served
by the backend:

```sh
npm --prefix web run build
```

### 4. Run tests

Docker, from the root:

```sh
docker compose exec -T backend pytest -q
```

Native Linux, from the root:

```sh
cd backend
../.venv/bin/python -m pytest -q
```

Native Windows PowerShell, from the root:

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m pytest -q
```

TypeScript and frontend production build, from the root:

```sh
npm --prefix web run build
```

The regression suite uses fixtures and mocks; it does not require a working
AI API key or download Whisper/CLIP model weights. Manual scraper checks live
in `backend/scripts/` and access external sites.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Docker cannot connect to its daemon | Start Docker Desktop on Windows, or the Docker service on Linux. |
| Linux Docker permission denied | Use `sudo docker ...` or follow Docker's Linux post-installation guide. |
| Port 8000 is already in use | Stop the other process, or change the host port to `127.0.0.1:8001:8000` in Compose and open port 8001. |
| AI key/model error | Confirm `LLM_PROVIDER`, its API key and an available model ID, then recreate the backend. |
| AI rate limit (429) | Wait for the provider's cooldown or adjust your account/model; retry the saved assessment. |
| First image or transcript takes time | CLIP/Whisper may still be downloading or processing. Check backend logs and internet access. |
| No pronunciation audio | Check internet access to Microsoft's TTS service and retry playback. |
| Missing vocabulary image | Check image-search access; abstract words or poor matches may have no suitable image. |
| External listening/reading source fails | The source site may be unavailable or changed. Try another material; AI Reading can generate a passage without an imported page. |
| Native startup tries to use `/app/data` or `/web_dist` | Apply all native `.env` overrides and start Python from `backend/`. |
| Frontend changes do not appear in Docker | Rebuild with `docker compose up -d --build backend`; the host `web/dist` is not mounted. |

When reporting an issue, include your OS, installation method, reproduction
steps and relevant logs. Remove API keys and personal learning content first.

## Share your repository on GitHub

The source is MIT-licensed. Keep `LICENSE` and `third_party/` when distributing
it. `.gitignore` excludes `.env`, learner data, models, dependencies and build
output. Publish `.env.example` so other learners can configure their own keys.

Before committing, review the files Git will include:

```sh
git status --short
git ls-files .env data/
git diff --check
```

The `git ls-files` command above should print nothing. Then stage your intended
changes, review the staged diff, commit, and push to your own GitHub repository.
Do not upload a ZIP containing your entire local working directory: it can
include ignored personal data and API keys. GitHub's source archive contains
the committed source; first-time users can follow this guide after extracting it.

<!-- setup note -->
