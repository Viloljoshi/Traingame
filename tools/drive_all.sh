#!/bin/bash
# every route pattern on all three railways, eight at a time; results in $1
for y in CR WR HB; do for i in 0 1 2 3; do node tools/drive_all.mjs $y $i 4 > $1/drv_$y$i.txt 2>&1 & done; done; wait
