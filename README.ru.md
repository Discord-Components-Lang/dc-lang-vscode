[English](README.md) · **Русский**

# Discord Components Lang · VS Code

Создавайте сообщения и формы Discord Components V2 в файлах .dc. Проверяйте несохранённые правки в превью и экспортируйте результат в JSON.

## Установка

Скачайте архив для своей ОС и процессора из [Releases](https://github.com/Discord-Components-Lang/dc-lang-vscode/releases). Внутри уже есть dcl-lsp. Устанавливать Rust не нужно. В VS Code 1.90+ выполните **Extensions: Install from VSIX** и выберите VSIX.

## Пример Welcome.dc

```dc
message Welcome(name: String) {
    text("Hello, $name!")
}
```

Выполните **DC Lang: Open Preview**. Выберите шаблон, измените аргументы и нажмите **Apply JSON**. Кнопка **Export JSON** сохраняет результат. В настройках доступны `dc.theme`, `dc.mobile` и `dc.delay`. Для диагностики используйте **DC Lang: Show Logs** и **DC Lang: Restart Language Server**.

Задайте аргументы `{"name":"Ada"}` и получите **Hello, Ada!**

Сервер поддерживает диагностику, дополнение, справку, сигнатуры, переходы к определениям и ссылкам, переименование, форматирование, семантическую подсветку, исправления, сворачивание и список символов. Переименование действует внутри файла. Обновляйте внешние ключи аргументов отдельно.

[Примеры](tests/fixtures) · Чтобы заменить встроенный сервер, укажите путь в `dc.serverPath` и перезапустите языковой сервер.

## Сборка и тесты

Для своего сервера протокола 1 задайте абсолютный путь в DCL_LSP. Для сборки из исходников клонируйте [dc-lang-rust](https://github.com/Discord-Components-Lang/dc-lang-rust) рядом с этим репозиторием. Пример для Linux x64 и Node.js 24. Для других платформ замените целевую платформу и исполняемый файл.

```sh
cargo build --manifest-path ../dc-lang-rust/Cargo.toml --release --locked -p dc-lang-lsp
npm ci
mkdir -p bin
cp ../dc-lang-rust/target/release/dcl-lsp bin/
npm test
npm run package -- --target linux-x64
```

[Заметки к выпуску](CHANGELOG.md) · [Apache-2.0](LICENSE)


## Повторное использование элементов

```dc
component Greeting(user_name: String) {
    text("Hello, $user_name!")
}
message Welcome(first: String, second: String) {
    Greeting(user_name=first)
    Greeting(user_name=second)
}
```

Передайте `{"first":"Ada","second":"Lin"}` в `Welcome`. Два вызова создают два текста. Компоненты могут вызывать друг друга в пределах файла без рекурсии. Передавайте данные через параметры. В превью и при отправке выбирайте сообщение или форму. Внутри формы вызовы запрещены.
