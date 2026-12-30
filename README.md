# Teach Me

Tell Claude what you want to learn. Get a lesson you can click, play and break, right in your browser.

![A narrated lesson: slides that move with the voice, a quiz, and a slide you can change](.github/demo.gif)

## Start here

You need [Claude Code](https://code.claude.com/docs/en/setup).

**1. Install two small tools** (skip any you already have)

Windows:

```powershell
winget install Oven-sh.Bun
winget install astral-sh.uv
```

macOS:

```bash
brew install oven-sh/bun/bun uv
```

[Bun](https://bun.sh) builds the lessons. [uv](https://docs.astral.sh/uv/) runs the voices, so you can skip it if you only want lessons without sound.

**2. Install the plugin**

```bash
claude plugin marketplace add NourEldinShobier/teach-me
claude plugin install teach-me@teach-me
```

**3. Open a new terminal, type `claude`, then ask for something small**

```
teach me how a toilet refills
```

Claude builds the lesson and gives you a page to open. That's the whole setup.

## What to type next

Pick one. You don't need the others yet.

| I want… | Type this |
|---|---|
| one quick lesson | `teach me how closures work in Python` |
| a lesson from something I have | `/teach-me:learn` + a link, PDF, code or pasted text |
| a voice that explains it to me | `/teach-me:narrate` + my slides, a PDF or a topic |
| a whole course or book, bit by bit | `/teach-me:course` in an empty folder |
| to learn a language | `/teach-me:language German A2, at the doctor` |

Your lessons are saved in the `TeachMe` folder in your home folder. Open `index.html` there to see them all. Courses stay in the folder you started them in.

## Why it's easier to stick with

- **You do things.** Press buttons, change values, see what happens.
- **You guess first.** Wrong answers explain themselves.
- **You can stop anywhere.** Your progress is saved in the browser.
- **You can listen.** Narrated lessons highlight each word as it's spoken, and you can pause to play with the slide.

## Narrated lessons

`/teach-me:narrate` asks what you want to learn and in which language, then does the voice setup for you.

- **The voices run on your computer.** No voice service, no extra API key. Claude still writes the lesson, so building one needs your normal Claude Code connection.
- **Finished lessons work offline.**
- **The first one is slow.** It downloads the voices once. On a PC with an NVIDIA GPU that's about 2.5 GB for English, plus about 3 GB more for Egyptian Arabic.

| Voice | Good to know |
|---|---|
| English | no GPU needed |
| Egyptian Arabic | non-commercial use only; an NVIDIA GPU is recommended |
| German, Spanish, French, standard Arabic and more | see [the voice list](references/narrated.md#models) |

Built on Windows. Narration should work on macOS too, but it hasn't been tested there yet.

## If something doesn't work

| Problem | Fix |
|---|---|
| `/teach-me:learn` doesn't show up | close Claude Code and open it again |
| `bun` or `uv` not found | open a new terminal, then try again |
| Claude can't check the lesson in a browser | install Google Chrome (optional, used to test lessons before you see them) |

Still stuck? [Open an issue](https://github.com/NourEldinShobier/teach-me/issues) and paste the error.

## More details

<details>
<summary>What a lesson can contain</summary>

- **Figures you drive**: buttons that play a process step by step on a drawn machine or diagram.
- **Code that runs itself**: a real trace of the program, line by line, with variables and output.
- **Request-flow diagrams**: a packet that walks through your AWS, DNS or TLS setup.
- **Questions**: predict first, spot the bug, explain it back.
- **Flashcards**: spaced repetition, cloze cards, German gender colours, text-to-speech, Anki export.
- **Notes**: highlight text and attach notes. "Copy my progress for Claude" lets Claude help with what you missed.

Interactive lessons are checked before you see them: the code trace must match the program's real output, sources are required, and a browser run looks for broken animations.

</details>

<details>
<summary>Use it with OpenCode 2</summary>

```sh
opencode plugin add github:NourEldinShobier/teach-me
```

</details>

## Credits

MIT licensed. Built on ideas and material from Matt Pocock's `teach` skill and others: see [CREDITS.md](CREDITS.md).
