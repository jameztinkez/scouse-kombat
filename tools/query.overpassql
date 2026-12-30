[out:json][timeout:90][bbox:53.3950,-3.0015,53.4100,-2.9800];
(
 way[building]; relation[building];
 way["building:part"];
 way[highway];
 way[natural=water]; relation[natural=water];
 way[natural=coastline];
 way[waterway=dock]; relation[waterway=dock];
 way[leisure~"park|garden"]; relation[leisure~"park|garden"];
 way[landuse=grass];
 way[man_made=pier];
);
out body geom;
