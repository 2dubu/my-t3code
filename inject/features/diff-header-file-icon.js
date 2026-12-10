// Puts each file's type icon in its diff header, using the icons
// T3 Code already draws in its file tree. The diff's shadow root cannot reference the page's icon
// sprite, so each icon's shape is copied in. The tables below are copied from T3 Code's file tree
// (byFileName, byFileExtension, and their colors); a new file type falls back to the default icon.
window.__myT3code.define("diff-header-file-icon", () => {
  const BY_FILE_NAME = {".babelrc":"babel",".babelrc.json":"babel",".bash_profile":"bash",".bashrc":"bash",".browserslistrc":"browserslist",".dockerignore":"docker",".eslintignore":"eslint",".eslintrc":"eslint",".eslintrc.cjs":"eslint",".eslintrc.js":"eslint",".eslintrc.json":"eslint",".eslintrc.yaml":"eslint",".eslintrc.yml":"eslint",".gitattributes":"git",".gitignore":"git",".gitkeep":"git",".gitmodules":"git",".oxlintrc.json":"oxc",".postcssrc":"postcss",".postcssrc.json":"postcss",".postcssrc.yaml":"postcss",".postcssrc.yml":"postcss",".prettierignore":"prettier",".prettierrc":"prettier",".prettierrc.cjs":"prettier",".prettierrc.js":"prettier",".prettierrc.json":"prettier",".prettierrc.mjs":"prettier",".prettierrc.toml":"prettier",".prettierrc.yaml":"prettier",".prettierrc.yml":"prettier",".stylelintignore":"stylelint",".stylelintrc":"stylelint",".stylelintrc.cjs":"stylelint",".stylelintrc.js":"stylelint",".stylelintrc.json":"stylelint",".stylelintrc.mjs":"stylelint",".stylelintrc.yaml":"stylelint",".stylelintrc.yml":"stylelint",".terraform.lock.hcl":"terraform",".zprofile":"bash",".zshenv":"bash",".zshrc":"bash","babel.config.cjs":"babel","babel.config.js":"babel","babel.config.json":"babel","babel.config.mjs":"babel","biome.json":"biome","biome.jsonc":"biome","bootstrap.bundle.js":"bootstrap","bootstrap.bundle.min.js":"bootstrap","bootstrap.css":"bootstrap","bootstrap.js":"bootstrap","bootstrap.min.css":"bootstrap","bootstrap.min.js":"bootstrap","bun.lock":"bun","bun.lockb":"bun","bunfig.toml":"bun","claude.md":"claude","compose.yaml":"docker","compose.yml":"docker","docker-compose.override.yml":"docker","docker-compose.yaml":"docker","docker-compose.yml":"docker","dockerfile":"docker","eslint.config.cjs":"eslint","eslint.config.js":"eslint","eslint.config.mjs":"eslint","eslint.config.mts":"eslint","eslint.config.ts":"eslint","gemfile":"ruby","next.config.js":"nextjs","next.config.mjs":"nextjs","next.config.mts":"nextjs","next.config.ts":"nextjs","postcss.config.cjs":"postcss","postcss.config.js":"postcss","postcss.config.mjs":"postcss","postcss.config.ts":"postcss","prettier.config.cjs":"prettier","prettier.config.js":"prettier","prettier.config.mjs":"prettier","rakefile":"ruby","readme.md":"markdown","stylelint.config.cjs":"stylelint","stylelint.config.js":"stylelint","stylelint.config.mjs":"stylelint","svgo.config.cjs":"svgo","svgo.config.js":"svgo","svgo.config.mjs":"svgo","svgo.config.ts":"svgo","tailwind.config.cjs":"tailwind","tailwind.config.js":"tailwind","tailwind.config.mjs":"tailwind","tailwind.config.ts":"tailwind","vite.config.js":"vite","vite.config.mjs":"vite","vite.config.mts":"vite","vite.config.ts":"vite","webpack.config.babel.js":"webpack","webpack.config.cjs":"webpack","webpack.config.js":"webpack","webpack.config.mjs":"webpack","webpack.config.ts":"webpack"};
  const BY_EXTENSION = {"7z":"zip","astro":"astro","AUTHORS":"text","avif":"image","bash":"bash","bmp":"image","bz2":"zip","c":"c","cc":"cpp","cfg":"text","CHANGELOG":"text","cjs":"javascript","code-workspace":"vscode","conf":"text","CONTRIBUTORS":"text","cpp":"cpp","csh":"bash","css":"css","csv":"table","cts":"typescript","cxx":"cpp","db":"database","editorconfig":"text","env":"text","env.development":"text","env.local":"text","env.production":"text","eot":"font","erb":"ruby","fish":"bash","gemspec":"ruby","gif":"image","go":"go","gql":"graphql","graphql":"graphql","gz":"zip","h":"c","hh":"cpp","hpp":"cpp","htm":"html","html":"html","hxx":"cpp","icns":"image","ico":"image","ini":"text","inl":"cpp","jar":"zip","jpeg":"image","jpg":"image","js":"javascript","json":"json","json5":"json","jsonc":"json","jsonl":"json","jsx":"react","ksh":"bash","less":"css","LICENSE":"text","log":"text","markdown":"markdown","mcp":"mcp","md":"markdown","mdx":"markdown","mdx.tsx":"markdown","mjs":"javascript","mm":"cpp","mts":"typescript","ods":"table","otf":"font","png":"image","postcss":"css","py":"python","pyi":"python","pyw":"python","pyx":"python","rake":"ruby","rar":"zip","rb":"ruby","rs":"rust","rst":"text","rtf":"text","sass":"sass","scss":"sass","sh":"bash","sql":"database","sqlite":"database","sqlite3":"database","styl":"css","svelte":"svelte","svg":"svg","swift":"swift","tar":"zip","tf":"terraform","tfstate":"terraform","tfvars":"terraform","tgz":"zip","tif":"image","tiff":"image","ts":"typescript","tsv":"table","tsx":"react","ttf":"font","txt":"text","vue":"vue","war":"zip","wasm":"wasm","wast":"wasm","wat":"wasm","webp":"image","woff":"font","woff2":"font","xhtml":"html","xls":"table","xlsx":"table","xz":"zip","yaml":"yml","yml":"yml","zig":"zig","zip":"zip","zsh":"bash"};
  const COLORS = {"default":"light-dark(#84848a, #adadb1)","astro":"light-dark(#a631be, #d568ea)","babel":"light-dark(#d5a910, #ffd452)","bash":"light-dark(#199f43, #5ecc71)","biome":"light-dark(#1a85d4, #69b1ff)","bootstrap":"light-dark(#693acf, #9d6afb)","browserslist":"light-dark(#d5a910, #ffd452)","bun":"light-dark(#594c5b, #79697b)","c":"light-dark(#1a85d4, #69b1ff)","cpp":"light-dark(#1a85d4, #69b1ff)","claude":"light-dark(#d47628, #ffa359)","css":"light-dark(#693acf, #9d6afb)","database":"light-dark(#a631be, #d568ea)","docker":"light-dark(#1a85d4, #69b1ff)","eslint":"light-dark(#693acf, #9d6afb)","git":"light-dark(#ff8c5b, #d5512f)","go":"light-dark(#1ca1c7, #68cdf2)","graphql":"light-dark(#d32a61, #ff678d)","html":"light-dark(#d47628, #ffa359)","image":"light-dark(#d32a61, #ff678d)","javascript":"light-dark(#d5a910, #ffd452)","json":"light-dark(#d47628, #ffa359)","markdown":"light-dark(#199f43, #5ecc71)","mcp":"light-dark(#17a5af, #64d1db)","npm":"light-dark(#d52c36, #ff6762)","oxc":"light-dark(#1ca1c7, #68cdf2)","postcss":"light-dark(#d52c36, #ff6762)","prettier":"light-dark(#17a5af, #64d1db)","python":"light-dark(#1a85d4, #69b1ff)","react":"light-dark(#1ca1c7, #68cdf2)","ruby":"light-dark(#d52c36, #ff6762)","rust":"light-dark(#d47628, #ffa359)","sass":"light-dark(#d32a61, #ff678d)","svg":"light-dark(#d47628, #ffa359)","svelte":"light-dark(#d52c36, #ff6762)","svgo":"light-dark(#199f43, #5ecc71)","swift":"light-dark(#d47628, #ffa359)","table":"light-dark(#17a5af, #64d1db)","text":"light-dark(#84848a, #adadb1)","tailwind":"light-dark(#1ca1c7, #68cdf2)","terraform":"light-dark(#693acf, #9d6afb)","typescript":"light-dark(#1a85d4, #69b1ff)","vite":"light-dark(#a631be, #d568ea)","vscode":"light-dark(#1a85d4, #69b1ff)","vue":"light-dark(#199f43, #5ecc71)","wasm":"light-dark(#693acf, #9d6afb)","webpack":"light-dark(#1a85d4, #69b1ff)","yml":"light-dark(#d52c36, #ff6762)","zig":"light-dark(#d47628, #ffa359)","zip":"light-dark(#d47628, #ffa359)"};
  const STYLE_ID = "my-t3code-diff-header-file-icon";
  const CSS = `
    /* The file's icon is put right before the change icon it stands in for. */
    [data-my-file-icon] + [data-change-icon] {
      display: none;
    }
    [data-my-file-icon] {
      flex: none;
      width: 16px;
      height: 16px;
      fill: currentColor;
    }
  `;

  /** Matches the file tree: an exact file name first, then extensions from the longest. */
  function tokenFor(path) {
    const written = path.split("/").at(-1);
    const name = written.toLowerCase();
    if (BY_FILE_NAME[name]) return BY_FILE_NAME[name];
    // A name with no extension, such as "LICENSE", is listed among the extensions as it is written.
    if (!written.includes(".") && BY_EXTENSION[written]) return BY_EXTENSION[written];

    const parts = name.split(".");
    for (let index = 1; index < parts.length; index += 1) {
      const token = BY_EXTENSION[parts.slice(index).join(".")];
      if (token) return token;
    }
    return "default";
  }

  function iconFor(token) {
    const symbol = document.getElementById(`file-tree-builtin-${token}`);
    if (!symbol) return null;

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", symbol.getAttribute("viewBox") ?? "0 0 16 16");
    icon.setAttribute("aria-hidden", "true");
    icon.dataset.myFileIcon = token;
    icon.style.color = COLORS[token] ?? COLORS.default ?? "currentColor";
    icon.innerHTML = symbol.innerHTML;
    return icon;
  }

  // Set when a header went without its icon because the sprite was not on the page.
  let spriteMissed = false;

  function decorate(root, header = root.querySelector("[data-diffs-header]")) {
    if (!root.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      root.append(style);
    }

    if (header) {
      const changeIcon = header.querySelector("[data-change-icon]");
      const path = window.__myT3code.diffFilePath(root, header);
      if (!changeIcon || !path) return;

      const token = tokenFor(path);
      const current = header.querySelector("[data-my-file-icon]");
      if (current?.dataset.myFileIcon === token) return;

      const icon = iconFor(token);
      if (!icon) {
        spriteMissed = true;
        return;
      }
      current?.remove();
      changeIcon.before(icon);
    }
  }

  const stopDecorating = window.__myT3code.decorateDiffs(decorate);

  // The icon sprite comes with the file tree, which may load after a diff does and leaves with the
  // panel. Once it is back, the headers that went without get their icons.
  const stopWaiting = window.__myT3code.onPageChange(() => {
    if (!spriteMissed || document.getElementById("file-tree-builtin-default") === null) return;
    spriteMissed = false;
    for (const host of document.querySelectorAll("diffs-container")) if (host.shadowRoot) decorate(host.shadowRoot);
  });

  return () => {
    stopWaiting();
    stopDecorating();
    for (const host of document.querySelectorAll("diffs-container")) {
      host.shadowRoot?.getElementById(STYLE_ID)?.remove();
      host.shadowRoot?.querySelectorAll("[data-my-file-icon]").forEach((icon) => icon.remove());
    }
  };
});
