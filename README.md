# Team Project

Лоиҳаи якҷояи тим. Ҳар кас page-и худро дар branch-и худ месозад, баъд бо Pull Request ба `main` якҷоя мекунем.

## Сохтор

```
pages/      ← ҳар кас файл/папкаи page-и худро ин ҷо мегузорад
README.md
```

## Чӣ тавр кор мекунем

### 1. Як бор: репозиторияро clone кунед
```bash
git clone https://github.com/sattorovwv-oss/team.git
cd team
```

### 2. Branch-и худро созед (ҳеҷ гоҳ рост дар `main` кор накунед)
```bash
git checkout main
git pull
git checkout -b page-nomi-shumo     # масалан: page-login, page-about
```

### 3. Кор кунед ва ба GitHub фиристед
```bash
git add .
git commit -m "Page-и login илова шуд"
git push -u origin page-nomi-shumo
```

### 4. Pull Request кушоед
Дар GitHub → **Pull requests → New pull request** → branch-и худро интихоб кунед → **Create**.
Дӯстатон код-ро мебинад, баъд **Merge** мекунем ба `main`.

### 5. Пеш аз кори нав ҳамеша `main`-ро нав кунед
```bash
git checkout main
git pull
git checkout -b page-navbat
```

## Қоидаҳо
- Ҳар кас танҳо дар файлҳои page-и худ кор мекунад → conflict кам мешавад.
- Файлҳои умумӣ (масалан стил ё menu) — пеш аз тағйир ба ҳамдигар гӯед.
- Commit-ҳо хурд ва фаҳмо бошанд.
