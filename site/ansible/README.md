# Деплой recipe-scaler-bench

Сайт: https://mikeozornin.ru/recipe-scaler-bench/

```bash
cd site/ansible
ansible-playbook deploy-files.yml                    # сборка + rsync + проверка
ansible-playbook deploy-files.yml -e skip_build=true # без пересборки
ansible-playbook update-nginx.yml                    # только при изменении nginx
```

Что где на сервере (`group_vars/all.yml`):

- Файлы: `/var/www/mikeozornin/recipe-scaler-bench/`. Сниппет `/etc/nginx/snippets/recipe-scaler-bench.conf` берёт `root` из `deploy_path`, поэтому пути не разойдутся.
- `include` сниппета — в `/etc/nginx/sites-enabled/default` (обычный файл, не symlink). `sites-available/default` nginx не читает.

`deploy-files.yml` в конце скачивает с живого сайта `index.html` и оба RSS и сравнивает с `dist/`. Если не совпало — nginx отдаёт не тот каталог, деплой падает.
