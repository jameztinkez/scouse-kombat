#!/bin/sh
# Environment Agency LiDAR composite, 1 m, Open Government Licence v3.0. About 34 MB in all.
cd "$(dirname "$0")/.." && mkdir -p data/lidar
get() { curl -sf -o "data/lidar/$1.tif" "https://environment.data.gov.uk/spatialdata/$2/wcs?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=$3&format=image/tiff&subset=E(333450,335010)&subset=N(389090,390850)"; }
get dsm lidar-composite-digital-surface-model-last-return-dsm-1m 9ba4d5ac-d596-445a-9056-dae3ddec0178__Lidar_Composite_Elevation_LZ_DSM_1m
get dtm lidar-composite-digital-terrain-model-dtm-1m 13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m
