# RepoCinema

Turn a public GitHub commit history into a short film.

![RepoCinema screenshot with example data](demo.gif)

## Run locally

Download the [ZIP](https://github.com/bianyh/RepoCinema/archive/refs/heads/main.zip) and open `index.html` in a modern desktop browser. For a stable local origin and access to browser features that require localhost, run the following from the project folder.

```sh
python3 -m http.server 8081 --bind 127.0.0.1
```

Open http://127.0.0.1:8081. No build, account or package installation required.

## Make a film

Enter a public GitHub URL or `owner/repo`. Load history and press **Export WebM** in Chrome. Leave the tab visible for 20 seconds. The resulting silent film includes commit subjects, author names and dates.

The film animates the default branch's latest 100 commits in reverse API order. Each dot is a commit. Lines connect commits by the same author. Colors and orbital lanes repeat after five and eight authors respectively. It does not reconstruct file changes or releases. The browser contacts GitHub directly and unauthenticated API limits apply.

## Development

Edit the plain HTML, CSS and JavaScript directly. Reload the page to test. The preview uses fictional demo data. Contributions with a reproducible example are welcome. Please remove personal information from examples and screenshots.

## License

[MIT](LICENSE)
