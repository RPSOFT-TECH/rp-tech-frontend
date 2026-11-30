#!/usr/bin/env bash
# RPT-S3-T16/T17: comprueba que no vuelvan las librerías quitadas y que no haya
# vulnerabilidades altas. Uso: bash scripts/verificar-dependencias.sh
set -euo pipefail
cd "$(dirname "$0")/.."

prohibidas=(xlsx antd @ant-design/icons primereact jspdf html2canvas recharts)
fallo=0
for p in "${prohibidas[@]}"; do
  if node -e "const p=require('./package.json');process.exit(({...p.dependencies,...p.devDependencies})['$p']?0:1)"; then
    echo "NO: $p sigue en package.json"; fallo=1
  fi
done

# La versión de supabase-js va fija (sin ^ ni ~).
version=$(node -p "require('./package.json').dependencies['@supabase/supabase-js']")
if [[ "${version:0:1}" == "^" || "${version:0:1}" == "~" ]]; then echo "NO: @supabase/supabase-js no está fija ($version)"; fallo=1; fi

npm audit --audit-level=high >/dev/null || { echo "NO: npm audit encuentra vulnerabilidades altas"; fallo=1; }

[[ $fallo -eq 0 ]] && echo "OK: dependencias sin librerías quitadas ni vulnerabilidades altas"
exit $fallo
