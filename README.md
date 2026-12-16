# Seqbeam

**Turn a description or a public GitHub repository into an editable SVG animation.** Follow a request across services, check the source behind each step, and export a looping image for your README.

**[Watch Express in 5 steps](https://bjmla.github.io/seqbeam/#github)** · [Open the editor](https://bjmla.github.io/seqbeam/) · [AI tool call](https://bjmla.github.io/seqbeam/#agent) · [简体中文](README.zh-CN.md) · [MIT](LICENSE)

Where does Express hand off a request to the router? [Open the demo](https://bjmla.github.io/seqbeam/#github), expand **Check sources** and jump to step 5. The demo plays immediately and links to [the exact call](https://github.com/expressjs/express/blob/43fca52d28a422c8be48fd489cbd4f2d6152bab6/lib/application.js#L177). Paste your own public repository URL and click **Generate** to analyze it.

Seqbeam generated this animation of its own workflow from the diagram below.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="examples/seqbeam-still.svg">
  <img src="examples/seqbeam.svg" alt="Seqbeam reads selected public GitHub files, builds an editable Mermaid draft, and renders the reviewed sequence as an SVG.">
</picture>

<details>
<summary>Read the seven messages behind the animation</summary>

```mermaid
sequenceDiagram
    User->>Seqbeam: Paste a GitHub URL
    Seqbeam->>GitHub: Read the project tree and selected files
    GitHub-->>Seqbeam: Return documentation and source
    Seqbeam->>Editor: Build an editable Mermaid draft
    User->>Editor: Review steps and file references
    Editor->>Renderer: Render the sequence
    Renderer-->>User: Download the animated SVG
```
</details>

If a step looks wrong, [report the first mismatch](https://github.com/bjmla/seqbeam/issues/new) with a public example, the step number and what you expected. Remove private names and credentials.

## Try it locally

[Download the source](https://github.com/bjmla/seqbeam/archive/refs/heads/main.zip), unzip it and open `index.html` in a modern browser. The local editor needs no build step, account, or API key. The editor starts in English or Chinese according to your browser.

| Input | Try this | How the draft is made |
| --- | --- | --- |
| Description | The client sends a request to the API. The API queries the database. The database returns rows. The API returns JSON to the client. | Local rules split clauses and infer senders, receivers and replies. |
| GitHub | `https://github.com/expressjs/express` | Fetch a small public sample and link messages to source lines. |
| Mermaid | Paste [this example](examples/cache.mmd) into the Mermaid editor. | Play the steps directly. |

Click **Generate** for text or a URL. Choose **Check sources** for a repository. Click a message to jump to that step or its file link to inspect the evidence. Edit the Mermaid source to correct the draft. Manual changes clear the references to avoid presenting stale citations.

### What the generator can infer

- Local text parsing works best with one action per sentence and explicit names. It also accepts chains like `Camera → Processor → Display`. Short topic prompts such as “explain RAG” can select a built-in illustration, labeled as an example. Arbitrary prose may require a model or edits.
- GitHub mode reads the default branch via `api.github.com` and `raw.githubusercontent.com`. It samples the root README, package manifest and up to seven source files under 300 KB each. The tree response is capped at 12 MB. No clone, authentication or code execution. References point to HEAD and may shift as the repository changes.
- The analyzer looks for documented sequences, numbered workflow sections, request handling patterns, entry functions and nearby operations. If only imports or sample usage can be identified it labels them accordingly. This is static analysis. Source order may differ from runtime order and large or unusual projects can produce incomplete results. Private repositories and arbitrary branch URLs are unsupported.

### Optional AI

Use **Browser AI** with an already installed model that supports the selected language. Or run `node scripts/offline.js` then `node serve.js`, open [the local editor](http://127.0.0.1:4173), select **Ollama** and enter the exact name of an installed local model. No models are downloaded by Seqbeam. Browser policy may block requests from a file URL.

AI mode passes your description or selected public file excerpts to the chosen model. The Ollama endpoint is fixed to `127.0.0.1:11434`. Use a local model. Check every inference before publishing. References identify lines seen by the model, not proof that its interpretation is correct. Missing references are marked.

### Playback and export

1. Pick **Cache miss**, **AI tool call** or **Checkout**, or paste a sequence into the editor. Open a `.mmd` file up to 64 KiB with **Open file**.
2. Follow the orange cube along the arrow. A ring under the receiver marks delivery. Click a message to freeze that step. The rightmost player button opens full screen. Press Esc to exit. With focus outside the controls, press Space to toggle playback or ← / → to step.
3. Set your speed and choose **Export SVG**. Save `sequence.svg` alongside your README and use **Copy Markdown**. The camera button saves one still instead.

```md
![Sequence diagram](./sequence.svg)
```

Edits live in memory. Save the source before closing. Animated SVGs contain the message text in their accessible description. Check your labels before sharing.

When an SVG is embedded as an image, the browser may ignore the motion preference inside the file. To offer a still, save a representative step with the camera button. Use a `<picture>` element like the one in this README with a reduced-motion source pointing to the still. Include the source or a transcript for readers who cannot see the animation.

## Rebuild diagrams from source

Use Node.js 22 or newer. The CLI uses built-in modules only. Existing output SVGs are overwritten.

```sh
node cli.js examples/cache.mmd sequence.svg
node cli.js examples/agent.mmd agent.svg --seconds 1.5
node cli.js examples/order.mmd checkout.svg --step 3
node cli.js --text "Camera → Processor → Display" camera.svg
node cli.js --github https://github.com/expressjs/express express.svg
node cli.js --github https://github.com/pallets/flask flask.mmd --mermaid --zh
```

Use `-` as Mermaid input to read stdin. Omit the output filename to write to stdout. Use `--mermaid` to keep generated source, `--zh` for Chinese repository annotations and `--ollama MODEL` for model-assisted generation. References go to stderr. Steps start at 1. Each step lasts 2 seconds by default, configurable from 0.25 to 10 seconds. Timing illustrates order, not measured latency.

## Supported syntax

Seqbeam reads a small, linear subset of Mermaid and draws a horizontal service map. Use one statement per line.

- Start with `sequenceDiagram`. Declare `actor User` or `participant DB as Database`, or let messages introduce participants in order.
- Use `->>`, `-->>`, `->` or `-->` followed by a receiver, colon and message. Self-messages work. Dashed arrows produce dashed paths. The player always numbers steps and ignores activation markers, `autonumber` and whole-line `%%` comments.
- Use at most 6 participants, 40 messages, 24 characters per displayed name and 100 per message. Keep labels short for small screens. Icons are inferred from names.
- Blocks such as `alt`, `loop` and `par`, notes and other Mermaid diagram types are unsupported. Select one path first. The editor reports the first unsupported line.

## Development

```sh
node scripts/examples.js
node --test
node scripts/offline.js
```

Run these in the repository root. The first command updates the built-in samples from `examples/*.mmd` and regenerates each README animation from the diagram in that document. The last builds `dist/seqbeam.html`, a portable copy of the editor. To report a rendering problem, include a minimal sequence with any private names removed, the browser version and the step that looked wrong.
