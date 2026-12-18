# dl.sh <id>: Poly Haven glTF at 1k into dl/<id>/
i="$1"; d="dl/$i"; mkdir -p "$d"
sh get.sh "https://api.polyhaven.com/files/$i" "$d/files.json" || exit 1
node -e '
const f=require(process.argv[1]+"/files.json");const g=f.gltf&&(f.gltf["1k"]||f.gltf["2k"]);if(!g){console.error("no gltf",process.argv[1]);process.exit(1)}
const x=g.gltf;console.log(x.url+" "+x.url.split("/").pop());for(const [p,v] of Object.entries(x.include||{}))console.log(v.url+" "+p)' "$PWD/$d" > "$d/list.txt" || exit 1
while read u p; do mkdir -p "$d/$(dirname "$p")"; sh get.sh "$u" "$d/$p" || echo "FAILED $i $p"; done < "$d/list.txt"
echo "DONE $i $(du -sk "$d" | cut -f1) KB"
