-- vehicle_engines was a row-for-row copy of vehicle_versions (same ids) that only the old listing form used.
-- A listing now points at its version alone.

-- An engine a listing still uses but that never got its version row becomes one.
INSERT INTO vehicle_versions (id, vehicle_generation_id, name, fuel_type, engine_capacity, horse_power, source, specs)
SELECT e.id, e.vehicle_generation_id, e.name, e.fuel_type, e.engine_capacity, e.horse_power, 'claude-draft', '{}'::jsonb
FROM vehicle_engines e
WHERE EXISTS (SELECT 1 FROM vehicle_listings l WHERE l.vehicle_engine_id = e.id AND l.vehicle_version_id IS NULL)
  AND NOT EXISTS (SELECT 1 FROM vehicle_versions v WHERE v.id = e.id);

UPDATE vehicle_listings
SET vehicle_version_id = vehicle_engine_id
WHERE vehicle_version_id IS NULL
  AND vehicle_engine_id IS NOT NULL;

ALTER TABLE vehicle_listings DROP COLUMN vehicle_engine_id;
DROP TABLE vehicle_engines;
