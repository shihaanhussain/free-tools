# Free tools

36 tools for video, pictures, PDFs and text. They run in your browser, so your files stay on your device. No sign-up.

**Use them now: [shihaanhussain.com/tools](https://shihaanhussain.com/tools/)**

## Video

- [Video compressor](https://shihaanhussain.com/tools/#video-compress): Make a video smaller, or fit it under a size. Trim it, crop it and mute it too.
- [Video to GIF](https://shihaanhussain.com/tools/#gif-maker): Turn part of a video into a GIF.
- [Get the sound](https://shihaanhussain.com/tools/#get-sound): Save the sound of a video, or cut a sound file.
- [Script timer](https://shihaanhussain.com/tools/#script-timer): See how long a script takes to say.
- [Frame grabber](https://shihaanhussain.com/tools/#frame-grabber): Save any frame of a video as a picture.
- [Caption fixer](https://shihaanhussain.com/tools/#captions): Move captions in time, or turn them into plain text.
- [Safe zones](https://shihaanhussain.com/tools/#safe-zones): Check that nothing hides behind the buttons on a vertical video.
- [Chapter checker](https://shihaanhussain.com/tools/#chapters): Check YouTube chapters before you paste them.

## Pictures

- [Photo editor](https://shihaanhussain.com/tools/#photo-editor): Light, colour, crop, words, arrows and a remover, with undo.
- [Mark remover](https://shihaanhussain.com/tools/#mark-remover): Brush out a date stamp, a stray object or your own old watermark.
- [Screenshot frame](https://shihaanhussain.com/tools/#screenshot): Put a screenshot on a clean background, ready to share.
- [Shrink and convert](https://shihaanhussain.com/tools/#shrink): Smaller files, in WebP, JPG or PNG. Hidden data such as location is dropped.
- [Resize](https://shihaanhussain.com/tools/#resize): Set an exact width and height.
- [Crop to shape](https://shihaanhussain.com/tools/#crop): Cut a picture to 16:9, 9:16, square and more.
- [Thumbnail check](https://shihaanhussain.com/tools/#thumbnail): See a thumbnail at the small sizes people really see.
- [Palette](https://shihaanhussain.com/tools/#palette): Pull the main colours out of a picture.
- [Contact sheet](https://shihaanhussain.com/tools/#contact-sheet): Put many pictures on one page.
- [Watermark](https://shihaanhussain.com/tools/#watermark): Add your name to a picture.

## PDF

- [PDF compressor](https://shihaanhussain.com/tools/#pdf-compress): Smaller files. The words stay sharp, and you can still select them.
- [Sign and fill a PDF](https://shihaanhussain.com/tools/#pdf-sign): Add your signature, words, dates, ticks and pictures.
- [PDF to pictures or text](https://shihaanhussain.com/tools/#pdf-to-pictures): Save pages as pictures, or copy out the words.
- [Join PDFs](https://shihaanhussain.com/tools/#pdf-merge): Put several PDFs into one, in the order you choose.
- [Pick PDF pages](https://shihaanhussain.com/tools/#pdf-pages): Keep, drop, reorder or turn pages.
- [Pictures to PDF](https://shihaanhussain.com/tools/#pictures-to-pdf): One page per picture.

## Text

- [Word counter](https://shihaanhussain.com/tools/#word-counter): Words, characters, sentences and reading time.
- [Change case](https://shihaanhussain.com/tools/#change-case): Sentence, title, upper, lower or file name.
- [Clean a list](https://shihaanhussain.com/tools/#clean-lines): Remove doubles and empty lines, and sort.
- [JSON tidy](https://shihaanhussain.com/tools/#json): Check JSON, then make it neat or small.
- [CSV to JSON](https://shihaanhussain.com/tools/#csv-to-json): Turn a sheet into JSON. The first row gives the names.

## Handy

- [Invoice maker](https://shihaanhussain.com/tools/#invoice): Invoices, quotes and receipts as a PDF.
- [QR code](https://shihaanhussain.com/tools/#qr): Make a QR code from a link or any text.
- [Password maker](https://shihaanhussain.com/tools/#password): Strong passwords, made on your device and never stored.
- [Contrast check](https://shihaanhussain.com/tools/#contrast): Can people read this text on this colour?
- [Shape and size](https://shihaanhussain.com/tools/#aspect-ratio): Find a shape, or the missing side.
- [Link tags](https://shihaanhussain.com/tools/#link-tags): Add campaign tags so you can see where clicks come from.
- [File fingerprint](https://shihaanhussain.com/tools/#fingerprint): Check that two files are exactly the same.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

`npm run build` writes a plain website to `dist`, which works on any host. `npm test` checks the parts that do the maths and text work.

## Add a tool

Every tool is one entry in the `TOOLS` list in [src/tools.js](src/tools.js). Copy a short one, such as the word counter, and change it. The page, the search and the file drop pick it up by themselves. Bigger tools have their own files: `picture.js`, `pdf.js` and `video.js`. They load only when somebody opens them.

## Licence

The code is [MIT](LICENSE). It uses [pdf-lib](https://github.com/Hopding/pdf-lib) and [qrcode](https://github.com/soldair/node-qrcode), both MIT, [gifenc](https://github.com/mattdesl/gifenc) (MIT), [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0) and [Mediabunny](https://github.com/Vanilagy/mediabunny) (MPL-2.0). The fonts (Fraunces, Manrope, JetBrains Mono) are under the SIL Open Font License; see `public/fonts`.
