#!/bin/sh
set -eu
project=${1:-recipegenie}
image=${2:-recipegenie:local}
export JWT_SECRET="$(openssl rand -hex 32)"
id=$(docker run -d --network "${project}_default" -e JWT_SECRET -e PORT=5001 \
 -e MONGO_URI=mongodb://mongo:27017/rg_smoke -e REDIS_URL=redis://redis:6379 \
 -e APP_ORIGIN=https://example.org "$image")
trap 'docker stop -t 25 "$id" >/dev/null; docker rm "$id" >/dev/null' EXIT
for i in $(seq 1 20); do
 if docker exec "$id" node -e '
 (async()=>{
 if(process.getuid()===0)process.exit(1)
 const get=p=>fetch("http://127.0.0.1:5001"+p)
 const result=await (await get("/health/ready")).json()
 if(result.status!=="ready"||!(await (await get("/recipes")).text()).includes("id=\"root\""))process.exit(1)
 })().catch(()=>process.exit(1))'; then echo "Non-root SPA and both dependencies ready";exit 0; fi
 sleep 1
done
exit 1
