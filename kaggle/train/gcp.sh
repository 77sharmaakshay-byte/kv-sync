#!/bin/bash
# Google Cloud par training round (kaggle-train.yml se; gcloud pehle se login — Workload Identity, bina chaabi).
#   gcp.sh status N          -> running | complete | error | gone  (gone = machine nahi, nateeja nahi: spot cheen li / bani hi nahi)
#   gcp.sh fetch N DIR       -> nateeja DIR mein (adapter/, eval.json, *.log) — Kaggle 'kernels output' jaisa
#   gcp.sh start N LAUNCH DATASETS... -> GPU machine banao (L4: pehle normal, na mile to spot; pehle India, phir US/Europe)
#   gcp.sh hours N           -> is round ki machine kitne ghante chali (andaza, 'started' se ab tak / nateeja tak)
#   gcp.sh clean N           -> bucket se round ka saaman hatao (Kaggle par model chadh gaya to)
#   gcp.sh natoff            -> NAT (internet ka darwaza) hatao — machine na chal rahi ho to (khaali NAT ka IP bhi paisa leta)
# Project par niyam: machine ko public IP nahi (constraints/compute.vmExternalIpAccess). Isliye machine --no-address,
# aur internet (Kaggle, Hugging Face, pip) us region ke Cloud NAT se — round ke liye banta hai, round ke baad hatta hai.
# Kharcha: machine round ke baad khud delete hoti hai (gcp_vm.sh); --max-run-duration 12h; workflow ghante ginta hai.
set -euo pipefail
P=$(gcloud config get-value project 2>/dev/null)
B="nyay-train-$P"
VM() { echo "nyay-train-$1"; }
nat_on() {   # region mein router + NAT (pehle se ho to kuch nahi)
  gcloud compute routers describe nyay-nat-router --region "$1" >/dev/null 2>&1 \
    || gcloud compute routers create nyay-nat-router --network default --region "$1" -q
  gcloud compute routers nats describe nyay-nat --router nyay-nat-router --region "$1" >/dev/null 2>&1 \
    || gcloud compute routers nats create nyay-nat --router nyay-nat-router --region "$1" \
         --auto-allocate-nat-external-ips --nat-all-subnet-ip-ranges -q
}
cmd=$1; shift
case "$cmd" in
  status)
    if gcloud storage ls "gs://$B/round-$1/rc" >/dev/null 2>&1; then
      rc=$(gcloud storage cat "gs://$B/round-$1/rc" | tr -dc 0-9)
      if [ "$rc" = 0 ] && gcloud storage ls "gs://$B/round-$1/adapter/state.json" >/dev/null 2>&1; then echo complete; else echo error; fi
    else
      # list hi na chale to 'gone' mat kaho (warna doosri machine ban jaati) — galti do, agle ghante phir
      vms=$(gcloud compute instances list --filter="name=$(VM "$1")" --format='value(name)') || { echo "instances list nahi chali" >&2; exit 1; }
      if [ -n "$vms" ]; then echo running; else echo gone; fi
    fi ;;
  fetch)
    mkdir -p "$2"
    gcloud storage cp -r "gs://$B/round-$1/*" "$2/" ;;
  hours)
    s=$(gcloud storage cat "gs://$B/round-$1/started" 2>/dev/null | tr -dc 0-9 || true)
    e=$(gcloud storage ls -l "gs://$B/round-$1/rc" 2>/dev/null | awk 'NR==1{print $2}' || true)
    e=$( [ -n "$e" ] && date -d "$e" +%s || date +%s )
    [ -n "$s" ] && python3 -c "import sys;print(round((int(sys.argv[2])-int(sys.argv[1]))/3600+0.3,2))" "$s" "$e" || echo 0.3 ;;
  clean)
    gcloud storage rm -r "gs://$B/round-$1" >/dev/null 2>&1 || true ;;
  natoff)
    # koi nyay machine (training ya chhantai) chal rahi ho to NAT mat hatao — uska internet kat jaata
    if [ -n "$(gcloud compute instances list --filter='name~^nyay-train-' --format='value(name)' 2>/dev/null)" ]; then
      echo "NAT nahi hataya: nyay machine chal rahi hai"; exit 0
    fi
    { gcloud compute routers list --filter="name=nyay-nat-router" --format='value(name,region.basename())' \
      | while read -r n r; do [ -n "$r" ] && gcloud compute routers delete "$n" --region "$r" -q && echo "NAT hataya: $r"; done; } \
      || echo "NAT hatane mein dikkat (permission?)" >&2
    true ;;
  start)
    N=$1; LAUNCH=$2; shift 2
    gcloud storage buckets describe "gs://$B" >/dev/null 2>&1 || gcloud storage buckets create "gs://$B" --location=US
    gcloud storage rm -r "gs://$B/round-$N" >/dev/null 2>&1 || true
    SA=${GCP_SA:-$(gcloud config get-value account 2>/dev/null)}
    # Deep Learning VM ki sabse nayi PyTorch + CUDA 12 + Ubuntu image (--filter ka regex gcloud mana karta hai: shell mein chhanto)
    IMG=$(gcloud compute images list --project deeplearning-platform-release --no-standard-images \
          --sort-by=~creationTimestamp --format='value(name,family)' \
          | awk '!f && $2 ~ /pytorch/ && $2 ~ /cu12/ && $2 ~ /ubuntu/ {f=$1} END {print f}')   # exit nahi: pipefail mein gcloud SIGPIPE se rukta
    echo "image: $IMG"
    [ -n "$IMG" ] || { echo "Deep Learning VM ki image nahi mili"; exit 1; }
    md="bucket=$B,round=$N,datasets=$*,kaggle_user=${KAGGLE_USERNAME:-krishivlaw},install-nvidia-driver=True,train_hours=${GCP_TRAIN_HOURS:-4}"
    [ -n "${KAGGLE_KEY:-}" ] && md="$md,kaggle_key=$KAGGLE_KEY"
    [ -n "${KAGGLE_API_TOKEN:-}" ] && md="$md,kaggle_token=$KAGGLE_API_TOKEN"
    d=$(dirname "$0")
    # Pehle normal (on-demand) machine: spot wali 3-3.5 ghante mein chhin rahi thi (25-26 Nov, ~19 ghante bekaar).
    # Normal na mile (quota / stock) to spot. GCP_MODES="SPOT" se sirf spot.
    for MODE in ${GCP_MODES:-STANDARD SPOT}; do
    for Z in ${GCP_ZONES:-asia-south1-a asia-south1-b asia-south1-c us-central1-a us-central1-b us-central1-c us-east4-a us-east1-b europe-west4-a}; do
      echo "zone $Z ($MODE) ..."
      nat_on "${Z%-*}" || { echo "NAT nahi bana: ${Z%-*}"; continue; }
      if gcloud compute instances create "$(VM "$N")" --zone "$Z" --machine-type g2-standard-8 --no-address \
          --accelerator type=nvidia-l4,count=1 --maintenance-policy TERMINATE \
          --provisioning-model "$MODE" --instance-termination-action DELETE --max-run-duration 12h \
          --image "$IMG" --image-project deeplearning-platform-release --boot-disk-size 200GB --boot-disk-type pd-balanced \
          --service-account "$SA" --scopes cloud-platform \
          --metadata "^|^$(echo "$md" | tr ',' '|')" \
          --metadata-from-file "startup-script=$d/gcp_vm.sh,launch=$LAUNCH" 2>&1 | tee /tmp/gcp-create.log; then
        grep -qi "error" /tmp/gcp-create.log || { echo "machine bani: $Z ($MODE)"; exit 0; }
      fi
    done
    done
    bash "$0" natoff
    echo "kisi zone mein GPU machine nahi bani"; exit 1 ;;
  *) echo "gcp.sh: $cmd?"; exit 2 ;;
esac
