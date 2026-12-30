# Teach Me

A Claude Code plugin that turns whatever you want to learn into an interactive lesson in your browser, with quizzes and, if you want, a voice that explains it.

![A narrated lesson with a quiz and a slide you can change](.github/demo.gif)

## Setup

You need [Claude Code](https://code.claude.com/docs/en/setup).

**1. Install [Bun](https://bun.sh) and [uv](https://docs.astral.sh/uv/)** (uv is only for the voices)

Windows:

```powershell
winget install Oven-sh.Bun
winget install astral-sh.uv
```

macOS:

```bash
brew install oven-sh/bun/bun uv
```

**2. Install the plugin**

```bash
claude plugin marketplace add NourEldinShobier/teach-me
claude plugin install teach-me@teach-me
```

**3. Open a new terminal, run `claude` and try it**

```
teach me how a toilet refills
```

## What you can ask for

| I want | Type this |
|---|---|
| a quick lesson | `teach me how closures work in Python` |
| a lesson from a link, PDF or code | `/teach-me:learn` and paste it |
| a lesson with a voice | `/teach-me:narrate` and a topic, slides or a PDF |
| a whole course or book | `/teach-me:course` in an empty folder |
| a language | `/teach-me:language German A2, at the doctor` |

Single lessons are saved in `TeachMe` in your home folder. Open `index.html` there to see them all.

## Voices

The voices run on your own computer. Claude writes the lesson, so you need to be online for that part, but finished lessons work offline.

English and Egyptian Arabic work, and so do German, Spanish, French and [more](references/narrated.md#models). The Egyptian voice is for non-commercial use only and runs best with an NVIDIA GPU.

The first narrated lesson takes a while because it downloads the voices: up to 2.5 GB for English, and about 3 GB more for Egyptian Arabic. I built this on Windows and haven't tested the voices on macOS yet.

## OpenCode 2

```sh
opencode plugin add github:NourEldinShobier/teach-me
```

## License

MIT. Some parts come from other open source projects, listed in [CREDITS.md](CREDITS.md).
