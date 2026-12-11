#!/bin/sh
# Ставит сайт photo-drop.dnikulshin.ru в системный nginx и перезагружает его.
# Запускать от root:
#   sudo sh /home/dev/projects/photo-drop/deploy/install-nginx.sh
# Идемпотентно: повторный запуск безопасен. При ошибке в конфиге симлинк снимается,
# чтобы nginx не остался в состоянии, где падает любой reload.
set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SRC="$HERE/nginx/photo-drop.dnikulshin.ru.conf"
NAME=photo-drop
AVAILABLE="/etc/nginx/sites-available/$NAME"
ENABLED="/etc/nginx/sites-enabled/$NAME"

if [ "$(id -u)" -ne 0 ]; then
    echo "Нужен root: sudo sh $0" >&2
    exit 1
fi

if [ ! -f "$SRC" ]; then
    echo "Не найден $SRC" >&2
    exit 1
fi

# Приёмник должен быть поднят до проверки: иначе смысла в vhost'е нет.
if ! curl -fsS --max-time 3 http://127.0.0.1:4000/healthz > /dev/null; then
    echo "Приёмник не отвечает на 127.0.0.1:4000 — сначала ./run.sh" >&2
    exit 1
fi

install -m 0644 "$SRC" "$AVAILABLE"

rm -f "$ENABLED"
ln -s "$AVAILABLE" "$ENABLED"

if ! nginx -t; then
    rm -f "$ENABLED"
    echo "Конфиг не прошёл проверку, симлинк удалён. nginx работает на прежнем конфиге." >&2
    exit 1
fi

systemctl reload nginx

echo
echo "Проверка: https://photo-drop.dnikulshin.ru:8443/"
curl -sS --max-time 10 -o /dev/null -w 'HTTP %{http_code}\n' https://photo-drop.dnikulshin.ru:8443/ || true
echo "Ожидаемо: 401 (без токена) — значит nginx проксирует, а приложение закрыто."
