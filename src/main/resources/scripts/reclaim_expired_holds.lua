-- KEYS[1]: stock key (v4:inventory:stock:{listingId})
-- KEYS[2]: holds hash (v4:inventory:holds:{listingId})
-- ARGV[1]: reservation key prefix (v4:inventory:reservation:)
-- ARGV[2]: listingId
-- ARGV[3]: PostgreSQL available quantity
-- Gives the units of ended reservations back to stock. An entry is removed together with its units, so no
-- hold is ever returned twice. Stock is never raised above what PostgreSQL has minus the running holds: an
-- ended hold whose purchase was already deducted there must not come back.
-- Returns the units whose reservation had ended.

local entries = redis.call('HGETALL', KEYS[2])
local freed = 0
local stillHeld = 0

for i = 1, #entries, 2 do
    local quantity = tonumber(entries[i + 1])
    if redis.call('EXISTS', ARGV[1] .. entries[i] .. ':' .. ARGV[2]) == 1 then
        stillHeld = stillHeld + quantity
    else
        freed = freed + quantity
        redis.call('HDEL', KEYS[2], entries[i])
    end
end

local currentStock = tonumber(redis.call('GET', KEYS[1]))
if freed > 0 and currentStock then
    local target = math.min(currentStock + freed, tonumber(ARGV[3]) - stillHeld)
    if target > currentStock then
        redis.call('SET', KEYS[1], target)
    end
end
return freed
