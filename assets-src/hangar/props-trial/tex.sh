# tex.sh <id> <res>: Poly Haven texture maps into tex/<id>/
i="$1"; r="$2"; d="tex/$i"; mkdir -p "$d"
sh get.sh "https://api.polyhaven.com/files/$i" "$d/files.json" || exit 1
node -e '
const f=require(process.argv[1]+"/files.json"),r=process.argv[2];
for(const k of ["Diffuse","nor_gl","Rough","AO"]){const m=f[k]&&f[k][r];if(!m)continue;const v=m.jpg||m.png;console.log(v.url+" "+k+"."+(m.jpg?"jpg":"png"))}' "$PWD/$d" "$r" > "$d/list.txt"
while read u p; do sh get.sh "$u" "$d/$p" || echo "FAILED $i $p"; done < "$d/list.txt"
echo "TEX $i $(ls $d | tr '\n' ' ')"
