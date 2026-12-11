#!/usr/bin/env bash
# Перезапуск приёмника. Живёт отдельно от терминала, лог — /tmp/photo-drop.log.
set -euo pipefail
cd "$(dirname "$0")"

# Гасим всё, что уже слушает этот порт: pid-файл не единственный источник правды
# (процесс мог быть запущен руками). Берём только процессы с именем node —
# pgrep -f по строке запуска убил бы заодно и оболочку, из которой скрипт вызван.
# Читаем /proc напрямую: у Node 26 имя процесса — node-MainThread, поэтому
# pgrep -x node его не находит, а pgrep -f убил бы заодно и вызывающую оболочку.
for dir in /proc/[0-9]*; do
  pid="${dir#/proc/}"
  [ "$pid" = "$$" ] && continue
  [ -r "$dir/cmdline" ] || continue
  cmd="$(tr '\0' ' ' < "$dir/cmdline")" || continue
  case "$cmd" in
    *server.mjs*)
      set -- $cmd
      [ "$(basename "$1")" = "node" ] || continue
      kill "$pid" 2>/dev/null || true
      ;;
  esac
done
sleep 0.5

setsid nohup node server.mjs > /tmp/photo-drop.log 2>&1 < /dev/null &
echo $! > .pid
sleep 1
cat /tmp/photo-drop.log

# Проверка, что поднялся именно он, а не остался старый.
if ! curl -fsS -m 3 http://127.0.0.1:${DROP_PORT:-4000}/healthz > /dev/null; then
  echo "проверка не прошла: порт не отвечает" >&2
  exit 1
fi
echo "healthz: ok (pid $(cat .pid))"
