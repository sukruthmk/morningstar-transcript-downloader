# Morningstar Transcript Downloader

A Chrome extension that adds two buttons to earnings call transcripts on
`research.morningstar.com`:

- **Copy Transcript** — copies the full transcript to the clipboard as plain text.
- **Download PDF** — generates a PDF of the transcript in the browser and downloads it.

No build step, no libraries, no network requests. Plain JS, CSS, and JSON only.

## Screenshot

Here is how the extension looks on a Morningstar earnings call transcript page:

![Morningstar Transcript Downloader extension in action](assets/screenshots/morningstar-transcript-downloader.png)

Both **Copy Transcript** and **Download PDF** buttons appear at the top right of
the transcript page, next to the call title.

## Install

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Open a quote page (e.g. `https://research.morningstar.com/quotes/0P0000RR5M`),
   go to **Earnings**, then the **Call Transcript** tab. Both buttons appear at
   the top right.

## Limitations

- Runs only on `research.morningstar.com`, and only on quote pages that have a
  transcript. Viewing a transcript may require a Morningstar login.
- The PDF uses Helvetica only, so characters outside Western European
  languages (e.g. Chinese) print as `?`.

## License

MIT — see [LICENSE](LICENSE).
