# Сайты _Damason_

| Папка | Что это |
|---|---|
| `visitka/` | сайт-визитка, шесть страниц |
| `salon/` | концепт сайта салона красоты, салон вымышлен |

Запустить у себя:

    cd visitka
    npm ci
    npm run dev

После каждого push в `main` сайт собирается и публикуется сам (`.github/workflows/pages.yml`).

Эффект жидкого хрома: [Paper Shaders](https://github.com/paper-design/shaders), Apache-2.0. Небо на странице LawLearner: ShaderGradient и glsl-noise, MIT (`visitka/public/licenses-shaders.txt`). Шрифт на книгах: Forum, © Denis Masharov, OFL 1.1.
