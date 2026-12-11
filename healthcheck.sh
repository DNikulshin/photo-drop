#!/usr/bin/env bash
# Сторож для cron: тихо выходит, если приёмник отвечает, и падает — если нет,
# чтобы следующая строка crontab могла его перезапустить.
set -euo pipefail
PORT="${DROP_PORT:-4000}"
curl -fsS -m 5 "http://127.0.0.1:$PORT/healthz" > /dev/null || exit 1

# Заодно убираем старые временные файлы: .part остаются, если приём оборвался.
ROOT="${DROP_ROOT:-$HOME/inbox/photodrop}"
[ -d "$ROOT" ] && find "$ROOT" -name '.*.part' -mmin +180 -delete 2>/dev/null || true
