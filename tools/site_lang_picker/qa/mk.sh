#!/bin/bash
# mk.sh <lang> <width> <out.jpg> "<title>"  -> contact sheet of one home page from /dev/shm/shots
L=$1; W=$2; S=${SHOTS:-/dev/shm/shots}
python3 "$(dirname "$0")/sheet.py" "$3" "$4" 5 ${CW:-300} "Language picker open=$S/site_${W}_${L}_0menu.png" "1 Hero=$S/site_${W}_${L}_1hero.png" "2 Post your moments=$S/site_${W}_${L}_2s8.png" "3 Real faces=$S/site_${W}_${L}_3s2.png" "4 This or That=$S/site_${W}_${L}_4s3.png" "5 Chat that translates=$S/site_${W}_${L}_5s4.png" "6 Ask BKK=$S/site_${W}_${L}_6s5.png" "7 Treasure=$S/site_${W}_${L}_7s6.png" "8 Rings + daily bonus=$S/site_${W}_${L}_8s1.png" "9 Join=$S/site_${W}_${L}_9s7.png" "10 Footer=$S/site_${W}_${L}_9footer.png"
