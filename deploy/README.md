# Деплой на домашний хост (46.44.24.51)

Публичный адрес — `https://photo-drop.dnikulshin.ru:8443` (роутер пробрасывает 8443 → 443,
nginx на хосте слушает 443). TLS — существующий wildcard `*.dnikulshin.ru`, отдельный
сертификат не выпускается. DNS править не нужно: в зоне `dnikulshin.ru` включён wildcard,
любое имя уже разрешается в `46.44.24.51`.

Приёмник слушает `127.0.0.1:4000` и наружу не смотрит: снаружи к нему есть только путь
через nginx. Запуск и автозапуск — `run.sh` и cron, см. корневой `README.md`.

## nginx

```bash
sudo sh /home/dev/projects/photo-drop/deploy/install-nginx.sh
```

Скрипт идемпотентен: копирует `nginx/photo-drop.dnikulshin.ru.conf` в
`/etc/nginx/sites-available/photo-drop`, ставит симлинк, проверяет `nginx -t` и только
потом делает `systemctl reload nginx`. Если конфиг не прошёл — симлинк снимается, nginx
остаётся на прежнем конфиге.

Проверка снаружи:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://photo-drop.dnikulshin.ru:8443/
# 401 — nginx проксирует, приложение требует токен. Это и есть ожидаемый ответ.

curl -s "https://photo-drop.dnikulshin.ru:8443/?t=$(cat /home/dev/projects/photo-drop/.token)" -o /dev/null -w '%{http_code}\n'
# 302 → дальше 200: ссылка с токеном ставит cookie и уводит на /
```

Откат:

```bash
sudo rm -f /etc/nginx/sites-enabled/photo-drop && sudo nginx -t && sudo systemctl reload nginx
```

## Автопилот (Authelia поверх токена)

По умолчанию Authelia здесь **выключена**: приложение ставится на телефон как APK и ходит
из WebView, где браузерной сессии Authelia нет — auth_request её просто не найдёт и закроет
доступ. Замок сейчас — токен приёмника в ссылке.

Если хочется второй замок (для захода из браузера на ноутбуке), порядок такой:

1. Добавить домен в правило `access_control.rules` в `~/gateway/authelia/configuration.yml`:

   ```yaml
    - domain:
        - 'pi.dnikulshin.ru'
        - 'pi-test.dnikulshin.ru'
        - 'code.dnikulshin.ru'
        - 'ssh.dnikulshin.ru'
        - 'photo-drop.dnikulshin.ru'
      policy: 'two_factor'
   ```

2. Перезапустить Authelia: `docker restart authelia` (`authelia validate-config` можно
   прогнать заранее: `docker compose -f ~/gateway/docker-compose.yml run --rm authelia
   validate-config --config /config/configuration.yml`).
3. В `nginx/photo-drop.dnikulshin.ru.conf` внутри `location /` раскомментировать
   `include snippets/authelia-location.conf;` и `include snippets/authelia-authrequest.conf;`
   (строки помечены в файле) и переустановить vhost.
4. Проверить, что `https://ssh.dnikulshin.ru:8443/` по-прежнему отдаёт форму входа: правило
   одно на все домены, и ошибка в YAML ломает вход сразу везде.

APK при этом продолжит работать только через свой токен: WebView сессию Authelia не несёт.

## Диагностика

```bash
curl -s http://127.0.0.1:4000/healthz            # приложение живо
tail -f /tmp/photo-drop.log                      # лог приложения (ссылка с токеном)
sudo tail -f /var/log/nginx/error.log            # nginx
ss -tlnp | grep 4000                             # кто держит порт
```
