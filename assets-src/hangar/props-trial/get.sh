# get.sh <url> <file>: keeps resuming until the whole file is here
u="$1"; f="$2"; for k in 1 2 3 4 5 6 7 8; do curl -sS -f -C - -m 180 --ssl-no-revoke -A Mozilla/5.0 "$u" -o "$f" 2>/dev/null; r=$?; [ $r = 0 ] && exit 0; [ $r = 33 ] && rm -f "$f"; done; echo "FAILED $f"; exit 1
