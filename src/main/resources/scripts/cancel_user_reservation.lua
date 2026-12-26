-- KEYS[1]: stock key (v4:inventory:stock:{listingId})
-- KEYS[2]: reservation key (v4:inventory:reservation:{userId}:{listingId})
-- KEYS[3]: holds hash (v4:inventory:holds:{listingId})
-- ARGV[1]: userId
-- Returns 1 when held units were given back, 0 when the user held none.
-- When the stock key is missing it is not recreated from the held quantity;
-- the next reservation initializes it from the PostgreSQL available quantity.

local held = tonumber(redis.call('HGET', KEYS[3], ARGV[1]) or redis.call('GET', KEYS[2])) or 0
redis.call('HDEL', KEYS[3], ARGV[1])
redis.call('DEL', KEYS[2])

if held <= 0 then
    return 0 -- No reservation, or its units were already reclaimed
end
if redis.call('EXISTS', KEYS[1]) == 1 then
    redis.call('INCRBY', KEYS[1], held)
end
return 1
