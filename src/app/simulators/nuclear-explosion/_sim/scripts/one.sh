cd ~/work; P=~/venv/bin/python; id=$1; nm="$2"; la=$3; lo=$4
[ -f ${id}_building.parquet ] || $P ov.py $id $la $lo 34 building,water,segment,land_use >/dev/null 2>&1
$P ghs.py $id $la $lo && $P bake2.py $id "$nm" $la $lo | tail -1; rm -f ${id}_building.parquet ${id}_segment.parquet ${id}_land_use.parquet ${id}_water.parquet
