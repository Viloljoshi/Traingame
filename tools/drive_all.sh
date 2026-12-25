#!/bin/bash
# every route pattern on both lines, eight at a time; results in $1
for y in CR WR; do for i in 0 1 2 3; do node tools/drive_all.mjs $y $i 4 > $1/drv_$y$i.txt 2>&1 & done; done; wait
