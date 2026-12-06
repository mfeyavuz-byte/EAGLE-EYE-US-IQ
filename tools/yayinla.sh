#!/bin/bash
# YAYINLA (BIST'ten): tools/yayinla.sh "commit başlığı" ["PROJECT.md günlük notu"]
# Site değiştiyse sürümü artırır (SITE_V + sw + version.json), kontrol + testler + duman testi + YAML; biri düşerse COMMIT YOK. Push'u kullanıcı yapar.
set -e; cd "$(dirname "$0")/.."
J=${JSDOM_DIR:-$HOME/.cache/eagle-jsdom}
[ -z "$1" ] && { echo "kullanım: tools/yayinla.sh \"başlık\" [\"PROJECT.md notu\"]"; exit 1; }
if git status --porcelain panel | grep -q "index.html" && ! git diff HEAD -- panel/index.html | grep -q '^+const SITE_V'; then
  o=$(grep -oE 'const SITE_V = "v[0-9]+"' panel/index.html | grep -oE '[0-9]+'); n=$((o + 1))
  sed -i '' "s/const SITE_V = \"v$o\"/const SITE_V = \"v$n\"/" panel/index.html
  sed -i '' "s/eagle-us-panel-v$o/eagle-us-panel-v$n/" panel/sw.js
  printf '{"v":"v%s"}\n' "$n" > panel/version.json; echo "site sürümü v$n"
fi
o=$(node tools/check.mjs 2>&1) || { echo "$o" | grep '✗' | head -15; exit 1; }; echo "$o" | tail -1
o=$(npm test 2>&1) || { echo "$o" | grep -A6 '✖' | head -30; exit 1; }; echo "$o" | grep -E '^ℹ (pass|fail)' | tr '\n' ' '; echo
if git status --porcelain panel | grep -q . ; then
  [ -d "$J/node_modules/jsdom" ] || npm i --prefix "$J" jsdom@24 --no-audit --no-fund --silent
  JSDOM_DIR=$J timeout 150 node tools/smoke.mjs > "$J/smoke.log" 2>&1 || { grep '✗' "$J/smoke.log"; exit 1; }; echo "site duman testi ✓"
fi
for f in .github/workflows/*.yml; do ruby -ryaml -e "YAML.load_file('$f')" || exit 1; done
[ -n "$NOCOMMIT" ] && { echo "NOCOMMIT: kontroller geçti, commit yok"; exit 0; }
[ -n "$2" ] && NOT="$2" python3 -c 'import os,datetime;p="PROJECT.md";h="## Geliştirme günlüğü (son → ilk)\n";s=open(p).read();s=s.replace(h,h+"- **%s** — %s\n"%(datetime.date.today(),os.environ["NOT"]),1);open(p,"w").write(s)'
git add -A -- bot spot options research core data universe panel tools test .github AGENTS.md PROJECT.md CLAUDE.md SKILLS.md README.md .claude .gitignore package.json 2>/dev/null
git commit -qm "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git log --oneline -1 | cut -c1-80
git fetch -q origin 2>/dev/null; git status -sb | head -1
