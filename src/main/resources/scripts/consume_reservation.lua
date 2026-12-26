-- KEYS[1]: stock key (v4:inventory:stock:{listingId})
-- KEYS[2]: reservation key (v4:inventory:reservation:{userId}:{listingId})
-- KEYS[3]: holds hash (v4:inventory:holds:{listingId})
-- KEYS[4]: pending purchase key (v4:inventory:pending:{orderItemId}:{listingId})
-- ARGV[1]: userId
-- ARGV[2]: purchased quantity
-- ARGV[3]: TTL in seconds of the pending marker
-- Turns the buyer's hold into a pending purchase in one step. Stock changes only by the difference between
-- the held and the purchased units, e.g. when the hold had ended and its units were already reclaimed.
-- Returns the units that were held.

local purchased = tonumber(ARGV[2])
local held = tonumber(redis.call('HGET', KEYS[3], ARGV[1]) or redis.call('GET', KEYS[2])) or 0

redis.call('SET', KEYS[4], purchased, 'EX', tonumber(ARGV[3]))
redis.call('HDEL', KEYS[3], ARGV[1])
redis.call('DEL', KEYS[2])

if held ~= purchased and redis.call('EXISTS', KEYS[1]) == 1 then
    redis.call('INCRBY', KEYS[1], held - purchased)
end
return held
